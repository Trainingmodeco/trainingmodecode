// Gate transition capture: the hidden /gate-looks page (docs/retention/GATE-TRANSITION-CONCEPT.md).
// Serves dist/, plays the gate with its clock paused (the page's window.__gateLooks hook) and
// photographs it at fixed moments: a 12-frame filmstrip per size, a 60 fps MP4 at the first size,
// the screen's light per frame (flash safety), then a real-time run per size (the overlay goes away
// and the next screen is there; a second visit to the area goes straight in), a reduced-motion run, and the no-scroll check of both screens.
//
//   npm run -s build:web
//   node scripts/gate-looks-capture.mjs <out-dir> [--dist dist] [--sizes 394x716,360x640,390x844] [--d 1100] [--light warm|white]
// Needs ffmpeg for the strip and the MP4. Exit 1 when a check fails.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const OUT = argv[0] && !argv[0].startsWith('--') ? path.resolve(argv[0]) : null;
if (!OUT) { console.error('usage: node scripts/gate-looks-capture.mjs <out-dir> [--dist dist] [--sizes ...] [--d 1100]'); process.exit(2); }
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const SIZES = opt('sizes', '394x716,360x640,390x844').split(',').map((s) => s.split('x').map(Number));
const D = Number(opt('d', 1100));
const LIGHT = opt('light', 'warm'); // warm | white: the light behind the doors
const SUF = LIGHT === 'warm' ? '' : `-${LIGHT}`;
const STRIP = [0, 120, 250, 350, 450, 525, 600, 725, 850, 950, 1030, 1100].map((t) => Math.round((t * D) / 1100));
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, u);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const exe = process.env.CHROME_PATH || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : { channel: 'chrome' }) });
const fails = [];

async function open(w, h, q = '') {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.goto(`${BASE}gate-looks?d=${D}&light=${LIGHT}${q}`, { waitUntil: 'networkidle' });
  await p.waitForFunction(() => !!window.__gateLooks);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
const noScroll = (p) => p.evaluate(() => {
  const d = document.scrollingElement;
  const out = [];
  if (d.scrollHeight > innerHeight + 2) out.push(`page scrolls ${d.scrollHeight}>${innerHeight}`);
  if (d.scrollWidth > innerWidth + 1) out.push(`sideways ${d.scrollWidth}>${innerWidth}`);
  for (const b of document.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (r.bottom > innerHeight + 1 || r.height < 44) out.push(`button "${b.textContent.trim().slice(0, 20)}" ${Math.round(r.height)}px tall, bottom ${Math.round(r.bottom)}`); }
  return out;
});
// Mean relative luminance of a PNG and the share of it brighter than 0.8 (WCAG 2.x flash terms).
function light(png) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=98:-1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 });
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  let sum = 0; let bright = 0; const n = raw.length / 3;
  for (let i = 0; i < raw.length; i += 3) { const L = 0.2126 * lin(raw[i]) + 0.7152 * lin(raw[i + 1]) + 0.0722 * lin(raw[i + 2]); sum += L; if (L > 0.8) bright++; }
  return { mean: sum / n, bright: bright / n };
}

