#!/usr/bin/env node
// Packages the Motion Arcade (V17: Pad Work + Fit Mode Night Shift, one shared camera tracker) into the app.
//
//   node scripts/package-motion-arcade.mjs --src <V17 folder>/dist [--out public/pad-work] [--check]
//
// The Motion Arcade is a static site written for a web root ("/padwork/", "/night/", "/vendor/", ...). The app serves
// it from a folder of its own (BASE, "/pad-work"), in a frame of the same origin (PracticePadWork.jsx,
// FitNightShift.jsx). So this script:
//   1. copies ONLY the files of the two camera games: the list is the arcade's own offline pack
//      (dist/offline.assets.mjs), minus its hub page and its web manifest (the app has its own of both);
//   2. rewrites root addresses in the text files ("/moves/x" -> "/pad-work/moves/x"); pictures, fonts, models and the
//      pinned MediaPipe build are copied byte for byte;
//   3. re-scopes the arcade's offline worker to BASE/ (the app's own worker at "/" is left alone, public/sw.js skips
//      BASE/), and replaces its downloader with the app's (scripts/motion-arcade/offline-app.mjs): only the open game,
//      one runtime, one pose model, asking first on mobile data;
//   3b. turns the games' PNG art into lossless WebP (every pixel checked), and has the camera start on the light model
//      on a phone that already proved too slow for the full one;
//   4. replaces Night Shift's page and game with the app's own (scripts/motion-arcade/night/): the arcade's tracker,
//      rep counter and coach art stay, and the app's bridge (night-host.mjs) carries the result out and the award back.
//      The recorded coach clips it speaks are copied from public/voice, because its frame stays inside BASE/.
// Every patch asserts that the text it changes is there, so a newer arcade that moved something fails here, loudly,
// instead of shipping half-patched. --check rebuilds into memory and compares with what is on disk.
import fs from 'node:fs';
import path from 'node:path';
import { PAD_LINES, clipKey } from './motion-arcade/pad-lines.mjs';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const SRC = path.resolve(arg('--src', ''));
const OUT = path.resolve(arg('--out', path.join(here, '..', 'public', 'pad-work')));
const CHECK = process.argv.includes('--check');
export const BASE = '/pad-work';
export const VERSION = 17;

if (!arg('--src') || !fs.existsSync(path.join(SRC, 'offline.assets.mjs'))) {
  console.error('usage: node scripts/package-motion-arcade.mjs --src <V17 folder>/dist [--out public/pad-work] [--check]');
  process.exit(2);
}

// The arcade's top-level names. Only addresses that start with one of these are moved under BASE.
const ROOTS = ['brand', 'moves', 'vendor', 'models', 'padwork', 'night', 'camera.css', 'camera.mjs', 'tracking.mjs', 'motion.mjs',
  'offline.css', 'offline.mjs', 'offline.assets.mjs', 'sw.js'];
const rootRe = new RegExp('(?<=["\'`(=,\\s])/(' + ROOTS.map((r) => r.replace(/\./g, '\\.')).join('|') + ')(?=[/"\'`?)\\s]|$)', 'gm');
const TEXT = /\.(html|mjs|js|css|json)$/;
// V17 files this script patches or replaces wholesale. A newer arcade that changed one stops here to be re-read.
const REPLACED = { '/offline.mjs': '405f79159861358d8c0d30babb51b29113a1791d61829a952583e0165bc9538d' };
// Art turned into WebP: the games' PNGs. The brand icons stay PNG (apple-touch-icon and friends).
const toWebp = (rel) => /^\/(padwork|night)\/.+\.png$/.test(rel);
const webpName = (rel) => (toWebp(rel) ? rel.replace(/\.png$/, '.webp') : rel);
// Never rewritten: the pinned MediaPipe build (its hashes are in INTEGRITY.json) and the motion models.
const VERBATIM = /^\/vendor\/mediapipe\/|^\/vendor\/tm-motion\/[^/]+\/models\//;

function must(text, find, put, file) {
  const n = text.split(find).length - 1;
  if (n !== 1) throw new Error(`${file}: expected exactly one "${String(find).slice(0, 70)}", found ${n}`);
  return text.replace(find, put);
}

