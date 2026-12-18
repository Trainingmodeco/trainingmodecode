#!/usr/bin/env node
// suggest-live-check: the WIRED after-workout card (data/suggestCard,
// shared/SuggestSheet), driven through the real app on dist/ with a fake clock.
// A real Just Train TABATA (8 × 0:20) is run to its last bell, then:
//   - card off for everyone (no owner preview): no card on the end screen;
//   - owner preview, the session stopped after round 1: the near-miss panel, no card;
//   - owner preview, finished: the card opens after the XP count-up, over the
//     locked end screen (nothing under it moves, no scroll) at 394x716, 360x640
//     and 390x844, and each pick's START opens its real workout:
//       CARDIO CIRCUIT → Cardio Mode ROUNDS 40/20 running; logging that run opens
//         the card on Cardio Mode's summary (COOL-DOWN, STRETCH);
//       STRETCH (stand-in) → the 90-second mobility block, then Home;
//       ABS → a Quick Mission CORE running; COOL-DOWN (stand-in) → Cardio Mode's jog running;
//       NOT NOW closes it and leaves the end screen as it was.
//
//   npm run -s build:web && node scripts/suggest-live-check.mjs [--shots <dir>] [--only <regex>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const SHOTS = opt('shots', null);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('dist/index.html missing: npm run -s build:web'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const BASE = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });

const seed = () => {
  const owner = location.search.includes('__owner');
  if (location.search.includes('__reset')) { try { localStorage.clear(); sessionStorage.clear(); } catch {} history.replaceState(null, '', location.pathname); }
  if (localStorage.getItem('__smoke')) return;
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'CHECK', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'normal', callStyle: 'names', discipline: 'Boxing' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  localStorage.setItem('tm_tapfx_off', '1');
  localStorage.setItem('tm_boot_glitch_off', '1');
  if (owner) {
    localStorage.setItem('tm_owner_preview', '1');
    localStorage.setItem('tm_concepts_v1', JSON.stringify(Object.fromEntries(['shoto', 'ultra-ego', 'flow-state', 'one-hundred', 'warrior-queen', 'night-vigilante'].map((id) => [id, { popupSeen: true }]))));
  }
  localStorage.setItem('__smoke', '1');
};

let pass = 0, fail = 0;
const results = [];
const ONLY = opt('only', null) ? new RegExp(opt('only')) : null;
const check = async (name, fn) => {
  if (ONLY && !ONLY.test(name)) return;
  try { const note = await fn(); pass++; results.push(`  ok   ${name}${note ? `  (${note})` : ''}`); }
  catch (e) { fail++; results.push(`  FAIL ${name}  ${String(e.message).slice(0, 300)}`); }
  console.log(results.at(-1));
};

// One phone: boot, Fight Rounds, TABATA, coach off, START TIMER; the fake clock
// runs the 8 rounds to the end screen (or `stopAfter` ms, then END SESSION).
async function finishTabata({ owner = true, stopAfter = null, size = [390, 844] } = {}) {
  const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, isMobile: true, hasTouch: true, permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -74, accuracy: 8 } });
  await c.addInitScript(seed);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
  await p.clock.install();
  await p.goto(BASE + '?__reset=1' + (owner ? '&__owner=1' : ''), { waitUntil: 'networkidle' });
  await p.clock.runFor(4000); await p.waitForTimeout(500);
  await p.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
  const fightBtn = p.locator('button[aria-label="FIGHT MODE"]');
  const b = await fightBtn.boundingBox();
  await fightBtn.click({ position: { x: Math.max(8, b.width - 24), y: Math.min(120, b.height / 2) }, timeout: 5000 });
  await p.clock.runFor(1500); await p.waitForTimeout(300);
  await p.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first().click({ timeout: 4000 });
  await p.clock.runFor(1500); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /^TABATA/ }).click({ timeout: 4000 });
  await p.getByRole('radiogroup', { name: 'Coach' }).getByRole('radio', { name: /^COACH OFF$/ }).click({ timeout: 4000 });
  await p.getByRole('button', { name: /START TIMER/ }).click({ timeout: 4000 });
  await p.clock.runFor(1500); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /SKIP/ }).first().click({ timeout: 1500 }).catch(() => {});
  if (stopAfter) {
    await p.clock.runFor(stopAfter); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^End session$/ }).first().dispatchEvent('click', {}, { timeout: 4000 }); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^END SESSION$/ }).first().dispatchEvent('click', {}, { timeout: 4000 });
  }
  for (let i = 0; i < 400; i++) {
    await p.clock.runFor(1000);
    if (i % 10 === 0 && /YOUR PROGRESS/.test(await p.evaluate(() => document.body.innerText))) break;
  }
  await p.waitForTimeout(300);
  if (!/YOUR PROGRESS/.test(await p.evaluate(() => document.body.innerText))) throw new Error('no end screen');
  return { c, p, errors };
}
const sheetOpen = async (p) => (await p.locator('[data-suggest="sheet"]').count()) > 0;
const runClock = async (p, ms) => { for (let t = 0; t < ms; t += 500) await p.clock.runFor(500); await p.waitForTimeout(200); };
const picks = (p) => p.evaluate(() => [...document.querySelectorAll('[data-suggest-start]')].map((e) => e.getAttribute('data-suggest-start')));
// Where the end screen's own pieces sit (the XP card, the buttons), and what scrolls.
const layout = (p) => p.evaluate(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
  const btns = [...document.querySelectorAll('button')].filter((b) => !b.closest('[data-suggest="overlay"]') && /DONE|HOME|AGAIN|NEW|RETRY|CONTINUE/.test(b.innerText)).map(box);
  const scrollers = [...document.querySelectorAll('body *')].filter((e) => !e.closest('[data-suggest="overlay"]')).filter((e) => { const s = getComputedStyle(e); return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2; }).length;
  return { xp: box(document.querySelector('[data-ui="mc-stats"]')), btns, page: document.scrollingElement.scrollHeight - innerHeight, scrollers };
});
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };

