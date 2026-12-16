// Suggestion looks preview: every state of the hidden /suggest-looks page (the after-workout
// suggestion concept, docs/retention/SUGGESTION-CONCEPT.md, sample data), served from dist/ and
// photographed at 394 x 716, 360 x 640 and 390 x 844 (device scale 2). Fails when a state scrolls
// or overflows sideways, when anything drawn runs off the screen, when a text box clips its text,
// or when a button is under 44 px in either direction.
//
//   npm run -s build:web
//   node scripts/suggest-looks-preview.mjs <out-dir> [--dist dist] [--only <regex>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const OUT = argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
if (!OUT) { console.error('usage: node scripts/suggest-looks-preview.mjs <out-dir> [--dist dist] [--only regex]'); process.exit(2); }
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

const g = await browser.newPage({ viewport: { width: 390, height: 844 } });
await g.goto(`${BASE}suggest-looks`, { waitUntil: 'networkidle' });
await g.evaluate(() => document.fonts.ready);
await g.screenshot({ path: path.join(OUT, 'gallery-390x844.png'), fullPage: true });
const states = (await g.$$eval('a[href^="?s="]', (as) => as.map((a) => a.getAttribute('href').slice(3)))).filter((s) => !ONLY || ONLY.test(s));
await g.close();

function measure() {
  const fails = [];
  const vw = window.innerWidth, vh = window.innerHeight;
  const doc = document.scrollingElement;
  if (doc.scrollHeight > vh + 1) fails.push(`page scrolls: ${doc.scrollHeight} > ${vh}`);
  if (doc.scrollWidth > vw + 1) fails.push(`page overflows sideways: ${doc.scrollWidth} > ${vw}`);
  const dialog = document.querySelector('[role="dialog"]');
  if (dialog) {
    const r = dialog.getBoundingClientRect();
    if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) fails.push(`card off screen: ${Math.round(r.top)}..${Math.round(r.bottom)} of ${vh}`);
    for (const el of dialog.querySelectorAll('*')) {
      const b = el.getBoundingClientRect();
      if (b.width && (b.bottom > vh + 1 || b.right > vw + 1)) { fails.push(`off screen: <${el.tagName.toLowerCase()}> "${(el.textContent || '').trim().slice(0, 30)}"`); break; }
    }
    for (const btn of dialog.querySelectorAll('button')) {
      const b = btn.getBoundingClientRect();
      if (b.height < 44 || b.width < 44) fails.push(`tap target ${Math.round(b.width)}x${Math.round(b.height)}: "${btn.textContent.trim().slice(0, 30) || btn.getAttribute('aria-label')}"`);
    }
    for (const el of dialog.querySelectorAll('span,div')) {
      if (el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden') fails.push(`text cut: "${el.textContent.trim().slice(0, 30)}"`);
    }
  }
  return fails;
}

let bad = 0;
for (const s of states) {
  for (const [w, h] of [[394, 716], [360, 640], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    await p.goto(`${BASE}suggest-looks?s=${s}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(700);
    const fails = await p.evaluate(measure);
    await p.screenshot({ path: path.join(OUT, `${s}-${w}x${h}.png`) });
    if (fails.length) { bad++; console.log(`FAIL ${s} ${w}x${h}: ${fails.join(' | ')}`); } else console.log(`ok   ${s} ${w}x${h}`);
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(`${states.length} states, ${bad} failing`);
process.exit(bad ? 1 : 0);
