// Share looks preview: every state of the hidden /share-looks page (the share card concept,
// docs/retention/SHARE-CARD-CONCEPT.md, sample data), served from dist/ and photographed.
// In-app states at 390 x 844 and 360 x 740 (device scale 2), each poster also at its export size
// (1080 wide, scale 1). Fails when a phone state scrolls or overflows sideways, when a text box
// clips its text, or when anything on a poster runs past the poster's edge.
//
//   npm run -s build:web
//   node scripts/share-looks-preview.mjs <out-dir> [--dist dist] [--only <regex>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const OUT = argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
if (!OUT) { console.error('usage: node scripts/share-looks-preview.mjs <out-dir> [--dist dist] [--only regex]'); process.exit(2); }
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const ONLY = opt('only', null) ? new RegExp(opt('only')) : null;
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, u);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    const html = path.join(DIST, `${u.replace(/\/$/, '')}.html`);
    f = fs.existsSync(html) ? html : path.join(DIST, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const exe = process.env.CHROME_PATH || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : { channel: 'chrome' }) });

// Read the state list from the gallery page itself (every ?s= link).
const g = await browser.newPage();
await g.goto(`${BASE}share-looks`, { waitUntil: 'networkidle' });
const states = (await g.$$eval('a[href^="?s="]', (as) => as.map((a) => a.getAttribute('href').slice(3)))).filter((s) => !ONLY || ONLY.test(s));
await g.close();

function measure() {
  const fails = [];
  const vw = window.innerWidth, vh = window.innerHeight;
  const raw = !!document.querySelector('[data-shl-raw]');
  const doc = document.scrollingElement;
  if (!raw && doc.scrollHeight > vh + 2) fails.push(`page scrolls: ${doc.scrollHeight} > ${vh}`);
  if (doc.scrollWidth > vw + 2) fails.push(`page overflows sideways: ${doc.scrollWidth} > ${vw}`);
  // A poster at its export size: nothing may run past the frame drawn about 2% inside its edge.
  const rawBox = document.querySelector('[data-shl-raw]')?.getBoundingClientRect();
  for (const el of document.querySelectorAll('body *')) {
    if (rawBox && el.children.length === 0 && el.textContent.trim()) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      if (r.width && (r.right > rawBox.right - 18 || r.left < rawBox.left + 18)) fails.push(`past the poster's edge: "${el.textContent.trim().slice(0, 40)}"`);
      // Nothing over the art (it ends at data-art-end) or into the frame's bottom brackets (94.5%).
      const artEnd = Number(document.querySelector('[data-shl-raw]').dataset.artEnd || 0) * rawBox.height;
      if (r.height && (r.top < rawBox.top + artEnd + 0.01 * rawBox.height || r.bottom > rawBox.top + 0.945 * rawBox.height)) fails.push(`over the art or the frame: "${el.textContent.trim().slice(0, 40)}"`);
    }
    if (rawBox && el.tagName === 'svg') {
      const r = el.getBoundingClientRect();
      if (r.bottom > rawBox.top + 0.945 * rawBox.height) fails.push('QR into the frame');
    }
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (el.children.length === 0 && el.textContent.trim() && cs.overflow === 'hidden' && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
      fails.push(`text cut: "${el.textContent.trim().slice(0, 40)}"`);
    }
  }
  return fails;
}

let bad = 0;
for (const s of states) {
  const poster = /^(card|board)-/.test(s);
  const sizes = [[390, 844, 2], [360, 740, 2]];
  for (const [w, h, dsf] of sizes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf });
    const p = await ctx.newPage();
    await p.goto(`${BASE}share-looks?s=${s}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(s === 'flow-live' ? 6000 : 400);
    const fails = await p.evaluate(measure);
    await p.screenshot({ path: path.join(OUT, `${s}-${w}x${h}.png`) });
    if (fails.length) { bad++; console.log(`FAIL ${s} ${w}x${h}: ${fails.join(' | ')}`); } else console.log(`ok   ${s} ${w}x${h}`);
    await ctx.close();
  }
  if (poster) {
    const fmt = s.endsWith('-post') ? [1080, 1350] : [1080, 1920];
    const ctx = await browser.newContext({ viewport: { width: fmt[0], height: fmt[1] }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    await p.goto(`${BASE}share-looks?s=${s}&raw=1`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const fails = await p.evaluate(measure);
    await p.screenshot({ path: path.join(OUT, `${s}-1080.png`) });
    if (fails.length) { bad++; console.log(`FAIL ${s} 1080: ${fails.join(' | ')}`); } else console.log(`ok   ${s} 1080`);
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(`${states.length} states, ${bad} failing`);
process.exit(bad ? 1 : 0);
