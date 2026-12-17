// Idempotent: applies the v0.3 audit fixes to dist/index.html and (re)injects src/session-layer.js.
// Usage: node build.mjs   (run from anywhere; paths are relative to this file)
import fs from 'node:fs';
const html = new URL('./dist/index.html', import.meta.url);
const layer = fs.readFileSync(new URL('./src/session-layer.js', import.meta.url), 'utf8').trim();
let s = fs.readFileSync(html, 'utf8');

const patches = [
  // [label, old, new] — each is skipped if `new` is already present or `old` is gone
  ['detect throttle 34ms -> 28ms (was ~20 Hz on 60 Hz screens)',
   'now-detectAt<34', 'now-detectAt<28'],
  ['pose-model load: 45 s timeout instead of hanging forever',
   'tracker=await model;',
   "tracker=await Promise.race([model,new Promise((_,no)=>setTimeout(()=>no(new Error('pose-load-timeout')),45000))]);"],
  ['END button visible while the model loads (escape hatch)',
   "status('LOADING ON-DEVICE POSE TRACKING…');",
   "status('LOADING ON-DEVICE POSE TRACKING…');$('stop').hidden=false;"],
  ['end a round if the tab is hidden in any mode (touch too), not just with a camera',
   "if(document.hidden&&stream)showSetup('CAMERA STOPPED WHEN THE TAB WAS HIDDEN.');",
   "if(document.hidden&&(stream||state==='round'||state==='count'))showSetup(stream?'CAMERA STOPPED WHEN THE TAB WAS HIDDEN.':'ROUND ENDED WHEN THE TAB WAS HIDDEN.');"],
  ['bfcache restore returns to a clean setup screen',
   "function renderRom(){",
   "addEventListener('pageshow',e=>{if(e.persisted)showSetup('RESTORED. START A NEW ROUND.');});\nfunction renderRom(){"],
  ['privacy dialog names the two CDNs (both see the IP address)',
   'Camera mode downloads the tracking library and pose model from a CDN.',
   'Camera mode downloads the tracking library from cdn.jsdelivr.net and the pose model from storage.googleapis.com; those hosts can see your IP address. Your camera frames never go there.'],
  ['44 px sound button', '#sound{min-height:34px}', '#sound{min-height:44px}'],
  ['no favicon 404', '<meta name="referrer" content="no-referrer">',
   '<meta name="referrer" content="no-referrer"><link rel="icon" href="data:,">'],
  ['sprite base path configurable for embedding (window.TM_MOVES_BASE)',
   "'/moves/base.webp'", "((window.TM_MOVES_BASE||'/moves/')+'base.webp')"],
  ['sprite base path configurable for embedding (extra sheet)',
   "'/moves/extra.webp'", "((window.TM_MOVES_BASE||'/moves/')+'extra.webp')"],
];
const log = [];
for (const [label, a, b] of patches) {
  if (s.includes(b)) { log.push('= already  ' + label); continue; } // b may contain a, so test b first
  const n = s.split(a).length - 1;
  if (n === 0) { log.push('! MISSING  ' + label); continue; }
  s = s.split(a).join(b);
  log.push('+ applied  ' + label + (n > 1 ? ' (x' + n + ')' : ''));
}

// inject / replace the session layer just before the main script closes
const START = '/* ===== TM SESSION LAYER', END = '/* ===== END TM SESSION LAYER ===== */';
const i = s.indexOf(START), j = s.indexOf(END);
if (i >= 0 && j > i) s = s.slice(0, i) + layer + s.slice(j + END.length);
else { const k = s.lastIndexOf('</script>'); s = s.slice(0, k) + '\n' + layer + '\n' + s.slice(k); }
log.push('+ session layer injected (' + layer.length + ' chars)');

fs.writeFileSync(html, s);
console.log(log.join('\n'));
