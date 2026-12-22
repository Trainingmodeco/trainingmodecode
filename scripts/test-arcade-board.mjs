// The arcade world board (retention/ui/ArcadeBoard: the screen the end screen
// glides to after a scored session, owner 2026-12-09), in a browser against the
// built app's /score-looks states (sample data, nothing sent anywhere):
//
//   - the first time: five letter boxes filled from the profile's name (cut to
//     5, A-Z and 0-9, upper case), typing through the hidden input, OK disabled
//     under 3 with the hint, NOT NOW and the one line on what is shown;
//   - next sessions: the saved name on the row and CHANGE NAME at its right
//     (CHANGE on a 360 phone, aria-label "Change name" on both), which turns the
//     name back into the boxes; a refused rename's line under the board;
//   - REPORT A NAME: the other players' rows become buttons, one confirm, thanks;
//   - the athlete's row blinks, and does not under reduced motion;
//   - at 360 x 640, 390 x 844, 394 x 716 and 430 x 932: the screen never scrolls,
//     nothing passes the sides, the athlete's row is on screen when it parks;
//   - no page errors and no console errors (a resource the sandbox's network
//     blocks is not the app's error).
//
//   npm run -s build:web && npm run -s test:arcade-board
// Needs dist/ and Chromium (CHROME_PATH, this sandbox's, or Chrome); without
// them it says so and skips, except under CI. PHOTO_DIR=<dir> saves a photo of each.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const IN_CI = !!process.env.CI;
const { BOX_HINT, startBoxName, boxName } = await import('../components/training-mode/data/boardName.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };

const launchBrowser = async () => {
  const { chromium } = await import('playwright-core');
  const args = ['--no-sandbox'];
  const tries = [];
  if (process.env.CHROME_PATH) tries.push({ executablePath: process.env.CHROME_PATH });
  else {
    if (fs.existsSync('/opt/pw-browsers/chromium')) tries.push({ executablePath: '/opt/pw-browsers/chromium' });
    tries.push({ channel: 'chrome' });
    for (const g of ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']) if (fs.existsSync(g)) tries.push({ executablePath: g });
  }
  let last = null;
  for (const t of tries) { try { return await chromium.launch({ headless: true, args, ...t }); } catch (e) { last = e; } }
  throw last || new Error('no Chromium or Chrome found');
};

let browser = null;
let why = '';
if (!fs.existsSync(path.join(DIST, 'index.html'))) why = 'no dist/ build (run npm run build:web first)';
else { try { browser = await launchBrowser(); } catch (e) { why = `no browser: ${String(e.message || e).split('\n')[0]}`; } }
if (!browser) {
  if (IN_CI) check('the browser checks run (required under CI)', false, why);
  else console.log(`  skip the browser checks (${why})`);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const PHOTO = process.env.PHOTO_DIR;
if (PHOTO) fs.mkdirSync(PHOTO, { recursive: true });

// What the screen shows, read in the page.
const read = () => {
  const dlg = document.querySelector('[data-retention="arcade-board"]');
  const list = document.querySelector('[data-ab-list]');
  const row = document.querySelector('[data-sb-row="you"]');
  const r = row?.getBoundingClientRect(), lr = list?.getBoundingClientRect();
  const chg = document.querySelector('[data-ab-change]');
  const vw = window.innerWidth;
  const past = [...(dlg?.querySelectorAll('*') || [])].filter((el) => {
    const b = el.getBoundingClientRect();
    return b.width > 0 && (b.right > vw + 1 || b.left < -1) && getComputedStyle(el).opacity !== '0';
  }).map((el) => el.tagName);
  return {
    dialog: !!dlg, mode: dlg?.getAttribute('data-ab-mode'),
    scrolls: dlg ? dlg.scrollHeight > dlg.clientHeight + 1 : null,
    sideways: document.documentElement.scrollWidth > vw + 1, past,
    rowShown: !!(r && lr && r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1 && r.bottom <= window.innerHeight),
    rowAnim: row ? getComputedStyle(row).animationName : null,
    boxes: [...document.querySelectorAll('[data-ab-box]')].map((b) => b.textContent),
    okDisabled: document.querySelector('[data-ab-ok]')?.disabled ?? null,
    msg: document.querySelector('[data-ab-msg]')?.textContent || '',
    note: document.querySelector('[data-ab-note]')?.textContent || '',
    later: document.querySelector('[data-ab-later]')?.textContent || '',
    name: document.querySelector('[data-ab-name]')?.textContent || '',
    change: chg ? { label: chg.innerText.trim(), aria: chg.getAttribute('aria-label'), inRow: !!row?.contains(chg), oneLine: chg.getBoundingClientRect().height <= 30, right: Math.round(row.getBoundingClientRect().right - chg.getBoundingClientRect().right) } : null,
  };
};

async function open(state, [w, h], { reduce = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.route(/supabase\.co|googleapis|gstatic/, (route) => route.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  await page.goto(`${BASE}score-looks?s=${state}`, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('[data-retention="arcade-board"]', { timeout: 20000 });
  await page.waitForTimeout(1600); // the glide and the park
  return { ctx, page, errors };
}
const photo = async (page, name) => { if (PHOTO) await page.screenshot({ path: path.join(PHOTO, `${name}.png`) }); };

// ── the name rule, in plain JS ───────────────────────────────────────────────
check('the profile name cut to 5 boxes: "Trainee" → TRAIN', startBoxName('Trainee') === 'TRAIN');
check('…letters and numbers only, upper case: "Rafa K." → RAFAK', startBoxName('Rafa K.') === 'RAFAK');
check('…under 3 letters or numbers: empty boxes ("Al", "J.")', startBoxName('Al') === '' && startBoxName('J.') === '');

const SIZES = [[360, 640], [390, 844], [394, 716], [430, 932]];
for (const size of SIZES) {
  const tag = `${size[0]}x${size[1]}`;
  // The first time.
  let { ctx, page, errors } = await open('arcade-join', size);
  let s = await page.evaluate(read);
  await photo(page, `arcade-join-${tag}`);
  check(`${tag} first time: the board screen, join mode`, s.dialog && s.mode === 'join');
  check(`${tag} …five boxes pre-filled from the profile name (TRAIN)`, s.boxes.length === 5 && s.boxes.join('') === 'TRAIN', JSON.stringify(s.boxes));
  check(`${tag} …OK enabled, the one line on what is shown, NOT NOW`, s.okDisabled === false && s.note === 'Shown on the world board: name and level.' && s.later === 'NOT NOW', JSON.stringify(s));
  check(`${tag} …no page scroll, nothing past the sides, the row on screen`, s.scrolls === false && !s.sideways && !s.past.length && s.rowShown, JSON.stringify({ scrolls: s.scrolls, past: s.past, rowShown: s.rowShown }));
  check(`${tag} …the athlete's row blinks`, s.rowAnim === 'ab-blink', s.rowAnim);
  // Typing in the hidden input.
  const input = page.locator('[data-ab-boxes] input');
  await input.fill('ab');
  s = await page.evaluate(read);
  check(`${tag} typing "ab": two boxes, OK disabled, the hint`, s.boxes.join('') === 'AB' && s.okDisabled === true && s.msg === BOX_HINT, JSON.stringify(s));
  await input.fill('a-b!c7xyz');
  s = await page.evaluate(read);
  check(`${tag} typing "a-b!c7xyz": A-Z 0-9 only, upper case, at most 5`, s.boxes.join('') === boxName('a-b!c7xyz') && s.boxes.join('') === 'ABC7X' && s.okDisabled === false && s.msg === '', JSON.stringify(s.boxes));
  await page.locator('[data-ab-ok]').click();
  await page.waitForTimeout(700);
  s = await page.evaluate(read);
  // (The looks have no server: the end screen's slot then shows the saved row, scripts/scoreboard-preview.mjs.)
  check(`${tag} OK: joins with the boxes' name`, s.msg === "Saved. You're on the world board as ABC7X.", JSON.stringify(s));
  if (errors.length) check(`${tag} first time: no errors`, false, errors.join(' | '));
  else check(`${tag} first time: no page or console errors`, true);
  await ctx.close();

  // A profile name under 3.
  ({ ctx, page, errors } = await open('arcade-join-short', size));
  s = await page.evaluate(read);
  check(`${tag} a short profile name: empty boxes, OK disabled, "${BOX_HINT}"`, s.boxes.join('') === '' && s.okDisabled === true && s.msg === BOX_HINT, JSON.stringify(s));
  await photo(page, `arcade-join-short-${tag}`);
  check(`${tag} short name: no page or console errors`, !errors.length, errors.join(' | '));
  await ctx.close();

  // Next sessions.
  ({ ctx, page, errors } = await open('arcade-saved', size));
  s = await page.evaluate(read);
  await photo(page, `arcade-saved-${tag}`);
  const wantLabel = size[0] < 380 ? 'CHANGE' : 'CHANGE NAME';
  check(`${tag} next session: the saved name on the row and ${wantLabel} at its right, one line, aria-label "Change name"`, s.mode === 'saved' && s.name === 'TRAIN' && s.change && s.change.inRow && s.change.label === wantLabel && s.change.aria === 'Change name' && s.change.oneLine && s.change.right <= 10, JSON.stringify(s.change));
  check(`${tag} …no page scroll, nothing past the sides, the row on screen, blinking`, s.scrolls === false && !s.sideways && !s.past.length && s.rowShown && s.rowAnim === 'ab-blink', JSON.stringify({ scrolls: s.scrolls, past: s.past, rowShown: s.rowShown, anim: s.rowAnim }));
  await page.locator('[data-ab-change]').click();
  await page.waitForTimeout(200);
  s = await page.evaluate(read);
  check(`${tag} CHANGE NAME: the name back in the blinking boxes, with OK`, s.mode === 'edit' && s.boxes.join('') === 'TRAIN' && s.okDisabled === false && s.rowAnim === 'ab-blink', JSON.stringify(s));
  await page.locator('[data-ab-boxes] input').fill('NEWNM');
  await page.locator('[data-ab-ok]').click();
  await page.waitForTimeout(600);
  s = await page.evaluate(read);
  check(`${tag} …a refused rename: its line under the board, still editing`, s.mode === 'edit' && s.msg === 'You can change your name again on Monday, Dec 14.', JSON.stringify(s));
  // REPORT A NAME: choose a row, confirm, thanked; CONTINUE is back.
  await page.getByRole('button', { name: 'CANCEL' }).click();
  await page.waitForTimeout(150);
  await page.locator('[data-ab-report]').click();
  await page.waitForTimeout(250);
  const rep = () => page.evaluate(() => ({ rows: document.querySelectorAll('[data-sb-row="player"]').length, buttons: [...document.querySelectorAll('[data-sb-report]')].map((b) => b.dataset.sbReport), send: !!document.querySelector('[data-ab-report-send]'), reported: [...document.querySelectorAll('[data-sb-row="player"] .sb-score')].filter((e) => e.textContent === 'REPORTED').length }));
  s = await page.evaluate(read);
  let p = await rep();
  await photo(page, `report-pick-${tag}`);
  check(`${tag} REPORT A NAME: every other player's row is a button, no CPU row, not mine; nothing to send yet`, s.mode === 'report' && p.rows > 0 && p.buttons.length === p.rows && !p.send && s.msg === 'Tap the name to report.', JSON.stringify({ s, p }));
  check(`${tag} …no page scroll, nothing past the sides`, s.scrolls === false && !s.sideways && !s.past.length, JSON.stringify(s.past));
  const target = p.buttons[0];
  await page.locator('[data-sb-report]').first().click();
  await page.waitForTimeout(150);
  s = await page.evaluate(read);
  await photo(page, `report-ask-${tag}`);
  check(`${tag} …a tap asks once, with the name`, s.msg.includes(target) && (await rep()).send, s.msg);
  await page.locator('[data-ab-report-send]').click();
  await page.waitForTimeout(600);
  s = await page.evaluate(read);
  await photo(page, `report-done-${tag}`);
  check(`${tag} …sent: thanked, back on the board with CHANGE NAME`, s.mode === 'saved' && /^Reported\./.test(s.msg) && !!s.change && s.scrolls === false, JSON.stringify(s));
  await page.locator('[data-ab-report]').click();
  await page.waitForTimeout(150);
  p = await rep();
  check(`${tag} …that name reads REPORTED and is no button`, p.reported === 1 && !p.buttons.includes(target), JSON.stringify(p));
  check(`${tag} next session: no page or console errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}

// Reduced motion: no blink, a static highlight; no glide.
for (const state of ['arcade-join', 'arcade-saved']) {
  const { ctx, page, errors } = await open(state, [394, 716], { reduce: true });
  const s = await page.evaluate(read);
  const glide = await page.evaluate(() => getComputedStyle(document.querySelector('[data-ab-list]')).animationName);
  const lit = await page.evaluate(() => { const r = document.querySelector('[data-sb-row="you"]'); const cs = getComputedStyle(r); return cs.borderTopColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'rgba(0, 0, 0, 0)'; });
  check(`reduced motion, ${state}: the row does not blink (a static gold highlight), no glide`, s.rowAnim === 'none' && glide === 'none' && lit && s.rowShown, JSON.stringify({ anim: s.rowAnim, glide, lit }));
  check(`reduced motion, ${state}: no page or console errors`, !errors.length, errors.join(' | '));
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
