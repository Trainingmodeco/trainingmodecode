#!/usr/bin/env node
// suggest-live-check: the WIRED after-workout card (data/suggestCard,
// shared/SuggestSheet), driven through the real app on dist/ with a fake clock.
// A real Just Train TABATA (8 × 0:20) is run to its last bell, then:
//   - card off for everyone (no owner preview): no card on the end screen;
//   - owner preview, the session stopped after round 1: the near-miss panel, no card;
//   - owner preview, finished: after the XP count-up a WHAT'S NEXT pill flashes
//     just above the tab bar and opens (the capsule) into the card, which rests
//     above the tab bar (the tab bar stays in sight and tappable), over the
//     locked end screen (nothing under it moves, no scroll) at 394x716, 360x640,
//     360x740 and 390x844, and each pick's START opens its real workout:
//       CARDIO CIRCUIT → Cardio Mode ROUNDS 40/20 running; logging that run opens
//         the card on Cardio Mode's summary (COOL-DOWN, STRETCH);
//       STRETCH (stand-in) → the 90-second mobility block, then Home;
//       ABS → a Quick Mission CORE running; COOL-DOWN (stand-in) → Cardio Mode's jog running;
//       NOT NOW closes it and leaves the end screen as it was.
// The PRO layer (stage 2, data/suggestCard SUGGEST_PRO, owner preview): the
// stage 1 checks above run with the owner's `?pro=0` (the free card); then real
// athlete histories (scripts/suggest-pro-athletes.mjs) are seeded into the
// phone's storage, the clock is set to their hour, and the TABATA is finished:
//   - a fresh phone (no switch, everyone is Pro until the paywall): LEARNING;
//   - the boxer with no core in 14 days at 394x716 / 360x640 / 390x844: CORE
//     20 min leads, chips, tomorrow; START CORE → a 20-min Quick Mission CORE,
//     START BURPEE HELL → the classic, START CARDIO CIRCUIT → the 40/20 player;
//   - the heavy week: STRETCH (mobility block) and COOL-DOWN (the jog) only;
//   - the comeback after 9 days off at 19:26: STRETCH, then an EASY 10-min CORE;
//   - the Muay Thai fighter: a CARDIO CIRCUIT sized to 20 min, run and logged,
//     then the card on the cardio summary: MUAY THAI ROUNDS on the bag → the
//     Just Train timer, 2 × 3:00, preset Bag, in Muay Thai;
//   - the frequent FREE athlete (`?pro=0`): the free card + the quiet Pro note;
//   - the live site: `?pro=0` on apptrainingmode.com (mapped to this server) is
//     refused, the entitlement decides (the Pro card), nothing is stored.
//
//   npm run -s build:web && node scripts/suggest-live-check.mjs [--shots <dir>] [--scale 2] [--only <regex>]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { ATHLETES } from './suggest-pro-athletes.mjs';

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

const seed = (arg) => {
  const owner = location.search.includes('__owner');
  if (location.search.includes('__reset')) {
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
    // The app's own switches (`?pro=0`) stay in the address; the seed's own go.
    const q = new URLSearchParams(location.search);
    for (const k of [...q.keys()]) if (k.startsWith('__')) q.delete(k);
    history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : ''));
  }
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
  // A seeded athlete (scripts/suggest-pro-athletes.mjs): their banked rows,
  // profile, gear (only when they set it) and game plan.
  if (arg && arg.rows) {
    localStorage.setItem('tm_user_stats', JSON.stringify({ xp: arg.rows.length * 60, sessions: arg.rows }));
    localStorage.setItem('tm_user_profile', JSON.stringify({ ...JSON.parse(localStorage.getItem('tm_user_profile')), ...arg.profile }));
    if (arg.equipment) localStorage.setItem('tm_equipment', JSON.stringify(arg.equipment));
    if (arg.gamePlan) localStorage.setItem('tm_game_plan_v1', JSON.stringify(arg.gamePlan));
  }
  localStorage.setItem('__smoke', '1');
};
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
// The day the athletes train on (local), and their rows as of their start.
const DAY_OF = [2026, 11, 18];
const athleteSeed = (a) => { const now = new Date(...DAY_OF, a.start[0], a.start[1]).getTime(); return { now, arg: { rows: a.rows(now), profile: a.profile, equipment: a.equipment, gamePlan: a.gamePlan } }; };