for (const [w, h] of SIZES) {
  const tag = `${w}x${h}`;
  const p = await open(w, h);
  const hubFails = await noScroll(p);
  await p.screenshot({ path: path.join(OUT, `hub-${tag}.png`) });
  await p.evaluate(() => window.__gateLooks.play('fight', (fn) => { window.__seek = fn; }));
  await p.waitForFunction(() => !!window.__seek);
  await p.waitForTimeout(150); // the logo image settles
  const dir = path.join(OUT, `frames-${tag}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [i, t] of STRIP.entries()) {
    await p.evaluate((ms) => window.__seek(ms), t);
    await p.waitForTimeout(40);
    await p.screenshot({ path: path.join(dir, `f${String(i).padStart(2, '0')}.png`) });
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, 'f%02d.png'), '-vf', 'scale=iw/2:-1,pad=iw+6:ih+6:3:3:color=0x222222,tile=6x2', '-frames:v', '1', path.join(OUT, `filmstrip-${tag}${SUF}.png`)]);
  if (w === SIZES[0][0] && h === SIZES[0][1]) {
    const vdir = path.join(OUT, `video-${tag}`);
    fs.mkdirSync(vdir, { recursive: true });
    const steps = Math.round((D / 1000) * 60);
    const rows = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i * 1000) / 60;
      await p.evaluate((ms) => window.__seek(ms), t);
      await p.waitForTimeout(25);
      const f = path.join(vdir, `v${String(i).padStart(3, '0')}.png`);
      await p.screenshot({ path: f });
      rows.push({ ms: Math.round(t), ...light(f) });
    }
    fs.writeFileSync(path.join(OUT, `light-${tag}${SUF}.json`), JSON.stringify(rows, null, 1));
    // 0.4 s of hub before, 0.6 s of the new screen after, 60 fps.
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-t', '0.4', '-framerate', '60', '-i', path.join(OUT, `hub-${tag}.png`), '-framerate', '60', '-i', path.join(vdir, 'v%03d.png'),
      '-filter_complex', `[0:v]scale=${w}:${h},setsar=1[a];[1:v]scale=${w}:${h},setsar=1,tpad=stop_mode=clone:stop_duration=0.6[b];[a][b]concat=n=2:v=1[o]`, '-map', '[o]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '60', path.join(OUT, `gate-${tag}${SUF}.mp4`)]);
    fs.rmSync(vdir, { recursive: true, force: true });
  }
  await p.close();

  // Real time: the gate plays, input is held only while it plays, the next screen is there after.
  const q = await open(w, h);
  const t0 = Date.now();
  await q.click('[data-dest="arcade"]');
  await q.waitForFunction(() => !document.querySelector('[data-gate]'), null, { timeout: 3000 }).catch(() => fails.push(`${tag}: gate still up after 3 s`));
  const heldMs = Date.now() - t0;
  const shown = await q.evaluate(() => document.body.innerText.includes('Stand-in screen'));
  if (!shown) fails.push(`${tag}: next screen not shown`);
  if (heldMs > D + 400) fails.push(`${tag}: input held ${heldMs} ms`);
  const areaFails = await noScroll(q);
  await q.screenshot({ path: path.join(OUT, `area-${tag}.png`) });
  // Once per area per session: BACK, then the same area again goes straight in.
  await q.click('text=BACK');
  await q.click('[data-dest="arcade"]');
  const again = await q.evaluate(() => ({ gate: !!document.querySelector('[data-gate]'), shown: document.body.innerText.includes('Stand-in screen') }));
  if (again.gate || !again.shown) fails.push(`${tag}: second visit played the gate or did not go in`);
  await q.close();
  for (const x of [...hubFails, ...areaFails]) fails.push(`${tag}: ${x}`);
  console.log(`${tag}: strip ok, real-time gate gone after ~${heldMs} ms, next screen ${shown ? 'shown' : 'MISSING'}, no-scroll ${hubFails.length + areaFails.length ? 'FAIL' : 'ok'}`);
}

// Reduced motion: a short fade, then the screen.
const r = await open(SIZES[0][0], SIZES[0][1], '&rm=1');
const t1 = Date.now();
await r.click('[data-dest="camp"]');
await r.waitForFunction(() => !document.querySelector('[data-gate]'), null, { timeout: 2000 }).catch(() => fails.push('reduced motion: still up after 2 s'));
console.log(`reduced motion: gone after ~${Date.now() - t1} ms`);
await r.close();

const L = JSON.parse(fs.readFileSync(path.join(OUT, `light-${SIZES[0][0]}x${SIZES[0][1]}${SUF}.json`), 'utf8'));
const peak = L.reduce((a, b) => (b.mean > a.mean ? b : a));
const lo = Math.min(...L.map((x) => x.mean));
console.log(`light: frame mean relative luminance ${lo.toFixed(3)}..${peak.mean.toFixed(3)} (peak at ${peak.ms} ms, ${(peak.bright * 100).toFixed(0)}% of the screen above 0.8)`);
await browser.close();
server.close();
if (fails.length) { console.log(`FAIL\n${fails.join('\n')}`); process.exit(1); }
console.log('all checks ok');
