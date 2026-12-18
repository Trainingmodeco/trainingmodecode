import { existsSync, mkdirSync, cpSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { STORAGE_SHIM } from './storage-shim.mjs';

// Copy the FULL public/ folder (including public/assets) into dist so that
// every static image referenced by the app is available in the web build.
// expo export writes to dist first; this runs afterwards and merges public/
// on top of it without clobbering the generated bundle.

const publicDir = join(process.cwd(), 'public');
const distDir = join(process.cwd(), 'dist');

if (!existsSync(publicDir)) {
  console.error(`[copy-public-assets] Missing public folder: ${publicDir}`);
  process.exit(1);
}

if (!existsSync(distDir)) {
  console.warn(`[copy-public-assets] dist folder not found, creating it: ${distDir}`);
  mkdirSync(distDir, { recursive: true });
}

// Copy each top-level entry under public/ into dist/, recursively.
const entries = readdirSync(publicDir, { withFileTypes: true });
let copied = 0;

for (const entry of entries) {
  const src = join(publicDir, entry.name);
  const dest = join(distDir, entry.name);
  cpSync(src, dest, { recursive: true });
  console.log(`[copy-public-assets] Copied ${entry.name} -> dist/${entry.name}`);
  copied += 1;
}

console.log(`[copy-public-assets] Done. Copied ${copied} top-level entr${copied === 1 ? 'y' : 'ies'} from public/ into dist/ (including public/static).`);

// Collect every generated bundle file so sw.js can precache the WHOLE build
// atomically at install. A running session then always lazy-loads its own
// chunks from its own cache, even after a newer deploy replaced the files on
// the server — this is the fix for mixed-build "Requiring unknown module N".
function walk(dir, base = '') {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}
const expoDir = join(distDir, '_expo');
const precache = existsSync(expoDir)
  // Not the UI-sound wiring (sound/uiSoundsWire.js): owner preview only, so a regular user's
  // install never fetches it. Loaded on demand; a failed load leaves the app silent.
  ? walk(expoDir).filter((p) => /\.(js|css)$/i.test(p) && !/(^|\/)uiSoundsWire-[^/]*\.js$/.test(p)).map((p) => `/_expo/${p}`)
  : [];

// Stamp a per-build id into dist/sw.js so every deploy ships a byte-new
// worker: the browser installs it, it WAITS (no mid-session takeover), and
// the update activates with a fresh cache on the next app launch.
// One build id for the worker cache name AND the crash-report tag, so an
// error in Plausible can be matched to the deploy that shipped it.
const buildId = Date.now().toString(36);
const swPath = join(distDir, 'sw.js');
if (existsSync(swPath)) {
  let sw = readFileSync(swPath, 'utf8').replace('__TM_BUILD_ID__', buildId);
  if (precache.length) {
    sw = sw.replace("'__TM_PRECACHE__'", precache.map((p) => JSON.stringify(p)).join(','));
  }
  // The coach's core pack (counts 0-120, round calls), by file name from each
  // voice's manifest, for the worker to cache at install.
  const coreKeys = JSON.parse(readFileSync(join(process.cwd(), 'components/training-mode/data/voiceCoreKeys.json'), 'utf8'));
  const voiceCore = [];
  for (const v of ['female', 'male']) {
    const mp = join(distDir, 'voice', v, 'manifest.json');
    if (!existsSync(mp)) continue;
    const clips = JSON.parse(readFileSync(mp, 'utf8')).clips || {};
    for (const k of coreKeys) if (clips[k] && clips[k].file) voiceCore.push(`/voice/${v}/${clips[k].file}`);
  }
  if (voiceCore.length) sw = sw.replace("'__TM_VOICE_CORE__'", voiceCore.map((p) => JSON.stringify(p)).join(','));
  writeFileSync(swPath, sw);
  console.log(`[copy-public-assets] Stamped sw.js build id ${buildId} + ${precache.length} precache bundle file(s) + ${voiceCore.length} core voice clip(s).`);
}

// PWA: inject the manifest link, theme-color, and service-worker registration
// into the Expo-generated index.html (idempotent).
const indexPath = join(distDir, 'index.html');
if (existsSync(indexPath)) {
  let html = readFileSync(indexPath, 'utf8');
  // First in <head>: blocked site data opens the app on in-memory storage (scripts/storage-shim.mjs).
  if (!html.includes('__tmStorageBlocked')) html = html.replace('<head>', `<head>${STORAGE_SHIM}`);
  if (!html.includes('rel="manifest"')) {
    const headTags = '<link rel="manifest" href="/manifest.json" /><meta name="theme-color" content="#080012" /><link rel="apple-touch-icon" href="/static/brand/icon-192.png" />';
    html = html.replace('</head>', `${headTags}</head>`);
  }
  // Fonts: the five faces the Home screen draws with (measured on the built app: Orbitron 700 and
  // 900 for titles, Chakra Petch 600 and 700 for labels, Rajdhani 500 for body text; about 40 KB)
  // start downloading with the HTML, not after the bundle has run and injected the @font-face rules
  // (components/training-mode/Styles.js), so the text does not flash from the fallback face. A font
  // preload needs the crossorigin attribute even on the same origin. The other weights and the
  // accent subsets load when a screen uses them. scripts/test-fonts.mjs checks these files exist.
  if (!html.includes('rel="preload" as="font"')) {
    const fontPreloads = ['orbitron-latin-900', 'orbitron-latin-700', 'chakra-petch-latin-700', 'chakra-petch-latin-600', 'rajdhani-latin-500']
      .filter((f) => existsSync(join(distDir, 'fonts', `${f}-normal.woff2`)))
      .map((f) => `<link rel="preload" as="font" type="font/woff2" href="/fonts/${f}-normal.woff2" crossorigin />`)
      .join('');
    if (fontPreloads) html = html.replace('</head>', `${fontPreloads}</head>`);
  }
  if (!html.includes('tm-self-heal')) {
    // Last-resort recovery for a client that still hits a stale-chunk /
    // mixed-build error ("Requiring unknown module", failed dynamic import):
    // purge caches and reload ONCE per session, which pulls a fresh,
    // self-consistent build. Registered in <head> so it's armed before the
    // bundle runs; the one-shot flag auto-clears after 15s of healthy runtime.
    const healScript = '<script id="tm-self-heal">(function(){var K="tm-self-healed";function heal(m){if(!/Requiring unknown module|Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|ChunkLoadError/i.test(String(m||"")))return;try{if(sessionStorage.getItem(K))return;sessionStorage.setItem(K,"1")}catch(e){}var r=function(){location.reload()};if(window.caches&&caches.keys){caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}).then(r,r)}else{r()}}addEventListener("error",function(e){heal(e&&e.message)},true);addEventListener("unhandledrejection",function(e){var x=e&&e.reason;heal(x&&(x.message||x))});addEventListener("load",function(){setTimeout(function(){try{sessionStorage.removeItem(K)}catch(e){}},15000)});})();</script>';
    html = html.replace('</head>', `${healScript}</head>`);
  }
  // Beta TM-26 / TM-22 / ND-12 — real title, meta description, Open Graph and
  // Twitter cards, and a modern viewport. app/+html.tsx carries the same tags
  // but the export provably ignores it (dist shipped a generic title and the
  // legacy shrink-to-fit viewport), so they are injected here, in the pipeline
  // that demonstrably reaches production.
  if (!html.includes('property="og:title"')) {
    const SITE = 'https://apptrainingmode.com';
    const TITLE = 'Training Mode — Fight & Fit Workout Trainer';
    const DESC = 'Training Mode turns combat and strength training into a game. Build custom workouts, run Fight Mode and Fit Mode sessions, and level up with every rep.';
    const IMAGE = `${SITE}/social/training-mode-share-card-template.png`;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${TITLE}</title>`);
    html = html.replace(
      /<meta name="viewport"[^>]*>/,
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />',
    );
    const seoTags = [
      `<meta name="description" content="${DESC}" />`,
      `<link rel="canonical" href="${SITE}/" />`,
      '<meta property="og:type" content="website" />',
      '<meta property="og:site_name" content="Training Mode" />',
      `<meta property="og:title" content="${TITLE}" />`,
      `<meta property="og:description" content="${DESC}" />`,
      `<meta property="og:url" content="${SITE}/" />`,
      `<meta property="og:image" content="${IMAGE}" />`,
      '<meta name="twitter:card" content="summary_large_image" />',
      `<meta name="twitter:title" content="${TITLE}" />`,
      `<meta name="twitter:description" content="${DESC}" />`,
      `<meta name="twitter:image" content="${IMAGE}" />`,
    ].join('');
    html = html.replace('</head>', `${seoTags}</head>`);
  }
  // Beta TM-24 — prerendered app shell. The SPA used to ship an EMPTY
  // <div id="root"> : until the bundle parsed and ran, and forever if it
  // failed (flaky network, script error, ancient browser), the user saw a
  // blank black page. This bakes a branded static shell INTO #root:
  //  - it paints immediately from the HTML itself (no JS, no fonts needed);
  //  - React's createRoot().render() replaces it the instant the app mounts;
  //  - if the app has NOT mounted after 8s, a retry note + reload button
  //    appears (armed by a tiny inline script);
  //  - <noscript> explains the app needs JavaScript;
  //  - crawlers get real text content instead of an empty body.
  if (!html.includes('tm-prerender')) {
    const shell = [
      '<div id="tm-prerender">',
      '<style>',
      '#tm-prerender{min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:#080012;color:#f5e9ff;font-family:system-ui,sans-serif;padding:32px 24px;box-sizing:border-box}',
      '#tm-prerender .tag{color:#f5b301;font-size:11px;font-weight:700;letter-spacing:0.24em;margin-bottom:14px}',
      '#tm-prerender h1{color:#fff;font-size:34px;font-weight:900;letter-spacing:0.04em;line-height:1.2;margin:14px 0 10px}',
      '#tm-prerender p{color:#c4a4d8;font-size:15px;line-height:1.55;max-width:340px;margin:0 0 26px}',
      '#tm-prerender .bar{width:200px;height:4px;border-radius:999px;background:rgba(168,85,247,0.25);overflow:hidden}',
      '#tm-prerender .bar i{display:block;width:40%;height:100%;border-radius:999px;background:linear-gradient(90deg,#5b21b6,#a855f7,#c084fc);animation:tmshellbar 1.2s ease-in-out infinite}',
      '@keyframes tmshellbar{0%{transform:translateX(-110%)}100%{transform:translateX(360%)}}',
      '#tm-prerender-retry{display:none;margin-top:26px}',
      '#tm-prerender-retry p{margin-bottom:14px;color:#9a90b8}',
      '#tm-prerender-retry button{background:#a855f7;color:#fff;border:none;border-radius:10px;padding:12px 26px;font-size:14px;font-weight:700;letter-spacing:0.06em;cursor:pointer}',
      '#tm-prerender noscript p{color:#9a90b8;margin-top:26px}',
      '</style>',
      '<img src="/static/logo-mark.png" alt="" width="84" height="84" style="height:auto"/>',
      '<div class="tag">TACTICAL COMBAT FITNESS SYSTEM</div>',
      '<h1>TRAINING&nbsp;MODE</h1>',
      '<p>Combat and strength training, turned into a game. Build custom workouts, run Fight Mode and Fit Mode sessions, and level up with every rep.</p>',
      '<div class="bar"><i></i></div>',
      '<div id="tm-prerender-retry"><p>Taking longer than it should. Check your connection.</p><button onclick="location.reload()">RETRY</button></div>',
      '<noscript><p>Training Mode needs JavaScript to run. Please enable it and reload.</p></noscript>',
      '</div>',
      // Armed immediately (not on load): if React has not replaced the shell
      // within 8s, surface the retry UI. Harmless no-op once the app mounts.
      '<script>setTimeout(function(){var r=document.getElementById("tm-prerender-retry");if(r)r.style.display="block";},8000);</script>',
    ].join('');
    html = html.replace('<div id="root"></div>', `<div id="root">${shell}</div>`);
  }
  // Analytics + crash visibility. Both used to live in app/+html.tsx, which the
  // export ignores (see the SEO note above) — so every trackEvent() in the app
  // was a no-op and a JS crash in the field was invisible. Injected here, in
  // the pipeline that reaches production, with the domain the app is actually
  // served from. Plausible ignores localhost on its own.
  if (!html.includes('plausible.io/js/')) {
    const observ = [
      // The site-specific snippet from the owner's Plausible account
      // (apptrainingmode.com), verbatim: the async script plus its inline
      // stub, which queues events fired before the script loads.
      '<script async src="https://plausible.io/js/pa-7d3Zk5sxJ2vgZHF_-M1j2.js"></script>',
      '<script>window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()</script>',
      // Crash reporter: the first three uncaught errors / rejections per page
      // load become a `js_error` event with the message and route, so a crash
      // wave shows up in Plausible within minutes even without Sentry.
      // It covers the BOOT window only: once the app is running, its own
      // reporter (data/analytics.js, "App Error" with the screen name) sets
      // window.__tmAppErrors and takes over, so no error is counted twice.
      `<script>(function(){var n=0;function r(k,m,s){if(window.__tmAppErrors||!m||n++>=3)return;try{window.plausible&&window.plausible("js_error",{props:{kind:k,message:String(m||"").slice(0,120),source:String(s||"").split("/").pop().slice(0,60),path:location.pathname,build:"${buildId}"}})}catch(e){}}addEventListener("error",function(e){r("error",e&&e.message,e&&e.filename)},true);addEventListener("unhandledrejection",function(e){var x=e&&e.reason;r("rejection",x&&(x.message||x),x&&x.stack)})})();</script>`,
    ];
    // Full error reporting when a Sentry DSN is set at build time (Netlify env
    // var SENTRY_DSN). Optional: without it the Plausible reporter above still runs.
    if (process.env.SENTRY_DSN) {
      observ.push(
        '<script src="https://browser.sentry-cdn.com/8.26.0/bundle.min.js" crossorigin="anonymous"></script>',
        `<script>try{window.Sentry&&Sentry.init({dsn:${JSON.stringify(process.env.SENTRY_DSN)},release:"tm-${buildId}",sampleRate:1,tracesSampleRate:0})}catch(e){}</script>`,
      );
    }
    html = html.replace('</head>', `${observ.join('')}</head>`);
  }
  if (!html.includes('serviceWorker.register')) {
    // updateViaCache:'none' + an explicit update() make installed PWAs check
    // for a new worker on every launch; the new worker then waits until the
    // next launch to activate (no skipWaiting in sw.js).
    // Never register against a dev server: a worker's scope is the whole
    // origin, so one installed from a local production preview keeps serving
    // its precached bundles over Metro afterwards. (sw.js also unregisters
    // itself on localhost, which cleans up anything already installed.)
    const isLocal = 'location.hostname==="localhost"||location.hostname==="127.0.0.1"||location.hostname==="[::1]"';
    const swScript = `<script>if("serviceWorker" in navigator&&!(${isLocal})){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).then(function(reg){reg.update().catch(function(){});}).catch(function(){});});}</script>`;
    html = html.replace('</body>', `${swScript}</body>`);
  }
  writeFileSync(indexPath, html);
  console.log('[copy-public-assets] Injected PWA manifest + service worker into index.html.');
}