// Stage 1's checks: the owner's free view (`?pro=0`, honoured on localhost).
const FREE = 'pro=0';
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
// `fine`: the last seconds in 0.1 s steps, stopping as the WHAT'S NEXT pill shows (before the card).
async function finishTabata({ owner = true, stopAfter = null, size = [390, 844], athlete = null, query = '', on = browser, base = BASE, fine = false } = {}) {
  const c = await on.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: Number(opt('scale', 1)), isMobile: true, hasTouch: true, permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -74, accuracy: 8 }, timezoneId: TZ });
  const sd = athlete ? athleteSeed(athlete) : null;
  await c.addInitScript(seed, sd ? sd.arg : null);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
  await p.clock.install(sd ? { time: sd.now } : undefined);
  await p.goto(base + '?__reset=1' + (owner ? '&__owner=1' : '') + (query ? `&${query}` : ''), { waitUntil: 'networkidle' });
  await p.clock.runFor(4000); await p.waitForTimeout(500);
  await p.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
  // A seeded experienced athlete is invited to Training Camp at boot: not now.
  if (await p.getByText(/REMIND ME NEXT WEEK/).count()) { await p.getByText(/REMIND ME NEXT WEEK/).first().dispatchEvent('click', {}, { timeout: 2000 }).catch(() => {}); await p.clock.runFor(800); await p.waitForTimeout(300); }
  const fightBtn = p.locator('button[aria-label="FIGHT MODE"]');
  const b = await fightBtn.boundingBox();
  await fightBtn.click({ position: { x: Math.max(8, b.width - 24), y: Math.min(120, b.height / 2) }, timeout: 5000 }).catch(async (e) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'debug-no-fight.png') }); throw new Error(`FIGHT MODE blocked: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300)}`); });
  await p.clock.runFor(1500); await p.waitForTimeout(300);
  await p.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first().click({ timeout: 4000 });
  await p.clock.runFor(1500); await p.waitForTimeout(300);
  // The preset chips are gone (the discipline tabs took their place): TABATA's shape, typed into the steppers with the coach off.
  await p.getByRole('radiogroup', { name: 'Coach' }).getByRole('radio', { name: /^COACH OFF$/ }).click({ timeout: 4000 });
  for (const [label, val] of [['ROUNDS', '8'], ['ROUND LENGTH', '0.33'], ['ROUND REST', '10']]) {
    const inp = p.getByLabel(label, { exact: true }); await inp.click(); await inp.fill(val); await inp.press('Enter');
  }
  await p.getByRole('button', { name: /START TIMER/ }).click({ timeout: 4000 });
  await p.clock.runFor(1500); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /SKIP/ }).first().click({ timeout: 1500 }).catch(() => {});
  if (stopAfter) {
    await p.clock.runFor(stopAfter); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^End session$/ }).first().dispatchEvent('click', {}, { timeout: 4000 }); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^END SESSION$/ }).first().dispatchEvent('click', {}, { timeout: 4000 });
  }
  for (let i = 0; i < 1200; i++) {
    const near = fine && i >= 200;
    await p.clock.runFor(near ? 100 : 1000);
    if (!near && i % 10 !== 0) continue;
    if (fine && (await p.locator('[data-suggest="pill"]').count())) return { c, p, errors };
    const text = await p.evaluate(() => document.body.innerText);
    if (!fine && /YOUR PROGRESS/.test(text)) break;
    // A seeded athlete may level up on this session: RANK UP comes first, CONTINUE goes on to the end screen.
    if (/RANK UP/.test(text)) await p.getByRole('button', { name: /^CONTINUE$/ }).first().dispatchEvent('click', {}, { timeout: 3000 }).catch(() => {});
  }
  await p.waitForTimeout(300);
  if (!/YOUR PROGRESS/.test(await p.evaluate(() => document.body.innerText))) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'debug-no-end-screen.png') }); throw new Error(`no end screen: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 160)}`); }
  return { c, p, errors };
}
// The capsule runs on the real clock (Web Animations), not the fake one: wait for it to finish opening.
const settle = async (p) => {
  for (let i = 0; i < 40; i++) {
    const s = await p.evaluate(() => { const c = document.querySelector('[data-capsule="card"]'); return c ? c.style.clipPath : null; });
    if (s === null || s === '' || s === 'none') break;
    await p.waitForTimeout(100);
  }
};
const sheetOpen = async (p) => { const n = await p.locator('[data-suggest="sheet"]').count(); if (n) await settle(p); return n > 0; };
// The card rests above the tab bar: the tab bar is in sight and every tab takes a tap.
const clearOfNav = (p) => p.evaluate(() => {
  const nav = document.querySelector('[data-guide="nav-tabs"]');
  if (!nav) return 'no tab bar';
  const n = nav.getBoundingClientRect();
  const card = document.querySelector('[data-capsule="card"] [role="dialog"]') || document.querySelector('[data-suggest="sheet"]');
  const cb = card.getBoundingClientRect();
  if (cb.bottom > n.top + 0.5) return `the card reaches into the tab bar (${Math.round(cb.bottom)} > ${Math.round(n.top)})`;
  if (cb.top < 0) return `the card starts above the screen (${Math.round(cb.top)})`;
  const hidden = [...nav.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !e || !b.contains(e); }).map((b) => b.innerText.trim());
  return hidden.length ? `tabs covered: ${hidden.join(' / ')}` : null;
});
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
  const { c, p } = await finishTabata({ stopAfter: 40000, query: FREE });
  try {
    await runClock(p, 4000);
    if (await sheetOpen(p)) throw new Error('a card after a stopped session');
    if (!(await p.locator('[data-retention="near-miss"]').count())) throw new Error('no near-miss panel');
  } finally { await c.close(); }
});

