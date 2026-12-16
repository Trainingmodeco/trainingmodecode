#!/usr/bin/env node
// Coach looks preview: every state of the hidden /coach-looks page (the Fight
// Rounds coach box drawn three ways), served from the built dist/ and
// photographed at 390x844, 360x740 and 360x640, device scale 2. The page is
// locked as the live screen is (no scrolling), so each state must fit its
// phone: it fails when START (or anything else) runs under the tab bar, when
// the column is taller than the screen, when the page scrolls sideways, when a
// box clips its text, when a state's own words are missing, or when a new
// control is under 48px tall. It also taps COACH in each look and checks the
// box changes in place (the choice shows with the coach on, not with it off).
//
//   npm run -s build:web
//   node scripts/coach-looks-preview.mjs <out-dir> [--dist dist] [--only <regex>] [--looks a,b,...]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const OUT = argv.find((a, i) => !a.startsWith('--') && !['--dist', '--only', '--looks'].includes(argv[i - 1]));
if (!OUT) { console.error('usage: node scripts/coach-looks-preview.mjs <out-dir> [--dist dist] [--only regex]'); process.exit(2); }
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const ONLY = opt('only', null) ? new RegExp(opt('only')) : null;
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error(`${DIST}/index.html missing: run npm run -s build:web first`); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

