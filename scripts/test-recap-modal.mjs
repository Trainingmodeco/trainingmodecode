#!/usr/bin/env node
// test-recap-modal: the round recap's "+N more" line on the session summary is
// a button that opens every round in a centered card (owner, 2026-12-09).
//
//   npm run -s build:web      (for the behaviour part)
//   npm run -s test:recap-modal [--dist dist]
//
// Part 1 reads the source: the button and the card are wired as approved
// (dialog role, portal over the tab bar, zoom from the button, reduced-motion
// fade, Escape / Back / scrim / X). Part 2 serves dist/, plays a Fight Focus
// session out on the page's clock in headless Chrome and checks the real
// thing: at 360x640 (two rounds listed, one hidden) the button is there and
// opens the card centered with the page still, the card zooms, and X, the
// scrim, Escape and Back each close it with focus back on the button; under
// reduced motion it only fades; at 394x716 (every round listed) there is no
// button. Without dist/ or a browser part 2 is skipped, except under CI.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const CI = !!process.env.CI;

let pass = 0; let fail = 0;
const ok = (cond, name, info = '') => {
  if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${info ? `  (${info})` : ''}`); }
};

// ── part 1: source ──────────────────────────────────────────────────────────
console.log('source');
const modal = fs.readFileSync(path.join(REPO, 'components/training-mode/shared/RecapAllModal.jsx'), 'utf8');
const summary = fs.readFileSync(path.join(REPO, 'components/training-mode/SessionSummary.jsx'), 'utf8');
ok(/import RecapAllModal from '\.\/shared\/RecapAllModal'/.test(summary), 'SessionSummary uses RecapAllModal');
ok(/<RecapAllModal items=\{displayRounds\} hidden=\{displayRounds\.length - recapMax\}/.test(summary), 'the button counts the rounds the card hides');
ok(!/more round\{[^}]*\} completed\s*<\/div>/.test(summary), 'the old plain "+N more" line is gone');
ok(/if \(!\(hidden > 0\)\) return null;/.test(modal), 'no button when nothing is hidden');
ok(/role="dialog" aria-modal="true" aria-labelledby=/.test(modal), 'dialog role, aria-modal and a label');
ok(/aria-label=\{`Show all \$\{plural\(total\)\}`\}/.test(modal), 'button aria-label "Show all N rounds"');
ok(/▾ SEE ALL/.test(modal), 'button cue text ▾ SEE ALL');
ok(/\.rcm-more \{[^}]*min-height: 36px/.test(modal), 'button at least 36px tall');
ok(/\.rcm-x \{[^}]*width: 44px; height: 44px/.test(modal), 'close button 44x44');
ok(/<OverlayPortal>/.test(modal) && /zIndex: OVERLAY_Z/.test(modal), 'portalled over the tab bar at OVERLAY_Z');
ok(/transform: scale\(0\.08\)/.test(modal) && /transform 0\.32s cubic-bezier\(\.2,\.9,\.25,1\)/.test(modal), 'zoom 0.08 -> 1 in 0.32s on the approved curve');
ok(/transformOrigin = /.test(modal), 'transform origin set at the button');
ok(/@media \(prefers-reduced-motion: reduce\) \{[^}]*\.rcm-card \{ transform: none !important; transition: opacity 0\.1s/.test(modal), 'reduced motion: no zoom, a 0.1s fade');
ok(/max\(240px, 50dvh\)/.test(modal) && /padding: 0 24px/.test(modal) && /align-items: center; justify-content: center/.test(modal), 'centered, about half the screen, 24px margins');
ok(/overscroll-behavior: contain/.test(modal) && /rcm-fade/.test(modal), 'list scrolls inside with a bottom fade');
ok(/e\.key === 'Escape'/.test(modal), 'Escape closes');
ok(/history\.pushState/.test(modal) && /'popstate'/.test(modal) && /history\.back\(\)/.test(modal), 'Back closes; other closes take the history entry off');
ok(/onClick=\{\(\) => close\(\)\}\/>/.test(modal), 'scrim tap closes');
ok(/btnRef\.current\?\.focus/.test(modal) && /closeRef\.current\?\.focus/.test(modal), 'focus into the card and back to the button');

// ── part 2: the built app ───────────────────────────────────────────────────
let chromium = null;
try { ({ chromium } = await import('playwright-core')); } catch { /* none */ }
const exe = process.env.CHROME_PATH || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
const haveDist = fs.existsSync(path.join(DIST, 'index.html'));
// The browser as smoke-web finds it: CHROME_PATH (or the sandbox's Chromium),
// else installed Chrome.
const ARGS = ['--autoplay-policy=no-user-gesture-required'];
let browser = null;
if (haveDist && chromium) {
  try { browser = await chromium.launch({ headless: true, args: ARGS, ...(exe ? { executablePath: exe } : { channel: 'chrome' }) }); } catch {
    const guess = !exe && ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((g) => fs.existsSync(g));
    if (guess) browser = await chromium.launch({ headless: true, args: ARGS, executablePath: guess }).catch(() => null);
  }
}
if (!browser) {
  const why = !haveDist ? `${DIST}/index.html missing (npm run -s build:web)` : 'no browser';
  if (CI) { console.log(`FAIL behaviour: ${why}`); process.exit(1); }
  console.log(`behaviour: skipped, ${why}`);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, u);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const SHOTS = opt('shots', null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

function seed() {
  if (localStorage.getItem('__recap_seeded')) return;
  localStorage.clear();
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'RECAP', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'high', callStyle: 'names', discipline: 'Boxing', weightUnit: 'LBS', heightUnit: 'FT/IN' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  localStorage.setItem('tm_tapfx_off', '1');
  // The simplified app (on for everyone): its first-visit tips already seen.
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fight_hub', 'rounds']));
  localStorage.setItem('__recap_seeded', '1');
}

// Fight Focus played out to its summary.
async function endScreen([w, h], { reduced = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(seed);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
  await page.clock.install();
  const wait = (ms) => page.waitForTimeout(ms);
  const tap = async (loc) => { await loc.click({ timeout: 5000 }); await wait(1200); };
  await page.goto(BASE, { waitUntil: 'networkidle' }); await wait(1800);
  await page.mouse.click(w / 2, 120); await wait(1600);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await wait(300);
  await page.locator('button[aria-label="FIGHT MODE"]').first().evaluate((el) => el.click()); await wait(1800);
  // Fight Focus is FIGHT ROUNDS with the coach and a round focus on (the simplified Fight hub).
  await tap(page.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first());
  await tap(page.getByRole('radiogroup', { name: 'Coach' }).getByRole('radio', { name: /^COACH ON$/ }));
  await tap(page.getByRole('radiogroup', { name: 'What the coach does' }).getByRole('radio', { name: /^Sets a focus each round$/ }));
  // Three rounds, as the classic Fight Focus setup opened on (FIGHT ROUNDS opens on the last rounds
  // used): down to the minimum of 1, then up two.
  for (let i = 0; i < 12; i += 1) { await page.getByRole('button', { name: 'Decrease rounds' }).click(); await wait(60); }
  for (let i = 0; i < 2; i += 1) { await page.getByRole('button', { name: 'Increase rounds' }).click(); await wait(60); }
  await tap(page.getByRole('button', { name: /START SESSION/ }).first());
  await page.getByRole('button', { name: /SKIP/ }).first().click({ timeout: 4000 }).catch(() => {}); await wait(1500);
  await page.clock.runFor(60 * 60 * 1000); await wait(2500);
  return { ctx, page, errors, wait };
}

const state = (page) => page.evaluate(() => {
  const d = document.querySelector('[data-ui="recap-modal"] [role="dialog"]');
  const b = document.querySelector('[data-ui="recap-see-all"]');
  const r = d && d.getBoundingClientRect();
  const sc = [...document.querySelectorAll('body *')].filter((el) => el.scrollTop > 0).length;
  return {
    open: !!d, phase: document.querySelector('[data-ui="recap-modal"]')?.getAttribute('data-phase') || null,
    rect: r && { l: r.left, t: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 },
    rows: d ? d.querySelectorAll('[data-ui="recap-modal-list"] > *').length : 0,
    label: d ? document.getElementById(d.getAttribute('aria-labelledby'))?.textContent : null,
    focusIn: !!(d && d.contains(document.activeElement)), focusBtn: !!b && document.activeElement === b,
    transform: d ? getComputedStyle(d).transform : null, opacity: d ? Number(getComputedStyle(d).opacity) : null,
    transition: d ? getComputedStyle(d).transitionDuration : null,
    hist: !!(history.state && history.state.tmRecapModal),
    vw: innerWidth, vh: innerHeight,
    pageOver: (document.scrollingElement || document.documentElement).scrollHeight - innerHeight,
    scrollY: window.scrollY, scrolledBoxes: sc,
    btn: b && { h: b.getBoundingClientRect().height, label: b.getAttribute('aria-label'), text: b.innerText.replace(/\s+/g, ' ') },
  };
});

const results = await Promise.all([
  // ── 360x640: two listed, the third behind the button ─────────────────────
  (async () => {
    const out = []; const t = (c, n, i) => out.push([c, `360x640: ${n}`, i]);
    const { ctx, page, errors, wait } = await endScreen([360, 640]);
    const btn = page.locator('[data-ui="recap-see-all"]');
    let s = await state(page);
    t(!!s.btn, 'the SEE ALL button shows when rounds are hidden', JSON.stringify(s.btn));
    if (!s.btn) { await ctx.close(); return out; }
    t(s.btn.h >= 36, 'button at least 36px tall', s.btn.h);
    t(/^Show all \d+ rounds?$/.test(s.btn.label), 'button aria-label', s.btn.label);
    // On the fight end screens the button sits beside the rows (side): "+N more rounds" over "▾ SEE ALL".
    t(/\+\d+ more rounds?/.test(s.btn.text) && /SEE ALL/.test(s.btn.text), 'button text', s.btn.text);
    const before = s;
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'closed-360x640.png') });
    // open, mid-zoom, open
    await btn.click(); await wait(90);
    const mid = await state(page);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'mid-360x640.png') });
    const midScale = mid.transform && mid.transform !== 'none' ? Number(mid.transform.match(/matrix\(([^,]+)/)?.[1]) : 1;
    t(mid.open && midScale < 0.98, 'the card zooms in (scale < 1 part way)', mid.transform);
    await wait(450);
    s = await state(page);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'open-360x640.png') });
    t(s.open && s.phase === 'open' && s.transform === 'none' && s.opacity === 1, 'opens to full size', `${s.phase} ${s.transform} ${s.opacity}`);
    t(s.rect && Math.abs(s.rect.cx - s.vw / 2) <= 2 && Math.abs(s.rect.cy - s.vh / 2) <= 2, 'centered both ways', JSON.stringify(s.rect));
    t(s.rect && Math.abs(s.rect.l - 24) <= 1, '24px side margins', s.rect?.l);
    t(s.rect && s.rect.h <= Math.max(240, s.vh / 2) + 1 && s.rect.h >= 239, 'about half the screen tall (240px..50dvh)', s.rect?.h);
    t(s.rows === before.btn.label.match(/\d+/)[0] * 1, 'lists every round', s.rows);
    t(/^ROUND RECAP · \d+ ROUNDS?$/.test(s.label || ''), 'dialog label', s.label);
    t(s.focusIn, 'focus moves into the card');
    t(s.hist, 'opening pushed a history entry');
    await page.mouse.wheel(0, 600); await wait(200);
    await page.touchscreen.tap(180, 20).catch(() => {}); // a tap on the scrim closes; reopen after
    const afterWheel = await state(page);
    t(afterWheel.pageOver <= 2 && afterWheel.scrollY === 0 && afterWheel.scrolledBoxes === 0, 'the page behind does not scroll', JSON.stringify({ o: afterWheel.pageOver, y: afterWheel.scrollY, b: afterWheel.scrolledBoxes }));
    await wait(450);
    s = await state(page);
    t(!s.open && s.focusBtn && !s.hist, 'scrim tap closes, focus back on the button, entry removed', JSON.stringify({ o: s.open, f: s.focusBtn, h: s.hist }));
    // X
    await btn.click(); await wait(450);
    await page.getByRole('button', { name: 'Close round list' }).click(); await wait(120);
    const closing = await state(page);
    t(closing.open && closing.phase === 'exit', 'X zooms it back (exit phase)', closing.phase);
    await wait(400);
    s = await state(page);
    t(!s.open && s.focusBtn && !s.hist, 'X closes, focus back on the button, entry removed');
    // Escape
    await btn.click(); await wait(450);
    await page.keyboard.press('Escape'); await wait(450);
    s = await state(page);
    t(!s.open && s.focusBtn && !s.hist, 'Escape closes');
    // Back
    await btn.click(); await wait(450);
    await page.goBack(); await wait(500);
    s = await state(page);
    t(!s.open && !!s.btn, 'Back closes and stays on the summary', JSON.stringify({ o: s.open, b: !!s.btn }));
    // no history left behind: Back now has nothing of ours to close
    t(!s.hist, 'no recap history entry left');
    s = await state(page);
    t(s.pageOver <= 2, 'still no scroll after all that', s.pageOver);
    t(!errors.length, 'no page errors', errors[0]);
    await ctx.close();
    return out;
  })(),
  // ── reduced motion: a plain fade ─────────────────────────────────────────
  (async () => {
    const out = []; const t = (c, n, i) => out.push([c, `reduced motion: ${n}`, i]);
    const { ctx, page, errors, wait } = await endScreen([360, 640], { reduced: true });
    const btn = page.locator('[data-ui="recap-see-all"]');
    if (!(await btn.count())) { t(false, 'button present'); await ctx.close(); return out; }
    await btn.click(); await wait(40);
    let s = await state(page);
    t(s.open && s.transform === 'none', 'no zoom at any point', s.transform);
    t(s.transition && s.transition.split(',').every((d) => parseFloat(d) <= 0.1), 'fade of 0.1s at most', s.transition);
    await wait(200);
    s = await state(page);
    t(s.opacity === 1, 'fully shown after the fade', s.opacity);
    await page.keyboard.press('Escape'); await wait(200);
    s = await state(page);
    t(!s.open && s.focusBtn, 'closes within 0.2s');
    t(!errors.length, 'no page errors', errors[0]);
    await ctx.close();
    return out;
  })(),
  // ── 394x716: every round listed, so no button ────────────────────────────
  (async () => {
    const out = []; const t = (c, n, i) => out.push([c, `394x716: ${n}`, i]);
    const { ctx, page, errors } = await endScreen([394, 716]);
    const s = await state(page);
    const onSummary = await page.getByText('ROUND RECAP').count();
    t(onSummary > 0, 'reached the summary');
    t(!s.btn, 'no SEE ALL button when every round shows');
    t(s.pageOver <= 2, 'no scroll', s.pageOver);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'closed-394x716.png') });
    t(!errors.length, 'no page errors', errors[0]);
    await ctx.close();
    return out;
  })(),
]);
await browser.close(); server.close();
console.log('behaviour');
for (const r of results.flat()) ok(...r);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
