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
//      BASE/);
//   4. adds the app's bridge to Night Shift (scripts/motion-arcade/night-host.mjs): result out, award back.
// Every patch asserts that the text it changes is there, so a newer arcade that moved something fails here, loudly,
// instead of shipping half-patched. --check rebuilds into memory and compares with what is on disk.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Buffer } from 'node:buffer';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
// Never rewritten: the pinned MediaPipe build (its hashes are in INTEGRITY.json) and the motion models.
const VERBATIM = /^\/vendor\/mediapipe\/|^\/vendor\/tm-motion\/[^/]+\/models\//;

function must(text, find, put, file) {
  const n = text.split(find).length - 1;
  if (n !== 1) throw new Error(`${file}: expected exactly one "${String(find).slice(0, 70)}", found ${n}`);
  return text.replace(find, put);
}

const { files } = await import(pathToFileURL(path.join(SRC, 'offline.assets.mjs')).href);
const DROP = new Set(['/', '/manifest.json']);
const keys = [...Object.keys(files).filter((k) => !DROP.has(k)), '/sw.js']; // the worker is not in its own list
const disk = (k) => (k.endsWith('/') ? k + 'index.html' : k);

const out = new Map(); // served path (under BASE) -> Buffer
let rewrites = 0;
for (const k of keys) {
  const rel = disk(k);
  let buf = fs.readFileSync(path.join(SRC, rel));
  if (TEXT.test(rel) && !VERBATIM.test(rel)) {
    let s = buf.toString('utf8');
    s = s.replace(rootRe, (m, name) => { rewrites++; return `${BASE}/${name}`; });
    if (rel === '/sw.js') {
      s = must(s, "const routes=new Set(['/','/pad-work/padwork/','/pad-work/night/'])", "const routes=new Set(['/pad-work/padwork/','/pad-work/night/'])", rel);
      s = must(s, 'if(nav?!routes.has(p):!/^\\/(?:vendor\\/|models\\/|brand\\/|night\\/|moves\\/|padwork\\/|(?:camera|tracking|motion|offline|manifest)\\.)/.test(p))return',
        'if(nav?!routes.has(p):!/^\\/pad-work\\/(?:vendor\\/|models\\/|brand\\/|night\\/|moves\\/|padwork\\/|(?:camera|tracking|motion|offline)\\.)/.test(p))return', rel);
    }
    if (rel === '/offline.mjs') {
      s = must(s, "navigator.serviceWorker.getRegistration('/')", `navigator.serviceWorker.getRegistration('${BASE}/')`, rel);
      s = must(s, `navigator.serviceWorker.register('${BASE}/sw.js',{scope:'/',updateViaCache:'none'})`, `navigator.serviceWorker.register('${BASE}/sw.js',{scope:'${BASE}/',updateViaCache:'none'})`, rel);
      // Inside the app there is no "install the arcade": the app is the installed thing.
      s = must(s, "window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;install.hidden=false})", "/* app: no separate install */", rel);
      s = must(s, 'Open the arcade from your home screen to use it there. ', '', rel);
      s = must(s, "'Free up device space and reopen the arcade.'", "'Free up device space and open this screen again.'", rel);
      s = must(s, "'Open the arcade in a browser with offline storage support.'", "'This browser cannot save the games for offline play.'", rel);
    }
    if (rel === '/offline.assets.mjs') {
      // The hub and the manifest are not part of the app's copy, the bridge is.
      s = must(s, ' "/": ' + files['/'] + ',\n', '', rel);
      s = must(s, ' "/manifest.json": ' + files['/manifest.json'] + ',\n', '', rel);
    }
    if (rel === '/night/index.html') {
      // The app's bridge runs before the game (module scripts run in document order).
      s = must(s, '<script type=module src="night.js?v=17">', `<script type="module" src="host.mjs?v=${VERSION}"></script><script type=module src="night.js?v=17">`, rel);
    }
    if (rel === '/night/night.js') {
      s = must(s, "if(msg==='COMPLETE')showResult(round,false);",
        "if(msg==='COMPLETE'){showResult(round,false);try{window.TMNightHost&&window.TMNightHost.result({game,move:firstMove||move.value,level:level.selectedIndex,mode,reps:round.slice(),partials,ending})}catch{}}", rel);
      s = must(s, 'firstMove=move.value;remainingMs=30000;', "firstMove=move.value;try{window.TMNightHost&&window.TMNightHost.started(m)}catch{};remainingMs=30000;", rel);
    }
    if (rel === '/padwork/index.html') {
      // The side-by-side comparison page is a developer preview and is not part of the app's copy.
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
// The Night Shift bridge.
const host = fs.readFileSync(path.join(here, 'motion-arcade', 'night-host.mjs'));
out.set('/night/host.mjs', host);

// The offline pack must list what was packaged, with the sizes it now has (the worker checks .wasm and .task sizes
// only, the panel shows the total).
{
  let s = out.get('/offline.assets.mjs').toString('utf8');
  s = s.replace(/^ "([^"]+)": \d+(,?)$/gm, (m, key, comma) => {
    const rel = disk(key.slice(BASE.length));
    if (!key.startsWith(BASE + '/') || !out.has(rel)) throw new Error('offline list names a file that was not packaged: ' + key);
    return ` "${key}": ${out.get(rel).length}${comma}`;
  });
  s = must(s, `\n "${BASE}/night/games.mjs":`, `\n "${BASE}/night/host.mjs": ${host.length},\n "${BASE}/night/games.mjs":`, '/offline.assets.mjs');
  out.set('/offline.assets.mjs', Buffer.from(s, 'utf8'));
}

// Nothing may still point at the web root of the arcade, and every local address must exist.
const problems = [];
const leftover = /(?<=["'`(=,\s])\/(brand|moves|vendor|models|padwork|night|lab|compare|combat-arcade|technique|fitness|fitness-rush|arcade|boxing|combo|defense|kickboxing)\//g;
for (const [rel, buf] of out) {
  if (!TEXT.test(rel) || VERBATIM.test(rel)) continue;
  const s = buf.toString('utf8');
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