await check('card off for everyone: a finished session shows no card', async () => {
  const { c, p } = await finishTabata({ owner: false });
  try { await runClock(p, 4000); if (await sheetOpen(p)) throw new Error('a card without the owner preview'); await shot(p, 'off-390x844'); }
  finally { await c.close(); }
});

await check('owner preview: a session stopped after round 1 shows the near-miss panel, no card', async () => {
  const { c, p } = await finishTabata({ stopAfter: 40000 });
  try {
    await runClock(p, 4000);
    if (await sheetOpen(p)) throw new Error('a card after a stopped session');
    if (!(await p.locator('[data-retention="near-miss"]').count())) throw new Error('no near-miss panel');
  } finally { await c.close(); }
});

let firstPicks = null;
for (const [w, h] of [[394, 716], [360, 640], [390, 844]]) {
  await check(`owner preview: finished, ${w}x${h}: the card opens after the count-up, over a locked end screen`, async () => {
    const { c, p, errors } = await finishTabata({ size: [w, h] });
    try {
      const before = await layout(p);
      if (await sheetOpen(p)) {
        // The fake clock ran past the count-up already; that is fine, the sheet is an overlay.
      }
      await runClock(p, 2500);
      if (!(await sheetOpen(p))) throw new Error('no card');
      const after = await layout(p);
      if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error(`the end screen moved under the card: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
      if (after.page > 2 || after.scrollers) throw new Error(`the screen scrolls (${after.page}px, ${after.scrollers} boxes)`);
      const sh = await p.locator('[data-suggest="sheet"]').boundingBox();
      if (sh.y < 0 || sh.y + sh.height > h + 1) throw new Error(`the card does not fit (${Math.round(sh.y)}..${Math.round(sh.y + sh.height)})`);
      const covered = await p.evaluate(() => [...document.querySelectorAll('[data-suggest="sheet"] button')].filter((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !e || !b.contains(e); }).map((b) => b.innerText.trim()));
      if (covered.length) throw new Error(`covered (tab bar, BETA pill...): ${covered.join(' / ')}`);
      const small = await p.evaluate(() => [...document.querySelectorAll('[data-suggest="sheet"] button')].filter((b) => b.getBoundingClientRect().height < 44).length);
      if (small) throw new Error(`${small} buttons under 44 px`);
      const t = await p.locator('[data-suggest="sheet"]').innerText();
      if (/PRO\b/.test(t)) throw new Error('a Pro pick on the free card');
      firstPicks = await picks(p);
      if (firstPicks.length < 1 || firstPicks.length > 3) throw new Error(`picks: ${firstPicks}`);
      await shot(p, `card-fight-${w}x${h}`);
      if (errors.length) throw new Error(errors[0]);
      return `${firstPicks.join(', ')}; "${(await p.locator('[data-suggest="line"]').innerText())}"`;
    } finally { await c.close(); }
  });
}

await check('NOT NOW closes the card; the end screen is as it was', async () => {
  const { c, p } = await finishTabata();
  try {
    await runClock(p, 2500);
    const before = await layout(p);
    await p.locator('[data-suggest="not-now"]').dispatchEvent('click', {}, { timeout: 3000 });
    await p.waitForTimeout(300);
    if (await sheetOpen(p)) throw new Error('still open');
    if (JSON.stringify(before) !== JSON.stringify(await layout(p))) throw new Error('the end screen moved');
    await runClock(p, 3000);
    if (await sheetOpen(p)) throw new Error('it came back');
  } finally { await c.close(); }
});

// dispatchEvent: the fake clock holds requestAnimationFrame, so Playwright's "stable" wait never ends.
const startPick = async (p, id) => { await p.locator(`[data-suggest-start="${id}"]`).dispatchEvent('click', {}, { timeout: 3000 }); await p.clock.runFor(2500); await p.waitForTimeout(500); };

await check('CARDIO CIRCUIT starts Cardio Mode ROUNDS 40/20; its logged run opens the card with COOL-DOWN and STRETCH; STRETCH runs the mobility block, then Home', async () => {
  const { c, p } = await finishTabata();
  try {
    await runClock(p, 2500);
    const ids = await picks(p);
    if (!ids.includes('circuit')) throw new Error(`no circuit pick: ${ids}`);
    await startPick(p, 'circuit');
    const live = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_last_session_v1') || 'null'); } catch { return null; } });
    const iv = live?.cfg?.setup?.cfgByStyle?.intervals;
    if (live?.kind !== 'cardio' || live.cfg.setup.categoryId !== 'rounds' || iv?.workSec !== 40 || iv?.restSec !== 20 || !(iv?.rounds >= 12)) throw new Error(`not the circuit: ${JSON.stringify(live)}`);
    const t1 = await p.evaluate(() => document.body.innerText);
    if (!/WORK|REST|WARM/i.test(t1)) throw new Error('the cardio player is not running');
    await shot(p, 'circuit-running');
    // The whole circuit on the fake clock, then the log.
    for (let i = 0; i < 1500; i++) { await p.clock.runFor(1000); if (i % 20 === 0 && (await p.getByRole('button', { name: /COMPLETE CARDIO|LOG CARDIO/ }).count())) break; }
    // The player's own end: COMPLETE CARDIO opens the log.
    if (await p.getByRole('button', { name: /^COMPLETE CARDIO$/ }).count()) { await p.getByRole('button', { name: /^COMPLETE CARDIO$/ }).dispatchEvent('click', {}, { timeout: 4000 }); await runClock(p, 1500); }
    if (!(await p.getByRole('button', { name: /LOG CARDIO/ }).count())) { await shot(p, 'circuit-end'); throw new Error(`no LOG CARDIO: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 200)}`); }
    await p.getByRole('button', { name: /LOG CARDIO/ }).dispatchEvent('click', {}, { timeout: 4000 });
    await runClock(p, 2500);
    if (!/CARDIO LOGGED/.test(await p.evaluate(() => document.body.innerText))) throw new Error('not logged');
    if (!(await sheetOpen(p))) throw new Error('no card after the logged run');
    const after = await picks(p);
    if (after.includes('circuit') || !after.includes('cooldown') || !after.includes('stretch')) throw new Error(`after cardio: ${after}`);
    await shot(p, 'card-cardio-390x844');
    await startPick(p, 'stretch');
    if (!/LOOSEN UP/.test(await p.evaluate(() => document.body.innerText))) throw new Error('no mobility block');
    await shot(p, 'stretch-mobility');
    await runClock(p, 95000);
    if (!/FIT MODE/.test(await p.evaluate(() => document.body.innerText))) throw new Error('the mobility block did not go Home');
    return `after cardio: ${after.join(', ')}`;
  } finally { await c.close(); }
});

await check('ABS starts a 10-minute Quick Mission CORE', async () => {
  const { c, p } = await finishTabata();
  try {
    await runClock(p, 2500);
    if (!(await picks(p)).includes('abs')) throw new Error('no ABS pick (a fresh phone has no core this week)');
    await startPick(p, 'abs');
    const live = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_last_session_v1') || 'null'); } catch { return null; } });
    if (live?.kind !== 'quick_mission' || String(live.cfg?.focus).toLowerCase() !== 'core' || live.cfg?.duration !== 10) throw new Error(`not a core mission: ${JSON.stringify(live?.cfg || live).slice(0, 200)}`);
    await shot(p, 'abs-running');
  } finally { await c.close(); }
});

await check('COOL-DOWN (stand-in) starts Cardio Mode on an easy jog', async () => {
  const { c, p } = await finishTabata();
  try {
    await runClock(p, 2500);
    if (!(await picks(p)).includes('cooldown')) throw new Error('no COOL-DOWN pick');
    await startPick(p, 'cooldown');
    const live = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_last_session_v1') || 'null'); } catch { return null; } });
    const s = live?.cfg?.setup;
    if (live?.kind !== 'cardio' || s?.categoryId !== 'running' || s?.effortMode !== 'jog' || s?.effortTier !== 'easy') throw new Error(`not the jog: ${JSON.stringify(s)}`);
    await shot(p, 'cooldown-jog');
  } finally { await c.close(); }
});

console.log(`\n${pass} passed, ${fail} failed`);
await browser.close(); server.close();
process.exit(fail ? 1 : 0);