// Swaps the block from `from` up to `to` (end of file when `to` is null). The hash stops a newer arcade that changed it.
function swap(text, from, to, sha, put, file) {
  const a = text.indexOf(from);
  const b = to === null ? text.length : text.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`${file}: block "${from}" not found`);
  const got = crypto.createHash('sha256').update(text.slice(a, b)).digest('hex').slice(0, 16);
  if (got !== sha) throw new Error(`${file}: the block "${from}" changed (${got}): re-read it before replacing it`);
  return text.slice(0, a) + put + text.slice(b);
}
// The app's camera wording (scripts/motion-arcade/camera-words.mjs): V17 was its own website and sends people to
// "open the game in your browser", which would take them out of the app.
const words = fs.readFileSync(path.join(here, 'motion-arcade', 'camera-words.mjs'), 'utf8');
const block = (name) => {
  const m = words.match(new RegExp(`// <${name}>\\n([\\s\\S]*?)// </${name}>\\n`));
  if (!m) throw new Error('camera-words.mjs: no block ' + name);
  return m[1];
};

const { files } = await import(pathToFileURL(path.join(SRC, 'offline.assets.mjs')).href);
// Night Shift is the app's own game since 2026-12-26: these arcade files are not shipped. A key here must exist.
const NIGHT_OUT = ['/night/', '/night/night.js', '/night/games.mjs', '/night/phase.mjs', '/night/rank.mjs', '/night/tempo.mjs'];
for (const k of NIGHT_OUT) if (!(k in files)) throw new Error('the arcade no longer has ' + k);
const DROP = new Set(['/', '/manifest.json', ...NIGHT_OUT]);
// What the coach says, from the app's recorded bank. Every line must exist in both voices.
const NIGHT_LINES = {
  get_ready: 'get ready', go: 'go', down: 'down', hold: 'hold', up: 'up', last: 'last one', next: 'next up is', squats: 'squats', lunges: 'lunges',
  pushups: 'push ups', slow: 'slow', descent: 'control the descent', everyrep: 'control every rep', low: 'stay low', control: 'controlled',
  tension: 'maximum time under tension', explode: 'explode', many: 'as many as you can', rhythm: 'keep the rhythm', keep: 'keep moving',
  step_in: 'step into view', back_up: 'back up a little', move_right: 'move a little to your right', move_left: 'move a little to your left',
  face: 'show your face', hands: 'bring both hands into view', knees: 'show both knees',
  great: 'great work', good: 'good work', perfect: 'perfect rhythm', halfway: 'halfway there', one: 'slow and controlled', paused: 'paused', done: 'session complete',
  ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['n' + (i + 1), String(i + 1)])),
};
const keys = [...Object.keys(files).filter((k) => !DROP.has(k)), '/sw.js']; // the worker is not in its own list
const disk = (k) => (k.endsWith('/') ? k + 'index.html' : k);