const SIZES = [[390, 844], [360, 740], [360, 640]];
const LOOKS = (opt('looks', 'a,b,c,d,e,f,g')).split(',');
const COMBOS = /Calls the combos/;
const FOCUS = /Sets a focus each round/;
const EXPECT = {
  off: { has: [/FIGHT ROUNDS/, /COACH/, /Just the timer/, /TOTAL/, /START TIMER/], not: [COMBOS, FOCUS, /YOU'LL HEAR|Jab Cross Hook/] },
  combos: { has: [/combo calls/, COMBOS, FOCUS, /Jab Cross Hook/, /Jab Cross Uppercut/, /NORMAL/, /NAMES · COMBO · 3\.5S/, /START COMBOS/], not: [/Just the timer/, /TOTAL\b/] },
  focus: { has: [/focus each round/, COMBOS, FOCUS, /Round 1\. Jab to Body\. Bend the knees, not the waist\./, /NORMAL/, /START SESSION/], not: [/NAMES · COMBO/, /Jab Cross Uppercut/] },
};
// Where a look shows less or more by design: D's bubble shows one of its two
// lines at a time (the first, with motion reduced as the shots are taken);
// E shows each answer's line in its own card; F names the choices COMBOS /
// FOCUS on its buttons and says the plain words on the line under them.
const drop = (list, ...res) => list.filter((r) => !res.some((x) => String(x) === String(r)));
const expectFor = (look, state) => {
  const e = EXPECT[state];
  if (look === 'd' && state === 'combos') return { ...e, has: drop(e.has, /Jab Cross Uppercut/) };
  if (look === 'e' && state === 'focus') return { ...e, not: drop(e.not, /Jab Cross Uppercut/) };
  if (look === 'f' && state === 'combos') return { ...e, has: drop(e.has, FOCUS) };
  if (look === 'f' && state === 'focus') return { ...e, has: drop(e.has, COMBOS) };
  return e;
};

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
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

// Runs in the page.
function measure() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const fails = [];
  const name = (el) => `${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  const shown = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  if (document.documentElement.scrollWidth > vw + 1) fails.push(`the page scrolls sideways (${document.documentElement.scrollWidth} > ${vw})`);
  const nav = document.querySelector('[data-guide="nav-tabs"]');
  const navTop = nav ? nav.getBoundingClientRect().top : vh;
  const col = document.querySelector('.cl-col');
  const scroller = document.querySelector('[data-cl-scroller]');
  if (!col) fails.push('no setup column on screen');
  if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) fails.push(`the locked page is taller than the screen by ${scroller.scrollHeight - scroller.clientHeight}px`);
  const start = [...document.querySelectorAll('.cl-start button')][0];
  let startGap = null;
  if (!start) fails.push('no START button');
  else { const r = start.getBoundingClientRect(); startGap = Math.round(navTop - r.bottom); if (r.bottom > navTop + 1) fails.push(`START under the tab bar (ends ${Math.round(r.bottom)}, bar at ${Math.round(navTop)})`); }
  for (const el of col ? col.querySelectorAll('*') : []) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    const clipped = (() => { for (let e = el.parentElement; e && e !== col; e = e.parentElement) { const c = getComputedStyle(e); if (c.overflowX !== 'visible' || c.overflowY !== 'visible') return true; } return false; })();
    if ((r.right > vw + 1 || r.left < -1) && !clipped) { if (!el.closest('.cl-chips')) fails.push(`past the viewport: ${name(el)} ${el.className || ''} (${Math.round(r.left)}..${Math.round(r.right)})`); }
    if (r.bottom > navTop + 1 && r.top < vh && (el.tagName === 'BUTTON' || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) fails.push(`under the tab bar: ${name(el)}`);
    const cs = getComputedStyle(el);
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (ownText && (cs.overflowX !== 'visible') && el.scrollWidth > el.clientWidth + 1 && !el.closest('.cl-chips')) fails.push(`text cut sideways: ${name(el)}`);
  }
  // The new controls (the coach box's COACH and choice buttons, data-new) are 48px touch targets.
  for (const b of document.querySelectorAll('[data-new]')) {
    if (!shown(b)) continue;
    const h = b.getBoundingClientRect().height;
    if (h < 47.5) fails.push(`touch target ${Math.round(h)}px tall: ${name(b)}`);
  }
  // The "you'll hear" line is one line on a big phone and at most two lines anywhere.
  const hear = document.querySelector('[data-hear]');
  let hearLines = 0;
  if (hear) { const lh = parseFloat(getComputedStyle(hear).lineHeight) || 16; hearLines = Math.round(hear.getBoundingClientRect().height / lh); }
  return { fails: [...new Set(fails)], startGap, hearLines, text: document.body.innerText };
}

let failures = 0;
const rows = [];
for (const look of LOOKS) {
  for (const state of ['off', 'combos', 'focus']) {
    const s = `${look}-${state}`;
    if (ONLY && !ONLY.test(s)) continue;
    for (const [w, h] of SIZES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => {
        try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch { /* read-only */ }
        if (localStorage.getItem('__cl')) return;
        localStorage.clear();
        localStorage.setItem('trainingModeOnboardingComplete', 'true');
        localStorage.setItem('trainingModeTourComplete', 'true');
        localStorage.setItem('__cl', '1');
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
      const file = path.join(OUT, `${s}-${w}x${h}.png`);
      let res = { fails: [] };
      try {
        await page.goto(`${BASE}coach-looks?s=${s}`, { waitUntil: 'networkidle', timeout: 120000 });
        await page.evaluate(() => document.fonts?.ready);
        await page.waitForTimeout(900);
        res = await page.evaluate(measure);
        for (const re of expectFor(look, state).has) if (!re.test(res.text)) res.fails.push(`expected ${re} on screen`);
        for (const re of expectFor(look, state).not) if (re.test(res.text)) res.fails.push(`expected no ${re} on screen`);
        await page.screenshot({ path: file });
        // Tap COACH: the box changes in place (the choice appears or goes).
        if (w === 390 && state !== 'focus') {
          const before = await page.evaluate(() => document.querySelector('[data-coach-box]')?.getBoundingClientRect().top);
          if (await page.$('[data-coach-box] [role="switch"]')) await page.click('[data-coach-box] [role="switch"]');
          else await page.click(`[data-coach-box] [role="radio"][aria-checked="false"] >> text=${state === 'off' ? 'COACH ON' : 'COACH OFF'}`);
          await page.waitForTimeout(400);
          const t = await page.evaluate(() => document.body.innerText);
          const after = await page.evaluate(() => document.querySelector('[data-coach-box]')?.getBoundingClientRect().top);
          const shows = /Jab Cross Hook|Jab to Body/.test(t);
          if (state === 'off' ? !shows : shows) res.fails.push(`tapping COACH did not ${state === 'off' ? 'show' : 'hide'} the choice`);
          if (before !== after) res.fails.push('the coach box moved when COACH was tapped');
        }
      } catch (e) {
        res.fails.push(`could not open: ${e.message.split('\n')[0]}`);
      }
      if (errors.length) res.fails.push(`page errors: ${errors.join(' | ')}`);
      const ok = !res.fails.length;
      if (!ok) failures++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${s} @${w}x${h}  START ${res.startGap ?? '?'}px above the bar${res.hearLines ? `, you'll-hear ${res.hearLines} line(s)` : ''}  → ${file}`);
      for (const f of res.fails) console.log(`       ✗ ${f}`);
      rows.push({ s, size: `${w}x${h}`, startGap: res.startGap, hearLines: res.hearLines, fails: res.fails });
      await ctx.close();
    }
  }
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(rows, null, 2));
await browser.close();
server.close();
console.log(failures ? `\n${failures} state(s) failed` : '\nall states fit');
process.exit(failures ? 1 : 0);