let firstPicks = null;
for (const [w, h] of [[394, 716], [360, 640], [360, 740], [390, 844]]) {
  await check(`owner preview: finished, ${w}x${h}: the card opens after the count-up, over a locked end screen`, async () => {
    const { c, p, errors } = await finishTabata({ size: [w, h], query: FREE });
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
      const nav = await clearOfNav(p);
      if (nav) throw new Error(nav);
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

await check("the WHAT'S NEXT pill: shown just above the tab bar after the count-up, flashing, then it opens into the card (Pro boxer, 390x844)", async () => {
  const { c, p } = await finishTabata({ athlete: ATHLETES.boxer, fine: true });
  try {
    if (await p.locator('[data-suggest="sheet"]').count()) throw new Error('the card came before the pill');
    await p.waitForTimeout(220); // mid-flash (real clock)
    const pill = await p.evaluate(() => {
      const el = document.querySelector('[data-suggest="pill"]');
      const r = el.getBoundingClientRect(), n = document.querySelector('[data-guide="nav-tabs"]').getBoundingClientRect();
      return { flash: el.classList.contains('sg-flash'), text: el.innerText.replace(/\s+/g, ' '), gap: Math.round(n.top - r.bottom), h: Math.round(r.height) };
    });
    if (!pill.flash || pill.gap < 4 || pill.gap > 16 || !/WHAT'S NEXT/.test(pill.text) || !/PRO/.test(pill.text)) throw new Error(JSON.stringify(pill));
    // The still: the pill's animations held at the first flash's peak (0.21 s), then let go.
    // (They run on the real clock and may be over by now: replayed, then held.)
    const held = await p.evaluate(() => {
      const el = document.querySelector('[data-suggest="pill"]');
      el.classList.remove('sg-flash'); void el.offsetWidth; el.classList.add('sg-flash');
      const an = el.getAnimations();
      an.forEach((a) => { a.pause(); a.currentTime = 210; });
      return an.length;
    });
    if (held !== 2) throw new Error(`the pill's flash: ${held} animations`);
    await shot(p, 'pill-flash-pro-390x844');
    await p.evaluate(() => document.querySelector('[data-suggest="pill"]').getAnimations().forEach((a) => a.play()));
    await runClock(p, 1000);
    if (!(await sheetOpen(p))) throw new Error('the pill did not open into the card');
    const nav = await clearOfNav(p);
    if (nav) throw new Error(nav);
    return `${pill.text}, ${pill.gap}px above the tab bar`;
  } finally { await c.close(); }
});

await check('a tap on the dim closes the card; the tab bar takes a tap while it is open', async () => {
  const { c, p } = await finishTabata({ query: FREE });
  try {
    await runClock(p, 2500);
    if (!(await sheetOpen(p))) throw new Error('no card');
    await p.mouse.click(20, 20);
    await p.waitForTimeout(700);
    if (await sheetOpen(p)) throw new Error('a tap on the dim did not close it');
  } finally { await c.close(); }
  const r2 = await finishTabata({ query: FREE });
  try {
    await runClock(r2.p, 2500);
    if (!(await sheetOpen(r2.p))) throw new Error('no card');
    await r2.p.locator('[data-guide="nav-tabs"] button', { hasText: 'PROGRESS' }).dispatchEvent('click');
    await runClock(r2.p, 1000);
    if (await sheetOpen(r2.p)) throw new Error('the card stayed after a tab');
    if (/YOUR PROGRESS/.test(await r2.p.evaluate(() => document.body.innerText)) && !(await r2.p.evaluate(() => !!document.querySelector('[data-guide="nav-tabs"]')))) throw new Error('no tab bar');
  } finally { await r2.c.close(); }
});

await check('NOT NOW closes the card; the end screen is as it was', async () => {
  const { c, p } = await finishTabata({ query: FREE });
  try {
    await runClock(p, 2500);
    const before = await layout(p);
    await p.locator('[data-suggest="not-now"]').dispatchEvent('click', {}, { timeout: 3000 });
    await p.waitForTimeout(700); // the capsule's close (0.3 s, real clock)
    if (await sheetOpen(p)) throw new Error('still open');
    if (JSON.stringify(before) !== JSON.stringify(await layout(p))) throw new Error('the end screen moved');
    await runClock(p, 3000);
    if (await sheetOpen(p)) throw new Error('it came back');
  } finally { await c.close(); }
});

// dispatchEvent: the fake clock holds requestAnimationFrame, so Playwright's "stable" wait never ends.
const startPick = async (p, id) => { await p.locator(`[data-suggest-start="${id}"]`).dispatchEvent('click', {}, { timeout: 3000 }); await p.clock.runFor(2500); await p.waitForTimeout(500); };

await check('CARDIO CIRCUIT starts Cardio Mode ROUNDS 40/20; its logged run opens the card with COOL-DOWN and STRETCH; STRETCH runs the mobility block, then Home', async () => {
  const { c, p } = await finishTabata({ query: FREE });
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
  const { c, p } = await finishTabata({ query: FREE });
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
  const { c, p } = await finishTabata({ query: FREE });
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

// ── PRO (stage 2) ───────────────────────────────────────────────────────────
const lastSession = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_last_session_v1') || 'null'); } catch { return null; } });
const kindOf = (p) => p.locator('[data-suggest="sheet"]').getAttribute('data-suggest-kind');
const sheetText = async (p) => (await p.locator('[data-suggest="sheet"]').innerText()).replace(/\s+/g, ' ');
// The card fits the phone, over an end screen that did not move, nothing scrolls
// (the sheet itself included), every button 44 px or more and not covered.
async function fits(p, h, before) {
  const after = await layout(p);
  if (before && JSON.stringify(before) !== JSON.stringify(after)) throw new Error(`the end screen moved under the card: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  if (after.page > 2 || after.scrollers) throw new Error(`the screen scrolls (${after.page}px, ${after.scrollers} boxes)`);
  const nav = await clearOfNav(p);
  if (nav) throw new Error(nav);
  // It scrolls inside only when it must: then it is as tall as it may be (56 px from the top).
  const inner = await p.locator('[data-suggest="sheet"]').evaluate((e) => e.scrollHeight - e.clientHeight);
  const top = await p.evaluate(() => document.querySelector('[data-capsule="card"] [role="dialog"]').getBoundingClientRect().top);
  if (inner > 1 && top > 58) throw new Error(`the card scrolls inside (${inner}px) and is not at its tallest (top ${Math.round(top)})`);
  const covered = await p.evaluate(() => [...document.querySelectorAll('[data-suggest="sheet"] button')].filter((b) => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !e || !b.contains(e); }).map((b) => b.innerText.trim()));
  if (covered.length) throw new Error(`covered: ${covered.join(' / ')} (scrolls ${inner}px)`);
  const small = await p.evaluate(() => [...document.querySelectorAll('[data-suggest="sheet"] button')].filter((b) => b.getBoundingClientRect().height < 44).length);
  if (small) throw new Error(`${small} buttons under 44 px`);
  return inner > 1 ? `${h}px tall: scrolls ${inner}px inside` : null;
}
// A Pro athlete's TABATA, finished, the card open.
async function proCard(athlete, { size = [390, 844], query = '' } = {}) {
  const run = await finishTabata({ athlete, size, query });
  const before = await layout(run.p);
  await runClock(run.p, 2500);
  if (!(await sheetOpen(run.p))) { await run.c.close(); throw new Error('no card'); }
  return { ...run, before };
}

await check('pro: a fresh phone with no switch (everyone is Pro until the paywall): the Pro card, LEARNING (0 banked: 3 more to go)', async () => {
  const { c, p } = await finishTabata();
  try {
    await runClock(p, 2500);
    if (!(await sheetOpen(p))) throw new Error('no card');
    if ((await kindOf(p)) !== 'pro-learning') throw new Error(`kind ${await kindOf(p)}`);
    const t = await sheetText(p);
    if (!/Pro learns from your sessions: 3 more sessions to go\./.test(t)) throw new Error(t.slice(0, 200));
    if (await p.locator('[data-suggest="chips"], [data-suggest="tomorrow"]').count()) throw new Error('a personal claim while learning');
    return (await picks(p)).join(', ');
  } finally { await c.close(); }
});

for (const [w, h] of [[394, 716], [360, 640], [360, 740], [390, 844]]) {
  await check(`pro: boxer, no core in 14 days, ${w}x${h}: CORE 20 leads, in his numbers; fits, the end screen unmoved`, async () => {
    const { c, p, errors, before } = await proCard(ATHLETES.boxer, { size: [w, h] });
    try {
      const fit = await fits(p, h, before);
      if ((await kindOf(p)) !== 'pro-build') throw new Error(`kind ${await kindOf(p)}`);
      const ids = await picks(p);
      if (ids[0] !== 'pro-core' || ids.length > 5) throw new Error(`picks ${ids}`);
      const because = await p.locator('[data-suggest="because"]').innerText();
      if (because !== 'Core: 0 of the last 14 days. 26 minutes left of your usual 30.') throw new Error(because);
      if (!(await p.locator('[data-suggest="tomorrow"]').count())) throw new Error('no tomorrow line');
      await shot(p, `pro-boxer-${w}x${h}`);
      if (errors.length) throw new Error(errors[0]);
      return `${fit ? `${fit}; ` : ''}${ids.join(', ')}; chips ${(await p.locator('[data-suggest="chips"]').innerText().catch(() => '')).replace(/\s+/g, ' ')}`;
    } finally { await c.close(); }
  });
}

await check('pro: boxer START CORE → a 20-minute Quick Mission CORE, bodyweight (no weights set)', async () => {
  const { c, p } = await proCard(ATHLETES.boxer);
  try {
    await startPick(p, 'pro-core');
    const live = await lastSession(p);
    if (live?.kind !== 'quick_mission' || String(live.cfg?.focus).toLowerCase() !== 'core' || live.cfg?.duration !== 20 || live.cfg?.workoutType !== 'Bodyweight') throw new Error(JSON.stringify(live?.cfg || live).slice(0, 240));
    await shot(p, 'pro-core-running');
    return `${live.cfg.duration} min ${live.cfg.focus} ${live.cfg.difficulty}`;
  } finally { await c.close(); }
});

await check('pro: boxer START BURPEE HELL → the classic runs', async () => {
  const { c, p } = await proCard(ATHLETES.boxer);
  try {
    if (!(await picks(p)).includes('burpee-hell')) throw new Error('no BURPEE HELL pick');
    await startPick(p, 'burpee-hell');
    const live = await lastSession(p);
    if (live?.kind !== 'quick_mission' || live.cfg?.mission?.named !== 'burpee_hell') throw new Error(JSON.stringify(live?.cfg || live).slice(0, 240));
    if (!/BURPEE/i.test(await p.evaluate(() => document.body.innerText))) throw new Error('not on screen');
    await shot(p, 'pro-burpee-hell-running');
    return `${live.cfg.duration} min ${live.cfg.difficulty}`;
  } finally { await c.close(); }
});

await check('pro: boxer START CARDIO CIRCUIT → the 40/20 player', async () => {
  const { c, p } = await proCard(ATHLETES.boxer);
  try {
    await startPick(p, 'circuit');
    const live = await lastSession(p);
    const iv = live?.cfg?.setup?.cfgByStyle?.intervals;
    if (live?.kind !== 'cardio' || iv?.workSec !== 40 || iv?.restSec !== 20 || iv?.rounds !== 16) throw new Error(JSON.stringify(live).slice(0, 240));
    if (!/WORK|REST|WARM/i.test(await p.evaluate(() => document.body.innerText))) throw new Error('the player is not running');
  } finally { await c.close(); }
});

await check('pro: heavy week (7 of 7 days): recover, STRETCH and COOL-DOWN only, tomorrow REST; STRETCH runs the mobility block', async () => {
  const { c, p, before } = await proCard(ATHLETES.heavy);
  try {
    await fits(p, 844, before);
    const ids = await picks(p);
    if ((await kindOf(p)) !== 'pro-recover' || ids.join() !== 'stretch,cooldown') throw new Error(`${await kindOf(p)} ${ids}`);
    const t = await sheetText(p);
    if (!/7 training days of the last 7\./.test(t) || !/TOMORROW · REST DAY/.test(t)) throw new Error(t.slice(0, 300));
    await shot(p, 'pro-heavy-week-390x844');
    await startPick(p, 'stretch');
    if (!/LOOSEN UP/.test(await p.evaluate(() => document.body.innerText))) throw new Error('no mobility block');
    return ids.join(', ');
  } finally { await c.close(); }
});

await check('pro: heavy week START COOL-DOWN → the easy jog', async () => {
  const { c, p } = await proCard(ATHLETES.heavy);
  try {
    await startPick(p, 'cooldown');
    const s = (await lastSession(p))?.cfg?.setup;
    if (s?.categoryId !== 'running' || s?.effortMode !== 'jog' || s?.effortTier !== 'easy') throw new Error(JSON.stringify(s));
  } finally { await c.close(); }
});

await check('pro: comeback after 9 days off at 19:26: STRETCH first, then an EASY 10-minute CORE that runs', async () => {
  const { c, p, before } = await proCard(ATHLETES.comeback);
  try {
    await fits(p, 844, before);
    const ids = await picks(p);
    if ((await kindOf(p)) !== 'pro-comeback' || ids.join() !== 'stretch,pro-core') throw new Error(`${await kindOf(p)} ${ids}`);
    const t = await sheetText(p);
    if (!/First session in 9 days\. Loosen up first\./.test(t)) throw new Error(t.slice(0, 300));
    await shot(p, 'pro-comeback-1930-390x844');
    await startPick(p, 'pro-core');
    const live = await lastSession(p);
    if (live?.cfg?.duration !== 10 || String(live.cfg?.difficulty).toUpperCase() !== 'EASY' || String(live.cfg?.focus).toLowerCase() !== 'core') throw new Error(JSON.stringify(live?.cfg).slice(0, 240));
    return `${ids.join(', ')}; ${live.cfg.duration} min ${live.cfg.difficulty} ${live.cfg.focus}`;
  } finally { await c.close(); }
});

await check('pro: Muay Thai, no cardio in 14 days: CARDIO CIRCUIT sized to 20 min runs; logged, the card offers MUAY THAI ROUNDS on the bag, which starts Just Train', async () => {
  const { c, p } = await proCard(ATHLETES.muayThai);
  try {
    const ids = await picks(p);
    if (ids[0] !== 'pro-cardio') throw new Error(`picks ${ids}`);
    await startPick(p, 'pro-cardio');
    const iv = (await lastSession(p))?.cfg?.setup?.cfgByStyle?.intervals;
    if (iv?.workSec !== 40 || iv?.restSec !== 20 || iv?.rounds !== 18 || iv?.warmupMin !== 1 || iv?.cooldownMin !== 1) throw new Error(JSON.stringify(iv));
    for (let i = 0; i < 1500; i++) { await p.clock.runFor(1000); if (i % 20 === 0 && (await p.getByRole('button', { name: /COMPLETE CARDIO|LOG CARDIO/ }).count())) break; }
    if (await p.getByRole('button', { name: /^COMPLETE CARDIO$/ }).count()) { await p.getByRole('button', { name: /^COMPLETE CARDIO$/ }).dispatchEvent('click', {}, { timeout: 4000 }); await runClock(p, 1500); }
    await p.getByRole('button', { name: /LOG CARDIO/ }).dispatchEvent('click', {}, { timeout: 4000 });
    await runClock(p, 2500);
    if (!(await sheetOpen(p))) throw new Error('no card after the logged circuit');
    const after = await picks(p);
    const t = await sheetText(p);
    if (after[0] !== 'pro-fight' || !/MUAY THAI ROUNDS/.test(t)) throw new Error(`${after}: ${t.slice(0, 300)}`);
    await shot(p, 'pro-muaythai-after-circuit-390x844');
    await startPick(p, 'pro-fight');
    const live = await lastSession(p);
    if (live?.kind !== 'timer' || live.cfg?.mode !== 'Just Train' || live.cfg?.preset !== 'Bag' || live.cfg?.rounds !== 2 || live.disc !== 'Muay Thai') throw new Error(JSON.stringify(live).slice(0, 300));
    await shot(p, 'pro-muaythai-rounds-running');
    return `${ids[0]} → ${after.join(', ')} → Just Train ${live.cfg.rounds} × ${live.cfg.roundMin}:00 ${live.disc} ${live.cfg.preset}`;
  } finally { await c.close(); }
});

await check('pro: a frequent FREE athlete (?pro=0): the free card with the quiet Pro note, its timer stored', async () => {
  const { c, p, before } = await proCard(ATHLETES.frequentFree, { query: FREE });
  try {
    await fits(p, 844, before);
    if ((await kindOf(p)) !== 'free') throw new Error(`kind ${await kindOf(p)}`);
    const note = await p.locator('[data-suggest="note"]').innerText();
    if (note !== 'PRO builds this card from your own training.') throw new Error(note);
    const ids = await picks(p);
    if (ids.length > 3 || ids.some((x) => x.startsWith('pro-') || x === 'burpee-hell')) throw new Error(`picks ${ids}`);
    const hint = await p.evaluate(() => localStorage.getItem('tm_suggest_hint_v1'));
    if (!/lastShownAt/.test(hint || '')) throw new Error(`timer ${hint}`);
    await shot(p, 'free-frequent-note-390x844');
    return ids.join(', ');
  } finally { await c.close(); }
});

await check('pro: a frequent free athlete at 360x640: the note fits', async () => {
  const { c, p, before } = await proCard(ATHLETES.frequentFree, { query: FREE, size: [360, 640] });
  try { await fits(p, 640, before); if (!(await p.locator('[data-suggest="note"]').count())) throw new Error('no note'); await shot(p, 'free-frequent-note-360x640'); }
  finally { await c.close(); }
});

// The live site, mapped onto this server: the owner's `?pro=0` is refused.
const live = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-proxy-server', `--host-resolver-rules=MAP apptrainingmode.com 127.0.0.1:${server.address().port}`], ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
await check('pro: on the live host (apptrainingmode.com) the owner\'s ?pro=0 is refused: the entitlement decides, nothing stored', async () => {
  const { c, p } = await finishTabata({ on: live, base: `http://apptrainingmode.com:${server.address().port}/`, query: FREE });
  try {
    if (!(await p.evaluate(() => location.hostname === 'apptrainingmode.com' && location.search.includes('pro=0')))) throw new Error('not on the live host with the switch');
    await runClock(p, 2500);
    if (!(await sheetOpen(p))) throw new Error('no card');
    if (!String(await kindOf(p)).startsWith('pro-')) throw new Error(`kind ${await kindOf(p)} (the switch was honoured)`);
    if (await p.evaluate(() => localStorage.getItem('tm_suggest_pro_view'))) throw new Error('the switch was stored');
    return String(await kindOf(p));
  } finally { await c.close(); }
});
await live.close();

console.log(`\n${pass} passed, ${fail} failed`);
await browser.close(); server.close();
process.exit(fail ? 1 : 0);