const out = new Map(); // served path (under BASE) -> Buffer
let rewrites = 0;
for (const k of keys) {
  const rel = disk(k);
  let buf = fs.readFileSync(path.join(SRC, rel));
  if (REPLACED[rel]) {
    const got = crypto.createHash('sha256').update(buf).digest('hex');
    if (got !== REPLACED[rel]) throw new Error(`${rel} changed in the arcade: compare it with scripts/motion-arcade/offline-app.mjs, then update REPLACED`);
    out.set(rel, fs.readFileSync(path.join(here, 'motion-arcade', 'offline-app.mjs')));
    continue;
  }
  if (rel === '/night/m-poses.png') {
    // The male coach's pose sheet was exported with a half-see-through white backdrop: clear it, keep the figure.
    const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < data.length; i += 4) data[i] = Math.max(0, Math.min(255, Math.round((data[i] - 215) * 8.6))); // the figure itself is 245 and up
    buf = await sharp(data, { raw: info }).png().toBuffer();
  }
  if (toWebp(rel)) {
    const webp = await sharp(buf).webp({ lossless: true, exact: true, effort: 6 }).toBuffer();
    const [a, b] = await Promise.all([buf, webp].map((x) => sharp(x).ensureAlpha().raw().toBuffer()));
    if (!a.equals(b)) throw new Error(`${rel}: the WebP does not decode to the same pixels`);
    out.set(webpName(rel), webp);
    continue;
  }
  if (TEXT.test(rel) && !VERBATIM.test(rel)) {
    let s = buf.toString('utf8');
    s = s.replace(rootRe, (m, name) => { rewrites++; return `${BASE}/${name}`; });
    if (rel === '/sw.js') {
      s = must(s, "const routes=new Set(['/','/pad-work/padwork/','/pad-work/night/'])", "const routes=new Set(['/pad-work/padwork/','/pad-work/night/'])", rel);
      s = must(s, 'if(nav?!routes.has(p):!/^\\/(?:vendor\\/|models\\/|brand\\/|night\\/|moves\\/|padwork\\/|(?:camera|tracking|motion|offline|manifest)\\.)/.test(p))return',
        'if(nav?!routes.has(p):!/^\\/pad-work\\/(?:vendor\\/|models\\/|brand\\/|night\\/|moves\\/|padwork\\/|(?:camera|tracking|motion|offline)\\.)/.test(p))return', rel);
    }
    if (rel === '/offline.assets.mjs') {
      // The hub, the manifest and the arcade's own Night Shift are not part of the app's copy.
      s = must(s, ' "/": ' + files['/'] + ',\n', '', rel);
      s = must(s, ' "/manifest.json": ' + files['/manifest.json'] + ',\n', '', rel);
      for (const k of NIGHT_OUT) s = must(s, ` "${BASE}${k}": ${files[k]},\n`, '', rel);
    }
    if (rel === '/camera.mjs') {
      // One pose model per phone: V17 starts on the full model and drops to the light one when the phone cannot keep
      // up. Remember that, so the next round starts on the light one and the offline copy holds only that one.
      s = must(s, "export async function liveDetector(signal,phase,make=openModel){",
        "const phoneTier=()=>{try{const [t,at]=String(localStorage.getItem('tm-pose-tier')).split(':');return t==='lite'&&Date.now()-at<2592e6?'lite':'full'}catch{return 'full'}}\nexport async function liveDetector(signal,phase,make=openModel){", rel);
      s = must(s, "let pose=await loadDetector(signal,phase,open,'full')", "let pose=await loadDetector(signal,phase,open,phoneTier())", rel);
      s = must(s, 'const old=pose;pose=next;dispose(old)', "const old=pose;pose=next;dispose(old);try{localStorage.setItem('tm-pose-tier','lite:'+Date.now())}catch{}", rel);
      s = must(s, "sample.src='/pad-work/padwork/holders.png'", "sample.src='/pad-work/padwork/holders.webp'", rel);
      s = swap(s, 'export function explain(code){', 'function classify(e){', '5a3aaa9812deb570', block('explain'), rel);
      s = swap(s, 'export const startup={', 'async function firstFrame(', '867dd8517627cedf', block('startup'), rel);
      s = swap(s, 'export function cameraHelp(panel,getPath){', null, '7592642625141487', block('help'), rel);
    }
    if (rel === '/camera.css') {
      // The only button left in the help panel is a test: it must not look like the way to start.
      s = must(s, '#cameraHelp .camActions>:first-child{background:#ffd268;color:#201325;border-color:#ffd268}', '', rel);
    }
    if (rel === '/padwork/stage.mjs') {
      s = must(s, "'/pad-work/padwork/holders.png':'/pad-work/padwork/poses/'+sheet+'.png'", "'/pad-work/padwork/holders.webp':'/pad-work/padwork/poses/'+sheet+'.webp'", rel);
    }
    if (rel === '/padwork/vault.mjs') {
      s = must(s, '/padwork/vault.png', '/padwork/vault.webp', rel);
      s = must(s, '/padwork/merged.png', '/padwork/merged.webp', rel);
    }
    if (rel === '/night/coach.mjs') s = must(s, './reactions.png', './reactions.webp', rel);
    if (rel === '/padwork/index.html') {
      // The side-by-side comparison page is a developer preview and is not part of the app's copy.
      // Same for Pad Work's two start buttons: side by side, on screen while the menu is open.
      s = must(s, '</body>', `<script type="module" src="tailor.mjs?v=${VERSION}"></script></body>`, rel);
      s = must(s, '<body><div id="tmLoad"', '<style>html #setup .tmCta.tmCta{position:sticky;bottom:0;z-index:30;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0;padding:10px 0;background:#0e0818f7;border-top:1px solid #4b365e}html #setup .tmCta.tmCta button{height:auto;min-height:52px;padding:6px 8px;font-size:12px;letter-spacing:.08em;line-height:1.3}</style><body><div id="tmLoad"', rel);
      s = must(s, "||'Reopen the game in your device browser.')", "||'Camera unavailable. Try again.')", rel);
      s = must(s, 'url(/pad-work/padwork/vault.png)', 'url(/pad-work/padwork/vault.webp)', rel);
      s = must(s, 'url(/pad-work/padwork/merged.png)', 'url(/pad-work/padwork/merged.webp)', rel);
      s = must(s, '<a class="compare-link" href="/compare/">COMPARE TECHNIQUE DEMOS</a>', '', rel);
      s = must(s, '<a class="compare-link" href="/compare/">SIDE BY SIDE</a>', '', rel);
      s = must(s, ', or the /defense/ route. */', '. */', rel);
    }
    if (/\.html$/.test(rel)) {
      // The web manifest and its icons belong to the app (public/manifest.json at the root).
      s = s.replace(/<link rel="?manifest"?[^>]*>/g, '');
    }
    buf = Buffer.from(s, 'utf8');
  }
  out.set(rel, buf);
}
// Night Shift: the app's page, game, dancer art, bridge and recorded lines.
const added = new Map();
const own = (rel, buf) => { if (out.has(rel)) throw new Error('already packaged: ' + rel); out.set(rel, buf); added.set(rel, buf.length); };
const nightDir = path.join(here, 'motion-arcade', 'night');
for (const f of fs.readdirSync(nightDir).sort()) own('/night/' + f, fs.readFileSync(path.join(nightDir, f)));
own('/night/host.mjs', fs.readFileSync(path.join(here, 'motion-arcade', 'night-host.mjs')));
for (const [short, voice] of [['f', 'female'], ['m', 'male']]) {
  const dir = path.join(here, '..', 'public', 'voice', voice);
  const { clips } = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  for (const [key, phrase] of Object.entries(NIGHT_LINES)) {
    if (!clips[phrase]) throw new Error(`no recorded ${voice} clip for "${phrase}"`);
    own(`/night/voice/${short}/${key}.mp3`, fs.readFileSync(path.join(dir, clips[phrase].file)));
  }
}
// Pad Work's app cut (which controls show, sound, gym, level), its recorded coach and its raise-a-hand restart.
own('/padwork/tailor.mjs', fs.readFileSync(path.join(here, 'motion-arcade', 'pad-tailor.mjs')));
own('/padwork/lines.mjs', fs.readFileSync(path.join(here, 'motion-arcade', 'pad-lines.mjs')));
own('/padwork/raise.mjs', fs.readFileSync(path.join(here, 'motion-arcade', 'pad-raise.mjs')));
for (const [short, voice] of [['f', 'female'], ['m', 'male']]) {
  const dir = path.join(here, '..', 'public', 'voice', voice);
  const { clips } = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  for (const phrase of PAD_LINES) {
    if (!clips[phrase]) throw new Error(`no recorded ${voice} clip for "${phrase}"`);
    own(`/padwork/voice/${short}/${clipKey(phrase)}.mp3`, fs.readFileSync(path.join(dir, clips[phrase].file)));
  }
}

// The offline pack must list what was packaged, with the sizes it now has (the worker checks .wasm and .task sizes
// only, the panel shows the total).
{
  let s = out.get('/offline.assets.mjs').toString('utf8');
  s = s.replace(/^ "([^"]+)": \d+(,?)$/gm, (m, key, comma) => {
    const name = BASE + webpName(key.slice(BASE.length));
    const rel = disk(name.slice(BASE.length));
    if (!key.startsWith(BASE + '/') || !out.has(rel)) throw new Error('offline list names a file that was not packaged: ' + key);
    return ` "${name}": ${out.get(rel).length}${comma}`;
  });
  // The game's page is listed by its folder, as the arcade lists its own.
  const rows = [...added].map(([rel, size]) => ` "${BASE}${rel.replace(/\/index\.html$/, '/')}": ${size},\n`).join('');
  s = must(s, `\n "${BASE}/night/coach.mjs":`, `\n${rows} "${BASE}/night/coach.mjs":`, '/offline.assets.mjs');
  out.set('/offline.assets.mjs', Buffer.from(s, 'utf8'));
}

// Nothing may still point at the web root of the arcade, and every local address must exist.
const problems = [];
const leftover = /(?<=["'`(=,\s])\/(brand|moves|vendor|models|padwork|night|lab|compare|combat-arcade|technique|fitness|fitness-rush|arcade|boxing|combo|defense|kickboxing)\//g;
for (const [rel, buf] of out) {
  // offline.mjs is the app's own file: it works out BASE itself and names paths relative to it.
  if (!TEXT.test(rel) || VERBATIM.test(rel) || REPLACED[rel]) continue;
  const s = buf.toString('utf8');
  // Art that became WebP must not be asked for by its old name, in a page's own relative addresses either.
  if (/^\/(padwork|night|camera)/.test(rel)) for (const m of s.matchAll(/[\w/-]*\.png\b/g)) if (!/(^|\/)brand\//.test(m[0])) problems.push(`${rel}: still asks for ${m[0]}`);
  for (const m of s.matchAll(leftover)) problems.push(`${rel}: still points at ${m[0]}`);
  for (const m of s.matchAll(/["'`(]\/pad-work\/([A-Za-z0-9_./-]+\.(?:png|webp|woff2|mjs|json|js|css|task|wasm))(?![A-Za-z0-9])/g)) {
    if (!out.has('/' + m[1])) problems.push(`${rel}: ${m[0].slice(1)} is not in the package`);
  }
}

const manifest = [...out].map(([rel, buf]) => [rel, crypto.createHash('sha256').update(buf).digest('hex'), buf.length]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
const total = manifest.reduce((n, r) => n + r[2], 0);
out.set('/PACKAGE.json', Buffer.from(JSON.stringify({
  name: 'Training Mode Motion Arcade', version: VERSION, base: BASE,
  note: 'Generated by scripts/package-motion-arcade.mjs. Do not edit by hand: change the source and run it again.',
  files: Object.fromEntries(manifest.map(([rel, sha, size]) => [rel, { sha256: sha, size }])),
}, null, 1) + '\n'));

if (CHECK) {
  const bad = [];
  for (const [rel, buf] of out) {
    const p = path.join(OUT, rel);
    if (!fs.existsSync(p)) bad.push('missing ' + rel); else if (!fs.readFileSync(p).equals(buf)) bad.push('differs ' + rel);
  }
  const want = new Set(out.keys());
  const walk = (d, pre = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), pre + '/' + e.name) : [pre + '/' + e.name]));
  if (fs.existsSync(OUT)) for (const rel of walk(OUT)) if (!want.has(rel)) bad.push('extra ' + rel);
  for (const p of [...problems, ...bad]) console.error('  ' + p);
  console.log(`${out.size} files, ${(total / 1048576).toFixed(1)} MB: ${problems.length + bad.length ? 'OUT OF DATE or broken' : 'in sync with the source'}`);
  process.exit(problems.length + bad.length ? 1 : 0);
}

if (problems.length) { for (const p of problems) console.error('  ' + p); process.exit(1); }
fs.rmSync(OUT, { recursive: true, force: true });
for (const [rel, buf] of out) {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, buf);
}
console.log(`packaged ${out.size} files, ${(total / 1048576).toFixed(1)} MB, ${rewrites} addresses moved under ${BASE}/ -> ${path.relative(process.cwd(), OUT)}`);
