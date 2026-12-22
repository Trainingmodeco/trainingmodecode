// Runtime smoke test of the PRODUCTION build: serves dist/, opens it in a
// real headless Chrome, and starts a session in every mode. Fails on the
// "Training Mode runtime error" screen or any uncaught page error.
//
// Why: tsc does not check .jsx, lint cannot see every ordering bug, and the
// unit tests never mount a screen — a `const` read above its declaration in
// RunPlayer took every GPS run down in production while CI stayed green.
//
// Run: npm run smoke:web   (after npm run build:web)
// Chrome: Playwright's "chrome" channel (installed on GitHub runners and
// most dev machines), or set CHROME_PATH.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('smoke-web: dist/index.html missing — run build:web first'); process.exit(1); }

const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.mp4': 'video/mp4' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, 'index.html');
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;

const launchOpts = { headless: true, args: ['--autoplay-policy=no-user-gesture-required'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
else launchOpts.channel = 'chrome';
let browser;
try { browser = await chromium.launch(launchOpts); } catch (e) {
  if (process.env.CHROME_PATH) throw e;
  const guess = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((g) => fs.existsSync(g));
  if (!guess) throw e;
  browser = await chromium.launch({ ...launchOpts, channel: undefined, executablePath: guess });
}

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -74, accuracy: 8 } });
const seedStorage = () => {
  // A reset flag on the URL wipes storage at document start — AFTER the
  // previous page unloaded (the app re-saves its live session on unload, so
  // clearing before navigation is undone) and BEFORE the app boots.
  // The 'new screens' checks (bootNew): no classic hold, every first-visit tip already seen
  // unless __tips, and with __fresh a brand-new visitor (no questionnaire, no health check).
  const newUi = location.search.includes('__new_ui');
  const fresh = location.search.includes('__fresh');
  const tips = location.search.includes('__tips');
  // __owner: the owner preview (every retention switch on), with every concept drop's pop-up seen.
  const owner = location.search.includes('__owner');
  // A check can hand a reset boot extra saved data (bootNew's `ls`): read before the wipe.
  let extra = null;
  try { extra = JSON.parse(sessionStorage.getItem('__smoke_ls') || 'null'); sessionStorage.removeItem('__smoke_ls'); } catch {}
  if (location.search.includes('__reset')) {
    try { localStorage.clear(); sessionStorage.clear(); } catch {}
    history.replaceState(null, '', location.pathname);
  }
  // A check can hand the next page load a session to come back into (see
  // builderAt). Written here, at document start: after the previous page's
  // unload re-saved its own live session over the key, before the app boots.
  try {
    const seed = sessionStorage.getItem('__smoke_seed');
    if (seed) { sessionStorage.removeItem('__smoke_seed'); localStorage.setItem('trainingModePausedSession', seed); }
  } catch {}
  if (localStorage.getItem('__smoke')) return;
  if (newUi && !tips) localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  if (fresh) {
    localStorage.setItem('tm_tapfx_off', '1'); localStorage.setItem('tm_boot_glitch_off', '1'); localStorage.setItem('__smoke', '1');
    return;
  }
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  // A finished questionnaire, like every real user: without a profile the
  // app treats the visitor as a brand-new learner and routes Fight Focus and
  // Combo Coach into the Practice invite instead of the setup screens.
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'SMOKE', sex: 'male', age: '', heightVal: '', heightUnit: 'FT/IN', weightVal: '', weightUnit: 'LBS', experience: 'Some Training', goal: 'Train Like a Fighter', specialty: '', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'normal', callStyle: 'names', discipline: 'Boxing' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  // The tap effects are on for everyone and open a screen half a second after the tap; every
  // check but the 'tap effect' ones expects it at once, so they hold the effect off.
  localStorage.setItem('tm_tapfx_off', '1');
  // The splash's boot glitch would hold the app 1.2 s on every open.
  localStorage.setItem('tm_boot_glitch_off', '1');
  // The simplified app and every retention switch are on for everyone (data/retentionFlags,
  // 2026-12-13). The checks written before drive the classic screens, so they hold all of it as it
  // was with the test hook tm_classic_ui (the simplified app off, the retention switches owner
  // preview only); the 'new screens' checks below boot without it (bootNew, ?__new_ui).
  if (!newUi) localStorage.setItem('tm_classic_ui', '1');
  if (owner) {
    localStorage.setItem('tm_owner_preview', '1');
    localStorage.setItem('tm_concepts_v1', JSON.stringify(Object.fromEntries(['shoto', 'ultra-ego', 'flow-state', 'one-hundred', 'warrior-queen', 'night-vigilante'].map((id) => [id, { popupSeen: true }]))));
  }
  for (const [k, v] of Object.entries(extra || {})) localStorage.setItem(k, v);
  localStorage.setItem('__smoke', '1');
};
await ctx.addInitScript(seedStorage);
const page = await ctx.newPage();
let step = 'boot';
const failures = [];
page.on('pageerror', (e) => failures.push(`${step}: uncaught ${String(e.message).slice(0, 200)}`));

const S = (ms) => page.waitForTimeout(ms);
const text = () => page.evaluate(() => document.body.innerText);
const btn = (re) => page.getByRole('button', { name: re }).first();
// Every check starts from a clean slate: the previous check's live session
// would otherwise be restored on reload and land the app inside it.
const boot = async () => {
  await page.goto(BASE + '?__reset=1', { waitUntil: 'networkidle' }); await S(2000);
  await S(1800);
  // A live concept drop greets Home with its pop-up; it would sit over every
  // button the checks tap.
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await S(400);
};
const home = async () => { await boot(); };
// The two mode cards share one slanted stage (Home "Joined Tabs"): the middle of
// a card can lie under the other one, so tap the side each card always shows:
// FIT on its left edge, FIGHT on its right edge.
const tapSide = async (pg, label) => {
  const c = pg.locator(`button[aria-label="${label}"]`);
  const b = await c.boundingBox();
  await c.click({ position: { x: label === 'FIGHT MODE' ? Math.max(8, b.width - 24) : 24, y: Math.min(120, b.height / 2) }, timeout: 5000 });
};
const fit = async () => { await home(); await tapSide(page, 'FIT MODE'); await S(1200); };
const fight = async () => { await home(); await tapSide(page, 'FIGHT MODE'); await S(1200); };
// The Fit hub's START opens the Quick Mission review (the owner's layout C,
// 2026-12-01); the review's own START begins the run.
// The Quick Mission page as a page of choices (GEAR, TIME, the level, the run
// switch, all remembered): Home's QUICK MISSION tile opens it on the saved
// choices. (The Fit hub's START opens it on the hub card's mission instead.)
const qmPage = async (pg = page) => {
  await pg.locator('[data-guide="nav-tabs"] button').first().click({ timeout: 4000 }); await pg.waitForTimeout(1500);
  await pg.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
  await pg.locator('[data-guide="home-quick"] button').first().click({ timeout: 4000 }); await pg.waitForTimeout(1200);
};
const hubStart = async () => {
  await page.locator('[data-guide="fit-today"] button.fm-go').click({ timeout: 4000 }); await S(1200);
  await btn(/^START$/).click({ timeout: 4000 });
};
// The owner's preview flag (Strike Lab): concept drops, Coach's Tapes and
// Quick Mission v2 show only with it on. boot() closed the concept pop-up
// (which marks it seen), so the drop's progress is reset to bring it back.
// (The tap effects are held off for every check by the seed, tm_tapfx_off; the
// "tap effect" checks clear it.)
// The owner checks drive the app as it was before the simplified app, like every
// classic check: the seed's tm_classic_ui hold stays on through the preview.
const preview = async () => { await home(); await page.evaluate(() => { localStorage.setItem('tm_owner_preview', '1'); localStorage.removeItem('tm_concepts_v1'); }); await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1800); };

// SMOKE_ONLY=<regex> runs just the checks whose names match (for working on one).
const ONLY = process.env.SMOKE_ONLY ? new RegExp(process.env.SMOKE_ONLY) : null;
async function check(name, fn, expectRe) {
  if (ONLY && !ONLY.test(name)) return;
  step = name;
  try { await fn(); } catch (e) { if (process.env.SMOKE_DEBUG) console.log('--- text at failure:\n' + (await text()).slice(0, 700)); failures.push(`${name}: could not drive the screen — ${String(e.message).split('\n')[0].slice(0, 160)}`); return; }
  const t = await text();
  const m = t.match(/Training Mode runtime error\s*\n+([^\n]*)/);
  if (m) failures.push(`${name}: CRASH SCREEN — ${m[1] || '(no message)'}`);
  else if (expectRe && !expectRe.test(t)) failures.push(`${name}: expected ${expectRe} on screen`);
  else console.log(`ok   ${name}`);
}

// ── The simplified app's screens (switch simplify, on for everyone) ──────────
// The checks above and below drive the classic screens (the seed's tm_classic_ui
// hold); these drive what every user gets now, with nothing held: no owner
// preview, the other retention switches as they ship. SMOKE_ONLY='new screens'
// runs just these. A screen is locked (no page scroll) where the owner's rule says so.
// `ls`: saved data for the boot (an athlete's history, a ghost challenge), written at document
// start of the reset load. `close: false` leaves an open's pop-up up (the checks of the pop-ups).
const bootNew = async (flags = '', { ls = null, close = true } = {}) => {
  if (ls && !page.url().startsWith(BASE)) await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  if (ls) await page.evaluate((x) => sessionStorage.setItem('__smoke_ls', JSON.stringify(x)), ls);
  await page.goto(BASE + '?__reset=1&__new_ui=1' + flags, { waitUntil: 'networkidle' }); await S(2000); await S(1800);
  if (close) await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await S(300);
};
// Sessions `daysAgo` before now, as the stats store keeps them.
const DAY_MS = 86400000;
const history = (daysAgo, xp = 900) => JSON.stringify({ xp, sessions: daysAgo.map((d, i) => ({ id: `smoke${i}`, type: i % 2 ? 'Quick Mission' : 'Fight Focus', completedAt: new Date(Date.now() - d * DAY_MS).toISOString(), completedCount: 3, totalCount: 3, xpEarned: 90 })) });
const has = (sel) => page.locator(sel).count();
const pageScroll = () => page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
const locked = async (what) => { const over = await pageScroll(); if (over > 1) throw new Error(`${what}: the page scrolls by ${over}px`); };
const fitNew = async () => { await bootNew(); await tapSide(page, 'FIT MODE'); await S(1200); };
const fightNew = async () => { await bootNew(); await tapSide(page, 'FIGHT MODE'); await S(1200); };
const roundsNew = async () => { await fightNew(); await page.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first().click({ timeout: 4000 }); await S(1500); };
const radio = (group, name) => page.getByRole('radiogroup', { name: group }).getByRole('radio', { name });
// A started session: the round runner's count-in or first round (after the capsule's 820 ms).
const RUNNING = /ROUND|WARM|GET READY|PREPARING/i;

await check('new screens: first run asks three questions, lands on Home with its one tip, and the health check waits for the first workout', async () => {
  await bootNew('&__fresh=1&__tips=1');
  if (!/What do you want to do\?/.test(await text())) throw new Error('no first question');
  await page.getByRole('radio', { name: /^Get Fit/ }).click({ timeout: 4000 }); await S(900);
  await page.getByRole('radio', { name: /^Get Stronger/ }).click({ timeout: 4000 }); await S(900);
  await page.getByRole('radio', { name: /^Not Yet/ }).click({ timeout: 4000 }); await S(900);
  await page.getByRole('button', { name: /^(LET'S GO|START|CONTINUE|DONE|FINISH)\b/ }).first().click({ timeout: 1500 }).catch(() => {});
  await S(2000);
  // A beginner is invited to Practice first (SETUP COMPLETE · WELCOME); SKIP leaves Home's tip.
  if (/SETUP COMPLETE/.test(await text())) { await btn(/^SKIP/).click({ timeout: 3000 }); await S(1500); }
  const t = await text();
  if (!/FIT MODE/.test(t) || !/YOUR WORKOUT/.test(t)) throw new Error('not on Home with its tip');
  const saved = await page.evaluate(() => ({ ob: localStorage.getItem('trainingModeOnboardingComplete'), p: JSON.parse(localStorage.getItem('tm_user_profile') || '{}'), parq: localStorage.getItem('tm_camp_parq') }));
  if (saved.ob !== 'true' || saved.p.goal !== 'Build Strength' || saved.p.experience !== 'Beginner') throw new Error('answers not saved: ' + JSON.stringify(saved.p));
  if (saved.parq) throw new Error('the health check was asked before any workout');
  await page.getByRole('button', { name: /^GOT IT$/ }).first().click({ timeout: 3000 }); await S(400);
  await locked('Home');
  // The first workout's START asks the health check first.
  await tapSide(page, 'FIT MODE'); await S(1200);
  await page.getByRole('button', { name: /^GOT IT$/ }).first().click({ timeout: 1500 }).catch(() => {});
  await page.locator('[data-guide="fit-today"] button', { hasText: /^START$/ }).first().click({ timeout: 4000 }); await S(1500);
  await page.getByRole('button', { name: /^GOT IT$/ }).first().click({ timeout: 1500 }).catch(() => {});
  await btn(/^START$/).click({ timeout: 4000 }); await S(1500);
}, /HEALTH CHECK/);
await check('new screens: home shows today\'s card, both modes and the Arcade, no shortcut row and none of the held features, locked', async () => {
  await bootNew();
  if (await page.locator('[data-guide="home-quick"]').count()) throw new Error('a shortcut row on day one');
  for (const g of ['home-continue', 'home-modes', 'home-arcade']) if (!(await page.locator(`[data-guide="${g}"]`).count())) throw new Error(`no ${g}`);
  const t = await text();
  if (/WK\s*\d\/4 DAYS|1UP|\+25 XP|POWER/.test(t)) throw new Error('a held feature shows on Home (week chip, 1UP, the bout bonus or POWER)');
  await locked('Home');
}, /TODAY'S/);
// The retention features are held until their release (data/retentionFlags, the owner 2026-12-13):
// a normal athlete with a history sees none of them, and nothing stacks on Home's open.
await check('new screens: held for everyone: back after a month with a saga in progress, no RUSTY, POWER, week chip, GO-TOS or NEXT UP, and the saga is not a path', async () => {
  const now = Date.now();
  const e = (i, st) => ({ fit: true, fight: true, completed: true, completedAt: now - (8 - i) * DAY_MS, stars: st });
  await bootNew('&__tips=1', { close: false, ls: {
    tm_user_stats: history([58, 55, 51, 48, 44, 41, 37, 34], 2650),
    tm_arcade_progress: JSON.stringify({ 'one-punch-protocol': { completedStages: Object.fromEntries([3, 3, 2, 1, 3].map((st, i) => [`op-stage-${i + 1}`, e(i, st)])), unlockedStages: [1], currentStage: 6, xpEarned: 0, badges: [], statXp: {}, attempts: [] } }),
    tm_last_session_v1: JSON.stringify({ kind: 'arcade', cfg: { seriesId: 'one-punch-protocol', title: 'One Hundred', stageNumber: 5, mode: 'fit', settings: null }, disc: null, at: now - 34 * DAY_MS }),
  } });
  for (const sel of ['[data-retention="rusty-card"]', '[data-retention="power"]', '[data-retention="power-notice"]', '[data-retention="next-up"]', '[data-guide="home-quick"]']) if (await has(sel)) throw new Error(`held feature on Home: ${sel}`);
  if (/WK\s*\d\/4 DAYS|1UP/.test(await text())) throw new Error('the week chip or 1UP on Home');
  if (!(await has('[data-guide="first-tip"]'))) throw new Error('no first-visit tip on Home (nothing should hold it)');
  await page.getByRole('button', { name: /^GOT IT$/ }).first().click({ timeout: 3000 }); await S(400);
  await page.locator('[data-guide="home-arcade"]').first().click({ timeout: 5000 }); await S(3000);
  await page.evaluate(() => { const sl = [...document.querySelectorAll('.saga-slide')].find((x) => x.style.opacity === '1'); sl && sl.click(); }); await S(2500);
  await page.locator('button').filter({ hasText: /GOT IT|LET'S GO|CLOSE/ }).first().click({ force: true, timeout: 1200 }).catch(() => {});
  if (await has('[data-retention="path-map"]')) throw new Error('the saga opens as a path');
}, /ONE HUNDRED|STAGE|TRAINING ARCADE/i);
await check('new screens: held for everyone: a friend\'s ghost challenge is the classic reveal, no stakes', async () => {
  const now = Date.now();
  await bootNew('', { close: false, ls: { tm_ghost_challenge_v1: JSON.stringify({ active: { id: 'smoke', kind: 'fight', from: 'friend', seen: false, disc: 'Boxing', offeredAt: now, ghost: { totalStrikes: 312, createdAt: now - 9 * DAY_MS, source: { roundsConfig: { rounds: 3, roundSec: 180 }, difficulty: 'normal' } } }, lastOffered: {}, beaten: 0 }) } });
  const t = await text();
  if (!/HAUNTED/.test(t)) throw new Error('no ghost challenge');
  if (/LOSE[\s\S]*\+\d+ XP|DECLINE · −/.test(t)) throw new Error('the challenge shows stakes');
}, /HAUNTED/);
// The same features in the owner preview (tm_owner_preview=1), as before the flip.
await check('new screens: owner preview: home shows TODAY\'S BOUT, the week chip and 1UP', async () => {
  await bootNew('&__owner=1');
  if (!/WK\s*0\/4 DAYS[\s\S]*1UP\s*×1/.test(await text())) throw new Error('no week chip (WK 0/4 DAYS) and 1UP ×1');
}, /TODAY'S BOUT[\s\S]*\+25 XP/);
await check('new screens: owner preview: back after a month, Home opens on RUSTY with POWER in the header, the first tip waits, LATER brings it', async () => {
  await bootNew('&__tips=1&__owner=1', { ls: { tm_user_stats: history([58, 55, 51, 48, 44, 41, 37, 34], 2650) }, close: false });
  if (!(await has('[data-retention="rusty-card"]'))) throw new Error('no RUSTY pop-up');
  if (await has('[data-guide="first-tip"]')) throw new Error('the first tip is stacked on the RUSTY pop-up');
  if (!(await has('[data-retention="power"]'))) throw new Error('no POWER on the header');
  await page.locator('[data-retention="rusty-card"] button', { hasText: 'LATER' }).first().click({ timeout: 4000 }); await S(1500);
  if (await has('[data-retention="rusty-card"]')) throw new Error('LATER did not close RUSTY');
}, /YOUR WORKOUT/);
await check('new screens: owner preview: POWER running low opens its notice alone (no tip on top)', async () => {
  await bootNew('&__tips=1&__owner=1', { ls: { tm_user_stats: history([43, 40, 36, 33, 29, 26, 22, 19], 2650) }, close: false });
  if (!(await has('[data-retention="power-notice"]'))) throw new Error('no POWER notice');
  if (await has('[data-guide="first-tip"]')) throw new Error('the first tip is stacked on the POWER notice');
}, /POWER/);
await check('new screens: owner preview: YOUR GO-TOS on Home after 14 days and 6 sessions', async () => {
  await bootNew('&__owner=1', { ls: { tm_user_stats: history([20, 17, 14, 10, 7, 3, 1]) } });
  if ((await page.locator('[data-guide="home-quick"] button').count()) < 3) throw new Error('fewer than three go-to tiles');
}, /YOUR GO-TOS/);
await check('new screens: owner preview: a ghost challenge opens with its stakes (WIN, LOSE, DECLINE), no tip on top, and DECLINE goes back to Home', async () => {
  const now = Date.now();
  await bootNew('&__tips=1&__owner=1', { close: false, ls: { tm_ghost_challenge_v1: JSON.stringify({ active: { id: 'smoke', kind: 'fight', from: 'friend', seen: false, disc: 'Boxing', offeredAt: now, ghost: { totalStrikes: 312, createdAt: now - 9 * DAY_MS, source: { roundsConfig: { rounds: 3, roundSec: 180 }, difficulty: 'normal' } } }, lastOffered: {}, beaten: 0 }) } });
  const t = await text();
  if (!/WIN[\s\S]*LOSE[\s\S]*DECLINE[\s\S]*FIGHT THE GHOST/.test(t)) throw new Error('no stakes on the ghost challenge');
  if (await has('[data-guide="first-tip"]')) throw new Error('the first tip is stacked on the ghost challenge');
  await page.locator('[role="alertdialog"] button', { hasText: /^DECLINE/ }).first().click({ timeout: 4000 }); await S(1500);
  if (await has('[role="alertdialog"]')) throw new Error('DECLINE did not close the challenge');
}, /FIT MODE/);
await check('new screens: owner preview: the path: Home\'s bout continues the saga, which opens as a path with its stars', async () => {
  const now = Date.now();
  const e = (i, st) => ({ fit: true, fight: true, completed: true, completedAt: now - (8 - i) * DAY_MS, stars: st });
  await bootNew('&__owner=1', { ls: {
    tm_arcade_progress: JSON.stringify({ 'one-punch-protocol': { completedStages: Object.fromEntries([3, 3, 2, 1, 3].map((st, i) => [`op-stage-${i + 1}`, e(i, st)])), unlockedStages: [1], currentStage: 6, xpEarned: 0, badges: [], statXp: {}, attempts: [] } }),
    tm_last_session_v1: JSON.stringify({ kind: 'arcade', cfg: { seriesId: 'one-punch-protocol', title: 'One Hundred', stageNumber: 5, mode: 'fit', settings: null }, disc: null, at: now - DAY_MS }),
  } });
  if (!(await has('[data-retention="next-up"]'))) throw new Error('Home\'s bout is not NEXT UP');
  await page.locator('[data-retention="next-up"] button', { hasText: 'CONTINUE' }).first().click({ timeout: 4000 }); await S(3000);
  await page.locator('button').filter({ hasText: /GOT IT|LET'S GO|CLOSE/ }).first().click({ force: true, timeout: 1200 }).catch(() => {});
  if (!(await has('[data-retention="path-map"]'))) throw new Error('no path map');
}, /★\s*12\/30/);
// A Fight Focus stopped after round 1 (TABATA, fake clock): the near-miss panel in the owner
// preview, none for everyone else.
const stopAfterRound1 = async (flags) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await c.addInitScript(seedStorage);
    const p = await c.newPage();
    p.on('pageerror', (e) => failures.push('near-miss: uncaught ' + String(e.message).slice(0, 200)));
    await p.clock.install();
    await p.goto(BASE + '?__reset=1&__new_ui=1' + flags, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
    await p.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
    await tapSide(p, 'FIGHT MODE'); await p.waitForTimeout(1200);
    await p.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first().click({ timeout: 4000 }); await p.waitForTimeout(1200);
    // The preset chips are gone (the discipline tabs took their place): 8 rounds of 0:30 with 10 s rest (the coach's shortest round), typed into the steppers once the coach is on.
    await p.getByRole('radiogroup', { name: 'Coach' }).getByRole('radio', { name: /^COACH ON$/ }).click({ timeout: 4000 });
    await p.getByRole('radiogroup', { name: 'What the coach does' }).getByRole('radio', { name: /^Sets a focus each round$/ }).click({ timeout: 4000 });
    for (const [label, val] of [['ROUNDS', '8'], ['ROUND LENGTH', '0.5'], ['ROUND REST', '10']]) {
      const inp = p.getByLabel(label, { exact: true }); await inp.click(); await inp.fill(val); await inp.press('Enter');
    }
    await p.getByRole('button', { name: /START SESSION/ }).click({ timeout: 4000 }); await p.waitForTimeout(1500);
    await p.getByRole('button', { name: /SKIP/ }).first().click({ timeout: 1500 }).catch(() => {});
    await p.clock.runFor(40000); await p.waitForTimeout(400);
    await p.getByRole('button', { name: /^End session$/ }).first().dispatchEvent('click', {}, { timeout: 4000 }); await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^END SESSION$/ }).first().dispatchEvent('click', {}, { timeout: 4000 });
    for (let i = 0; i < 40; i++) { await p.clock.runFor(1000); if (/YOUR PROGRESS/.test(await p.evaluate(() => document.body.innerText))) break; }
    await p.waitForTimeout(1200);
    const t = await p.evaluate(() => document.body.innerText);
    if (!/YOUR PROGRESS/.test(t)) throw new Error('no end screen');
    if (process.env.SMOKE_DEBUG) console.log('--- end screen text:\n' + t.slice(0, 900));
    return { panel: await p.locator('[data-retention="near-miss"]').count(), text: t };
  } finally { await c.close(); }
};
// (each in its own context: the main page's text says nothing about them)
await check('new screens: held for everyone: a Fight Focus stopped after round 1 shows no near-miss panel (fake clock)', async () => {
  const r = await stopAfterRound1('');
  if (r.panel || /ROUNDS TO GO/.test(r.text)) throw new Error('a near-miss panel for a normal athlete');
});
await check('new screens: owner preview: a Fight Focus stopped after round 1 shows the near-miss panel (fake clock)', async () => {
  const r = await stopAfterRound1('&__owner=1');
  if (!r.panel) throw new Error('no near-miss panel');
  if (!/7 ROUNDS TO GO[\s\S]*RETRY[\s\S]*COME BACK FRESH TOMORROW/.test(r.text)) throw new Error('the panel does not say 7 ROUNDS TO GO, RETRY, COME BACK FRESH TOMORROW');
});
await check('new screens: fit hub has the top card, QUICK / BUILD / PROGRAMS and Cardio, each tab fits, locked', async () => {
  await fitNew(); await locked('Fit hub');
  if (!/OR START SOMETHING ELSE/.test(await text())) throw new Error('no top card');
  await page.locator('[data-guide="fit-tabs-build"]').click({ timeout: 4000 }); await S(600);
  if (!/NEW WORKOUT/.test(await text())) throw new Error('BUILD tab shows no NEW WORKOUT'); await locked('Fit hub BUILD');
  await page.locator('[data-guide="fit-tabs-prog"]').click({ timeout: 4000 }); await S(600);
  if (!/SEE ALL PROGRAMS/.test(await text())) throw new Error('PROGRAMS tab shows no SEE ALL PROGRAMS'); await locked('Fit hub PROGRAMS');
}, /Cardio/);
await check('new screens: workout builder (BUILD › NEW WORKOUT) opens, locked', async () => {
  await fitNew(); await page.locator('[data-guide="fit-tabs-build"]').click({ timeout: 4000 }); await S(600);
  await btn(/^NEW WORKOUT$/).click({ timeout: 4000 }); await S(1500); await locked('Workout Builder');
}, /BUILD|WORKOUT/);
await check('new screens: programs (SEE ALL PROGRAMS) opens', async () => {
  await fitNew(); await page.locator('[data-guide="fit-tabs-prog"]').click({ timeout: 4000 }); await S(600);
  await btn(/^SEE ALL PROGRAMS/).click({ timeout: 4000 }); await S(1800);
}, /PROGRAM/i);
await check('new screens: quick mission start (Fit hub START, then START)', async () => {
  await fitNew(); await page.locator('[data-guide="fit-today"] button', { hasText: /^START$/ }).first().click({ timeout: 4000 }); await S(1500);
  await locked('Quick Mission');
  await btn(/^START$/).click({ timeout: 4000 }); await S(4500);
}, /ROUND|WORK|EXERCISE|GET READY/);
await check('new screens: fight hub has the disciplines, FIGHT ROUNDS on top and Camp / Conditioning / Practice, locked', async () => {
  await fightNew(); await locked('Fight hub');
  for (const g of ['fh-disciplines', 'fh-top', 'fh-camp', 'fh-conditioning', 'fh-practice']) if (!(await page.locator(`[data-guide="${g}"]`).count())) throw new Error(`no ${g}`);
}, /FIGHT ROUNDS/);
await check('new screens: fight rounds COACH OFF starts the timer (Just Train)', async () => {
  await roundsNew(); await locked('Fight Rounds, coach off');
  // ON first, then OFF: the coach has to switch back off (it did not until 2026-12-16).
  await radio('Coach', /^COACH ON$/).click({ timeout: 4000 }); await S(300);
  await radio('Coach', /^COACH OFF$/).click({ timeout: 4000 }); await S(300);
  await btn(/START TIMER/).click({ timeout: 4000 }); await S(4500);
}, RUNNING);
await check('new screens: fight rounds COACH ON, "Calls the combos" starts the combos (Combo Coach)', async () => {
  await roundsNew();
  await radio('Coach', /^COACH ON$/).click({ timeout: 4000 }); await S(300);
  await radio('What the coach does', /^Calls the combos$/).click({ timeout: 4000 }); await S(300);
  await locked('Fight Rounds, coach on');
  await btn(/START COMBOS/).click({ timeout: 4000 }); await S(4500);
}, RUNNING);
await check('new screens: fight rounds COACH ON, "Sets a focus each round" starts the session (Fight Focus)', async () => {
  await roundsNew();
  await radio('Coach', /^COACH ON$/).click({ timeout: 4000 }); await S(300);
  await radio('What the coach does', /^Sets a focus each round$/).click({ timeout: 4000 }); await S(300);
  await locked('Fight Rounds, round focus');
  await btn(/START SESSION/).click({ timeout: 4000 }); await S(4500);
}, RUNNING);
await check('new screens: cardio setup fits and START RUN starts a GPS run', async () => {
  await fitNew(); await page.locator('[data-guide="fit-cardio"]').click({ timeout: 4000 }); await S(1800);
  await locked('Cardio setup');
  await btn(/START RUN|^START$/).click({ timeout: 4000 });
  for (let i = 0; i < 25; i++) { await S(1000); if (/ELAPSED|LOCKING GPS/.test(await text())) break; }
}, /GPS LIVE|GPS ACQUIRING|LOCKING GPS|ELAPSED/);
await check('new screens: settings fits one screen at 390x844 and 360x740; the Surprise bursts row is held (owner preview only)', async () => {
  await bootNew(); await btn(/^PROFILE$/).click({ timeout: 4000 }); await S(1500);
  await btn(/^⚙ SETTINGS/).click({ timeout: 4000 }); await S(1500);
  if (/SURPRISE BURSTS/.test(await text())) throw new Error('the held Surprise bursts row shows');
  await locked('Settings 390x844');
  try { await page.setViewportSize({ width: 360, height: 740 }); await S(900); await locked('Settings 360x740'); } finally { await page.setViewportSize({ width: 390, height: 844 }); await S(300); }
}, /SAVE AUDIO SETTINGS/);
await check('new screens: owner preview: settings has the Surprise bursts row and still fits at 360x740', async () => {
  await bootNew('&__owner=1'); await btn(/^PROFILE$/).click({ timeout: 4000 }); await S(1500);
  await btn(/^⚙ SETTINGS/).click({ timeout: 4000 }); await S(1500);
  if (!/SURPRISE BURSTS/.test(await text())) throw new Error('no Surprise bursts row');
  try { await page.setViewportSize({ width: 360, height: 740 }); await S(900); await locked('Settings 360x740'); } finally { await page.setViewportSize({ width: 390, height: 844 }); await S(300); }
}, /SAVE AUDIO SETTINGS/);
await check('new screens: the Arcade opens as a capsule from Home and closes back to Home', async () => {
  await bootNew(); await page.locator('[data-guide="home-arcade"]').first().click({ timeout: 5000 }); await S(3000);
  if (!/TRAINING ARCADE/.test(await text())) throw new Error('the Arcade did not open');
  await page.getByRole('button', { name: /^Back$/ }).first().click({ timeout: 4000 }); await S(1500);
}, /FIT MODE/);

await check('home', async () => { await home(); }, /FIT MODE/);
await check('fit hub', async () => { await fit(); }, /Quick Mission/i);
await check('quick mission start', async () => { await fit(); await page.locator('[data-guide="fit-quick"]').click(); await S(1200); await btn(/^START$/).click({ timeout: 4000 }); await S(4000); }, /ROUND|WORK|EXERCISE/);

// The Fit hub on the fullest day it gets: a run ghost waiting (GHOST ACTIVE
// makes the card's label row taller), Coach's Tapes on (a fourth row), a drop
// featured (the concept card) and the long Recovery Circuit title (it wraps to
// two lines on a narrow phone). On a real 412x811 phone the title was drawn
// with its bottom chopped off and the Cardio row was cut under the tab bar, so
// the stack has to FIT, not scroll: every block above the tab bar, none on top
// of another, the title whole. Boots once; the next checks only resize.
// Quick Mission is the top card now (its START, fit-quick, opens its page), so it is not a block of its own.
const FIT_BLOCKS = ['fit-today', 'fit-concept', 'fit-builder', 'fit-programs', 'fit-tapes', 'fit-cardio'];
// atYourPace: the saved AT YOUR PACE choice puts "· At your pace" on the card's
// line, so the day uses the Quick Mission pick (no earlier session, which would
// make today's pick the long Recovery Circuit) with its two-line title.
const fullFitHub = async ({ atYourPace = false } = {}) => {
  await preview();
  await page.evaluate((solo) => {
    localStorage.setItem('tm_run_ghosts_v1', JSON.stringify({ v: 1, best: {}, last: { 'mi|3|gps': { v: 1, ghostId: 'smoke', ownerId: 'me', ownerName: 'SMOKE', gender: 'male', unit: 'mi', goal: 3, surface: 'gps', totalSec: 1800, trace: [{ t: 0, d: 0 }, { t: 1800, d: 3 }], splits: [], verified: true, createdAt: Date.now() } } }));
    if (solo) localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode: 'solo' }));
    else localStorage.setItem('tm_user_stats', JSON.stringify({ xp: 0, sessions: [{ type: 'Fit Mode', date: new Date().toISOString(), xp: 50 }] }));
  }, atYourPace);
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  if (!/GHOST ACTIVE/.test(await text()) || !(atYourPace ? /At\s+your\s+pace/ : /Recovery Circuit/).test(await text())) throw new Error('the full hub did not come up (ghost badge or long title missing)');
};
const hubMetrics = () => page.evaluate((blocks) => {
  const rect = (k) => { const e = document.querySelector(`[data-guide="${k}"]`); return e ? e.getBoundingClientRect() : null; };
  const hero = document.querySelector('[data-guide="fit-today"]');
  const h1 = hero.querySelector('h1');
  const stack = hero.parentElement;
  const hb = hero.getBoundingClientRect();
  const sb = hero.querySelector('button.fm-go').getBoundingClientRect();
  const sub = [...document.querySelectorAll('[data-guide="fit-concept"] div')].find(d => d.style.whiteSpace === 'nowrap');
  const out = { cardSub: sub ? [sub.scrollWidth, sub.clientWidth] : null, navTop: rect('nav-tabs').top, h1: [h1.scrollHeight, h1.clientHeight], stack: [stack.scrollHeight, stack.clientHeight], stackBottom: stack.getBoundingClientRect().bottom, startInside: sb.top >= hb.top - 0.5 && sb.bottom <= hb.bottom + 0.5, blocks: {} };
  for (const k of blocks) { const b = rect(k); if (b) out.blocks[k] = { top: b.top, bottom: b.bottom, h: b.height }; }
  return out;
}, FIT_BLOCKS);
const resizeTo = async (w, h) => { await page.setViewportSize({ width: w, height: h }); await S(500); };
const fitsHub = (m, label) => {
  if (m.h1[0] > m.h1[1]) throw new Error(`${label}: the mission title is clipped (${m.h1[0]} > ${m.h1[1]})`);
  if (!m.startInside) throw new Error(`${label}: START sits outside the mission card`);
  if (m.cardSub && m.cardSub[0] > m.cardSub[1]) throw new Error(`${label}: the drop card's line is cut off with an ellipsis (${m.cardSub[0]} > ${m.cardSub[1]})`);
  let prev = null;
  for (const k of FIT_BLOCKS) {
    const b = m.blocks[k];
    if (!b) throw new Error(`${label}: ${k} is not on the hub`);
    if (b.bottom > m.navTop) throw new Error(`${label}: ${k} ends at ${Math.round(b.bottom)}, under the tab bar at ${Math.round(m.navTop)}`);
    if (prev && b.top < prev.bottom - 0.5) throw new Error(`${label}: ${k} overlaps the block above it`);
    if (k !== 'fit-today' && k !== 'fit-concept' && b.h < 43.5) throw new Error(`${label}: ${k} is squashed to ${Math.round(b.h)}px`);
    prev = b;
  }
  if (m.stack[0] > m.stack[1] + 1) throw new Error(`${label}: the stack needs scrolling (${m.stack[0]} > ${m.stack[1]})`);
};
await check('fit hub fits 412x811 with a ghost, Coach\'s Tapes and a drop', async () => { await fullFitHub(); await resizeTo(412, 811); fitsHub(await hubMetrics(), '412x811'); }, /Quick Mission/i);
await check('fit hub fits 412x790, 360x740 and 390x844 (the title wraps on the narrow one)', async () => {
  try { for (const [w, h] of [[412, 790], [360, 740], [390, 844]]) { await resizeTo(w, h); fitsHub(await hubMetrics(), `${w}x${h}`); } } finally { await resizeTo(390, 844); }
}, /Quick Mission/i);
// Under about 700px tall even the floors cannot fit, so the stack scrolls; the
// last row has to scroll fully clear of the tab bar and the fade above it.
await check('fit hub at 375x667 scrolls the Cardio row fully clear of the tab bar', async () => {
  try {
    await resizeTo(375, 667);
    await page.evaluate(() => { const st = document.querySelector('[data-guide="fit-today"]').parentElement; st.scrollTop = st.scrollHeight; });
    await S(400);
    const m = await hubMetrics();
    const c = m.blocks['fit-cardio'];
    if (!c || c.bottom > m.navTop || c.bottom > m.stackBottom + 1 || c.top < 0) throw new Error(`Cardio sits at ${Math.round(c?.top)}-${Math.round(c?.bottom)} after scrolling to the end; tab bar at ${Math.round(m.navTop)}`);
    const clear = await page.evaluate(() => {
      const el = document.querySelector('[data-guide="fit-cardio"]'); const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const st = document.querySelector('[data-guide="fit-today"]').parentElement;
      return { hit: !!hit && el.contains(hit), mask: getComputedStyle(st).webkitMaskImage || getComputedStyle(st).maskImage };
    });
    if (!clear.hit) throw new Error('something sits on top of the Cardio row at the end of the scroll');
    if (clear.mask && clear.mask !== 'none') throw new Error('the scroll fade is still on at the end of the scroll');
  } finally { await resizeTo(390, 844); }
}, /Quick Mission/i);
// A 320px phone is the narrowest one in use: no row subtitle may be cut off.
await check('fit hub at 320x640: no row subtitle is cut off', async () => {
  try {
    await resizeTo(320, 640);
    const cut = await page.evaluate(() => [...document.querySelectorAll('.fm-s')].filter(e => e.scrollWidth > e.clientWidth + 0.5).map(e => e.textContent));
    if (cut.length) throw new Error(`cut off at 320 wide: ${cut.join(' | ')}`);
  } finally { await resizeTo(390, 844); }
}, /Quick Mission/i);
// The gold ring ScreenGuide draws on the highlighted element (null on a step with none).
const guideRing = () => page.evaluate(() => {
  const el = [...document.querySelectorAll('body div')].find(d => d.style.position === 'fixed' && d.style.pointerEvents === 'none' && /2px solid/.test(d.style.border));
  if (!el) return null;
  const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom };
});
// The hub's "?" walks both tabs (the owner, 2026-12-05): its own tab and the
// tiles under it, then the other tab (the guide switches the hub), its tiles and
// the PRACTICE and COMBAT CONDITIONING pages, ending on the "?" of the hub it
// ended on. Reads each step's title and the target ScreenGuide lit.
const guideStep = (pg = page) => pg.evaluate(() => {
  const x = document.querySelector('[aria-label="Close guide"]');
  return x ? { title: x.nextElementSibling?.textContent || '', target: x.parentElement?.getAttribute('data-step-target') || '' } : null;
});
const walkGuide = async (pg, onStep, wait = 700) => {
  const steps = [];
  for (let i = 0; i < 45; i += 1) {
    const st = await guideStep(pg); if (!st) break;
    steps.push(st);
    if (onStep) await onStep(st, i);
    if (await pg.getByRole('button', { name: /^GOT IT/ }).count()) break;
    await pg.getByRole('button', { name: /^NEXT/ }).first().click({ timeout: 3000 }); await pg.waitForTimeout(wait);
  }
  return steps;
};
// The fit "?" lights the concept card after Cardio, BACK goes back to Cardio,
// the FIGHT MODE tab switches the hub, and GOT IT closes it on the Fight hub.
await check('fit hub guide: walks the FIT then the FIGHT tab, lights the concept card after Cardio, and GOT IT closes it', async () => {
  // Its own fullest hub (a drop live), so it also runs on its own under SMOKE_ONLY.
  await fullFitHub();
  await page.locator('[data-guide="help-icon"]').click({ timeout: 4000 }); await S(600);
  let conceptRing = 'not reached';
  const steps = await walkGuide(page, async (st) => {
    if (st.target !== 'fit-concept') return;
    const ring = await guideRing();
    const card = await page.evaluate(() => { const r = document.querySelector('[data-guide="fit-concept"]').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
    conceptRing = ring && Math.abs(ring.top - card.top) <= 14 && Math.abs(ring.bottom - card.bottom) <= 14 ? 'on the card' : `off the card (ring ${JSON.stringify(ring)}, card ${JSON.stringify(card)})`;
    await btn(/^‹ BACK/).click({ timeout: 3000 }); await S(600);
    if ((await guideStep())?.target !== 'fit-cardio') throw new Error('BACK from the concept step did not land on Cardio');
    await btn(/^NEXT/).click({ timeout: 3000 }); await S(600);
  });
  const t = steps.map((s) => s.target);
  if (t[0] !== 'mode-fit') throw new Error(`the guide opens on "${steps[0]?.title}", not the FIT MODE tab`);
  if (conceptRing !== 'on the card') throw new Error(`the concept step's ring is ${conceptRing}`);
  const ci = t.indexOf('fit-concept');
  if (t[ci - 1] !== 'fit-cardio') throw new Error(`the step before the concept step is "${steps[ci - 1]?.title}", not Cardio`);
  const go = t.indexOf('mode-fight');
  if (go < ci || !/^fh-disciplines-/.test(t[go + 1] || '')) throw new Error('the FIGHT MODE tab step does not lead to the Fight hub\'s discipline tabs');
  for (const pg of ['pm-upnext', 'ccs-style']) if (!t.includes(pg)) throw new Error(`the guide never opens the page with ${pg}`);
  if (t[t.length - 1] !== 'help-icon') throw new Error(`the guide ends on "${steps[steps.length - 1]?.title}"`);
  await btn(/^GOT IT/).click({ timeout: 3000 }); await S(500);
  if (await page.locator('[aria-label="Close guide"]').count()) throw new Error('GOT IT did not close the guide');
  // Back to the Fit hub for the checks after this one.
  await page.locator('[data-guide="mode-fit"]').click({ timeout: 4000 }); await S(1200);
}, /Quick Mission/i);
// Every tap on the hub is a real 44px one: the three header controls (four
// points 16px / 20px off each one's centre) and the card's START.
const hitsFor = (selector, pointsFor) => page.evaluate(({ selector, pointsFor }) => {
  const b = [...document.querySelectorAll(selector)][0];
  if (!b) return 'missing';
  const r = b.getBoundingClientRect(); const vis = b.querySelector('svg')?.getBoundingClientRect() || r;
  const pts = pointsFor === 'column'
    ? [1, 6, 11, 22, 33, 40].map(dy => [r.left + r.width / 2, r.top + dy])
    : [[-16, -20], [16, -20], [-16, 20], [16, 20]].map(([dx, dy]) => [vis.left + vis.width / 2 + dx, vis.top + vis.height / 2 + dy]);
  return pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return e && b.contains(e) ? 1 : 0; }).join('');
}, { selector, pointsFor });
await check('fit hub taps: START and the header buttons reach 44px, and there is no SURPRISE ME / ADJUST row', async () => {
  try {
  await resizeTo(412, 811);
  const hit = await hitsFor('[data-guide="fit-today"] button.fm-go', 'column');
  if (hit !== '111111') throw new Error(`START only answers some of its 44px (top to bottom: ${hit})`);
  for (const [name, sel] of [['Back', 'button[aria-label="Back"]'], ['help', '[data-guide="help-icon"]'], ['Home', 'button[aria-label="Home"]']]) {
    const hit = await hitsFor(sel, 'corners');
    if (hit !== '1111') throw new Error(`the ${name} button is under 44px to tap (${hit})`);
  }
  const t = await page.evaluate(() => document.querySelector('[data-guide="fit-today"]').parentElement.innerText);
  if (/SURPRISE ME|ADJUST/.test(t)) throw new Error('the hub still shows SURPRISE ME or ADJUST');
  if (!/Today.s workout, built for you in seconds\./.test(t)) throw new Error('the card has no purpose line');
  } finally { await resizeTo(390, 844); }
}, /Quick Mission/i);

// The Fight hub on its fullest day (owner preview: Coach's Tapes row plus the
// drop card). Same rule as the Fit hub: it sizes to the phone, so nothing sits
// under the tab bar and nothing is on top of anything; on a very short phone it
// scrolls, fully clear of the bar, with a fade as the hint.
const FIGHT_BLOCKS = ['fight-concept', 'fh-just-train', 'fh-fight-focus', 'fh-combo', 'fh-camp', 'fh-tapes', 'fh-practice', 'fh-conditioning'];
const fightMetrics = () => page.evaluate((blocks) => {
  const rect = (k) => { const e = document.querySelector(`[data-guide="${k}"]`); return e ? e.getBoundingClientRect() : null; };
  const stack = document.querySelector('[data-guide="fh-disciplines"]').parentElement;
  const sub = [...document.querySelectorAll('[data-guide="fight-concept"] div')].find(d => d.style.whiteSpace === 'nowrap');
  const out = { navTop: rect('nav-tabs').top, stack: [stack.scrollHeight, stack.clientHeight], stackTop: stack.getBoundingClientRect().top, stackBottom: stack.getBoundingClientRect().bottom, cardSub: sub ? [sub.scrollWidth, sub.clientWidth] : null, mask: getComputedStyle(stack).webkitMaskImage, blocks: {} };
  for (const k of blocks) { const b = rect(k); if (b) out.blocks[k] = { top: b.top, bottom: b.bottom, h: b.height }; }
  return out;
}, FIGHT_BLOCKS);
const fightFits = (m, label) => {
  let prev = null;
  for (const k of FIGHT_BLOCKS) {
    const b = m.blocks[k];
    if (!b) throw new Error(`${label}: ${k} is not on the Fight hub`);
    if (b.bottom > m.navTop) throw new Error(`${label}: ${k} ends at ${Math.round(b.bottom)}, under the tab bar at ${Math.round(m.navTop)}`);
    if (prev && b.top < prev.bottom - 0.5 && k !== 'fh-conditioning') throw new Error(`${label}: ${k} overlaps the block above it`);
    const floor = k === 'fight-concept' ? 75.5 : k === 'fh-camp' ? 55.5 : /^fh-(practice|conditioning)$/.test(k) ? 83.5 : 47.5;
    if (b.h < floor) throw new Error(`${label}: ${k} is squashed to ${Math.round(b.h)}px`);
    prev = b;
  }
  if (m.stack[0] > m.stack[1] + 1) throw new Error(`${label}: the stack needs scrolling (${m.stack[0]} > ${m.stack[1]})`);
  if (m.cardSub && m.cardSub[0] > m.cardSub[1]) throw new Error(`${label}: the drop card's line is cut off with an ellipsis`);
};
await check('fight hub fits 412x811, 390x844 and 360x740 with Coach\'s Tapes and a drop', async () => {
  try {
    await page.locator('[data-guide="mode-fight"]').click({ timeout: 4000 }); await S(1200);
    for (const [w, h] of [[412, 811], [390, 844], [360, 740]]) { await resizeTo(w, h); fightFits(await fightMetrics(), `${w}x${h}`); }
  } finally { await resizeTo(390, 844); }
}, /FIGHT MODE/);
await check('fight hub at 375x667 scrolls the tiles fully clear of the tab bar, with a fade hint', async () => {
  try {
    await resizeTo(375, 667);
    const rest = await fightMetrics();
    if (rest.stack[0] <= rest.stack[1] || !rest.mask || rest.mask === 'none') throw new Error('a stack that scrolls shows no fade hint');
    await page.evaluate(() => { const st = document.querySelector('[data-guide="fh-disciplines"]').parentElement; st.scrollTop = st.scrollHeight; });
    await S(400);
    const m = await fightMetrics();
    const t = m.blocks['fh-conditioning'];
    if (!t || t.bottom > m.navTop || t.bottom > m.stackBottom + 1) throw new Error(`the tiles end at ${Math.round(t?.bottom)} after scrolling to the end; stack ends ${Math.round(m.stackBottom)}, tab bar at ${Math.round(m.navTop)}`);
    if (m.mask && m.mask !== 'none') throw new Error('the scroll fade is still on at the end of the scroll');
  } finally { await resizeTo(390, 844); }
}, /FIGHT MODE/);
// The Fight "?" walks the Fight tab first (and its pages), and on a phone
// where the stack scrolls every ring on a hub tile must still sit on the stack,
// not over the header or under the tab bar (the guide scrolls each target into
// the stack first). Its concept step lights the card; it ends on the Fit hub.
const walkFightGuide = async (label) => {
  await page.locator('[data-guide="mode-fight"]').click({ timeout: 4000 }).catch(() => {}); await S(900);
  await page.locator('button[aria-label="How this screen works"]').click({ timeout: 4000 }); await S(700);
  let concept = 'not reached';
  const steps = await walkGuide(page, async (st) => {
    // Every lit step, tabs and page steps too, has its ring: a page step whose
    // anchor went missing would otherwise sit dim for 6 s and skip itself.
    if (st.target && !(await guideRing())) throw new Error(`${label}: "${st.title}" (${st.target}) has no spotlight`);
    if (!FIGHT_BLOCKS.includes(st.target)) return;
    const m = await fightMetrics(); const ring = await guideRing();
    if (!ring) throw new Error(`${label}: "${st.title}" has no spotlight`);
    if (ring.top < m.stackTop - 12 || ring.bottom > Math.min(m.stackBottom, m.navTop) + 12) throw new Error(`${label}: "${st.title}" is lit at ${Math.round(ring.top)}-${Math.round(ring.bottom)}, outside the stack ${Math.round(m.stackTop)}-${Math.round(m.stackBottom)}`);
    if (st.target === 'fight-concept') {
      const card = await page.evaluate(() => { const r = document.querySelector('[data-guide="fight-concept"]').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
      concept = Math.abs(ring.top - card.top) <= 14 && Math.abs(ring.bottom - card.bottom) <= 14 ? 'on the card' : 'off the card';
    }
  });
  if (steps[0]?.target !== 'mode-fight') throw new Error(`${label}: the guide opens on "${steps[0]?.title}", not the FIGHT MODE tab`);
  if (concept !== 'on the card') throw new Error(`${label}: the concept step's ring is ${concept}`);
  if (steps[steps.length - 1]?.target !== 'help-icon') throw new Error(`${label}: the guide ends on "${steps[steps.length - 1]?.title}"`);
  await btn(/^GOT IT/).click({ timeout: 3000 }); await S(500);
  if (await page.locator('[aria-label="Close guide"]').count()) throw new Error(`${label}: GOT IT did not close the guide`);
};
await check('fight hub guide: every ring on the stack at 375x667 (scrolling) and 360x740, the concept card lit, ending on the Fit hub', async () => {
  // The owner preview (Coach's Tapes row plus the drop card), as the fit checks above.
  await fullFitHub();
  try { for (const [w, h] of [[375, 667], [360, 740]]) { await resizeTo(w, h); await walkFightGuide(`${w}x${h}`); } } finally { await resizeTo(390, 844); }
}, /FIT MODE/);

// A guide's page tour must enter a page the way its tile does (review,
// 2026-12-06). Home's START replays a Cardio run with autoStart; after that
// run, the Fit "?"'s CARDIO look-inside opened the page with the stale entry
// and started a new run by itself. And a paused Cardio run lost its slot when
// the tour only showed the page. The hub's "?" closes on the tab it opened on.
const pausedScreens = () => page.evaluate(() => { try { const v = JSON.parse(localStorage.getItem('trainingModePausedSession') || '[]'); return (Array.isArray(v) ? v : [v]).map((x) => x?.screen); } catch { return []; } });
const guideTo = async (target) => {
  for (let i = 0; i < 30; i += 1) {
    const st = await guideStep(); if (!st) throw new Error(`the guide closed before ${target}`);
    if (st.target === target || (target.endsWith('-') && st.target.startsWith(target))) return st;
    await btn(/^NEXT/).click({ timeout: 3000 }); await S(500);
  }
  throw new Error(`the guide never reached ${target}`);
};
const replayCardio = async () => {
  await boot();
  await page.evaluate(() => localStorage.setItem('tm_last_session_v1', JSON.stringify({ kind: 'cardio', at: Date.now() - 60000, disc: null, cfg: { setup: { categoryId: 'running' } } })));
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1800);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await page.locator('[data-guide="home-continue"] button', { hasText: /START/ }).first().click({ timeout: 4000 });
  // The run clock starts once the coach's intro has played (ELAPSED, END live).
  for (let i = 0; i < 40; i += 1) { await S(800); if (/\nELAPSED\n/.test(await text())) { await S(1500); return; } }
  throw new Error('Home\'s START did not start the Cardio run');
};
const lookInsideCardio = async () => {
  await page.locator('[data-guide="nav-tabs"] button').nth(1).click({ timeout: 4000 }); await S(1500);
  if (!(await page.locator('[data-guide="fit-cardio"]').count())) throw new Error('TRAIN did not open the Fit hub');
  await page.locator('[data-guide="help-icon"]').click({ timeout: 4000 }); await S(700);
  await guideTo('fit-cardio');
  const r = await page.locator('[data-guide="fit-cardio"]').boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await S(2500);
};
await check('guide page tour: CARDIO after a Home START replay opens the setup, not a new run', async () => {
  await replayCardio();
  await btn(/^END$/).click({ timeout: 4000 }); await S(1500);
  await btn(/CONTINUE/).click({ timeout: 4000 }).catch(() => {}); await S(1200);
  const lastAt = await page.evaluate(() => JSON.parse(localStorage.getItem('tm_last_session_v1') || '{}').at);
  await lookInsideCardio();
  if ((await guideStep())?.target !== 'cm-method') throw new Error(`the CARDIO look-inside is on "${(await guideStep())?.title}", not ACTIVITY on the setup`);
  if (/GPS LIVE|LOCKING GPS|STARTING…/.test(await text()) || !(await page.locator('[data-guide="cm-method"]').count())) throw new Error('the guide opened the CARDIO page and a run started by itself');
  if (await page.evaluate(() => JSON.parse(localStorage.getItem('tm_last_session_v1') || '{}').at) !== lastAt) throw new Error('the guide\'s visit wrote a new "last session"');
  // Closed on the page: back on the Fit hub it was opened from.
  await page.locator('[aria-label="Close guide"]').click({ timeout: 3000 }); await S(800);
  if (!(await page.locator('[data-guide="fit-cardio"]').count())) throw new Error('closing the guide on the CARDIO page did not return to the Fit hub');
}, /FIT MODE/);
await check('guide page tour: a paused Cardio run keeps its slot when the tour shows the CARDIO page', async () => {
  await replayCardio();
  // HOME mid-run pauses it (the RESUME slot).
  await page.locator('[data-guide="nav-tabs"] button').first().click({ timeout: 4000 }); await S(1200);
  if (!(await pausedScreens()).includes('cardio_mode')) throw new Error('HOME mid-run did not pause the Cardio run');
  await lookInsideCardio();
  for (let i = 0; i < 4 && (await guideStep())?.target?.startsWith('cm-'); i += 1) { await btn(/^NEXT/).click({ timeout: 3000 }); await S(600); }
  await page.locator('[aria-label="Close guide"]').click({ timeout: 3000 }); await S(800);
  if (!(await pausedScreens()).includes('cardio_mode')) throw new Error('the guide\'s visit to the CARDIO page dropped the paused Cardio run');
}, /FIT MODE/);
await check('hub guide: closing the Fit "?" on the Fight tab (or with GOT IT) goes back to the Fit hub', async () => {
  await fit();
  await page.locator('[data-guide="help-icon"]').click({ timeout: 4000 }); await S(700);
  await guideTo('fh-disciplines-');
  await page.locator('[aria-label="Close guide"]').click({ timeout: 3000 }); await S(900);
  if (!(await page.locator('[data-guide="fit-cardio"]').count())) throw new Error('closing on a Fight tab step left the athlete on the Fight hub');
  await page.locator('[data-guide="help-icon"]').click({ timeout: 4000 }); await S(700);
  await walkGuide(page, null, 450);
  await btn(/^GOT IT/).click({ timeout: 3000 }); await S(900);
  if (!(await page.locator('[data-guide="fit-cardio"]').count())) throw new Error('GOT IT on the Fight hub\'s last step left the athlete on the Fight hub');
}, /FIT MODE/);

// A drop that ends while a hub is open (the last window closes at midnight on
// 2027-11-25): card, gap and the guide's last step have to go together. The
// hub is on screen across midnight, then anything re-renders it.
const overMidnight = async (mode, rerender, lastTarget) => {
  // Its own context: a page's clock is the whole context's, and every check
  // after this one has to run on today's date.
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx2.addInitScript(seedStorage);
  const p2 = await ctx2.newPage();
  try {
    await p2.clock.install({ time: new Date('2027-11-25T23:59:40') });
    await p2.goto(BASE + '?__reset=1', { waitUntil: 'networkidle' }); await p2.waitForTimeout(2000);
    await p2.waitForTimeout(1500);
    await p2.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
    await tapSide(p2, mode === 'fit' ? 'FIT MODE' : 'FIGHT MODE'); await p2.waitForTimeout(1200);
    const card = `[data-guide="${mode}-concept"]`;
    if (!(await p2.locator(card).count())) throw new Error('the drop card is not on the hub before midnight');
    await p2.clock.fastForward(30000); await p2.waitForTimeout(300);
    await rerender(p2); await p2.waitForTimeout(500);
    if (await p2.locator(card).count()) throw new Error('the drop card is still on the hub after the drop ended');
    await p2.locator('button[aria-label="How this screen works"]').click({ timeout: 4000 }); await p2.waitForTimeout(700);
    const steps = await walkGuide(p2, null, 450);
    if (steps.some(s => /concept/.test(s.target))) throw new Error('the guide still has a concept step after the drop ended');
    if (steps[steps.length - 1]?.target !== lastTarget) throw new Error(`the guide ends on "${steps[steps.length - 1]?.title}" after the drop ended`);
  } finally { await ctx2.close(); }
};
// The hub guides walk both tabs now (2026-12-05), so each ends on the other hub's "?".
await check('fit hub: a drop ending while it is open leaves no card and a guide with no concept step', async () => {
  // Opening and closing the guide re-renders the hub (it has no SURPRISE ME to tap any more).
  await overMidnight('fit', async (p2) => { await p2.locator('[data-guide="help-icon"]').click(); await p2.waitForTimeout(400); await p2.locator('[aria-label="Close guide"]').click(); }, 'help-icon');
}, /FIGHT MODE|FIT MODE/);
await check('fight hub: a drop ending while it is open leaves no card and a guide with no concept step', async () => {
  await overMidnight('fight', (p2) => p2.locator('[aria-label="Discipline"] [role="tab"]').nth(1).click(), 'help-icon');
}, /FIGHT MODE|FIT MODE/);

// Quick Mission v2 ships behind data/qmV2 (owner preview until the flag
// flips). The library check reads the flag, so it never needs editing when
// the owner turns v2 on for everyone.
const V2_PUBLIC = /QM_V2_FOR_EVERYONE\s*=\s*true/.test(
  fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components', 'training-mode', 'data', 'qmV2.js'), 'utf8'));
const quick = async () => { await fit(); await qmPage(); };
// Every owner check starts clean: preview() boots with wiped storage.
// The preview turns the workout card on (switch fitCard); these checks are
// about the Mission Library page, so they hold the card off (tm_preview_off).
const ownerQuick = async () => {
  await preview();
  await page.evaluate(() => localStorage.setItem('tm_preview_off', 'fitCard'));
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 3000 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  await qmPage();
};
// The MISSION LIBRARY sheet (MissionLibrarySheet). Its rows are role="radio"
// named by the title, plus a YOUR PACE ONLY or PRO pill, so the patterns are anchored
// at the start only. A row tap only highlights it; PUT ON CARD brings it to
// the page card, the sheet's own START runs it.
const sheet = () => page.getByRole('dialog', { name: 'Mission library' });
const library = async () => { await page.locator('[data-guide="qm-library"]').click({ timeout: 4000 }); await S(700); };
const pickRow = async (re) => { await library(); await sheet().getByRole('radio', { name: re }).click({ timeout: 4000 }); await S(300); };
const putOnCard = async (re) => { await pickRow(re); await sheet().getByRole('button', { name: 'PUT ON CARD' }).click({ timeout: 4000 }); await S(600); };
// The Quick Mission rows the stats bank holds (one per run banked).
const qmRows = () => page.evaluate(() => { try { return (JSON.parse(localStorage.getItem('tm_user_stats') || '{}').sessions || []).filter(s => s.type === 'Quick Mission'); } catch { return []; } });
// A tap that may find its button disabled or gone (the finish bell): it must not end the run again.
const tryTap = (loc) => loc.click({ timeout: 800 }).catch(() => {});
// The page: the card (▾ SEE ALL opens it in place, ADJUST sits on the open
// card), GEAR (a radio strip) and TIME (a range input, 5 to 60 by 1).
const card = () => page.locator('[data-guide="qm-card"]');
const gearKey = (name) => page.locator('[data-guide="qm-gear"]').getByRole('radio', { name, exact: true });
const slider = () => page.locator('[data-guide="qm-time"] input[type="range"]');
const expand = async () => { if (await page.locator('[data-guide="qm-expand"]').getAttribute('aria-expanded') !== 'true') { await page.locator('[data-guide="qm-expand"]').click({ timeout: 4000 }); await S(600); } };
const adjustSheet = () => page.getByRole('dialog', { name: 'Adjust' });
const adjust = async () => { await expand(); await page.locator('[data-guide="qm-adjust"]').click({ timeout: 4000 }); await S(500); };
const done = async () => { await adjustSheet().getByRole('button', { name: /DONE/ }).click({ timeout: 4000 }); await S(400); };
const timeTo = async (mins) => {
  await slider().focus();
  for (let i = 0; i < 70; i++) {
    const v = Number(await slider().inputValue());
    if (v === mins) return;
    await page.keyboard.press(v < mins ? 'ArrowRight' : 'ArrowLeft'); await S(30);
  }
  throw new Error(`TIME never reached ${mins}`);
};
await check('quick mission: library matches the flag', async () => {
  await quick(); await library();
  const t = await sheet().innerText();
  if (V2_PUBLIC !== /MISSIONS\s*\d+/.test(t)) throw new Error(V2_PUBLIC ? 'no MISSIONS in the library' : 'v2 missions in the library while QM_V2_FOR_EVERYONE is false');
  if (!/MISSION LIBRARY · \d+/.test(t) || !/Ready-made workouts\./.test(t)) throw new Error('the library header is not MISSION LIBRARY · n with its line');
}, /CLASSICS/);
await check('quick mission: back closes the library first', async () => {
  await quick(); await library();
  // A modal: Tab never reaches the page behind it, and closing hands focus
  // back to the folder row.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (!await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))) throw new Error(`Tab ${i + 1} left the library`);
  }
  await page.keyboard.press('Escape'); await S(400);
  if (await sheet().count()) throw new Error('Escape left the library open');
  if (await page.evaluate(() => document.activeElement?.getAttribute('data-guide')) !== 'qm-library') throw new Error('focus did not come back to MISSION LIBRARY');
  // The header's back arrow sits under the sheet's backdrop: call it directly.
  await library(); await page.evaluate(() => document.querySelector('button[aria-label="Back"]').click()); await S(500);
  if (await sheet().count()) throw new Error('Back left the library open');
}, /MISSION LIBRARY/);
await check('quick mission: the first page is the card, GEAR, TIME and the library', async () => {
  await quick();
  const t = await page.evaluate(() => document.querySelector('.no-scrollbar').innerText);
  if (/BUILD YOUR OWN|ADD CARDIO|FOCUS|LEVEL/.test(t)) throw new Error('the old keys or ADD CARDIO are still on the page');
  if (await card().locator('ol > li').count() !== 3) throw new Error('the closed card does not list 3 moves');
  if (await slider().getAttribute('aria-valuetext') !== '20 minutes') throw new Error('TIME does not open on 20 minutes');
  if ((await slider().boundingBox()).height < 44) throw new Error('the TIME slider is under 44px tall');
}, /SEE ALL \d+ MOVES|SEE MORE/);
// GUIDED | AT YOUR PACE (data/soloFromGenerated). The choice sits on the first
// page, right above START: GUIDED is the coach, AT YOUR PACE the moves and a
// timer. It is remembered, ADJUST keeps in step with it, today's mission runs
// both ways, a classic stays with the coach and a your-pace-only mission shows
// AT YOUR PACE selected. Stored and routed as 'solo' (the words on screen are
// AT YOUR PACE).
const modeSwitch = () => page.getByRole('radiogroup', { name: 'Run mode' });
const modeKey = (name) => modeSwitch().getByRole('radio', { name, exact: true });
const modeHelp = () => page.locator('#qm-how-help').innerText();
const GUIDED_LINE = 'The coach calls every move and keeps time.';
const PACE_LINE = 'The moves and a timer. Beeps, no coach voice.';
// The move names on the card, after ▾ SEE ALL opens it.
const cardMoves = async () => { await expand(); return card().locator('ol > li > span:nth-child(2)').allInnerTexts(); };
// The moves the run screen lists (its rows are 1, 2… then a name).
const runMoves = (t) => [...t.matchAll(/\n\d{1,2}\n([^\n]+)\n/g)].map(m => m[1]);
// Move the app's clock on without waiting: the run screen counts Date.now().
const jump = (ms) => page.evaluate((d) => { if (window.__off === undefined) { const r = Date.now.bind(Date); window.__off = 0; Date.now = () => r() + window.__off; } window.__off += d; }, ms);
const nav = () => page.evaluate(() => document.querySelector('[data-guide="nav-tabs"]').getBoundingClientRect().top);
// An AT YOUR PACE start (docs/quick-mission/PACE-FLOW.md) goes WARM-UP (5:00, SKIP WARM-UP) -> WORKOUTS (every move, "i",
// START) -> GET READY (5 s, longer with a voice on) -> the run. paceThrough() walks all of that after the tap that started
// it and returns when the run's own clock (role="timer", "Clock 0:00") is on screen: GET READY's ring is no timer. A check
// that reads the notes, the pace targets or the load takes the steps apart: paceSkip() (warm-up, on to WORKOUTS), paceInfo()
// (the "i" sheet's text, closed again) and paceGo() (START). A run brought back from a pause or a reload uses none of it.
const runClock = () => page.locator('[role="timer"][aria-label^="Clock"]').first();
const paceSkip = async () => {
  await btn(/^SKIP WARM-UP$/).click({ timeout: 8000 });
  await page.locator('[data-pace-workouts]').waitFor({ timeout: 4000 });
};
const paceInfo = async () => {
  await page.getByRole('button', { name: 'About this workout' }).click({ timeout: 4000 });
  const info = await page.locator('[data-pace-info]').innerText({ timeout: 4000 });
  await page.getByRole('dialog', { name: 'ABOUT THIS WORKOUT' }).getByRole('button', { name: 'Close' }).click({ timeout: 4000 }); await S(300);
  return info;
};
const paceGo = async () => {
  await btn(/^START$/).click({ timeout: 4000 });
  await runClock().waitFor({ timeout: 25000 }); await S(300);
};
const paceThrough = async () => { await paceSkip(); await paceGo(); };
// A resumed run opens in the run itself: no warm-up, no WORKOUTS, no GET READY.
const inTheRun = async (t) => !/SKIP WARM-UP|GET READY/.test(t) && !(await page.locator('[data-pace-workouts]').count()) && await runClock().count() > 0;
const startPace = async () => { await btn(/^START$/).click({ timeout: 4000 }); await paceThrough(); };
await check('quick mission: GUIDED | AT YOUR PACE is on the first page and the whole page stays above the tab bar', async () => {
  await quick();
  try {
    for (const [w, h] of [[412, 811], [390, 844], [360, 740]]) {
      await resizeTo(w, h);
      for (const m of ['GUIDED', 'AT YOUR PACE']) {
        await modeKey(m).click({ timeout: 4000 }); await S(300);
        const g = await page.evaluate(() => {
          const r = (e) => e.getBoundingClientRect();
          const sw = document.querySelector('[role="radiogroup"][aria-label="Run mode"]');
          const start = [...document.querySelectorAll('button')].find(b => /^START$/.test(b.textContent.trim()));
          return {
            nav: r(document.querySelector('[data-guide="nav-tabs"]')).top, start: r(start), lib: r(document.querySelector('[data-guide="qm-library"]')),
            sw: r(sw), segs: [...sw.querySelectorAll('[role="radio"]')].map(b => r(b).height), how: r(document.querySelector('[data-guide="qm-how"]')),
            gear: r(document.querySelector('[data-guide="qm-gear"]')), time: r(document.querySelector('[data-guide="qm-time"]')),
            chip: r([...document.querySelectorAll('button')].find(b => /BETA/.test(b.textContent))),
            help: r(document.querySelector('#qm-how-help')),
          };
        });
        const at = `${w}x${h} ${m}`;
        if (g.sw.height < 43.5 || g.segs.some(s => s < 43.5)) throw new Error(`${at}: the switch is ${g.sw.height}px tall (segments ${g.segs})`);
        if (g.start.bottom > g.nav || g.start.height < 43.5) throw new Error(`${at}: START ends at ${Math.round(g.start.bottom)}, the tab bar starts at ${Math.round(g.nav)}`);
        if (g.sw.bottom > g.start.top) throw new Error(`${at}: the switch is not above START`);
        if (g.lib.bottom > g.nav + 0.5) throw new Error(`${at}: the library row ends at ${Math.round(g.lib.bottom)}, under the tab bar at ${Math.round(g.nav)}`);
        if (g.gear.bottom > g.time.top + 0.5 || g.time.bottom > g.lib.top + 0.5) throw new Error(`${at}: GEAR, TIME and the library overlap`);
        // The floating BETA chip (left edge, 37px over the tab bar) must not sit on the library row.
        if (g.chip.right > g.lib.left && g.chip.left < g.lib.right && g.chip.bottom > g.lib.top && g.chip.top < g.lib.bottom - 0.5) throw new Error(`${at}: the BETA chip (${Math.round(g.chip.top)}-${Math.round(g.chip.bottom)}) sits on the library row (${Math.round(g.lib.top)}-${Math.round(g.lib.bottom)})`);
        if (g.help.height > 20) throw new Error(`${at}: the line under the switch wraps to ${Math.round(g.help.height)}px`);
        if (await modeHelp() !== (m === 'GUIDED' ? GUIDED_LINE : PACE_LINE)) throw new Error(`${at}: the line under the switch is not the ${m} one`);
      }
    }
  } finally { await resizeTo(390, 844); }
}, /GUIDED/);
await check('quick mission: a closed card with exactly three moves says SEE ALL 3 MOVES where a short phone hides one', async () => {
  await quick(); await putOnCard(V2_PUBLIC ? /^BEST OF 3/ : /^HALF MURPH/);
  const moves = () => page.evaluate(() => ({ all: document.querySelectorAll('#qm-moves > li').length, shown: [...document.querySelectorAll('#qm-moves > li')].filter(li => li.offsetParent !== null).length }));
  if ((await moves()).all !== 3) return; // the mission has changed; the rule is held for three moves only
  try {
    await resizeTo(360, 740);
    const small = await moves(); const smallLabel = await page.locator('[data-guide="qm-expand"]').innerText();
    if (small.shown < 3 && !/SEE ALL 3 MOVES/.test(smallLabel)) throw new Error(`360x740 shows ${small.shown} of 3 moves under "${smallLabel}"`);
    await resizeTo(412, 811);
    const tall = await moves(); const tallLabel = await page.locator('[data-guide="qm-expand"]').innerText();
    if (tall.shown !== 3 || !/SEE MORE/.test(tallLabel)) throw new Error(`412x811 shows ${tall.shown} of 3 moves under "${tallLabel}"`);
  } finally { await resizeTo(390, 844); }
}, /SEE ALL \d+ MOVES|SEE MORE/);
await check('quick mission: GUIDED is the default, and the choice is remembered, with ADJUST in step', async () => {
  await quick();
  if (await modeKey('GUIDED').getAttribute('aria-checked') !== 'true' || await modeKey('AT YOUR PACE').getAttribute('aria-checked') !== 'false') throw new Error('GUIDED is not the default');
  await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  if (await page.evaluate(() => JSON.parse(localStorage.getItem('tm_qm_shelf_v1') || '{}').mode) !== 'solo') throw new Error('AT YOUR PACE was not saved (stored as solo)');
  await adjust();
  const how = adjustSheet().getByRole('radiogroup', { name: 'Run mode' });
  if (await how.getByRole('radio', { name: 'AT YOUR PACE', exact: true }).getAttribute('aria-checked') !== 'true') throw new Error('ADJUST does not show AT YOUR PACE');
  if (!(await adjustSheet().innerText()).includes(PACE_LINE)) throw new Error('ADJUST does not say what AT YOUR PACE does');
  await how.getByRole('radio', { name: 'GUIDED', exact: true }).click({ timeout: 4000 }); await S(300); await done();
  if (await modeKey('GUIDED').getAttribute('aria-checked') !== 'true' || await modeHelp() !== GUIDED_LINE) throw new Error('GUIDED in ADJUST did not reach the page');
  await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await page.locator('button[aria-label="Back"]').click({ timeout: 3000 }); await S(800);
  await qmPage();
  if (await modeKey('AT YOUR PACE').getAttribute('aria-checked') !== 'true' || await modeHelp() !== PACE_LINE) throw new Error('AT YOUR PACE did not come back on the next visit');
}, /AT YOUR PACE/);
await check('quick mission: a classic stays with the coach, and says why', async () => {
  await quick(); await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await putOnCard(/^MURPH$/);
  if (await modeKey('GUIDED').getAttribute('aria-checked') !== 'true' || await modeKey('AT YOUR PACE').getAttribute('aria-disabled') !== 'true') throw new Error('Murph is not GUIDED with AT YOUR PACE dimmed');
  if (await modeHelp() !== 'This classic runs with the coach.') throw new Error('no reason under the dimmed switch');
  await modeKey('AT YOUR PACE').click({ force: true, timeout: 4000 }); await S(300);
  if (await modeKey('GUIDED').getAttribute('aria-checked') !== 'true' || await page.evaluate(() => JSON.parse(localStorage.getItem('tm_qm_shelf_v1') || '{}').mode) !== 'solo') throw new Error('tapping the dimmed segment changed something');
  await btn(/^START$/).click({ timeout: 4000 }); await S(4000);
  if (/AT YOUR PACE/.test(await text())) throw new Error('a classic ran at your pace');
}, /ROUND|EXERCISE|MILE|PREPARING|GET READY/);
await check('quick mission: the library says how START will run the highlighted mission', async () => {
  await quick();
  const lineOf = async () => (await sheet().locator('#ml-sub').innerText()).replace(/\s+/g, ' ');
  await pickRow(V2_PUBLIC ? /^ONE-BELL 300/ : /^HALF MURPH/);
  if (V2_PUBLIC && !/START runs it GUIDED\./.test(await lineOf())) throw new Error(`GUIDED saved: the library says "${await lineOf()}"`);
  await sheet().getByRole('button', { name: 'Close' }).click({ timeout: 4000 }); await S(500);
  await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await pickRow(V2_PUBLIC ? /^ONE-BELL 300/ : /^HALF MURPH/);
  if (V2_PUBLIC && !/START runs it AT YOUR PACE\./.test(await lineOf())) throw new Error(`AT YOUR PACE saved: the library says "${await lineOf()}"`);
  await sheet().getByRole('radio', { name: /^MURPH|^HALF MURPH/ }).first().click({ timeout: 4000 }); await S(300);
  if (!/START runs this one with the coach\./.test(await lineOf())) throw new Error(`a classic: the library says "${await lineOf()}"`);
}, /CLASSICS|MISSION LIBRARY/);
// ── MAX OUT ─────────────────────────────────────────────────────────────────
// Five max-rep workouts on the library's MAX OUT chip, run GUIDED (the coach
// calls the move, DONE ends the set, HOW MANY REPS? takes the reps, SAVE starts
// the rest) and AT YOUR PACE (DONE, the sheet, a timed rest, UNDO, the last SAVE
// finishes), and Build Workout's MAX OUT button, which opens the library on the
// chip. All the MAX OUT checks sit here together. HOW MANY REPS? ignores taps for its
// first 500 ms (a double tap on DONE must not act on the sheet it opened), so a step
// waits 700 ms after DONE before it taps on the sheet.
const maxDone = () => page.locator('[data-guide="qma-done"]');
// The library's row names, in order (each row's accessible name is its title).
const rowNames = () => sheet().getByRole('radiogroup', { name: 'Missions' }).getByRole('radio').evaluateAll(els => els.map(e => (e.getAttribute('aria-label') || '').trim()));
const repsSheet = () => page.getByRole('dialog', { name: 'How many reps' });
const startAtPace = async () => {
  await ownerQuick(); await putOnCard(/^BOSS RUSH/);
  await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await btn(/^START$/).click({ timeout: 4000 });
  await paceSkip();
  const info = await paceInfo();
  await paceGo();
  return info;
};
// The run screen's list (docs/quick-mission/PACE-LOOK.md): the lit row is the move in hand, the rows before it are ticked ("Done").
const litRow = () => page.locator('[data-run-list] [data-now="true"]').innerText();
const tickedRows = () => page.locator('[data-run-list] [aria-label="Done"]').count();
await check('max out: the MAX OUT chip lists the five workouts and their rows', async () => {
  await ownerQuick(); await library();
  const chip = sheet().getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: /^MAX OUT/ });
  if (!/5/.test(await chip.innerText())) throw new Error('the MAX OUT chip does not count 5');
  await chip.click({ timeout: 4000 }); await S(400);
  const rows = await rowNames();
  if (JSON.stringify(rows) !== JSON.stringify(['BOSS RUSH', 'HEALTH BAR', 'COMBO METER', 'TANK MODE', 'DUAL WIELD'])) throw new Error(`the chip lists ${rows.join(', ')}`);
  if (!/~13 MIN · NO GEAR · MAX REPS/.test(await sheet().innerText())) throw new Error('BOSS RUSH has no "~13 MIN · NO GEAR · MAX REPS" row');
  await sheet().getByRole('radiogroup', { name: 'Loadout' }).getByRole('radio', { name: /^NO GEAR/ }).click({ timeout: 4000 }); await S(300);
  const one = await rowNames();
  if (JSON.stringify(one) !== JSON.stringify(['BOSS RUSH'])) throw new Error(`MAX OUT + NO GEAR lists ${one.join(', ')}`);
}, /MAX OUT/);
await check('max out: BOSS RUSH GUIDED, DONE opens HOW MANY REPS?, NOT YET goes back, SAVE starts the rest, STOP keeps the set', async () => {
  await ownerQuick(); await putOnCard(/^BOSS RUSH/);
  await expand();
  const cardText = await card().innerText();
  if (!/STATION 1/.test(cardText) || !/Push-Ups/.test(cardText) || !/MAX/.test(cardText) || !/Stop a set when your form breaks/.test(cardText)) throw new Error('the card does not show the stations, MAX and the safety line');
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  if (!await btn(/^AT YOUR PACE INSTEAD$/).count()) throw new Error('no AT YOUR PACE INSTEAD in the brief');
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  let t = await text();
  if (!/GET READY/.test(t) || !/Push-Ups/.test(t) || !/ROUND 1\/3/.test(t)) throw new Error('GET READY does not name the first station');
  await maxDone().waitFor({ timeout: 20000 });
  if (!await maxDone().isDisabled()) throw new Error('DONE is lit in the first seconds of a set');
  t = await text();
  if (!/MAX\s*\nREPS/.test(t) || !/STATION 1/.test(t) || !/UP NEXT: Air Squats · MAX/.test(t)) throw new Error('the set does not say MAX, its station and what is up next');
  await page.waitForFunction(() => { const b = document.querySelector('[data-guide="qma-done"]'); return b && !b.disabled; }, null, { timeout: 15000 });
  await maxDone().click({ timeout: 4000 }); await S(700);
  if (!await repsSheet().count() || !/HOW MANY REPS\?/.test(await text())) throw new Error('DONE did not open HOW MANY REPS?');
  await btn(/^NOT YET$/).click({ timeout: 4000 }); await S(500);
  if (await repsSheet().count() || !await maxDone().count()) throw new Error('NOT YET did not go back to the set');
  await maxDone().click({ timeout: 4000 }); await S(700);
  await page.getByRole('button', { name: 'Fewer reps' }).click({ timeout: 4000 }); await S(200);
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(1200);
  t = await text();
  if (!/REST/.test(t) || !/UP NEXT · STATION 2/.test(t) || !/Air Squats/.test(t)) throw new Error('SAVE did not start the rest with the next station up');
  await page.locator('[data-guide="qma-stop"]').click({ timeout: 4000 }); await S(500);
  if (!/Your saved sets count\./.test(await text())) throw new Error('the STOP sheet does not say the saved sets count');
  await btn(/^END MISSION$/).click({ timeout: 4000 }); await S(2500);
  t = await text();
  if (!/TOTAL REPS/.test(t) || !/SETS 1\/9/.test(t) || !/PUSH-UPS \d+/.test(t)) throw new Error('the finish does not show TOTAL REPS and SETS 1/9');
  const rows = await qmRows();
  if (rows.length !== 1 || rows[0].score?.kind !== 'totalReps' || rows[0].score.sets !== 1 || !(rows[0].xpEarned >= 0)) throw new Error(`the run banked ${JSON.stringify(rows.map(r => r.score))}`);
}, /TOTAL REPS/);
await check('max out: BOSS RUSH AT YOUR PACE, DONE, the sheet, a timed rest, UNDO, and the last SAVE finishes with TOTAL REPS', async () => {
  const info = await startAtPace();
  let t = await text();
  // The ring's clock (CAP 20:00), the station in hand and the one after it, no sets saved yet (the old "SETS 0" line is gone: the lit row and the ticks say it).
  if (!/^AT YOUR PACE · MAX REPS\nBOSS RUSH\n/.test(t) || !/\n0:00\nCAP 20:00\nROUND 1 OF 3\nPush-Ups\nMAX REPS\nNEXT: Air Squats\n/.test(t) || !/STATION 1\nPush-Ups/.test(await litRow()) || await tickedRows() !== 0) throw new Error('not the MAX REPS at-your-pace screen');
  // The safety card left the run screen for the "i" sheet (the lit station keeps its own stop line).
  if (!/Stop a set when your form breaks/.test(info)) throw new Error('no safety card in the "i" sheet of WORKOUTS');
  if (!/Stop when your hips sag/.test(t)) throw new Error('the lit station lost its own stop line');
  await jump(20000); await S(700);
  await btn(/^DONE$/).click({ timeout: 4000 }); await S(700);
  if (!await repsSheet().count()) throw new Error('DONE did not open the rep sheet');
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(700);
  t = await text();
  if (!/ROUND 1 OF 3\nREST\n0:2\d\nNEXT: Air Squats/.test(t) || await tickedRows() !== 1) throw new Error('SAVE did not start a REST 0:25, name the next station and tick the saved one');
  if (!await btn(/^DONE$/).isDisabled()) throw new Error('DONE is on during the rest');
  await btn(/^Undo set$/).click({ timeout: 4000 }); await S(500);
  t = await text();
  if (!/ROUND 1 OF 3\nPush-Ups\nMAX REPS/.test(t) || /REST\n0:/.test(t) || await tickedRows() !== 0) throw new Error('UNDO did not take back the saved set');
  // the nine sets, the clock moved on through every set and rest
  const rests = [25, 25, 75, 25, 25, 75, 25, 25];
  for (let i = 0; i < 9; i += 1) {
    await jump(30000); await S(600);
    await btn(/^DONE$/).click({ timeout: 4000 }); await S(700);
    await btn(/^SAVE$/).click({ timeout: 4000 }); await S(500);
    if (i < 8) { await jump((rests[i] + 1) * 1000); await S(1300); }
  }
  await S(2000);
  t = await text();
  if (!/TOTAL REPS/.test(t) || !/SETS 9\/9/.test(t) || !/SIT-UPS \d+ · \d+ · \d+/.test(t) || !/\+\d+\s*\nXP/.test(t)) throw new Error('the last SAVE did not finish with TOTAL REPS and the sets');
  const rows = await qmRows();
  if (rows.length !== 1 || rows[0].score?.kind !== 'totalReps' || rows[0].score.sets !== 9 || rows[0].xpEarned < 100) throw new Error(`banked ${JSON.stringify(rows.map(r => [r.score?.sets, r.xpEarned]))}`);
}, /TOTAL REPS/);
await check('max out: STOP then END after one set at your pace ends as a partial with the set kept; killed and reloaded it comes back', async () => {
  await startAtPace();
  await jump(20000); await S(700);
  await btn(/^DONE$/).click({ timeout: 4000 }); await S(700);
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(700);
  await page.reload({ waitUntil: 'networkidle' }); await S(2500);
  let t = await text();
  // Straight back into the run (no warm-up, no WORKOUTS), paused, with the saved set kept: ticked, and the rest after it.
  if (!/^AT YOUR PACE · MAX REPS\n/.test(t) || !/PAUSED/.test(t) || /SKIP WARM-UP|GET READY/.test(t) || await page.locator('[data-pace-workouts]').count() || await tickedRows() !== 1 || !/ROUND 1 OF 3\nREST\n/.test(t) || !/NEXT: Air Squats/.test(t)) throw new Error('the reload did not bring back the run with its saved set');
  await btn(/^RESUME$/).click({ timeout: 4000 }); await S(600);
  await page.locator('button', { hasText: /^STOP$/ }).first().click({ timeout: 4000 }); await S(500);
  if (!/Your saved sets count\./.test(await text())) throw new Error('the STOP sheet does not say the saved sets count');
  await btn(/^END$/).click({ timeout: 4000 }); await S(2500);
  t = await text();
  if (!/TOTAL REPS/.test(t) || !/SETS 1\/9/.test(t) || /SESSION COMPLETE/.test(t)) throw new Error('STOP then END did not end as a partial with the set kept');
}, /SETS 1\/9/);
await check('max out: Build Workout has MAX OUT, it opens the library on the MAX OUT chip for your gear and level, and the page fits', async () => {
  await fit(); await page.locator('[data-guide="fit-builder"]').click({ timeout: 4000 }); await S(1500);
  const fits = async (at) => {
    await page.evaluate(() => { const sc = document.querySelector('[data-guide="wb-maxout"]').closest('.no-scrollbar'); sc.scrollTop = sc.scrollHeight; });
    await S(300);
    const g = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      return {
        mo: r(document.querySelector('[data-guide="wb-maxout"]')), rt: r(document.querySelector('[data-guide="wb-routines"]')), nav: r(document.querySelector('[data-guide="nav-tabs"]')).top,
        chip: r([...document.querySelectorAll('button')].find(b => /BETA/.test(b.textContent))), vw: window.innerWidth,
      };
    });
    if (g.mo.bottom > g.nav + 0.5) throw new Error(`${at}: MAX OUT ends at ${Math.round(g.mo.bottom)}, under the tab bar at ${Math.round(g.nav)}`);
    // On a short phone MAX OUT joins SURPRISE / ROUTINES as a third column (2026-12-01): a box test, not a row test.
    if (g.mo.left < g.rt.right - 0.5 && g.rt.left < g.mo.right - 0.5 && g.mo.top < g.rt.bottom - 0.5 && g.rt.top < g.mo.bottom - 0.5) throw new Error(`${at}: MAX OUT overlaps SURPRISE ME / ROUTINES`);
    if (g.mo.left < 0 || g.mo.right > g.vw + 0.5 || g.mo.height < 44) throw new Error(`${at}: MAX OUT is cut at the sides or under 44px tall`);
    if (g.chip.right > g.mo.left && g.chip.left < g.mo.right && g.chip.bottom > g.mo.top + 0.5 && g.chip.top < g.mo.bottom - 0.5) throw new Error(`${at}: the BETA chip (${Math.round(g.chip.top)}-${Math.round(g.chip.bottom)}) sits on MAX OUT (${Math.round(g.mo.top)}-${Math.round(g.mo.bottom)})`);
  };
  try {
    for (const [w, h] of [[412, 811], [360, 740]]) { await resizeTo(w, h); await fits(`${w} x ${h}`); }
  } finally { await resizeTo(390, 844); }
  // HYBRID gear and HARD difficulty: the MIXED list at the ELITE level.
  await page.locator('[data-guide="wb-equipment"]').click({ timeout: 4000 }); await S(400);
  await page.getByRole('radiogroup', { name: 'EQUIPMENT' }).getByRole('radio', { name: 'HYBRID', exact: true }).click({ timeout: 4000 }); await S(200);
  await page.getByRole('button', { name: /DONE/ }).last().click({ timeout: 4000 }); await S(400);
  await page.getByRole('radiogroup', { name: 'Difficulty' }).getByRole('radio', { name: 'HARD', exact: true }).click({ timeout: 4000 }); await S(300);
  await page.locator('[data-guide="wb-maxout"]').click({ timeout: 4000 }); await S(900);
  if (!await sheet().count()) throw new Error('MAX OUT did not open the Mission Library');
  if (await sheet().getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: /^MAX OUT/ }).getAttribute('aria-checked') !== 'true') throw new Error('the MAX OUT chip is not on');
  if (await sheet().getByRole('radiogroup', { name: 'Loadout' }).getByRole('radio', { name: /^MIXED/ }).getAttribute('aria-checked') !== 'true') throw new Error('HYBRID did not open the MIXED loadout');
  const rows = await rowNames();
  if (JSON.stringify(rows) !== JSON.stringify(['HEALTH BAR', 'DUAL WIELD'])) throw new Error(`HYBRID lists ${rows.join(', ')}`);
  // The row and the preview both name the level START will run: ELITE, the word for HARD (never HARD itself).
  if (!/~15 MIN · MIXED · MAX REPS · ELITE/.test(await sheet().innerText()) || !/~15 MIN\s*\n\s*MAX OUT\s*\n\s*ELITE/.test(await sheet().innerText())) throw new Error('HARD did not open the workouts at the ELITE level, said in the row and the preview');
  await sheet().getByRole('button', { name: /^START$/ }).click({ timeout: 4000 }); await S(4500);
  if (!/ELITE/.test(await text()) || !/ROUND 1\/4/.test(await text())) throw new Error('START did not run HEALTH BAR at the ELITE level (4 rounds)');
}, /ELITE|ROUND 1\/4|GET READY|PREPARING/);
// ── MAX OUT · review fixes ──────────────────────────────────────────────────
const maxStartGuided = async (re) => {
  await ownerQuick(); await putOnCard(re);
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  await maxDone().waitFor({ timeout: 25000 });
};
const maxDoneReady = () => page.waitForFunction(() => { const b = document.querySelector('[data-guide="qma-done"]'); return b && !b.disabled; }, null, { timeout: 20000 });
const maxSave = async () => { await maxDone().click({ timeout: 4000 }); await S(700); await btn(/^SAVE$/).click({ timeout: 4000 }); await S(1000); };
const xpOnScreen = async () => { const m = (await text()).match(/\+(\d+)\s*\nXP/); return m ? Number(m[1]) : null; };
// DONE (set only) and the four controls end above the tab bar and clear of the BETA chip, at every size.
const maxFits = async (phase, sizes) => {
  try {
    for (const [w, h] of sizes) {
      await resizeTo(w, h);
      const g = await page.evaluate(() => {
        const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
        const q = (k) => r(document.querySelector(`[data-guide="${k}"]`));
        return { done: q('qma-done'), keys: ['qma-rewind', 'qma-pause', 'qma-skip', 'qma-stop'].map(q), nav: q('nav-tabs').top, chip: r([...document.querySelectorAll('button')].find(b => /BETA/.test(b.textContent))) };
      });
      const at = `${phase} ${w}x${h}`;
      if (g.keys.some(k => !k) || (phase === 'set' && !g.done)) throw new Error(`${at}: DONE or a control is missing`);
      const boxes = [...(phase === 'set' ? [g.done] : []), ...g.keys];
      const lowest = Math.max(...boxes.map(b => b.bottom));
      if (lowest > g.nav + 0.5) throw new Error(`${at}: DONE or the controls end at ${Math.round(lowest)}, under the tab bar at ${Math.round(g.nav)}`);
      const hit = (a, b) => a && b && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
      if (boxes.some(b => hit(g.chip, b))) throw new Error(`${at}: the BETA chip sits on DONE or a control`);
    }
  } finally { await resizeTo(390, 844); }
};
await check('max out: the GUIDED set and rest keep DONE and the controls above the tab bar and clear of the BETA chip at 412 x 811, 375 x 667 and 360 x 740; the rest card shows the safety line and the next stop line', async () => {
  await maxStartGuided(/^TANK MODE/); // the tallest set screen: a two-line move name and a long stop line
  const sizes = [[412, 811], [375, 667], [360, 740], [390, 844]];
  await maxFits('set', sizes);
  await maxDoneReady(); await maxSave();
  const t = await text();
  if (!/REST/.test(t) || !/never grind a rep/.test(t)) throw new Error('the rest card does not show the safety line');
  if (!/Stop when your hips sag/.test(t)) throw new Error('the rest card does not show the next move\'s stop line before the set');
  await maxFits('rest', sizes);
}, /REST/);
await check('max out: a double tap on DONE keeps HOW MANY REPS? open; REWIND goes back; a run that skips a set finishes as SESSION DONE with the banked XP the screen shows', async () => {
  await ownerQuick(); await putOnCard(/^BOSS RUSH/);
  await adjust(); await adjustSheet().getByRole('radiogroup', { name: 'Level' }).getByRole('radio', { name: 'BEGINNER', exact: true }).click({ timeout: 4000 }); await S(300); await done();
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  await maxDone().waitFor({ timeout: 25000 }); await maxDoneReady();
  const y = await maxDone().evaluate(e => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; });
  await page.touchscreen.tap(195, y); await S(150); await page.touchscreen.tap(195, y); await S(900);
  if (await repsSheet().count() !== 1) throw new Error('a double tap on DONE closed HOW MANY REPS?');
  await S(700); await btn(/^NOT YET$/).click({ timeout: 4000 }); await S(500);
  if (await repsSheet().count() || !await maxDone().count()) throw new Error('NOT YET did not go back to the set');
  await maxSave();
  if (!/UP NEXT · STATION 2/.test(await text())) throw new Error('SAVE did not start the rest');
  await page.locator('[data-guide="qma-rewind"]').click({ timeout: 4000 }); await S(2500);
  await maxDone().waitFor({ timeout: 25000 });
  if (!/STATION 1/.test(await text()) || !/ROUND 1\/2/.test(await text())) throw new Error('REWIND did not go back to station 1');
  await maxDoneReady(); await maxSave();
  const skip = async () => { await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1600); };
  await skip(); // the rest
  await maxDone().waitFor({ timeout: 25000 }); await skip(); // set 2 skipped
  for (let i = 3; i <= 6; i += 1) {
    await maxDone().waitFor({ timeout: 40000 }).catch(async () => { await skip(); await maxDone().waitFor({ timeout: 40000 }); });
    await maxDoneReady(); await maxSave();
    if (i < 6) await skip();
  }
  await S(4500);
  const t = await text();
  if (!/SESSION DONE/.test(t) || /SESSION STOPPED/.test(t)) throw new Error('a run that played every set but skipped one does not read SESSION DONE');
  if (!/SETS 5\/6/.test(t) || !/Max Reps · Beginner · Quick Mission/.test(t)) throw new Error('the finish does not show SETS 5/6 and the format and level in the subtitle');
  const rows = await qmRows(); const xp = await xpOnScreen();
  if (rows.length !== 1 || !(xp > 0) || rows[0].xpEarned !== xp) throw new Error(`banked ${JSON.stringify(rows.map(r => r.xpEarned))}, the screen says ${xp}`);
}, /SESSION DONE/);
await check('max out: the GUIDED cap pays the saved sets (SESSION STOPPED, never VALIDATION FAILED) and the banked XP is the screen\'s', async () => {
  await maxStartGuided(/^BOSS RUSH/);
  await maxDoneReady(); await maxSave();
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1600); // the rest
  await maxDone().waitFor({ timeout: 25000 });
  await jump(21 * 60 * 1000); await S(6000); // past the 20:00 cap
  const t = await text();
  if (/VALIDATION FAILED|could not be verified|NO XP/i.test(t)) throw new Error('a run that hit the cap reads as a failed validation');
  if (!/SESSION STOPPED/.test(t) || !/CAP 20:00/.test(t) || !/SETS 1\/9/.test(t)) throw new Error('the cap finish does not show SESSION STOPPED, CAP 20:00 and SETS 1/9');
  const rows = await qmRows(); const xp = await xpOnScreen();
  if (rows.length !== 1 || !(xp > 0) || rows[0].xpEarned !== xp || rows[0].score?.capped !== true) throw new Error(`the cap banked ${JSON.stringify(rows.map(r => [r.xpEarned, r.score?.capped]))}, the screen says ${xp}`);
}, /CAP 20:00/);
await check('max out: killed and reloaded mid-run GUIDED, the saved set comes back with the reps that were typed', async () => {
  await maxStartGuided(/^BOSS RUSH/);
  await maxDoneReady();
  await maxDone().click({ timeout: 4000 }); await S(700);
  await page.getByRole('button', { name: 'Fewer reps' }).click({ timeout: 4000 }); await S(200);
  await page.getByRole('button', { name: 'Fewer reps' }).click({ timeout: 4000 }); await S(200);
  const typed = Number((await page.locator('[role="dialog"] button[aria-label$="Tap to type"]').getAttribute('aria-label')).match(/^(\d+) reps/)[1]);
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(1200);
  await page.reload({ waitUntil: 'networkidle' }); await S(2500);
  await btn(/^RESUME$/).click({ timeout: 4000 }).catch(() => {}); await S(1500);
  await page.locator('[data-guide="qma-stop"]').click({ timeout: 4000 }); await S(500);
  await btn(/^END MISSION$/).click({ timeout: 4000 }); await S(2800);
  const rows = await qmRows();
  if (rows.length !== 1 || rows[0].score?.sets !== 1 || rows[0].score?.byStation?.[0]?.reps?.[0] !== typed) throw new Error(`the run banked ${JSON.stringify(rows.map(r => r.score?.byStation?.[0]))}, ${typed} reps were typed`);
}, /SETS 1\/9/);
await check('max out: the library chips fit one row at 412 and 390 wide, and the card shows every move name whole at 360 x 740', async () => {
  await ownerQuick(); await library();
  await sheet().getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: /^MAX OUT/ }).click({ timeout: 4000 }); await S(400);
  const rows = (name) => page.evaluate((n) => [...new Set([...document.querySelectorAll(`[role="radiogroup"][aria-label="${n}"] [role="radio"]`)].map(e => Math.round(e.getBoundingClientRect().top)))].length, name);
  try {
    for (const [w, h] of [[412, 811], [390, 844]]) {
      await resizeTo(w, h);
      if (await rows('Theme') !== 1 || await rows('Loadout') !== 1) throw new Error(`${w}x${h}: the theme or loadout chips wrap to a second row`);
    }
  } finally { await resizeTo(390, 844); }
  await sheet().getByRole('button', { name: 'Close' }).click({ timeout: 4000 }); await S(400);
  const clipped = [];
  try {
    for (const name of [/^BOSS RUSH/, /^HEALTH BAR/, /^COMBO METER/, /^TANK MODE/, /^DUAL WIELD/]) {
      await ownerQuick(); await putOnCard(name); await expand();
      for (const [w, h] of [[360, 740], [412, 811]]) {
        await resizeTo(w, h);
        const cut = await page.evaluate(() => [...document.querySelectorAll('#qm-moves > li span')].filter(sp => getComputedStyle(sp).textOverflow === 'ellipsis' && sp.scrollWidth > sp.clientWidth + 1).map(sp => sp.textContent.slice(0, 30)));
        if (cut.length) clipped.push(`${w}x${h} ${String(name).slice(2)}: ${cut.join(' | ')}`);
      }
      await resizeTo(390, 844);
    }
  } finally { await resizeTo(390, 844); }
  if (clipped.length) throw new Error(`move names cut with an ellipsis on the card: ${clipped.join('; ')}`);
}, /MAX|STATION|BOSS|HEALTH|DUAL|TANK|COMBO/);
await check('max out: Build Workout hands its pick to the library for one visit only (nothing saved), and WEIGHTED lists all five', async () => {
  await fit(); await page.locator('[data-guide="fit-builder"]').click({ timeout: 4000 }); await S(1500);
  await page.locator('[data-guide="wb-equipment"]').click({ timeout: 4000 }); await S(400);
  await page.getByRole('radiogroup', { name: 'EQUIPMENT' }).getByRole('radio', { name: 'WEIGHTED', exact: true }).click({ timeout: 4000 }); await S(200);
  await page.getByRole('button', { name: /DONE/ }).last().click({ timeout: 4000 }); await S(400);
  await page.getByRole('radiogroup', { name: 'Difficulty' }).getByRole('radio', { name: 'NORMAL', exact: true }).click({ timeout: 4000 }); await S(300);
  await page.locator('[data-guide="wb-maxout"]').click({ timeout: 4000 }); await S(900);
  const rows = await rowNames();
  if (JSON.stringify(rows) !== JSON.stringify(['BOSS RUSH', 'HEALTH BAR', 'COMBO METER', 'TANK MODE', 'DUAL WIELD'])) throw new Error(`WEIGHTED lists ${rows.join(', ')}`);
  if (!/~13 MIN · NO GEAR · MAX REPS · STANDARD/.test(await sheet().innerText())) throw new Error('NORMAL did not open BOSS RUSH at STANDARD, said in its row');
  await sheet().getByRole('button', { name: 'Close' }).click({ timeout: 4000 }); await S(500);
  await page.locator('button[aria-label="Back"]').click({ timeout: 3000 }); await S(900);
  await qmPage();
  await library();
  if (await sheet().getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: /^MAX OUT/ }).getAttribute('aria-checked') === 'true') throw new Error('the next library visit still opens on the MAX OUT chip');
  const saved = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_qm_shelf_v1') || '{}'); } catch { return {}; } });
  if (saved.theme === 'maxout' || Object.keys(saved.levels || {}).length) throw new Error(`the hand-off saved ${JSON.stringify(saved)}`);
}, /MISSION LIBRARY/);

await check('owner: a mission only offered at your pace shows AT YOUR PACE selected and GUIDED dimmed', async () => {
  await ownerQuick(); await putOnCard(/^HONOR ROUNDS/);
  if (await modeKey('AT YOUR PACE').getAttribute('aria-checked') !== 'true' || await modeKey('GUIDED').getAttribute('aria-disabled') !== 'true') throw new Error('HONOR ROUNDS is not AT YOUR PACE with GUIDED dimmed');
  if (await modeHelp() !== 'Only at your pace for now. Guided is coming.') throw new Error('no your-pace-only note');
  if (!/YOUR PACE ONLY/.test(await card().innerText())) throw new Error('no YOUR PACE ONLY tag on the card');
}, /YOUR PACE/);
await check('quick mission: AT YOUR PACE then START runs the moves and a timer; the XP is the guided XP, banked once', async () => {
  await quick();
  const moves = await cardMoves();
  // Today's mission pays its minutes at its level's rate (15 a minute at EASY and MEDIUM, 16 HARD, 18 ADVANCED), plus the 30 finish bonus.
  const cardText = await card().innerText();
  const askedMin = Number((cardText.match(/(\d+) MIN/i) || [])[1]);
  const perMin = { EASY: 15, MEDIUM: 15, HARD: 16, ADVANCED: 18 }[(cardText.match(/\b(EASY|MEDIUM|HARD|ADVANCED)\b/) || [])[1]];
  if (!(askedMin >= 5) || !perMin) throw new Error(`could not read the minutes and level off the card: ${cardText.replace(/\n/g, ' / ').slice(0, 120)}`);
  await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await btn(/^START$/).click({ timeout: 4000 });
  await paceSkip();
  const info = await paceInfo(); // the pace targets moved off the run screen into WORKOUTS' "i" sheet
  await paceGo();
  let t = await text();
  if (!/^AT YOUR PACE · CIRCUIT\n/.test(t)) throw new Error('not the at-your-pace screen');
  if (await page.locator('[data-guide="qma-ring"]').count() || /PREPARING/.test(t)) throw new Error('the coach runner opened');
  const shown = runMoves(t);
  if (JSON.stringify(shown) !== JSON.stringify(moves)) throw new Error(`the list is ${shown.join(', ')}, the card said ${moves.join(', ')}`);
  const rounds = Number((t.match(/ROUND 1 OF (\d+)/) || [])[1]);
  if (!(rounds >= 2) || !/CAP \d+:\d\d/.test(t) || !/ROUND 1\b/.test(t) || !(await btn(/^ROUND$/).isVisible()) || !(await btn(/^FINISH$/).isVisible()) || !(await page.getByRole('button', { name: 'Undo round' }).count())) throw new Error('no timer, round count, ROUND, UNDO or FINISH');
  const tier = (n) => { const m = info.match(new RegExp(`${n}\\s*\\n?\\s*≤ (\\d+):(\\d\\d)`)); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
  const [elite, standard, beginner] = ['ELITE', 'STANDARD', 'BEGINNER'].map(tier);
  if (!(elite < standard && standard < beginner)) throw new Error(`the pace targets are ${elite} / ${standard} / ${beginner}`);
  if (/SOLO/i.test(t + info)) throw new Error('the screen says SOLO');
  // Round 1, a round tap, the rest of the rounds, FINISH, SAVE: the clock is moved on, not waited for.
  for (let r = 1; r < rounds; r += 1) { await jump(Math.round(standard / rounds) * 1000); await S(700); await btn(/^ROUND$/).click({ timeout: 4000 }); await S(300); }
  await jump(Math.round(standard / rounds) * 1000); await S(700);
  // The round panel: the round in hand, its running time and the last round's time (the old "ROUNDS n" line left the screen).
  if (!new RegExp(`THIS ROUND\\nROUND ${rounds} OF ${rounds}\\n\\d+:\\d\\d\\nLAST \\d+:\\d\\d`).test(await text())) throw new Error('ROUND did not count the rounds');
  await btn(/^FINISH$/).click({ timeout: 4000 }); await S(600);
  t = await text();
  if (!/YOUR SCORE/.test(t) || !/NOT YET/.test(t)) throw new Error('FINISH did not open the score');
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(3500);
  t = await text();
  const xp = Math.round(askedMin * perMin) + 30;
  if (!new RegExp(`\\+${xp}\\b`).test(t) || !/At your pace/.test(t)) throw new Error(`the complete screen does not show +${xp} XP at your pace`);
  const rows = await qmRows();
  if (rows.length !== 1 || rows[0].xpEarned !== xp || rows[0].mode !== 'solo' || rows[0].completed !== true || rows[0].completedCount !== moves.length * rounds || rows[0].totalCount !== moves.length * rounds) throw new Error(`the bank holds ${JSON.stringify(rows)}`);
  await page.waitForTimeout(500);
  if ((await qmRows()).length !== 1) throw new Error('the run banked twice');
}, /SESSION COMPLETE/);
await check('quick mission: a finish far faster than the moves could be done pays nothing', async () => {
  await quick(); await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await startPace();
  await btn(/^FINISH$/).click({ timeout: 4000 }); await S(500);
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(3500);
  const t = await text(); const rows = await qmRows();
  if (!/Under half the elite time/.test(t) || !/\+?0\s*\n?\s*XP/.test(t) || rows.length !== 1 || rows[0].xpEarned !== 0) throw new Error(`a quick tap paid: ${JSON.stringify(rows)}`);
}, /VALIDATION FAILED|FAILED|COMPLETE/);
// The AT YOUR PACE start in order (docs/quick-mission/PACE-FLOW.md): START opens the 5:00 WARM-UP with SKIP WARM-UP, SKIP leads to
// WORKOUTS (every move of the card, a SWAP on each, an "i" for the notes, a big START), START goes through GET READY into the run
// and its clock. Nothing is kept for Continue, banked, or counted as a session start before the run starts.
await check('quick mission: AT YOUR PACE START shows the warm-up with SKIP WARM-UP, SKIP leads to the WORKOUTS screen with every move and a START, START runs the clock; nothing is recorded before the run', async () => {
  await quick(); await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  const moves = await cardMoves();
  await page.evaluate(() => { window.__ev = []; window.plausible = (n, o) => window.__ev.push([n, o?.props]); });
  const stash = () => page.evaluate(() => localStorage.getItem('trainingModePausedSession') || '');
  const stats = () => page.evaluate(() => localStorage.getItem('tm_user_stats') || '');
  const stats0 = await stats();
  const quiet = async (where) => {
    if (/"kind":"solo"/.test(await stash())) throw new Error(`${where}: a run is already saved for Continue`);
    if ((await qmRows()).length || await stats() !== stats0) throw new Error(`${where}: a session or XP is already recorded`);
  };
  // The START tap counts the attempt once (analytics, as for GUIDED); the warm-up, WORKOUTS and the run add no second start.
  const starts = async () => (await page.evaluate(() => window.__ev || [])).filter(e => e[0] === 'session_start').length;
  await btn(/^START$/).click({ timeout: 4000 }); await S(1500);
  let t = await text();
  // The warm-up: the 5:00 ring counting down, a way to skip it, and no run yet.
  if (!/WARM-UP · AT YOUR PACE/.test(t) || !/\n0(5:00|4:5\d)\n/.test(t) || !/NO XP/.test(t) || !await btn(/^SKIP WARM-UP$/).isVisible()) throw new Error('START did not open the 5:00 warm-up with SKIP WARM-UP');
  if (await runClock().count() || await page.locator('[data-pace-workouts]').count() || await page.locator('[data-run-bar]').count()) throw new Error('the warm-up is already the run or WORKOUTS');
  await quiet('warm-up');
  await btn(/^SKIP WARM-UP$/).click({ timeout: 4000 });
  await page.locator('[data-pace-workouts]').waitFor({ timeout: 4000 });
  t = await text();
  // WORKOUTS: every move of the card in order, a big START, the "i" for the notes; the clock has not started.
  const listed = runMoves(t);
  if (!/^AT YOUR PACE · WORKOUTS\n/.test(t) || JSON.stringify(listed) !== JSON.stringify(moves)) throw new Error(`WORKOUTS lists ${listed.join(', ')}, the card said ${moves.join(', ')}`);
  if (!await btn(/^START$/).isVisible() || !await page.getByRole('button', { name: 'About this workout' }).isVisible() || /SKIP WARM-UP/.test(t)) throw new Error('WORKOUTS has no START or no "i"');
  if (await runClock().count()) throw new Error('the clock runs on the WORKOUTS screen');
  await quiet('WORKOUTS');
  if (await starts() !== 1) throw new Error(`${await starts()} session starts counted before the run, not 1`);
  await paceGo();
  t = await text();
  if (!/^AT YOUR PACE · /.test(t) || JSON.stringify(runMoves(t)) !== JSON.stringify(moves) || !await page.locator('[data-run-bar]').count() || await btn(/^START$/).count()) throw new Error('START did not open the run');
  // The clock runs: the app's own clock moved on 20 s shows 0:20 or more on the ring.
  await jump(20000); await S(1200);
  const clock = await runClock().innerText();
  const sec = (clock.match(/(\d+):(\d\d)/) || []).slice(1).reduce((a, v) => a * 60 + Number(v), 0);
  if (sec < 20) throw new Error(`the ring clock reads ${clock} 20 s into the run`);
  // Now it is a run: saved for Continue (nothing banked until the score is saved).
  await S(800);
  if (!/"kind":"solo"/.test(await stash()) || (await qmRows()).length) throw new Error('the run is not saved for Continue, or it banked before the end');
  if (await starts() !== 1) throw new Error(`${await starts()} session starts counted after the run began, not 1`);
}, /AT YOUR PACE/);
// The pace targets in WORKOUTS' "i" sheet (they left the run screen), in seconds ("≤ 10:15" under STANDARD).
const paceTier = (t, n) => { const m = t.match(new RegExp(`${n}\\s*\\n?\\s*≤ (\\d+):(\\d\\d)`)); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
await check('quick mission: on an Easy mission a finish at a third of STANDARD still pays the full XP (the floor sits under what the moves take)', async () => {
  await fit();
  await page.evaluate(() => localStorage.setItem('tm_qm_keys_v1', JSON.stringify({ workoutType: 'Bodyweight', difficulty: 'EASY', duration: 10, focus: 'FULL BODY' })));
  await qmPage();
  await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await btn(/^START$/).click({ timeout: 4000 });
  await paceSkip();
  const standard = paceTier(await paceInfo(), 'STANDARD');
  await paceGo();
  let t = await text();
  const moves = runMoves(t).length;
  if (!moves || !(standard > 0)) throw new Error('no moves on the at-your-pace screen or no STANDARD target in the "i" sheet');
  await jump(Math.round(standard * 0.33) * 1000); await S(700);
  await btn(/^FINISH$/).click({ timeout: 4000 }); await S(500);
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(3500);
  t = await text();
  // 10 minutes at EASY pays 15 XP a minute (data/quickMissionXp), plus the finish bonus: the same whatever the seed dealt.
  const xp = Math.round(10 * 15) + 30; const bank = await qmRows();
  if (!new RegExp(`\\+${xp}\\b`).test(t) || bank.length !== 1 || bank[0].xpEarned !== xp) throw new Error(`a finish at a third of STANDARD paid ${JSON.stringify(bank.map(r => r.xpEarned))}, not ${xp}`);
}, /SESSION COMPLETE/);
await check('home: a one-round run (the 5 minute mission) has FINISH only, and its score panel repeats no "R1" split', async () => {
  await home();
  await page.evaluate(() => localStorage.setItem('tm_last_session_v1', JSON.stringify({ kind: 'quick_mission', at: Date.now(), disc: null, cfg: {
    workoutType: 'Bodyweight', duration: 5, difficulty: 'Easy', focus: 'Core', format: 'Auto', cardioFinisher: false, cadenceCount: true,
    cadencePreset: 'moderate', cadenceMs: 2000, voiceOn: true, cardioAddon: null, mode: 'solo' } })));
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await page.locator('[data-guide="home-continue"] button.hm-go').click({ timeout: 4000 });
  await paceSkip();
  const info = await paceInfo(); // the tap-hint line moved off the run screen into WORKOUTS' "i" sheet
  await paceGo();
  let t = await text();
  if (!/^AT YOUR PACE · /.test(t) || !runMoves(t).length) throw new Error('the replay did not open the at-your-pace screen');
  if (await btn(/^ROUND$/).count() || !(await btn(/^FINISH$/).isVisible())) throw new Error('a one-round run should have FINISH and no ROUND');
  if (!/Tap FINISH when the list is done\./.test(info) || !/ONE ROUND\nTHE WHOLE LIST\n\d+ MOVES\nTAP FINISH AT THE END/.test(t)) throw new Error('no line saying what FINISH does (in the "i" sheet, and on the run screen)');
  await jump(90000); await S(700);
  await btn(/^FINISH$/).click({ timeout: 4000 }); await S(600);
  t = await text();
  if (!/YOUR SCORE/.test(t) || /\bR1 \d+:\d\d/.test(t)) throw new Error(`the score panel repeats the time as a split: ${t.replace(/\n/g, ' | ').slice(0, 220)}`);
}, /YOUR SCORE/);
await check('home: the card says AT YOUR PACE when that is saved and START runs it that way; with GUIDED saved it says nothing', async () => {
  const goHome = async () => {
    await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
    await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  };
  // Home has no SURPRISE ME any more: the card repeats the last Quick Mission, so seed it.
  const seedLast = (m) => page.evaluate((mode) => { localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode })); localStorage.setItem('tm_last_session_v1', JSON.stringify({ kind: 'quick_mission', at: Date.now(), disc: null, cfg: { workoutType: 'Bodyweight', duration: 15, difficulty: 'Normal', focus: 'Full Body', format: 'Auto', cardioFinisher: false, cadenceCount: true, cadencePreset: 'moderate', cadenceMs: 2000, voiceOn: true, cardioAddon: null, mode } })); }, m);
  const cardText = () => page.evaluate(() => document.querySelector('[data-guide="home-continue"]').innerText);
  await home();
  await seedLast('solo');
  await goHome();
  const c = await cardText();
  if (!/Quick Mission/.test(c) || !/AT YOUR PACE/.test(c)) throw new Error(`the Home card does not say AT YOUR PACE: ${c.replace(/\n/g, ' | ')}`);
  await page.locator('[data-guide="home-continue"] button.hm-go').click({ timeout: 4000 }); await paceThrough();
  const t = await text();
  if (!/^AT YOUR PACE · /.test(t) || !runMoves(t).length || await page.locator('[data-guide="qma-ring"]').count()) throw new Error('the Home START did not run the moves and a timer');
  await home();
  await seedLast('guided');
  await goHome();
  if (/AT YOUR PACE/.test(await cardText())) throw new Error('the Home card says AT YOUR PACE on GUIDED');
}, /Quick Mission/);
await check('home: a guided start is remembered as guided, so CONTINUE stays guided even after AT YOUR PACE is saved', async () => {
  await fit();
  await hubStart(); await S(2500);
  if (!await page.locator('[data-guide="qma-ring"]').count()) throw new Error('the hub START did not run the coach');
  const mode = await page.evaluate(() => JSON.parse(localStorage.getItem('tm_last_session_v1') || '{}').cfg?.mode);
  if (mode !== 'guided') throw new Error(`the last session is remembered as "${mode}", not guided`);
  // Later the athlete saves AT YOUR PACE; CONTINUE still repeats the guided run it remembers.
  await home();
  await page.evaluate(() => {
    localStorage.setItem('tm_last_session_v1', JSON.stringify({ kind: 'quick_mission', at: Date.now(), disc: null, cfg: {
      workoutType: 'Bodyweight', duration: 15, difficulty: 'Normal', focus: 'Full Body', format: 'Auto', cardioFinisher: false, cadenceCount: true,
      cadencePreset: 'moderate', cadenceMs: 2000, voiceOn: true, cardioAddon: null, mode: 'guided' } }));
    localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode: 'solo' }));
  });
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  const c = await page.evaluate(() => document.querySelector('[data-guide="home-continue"]').innerText);
  if (!/Quick Mission/.test(c) || /AT YOUR PACE/.test(c)) throw new Error(`the Continue card is wrong: ${c.replace(/\n/g, ' | ')}`);
  // The coach screen mounts about 2.5 s after the tap (the speech primer
  // waits on a headless engine that never answers), so poll for it instead
  // of guessing a fixed wait.
  await page.locator('[data-guide="home-continue"] button.hm-go').click({ timeout: 4000 });
  await page.locator('[data-guide="qma-ring"]').first().waitFor({ timeout: 8000 }).catch(() => {});
  if (!await page.locator('[data-guide="qma-ring"]').count() || /^AT YOUR PACE · /.test(await text())) throw new Error('CONTINUE did not repeat the guided run');
}, /PREPARING|ROUND|GET READY/);
await check('quick mission: GUIDED still starts the coach, and its brief offers AT YOUR PACE INSTEAD for the same mission', async () => {
  await quick(); await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  await modeKey('GUIDED').click({ timeout: 4000 }); await S(300);
  const moves = await cardMoves();
  // Count the analytics events: one session_start for the attempt, the switch is its own event.
  await page.evaluate(() => { window.__ev = []; window.plausible = (n, o) => window.__ev.push([n, o?.props]); });
  await btn(/^START$/).click({ timeout: 4000 }); await S(1500);
  let t = await text();
  if (!/PREPARING/.test(t) || !await page.locator('[data-guide="qma-ring"]').count()) throw new Error('GUIDED did not open the coach runner');
  // The link keeps clear of the pause / skip / stop row under it (a late tap must not hit STOP).
  const gap = await page.evaluate(() => {
    const link = [...document.querySelectorAll('button')].find(b => /^AT YOUR PACE INSTEAD$/.test(b.textContent.trim()));
    const next = document.querySelector('[data-guide="qma-pause"]');
    return link && next ? Math.round(next.getBoundingClientRect().top - link.getBoundingClientRect().bottom) : null;
  });
  if (gap === null || gap < 8) throw new Error(`AT YOUR PACE INSTEAD sits ${gap}px above the pause row`);
  await btn(/^AT YOUR PACE INSTEAD$/).click({ timeout: 4000 }); await paceThrough();
  const ev = await page.evaluate(() => window.__ev || []);
  if (ev.filter(e => e[0] === 'session_start').length !== 1 || ev.filter(e => e[0] === 'session_switch').length !== 1) throw new Error(`the switch counted as another start: ${JSON.stringify(ev)}`);
  t = await text();
  if (!/^AT YOUR PACE · /.test(t) || JSON.stringify(runMoves(t)) !== JSON.stringify(moves)) throw new Error('the switch did not restart the same mission at your pace');
  if ((await qmRows()).length) throw new Error('the switch banked something');
}, /AT YOUR PACE/);
await check('quick mission: a paused at-your-pace run, and one killed and reloaded, come back with the same moves', async () => {
  await quick(); await modeKey('AT YOUR PACE').click({ timeout: 4000 }); await S(300);
  const moves = await cardMoves();
  await startPace();
  await page.locator('[data-guide="nav-tabs"] button').first().click({ timeout: 4000 }); await S(1800);
  await page.getByRole('button', { name: /RESUME/ }).first().click({ timeout: 4000 }); await S(2500);
  let t = await text();
  if (!/^AT YOUR PACE · /.test(t) || !/PAUSED/.test(t) || JSON.stringify(runMoves(t)) !== JSON.stringify(moves) || !await inTheRun(t)) throw new Error('the pause did not bring back the same run, straight in (no warm-up, no WORKOUTS screen)');
  await page.reload({ waitUntil: 'networkidle' }); await S(2500);
  t = await text();
  if (!/^AT YOUR PACE · /.test(t) || JSON.stringify(runMoves(t)) !== JSON.stringify(moves) || !await inTheRun(t)) throw new Error('the reload did not bring back the same run, straight in (no warm-up, no WORKOUTS screen)');
}, /AT YOUR PACE/);
await check('fit hub: START, then START on the review, runs today\'s mission AT YOUR PACE when that is the saved choice, and says so', async () => {
  await home();
  await page.evaluate(() => localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode: 'solo' })));
  await tapSide(page, 'FIT MODE'); await S(1200);
  const hero = await page.evaluate(() => document.querySelector('[data-guide="fit-today"]').innerText);
  if (!/\s·\s+At\s+your\s+pace/.test(hero)) throw new Error(`the card does not say At your pace: ${hero.replace(/\n/g, ' | ')}`);
  await hubStart(); await paceThrough();
  const t = await text();
  if (!/^AT YOUR PACE · /.test(t) || !runMoves(t).length || await page.locator('[data-guide="qma-ring"]').count()) throw new Error('the hub START did not run the moves and a timer');
}, /AT YOUR PACE/);
await check('fit hub: START, then START on the review, still runs the coach when GUIDED is saved (no "At your pace" on the card)', async () => {
  await fit();
  if (/At\s+your\s+pace/.test(await page.evaluate(() => document.querySelector('[data-guide="fit-today"]').innerText))) throw new Error('the card says At your pace on GUIDED');
  await hubStart(); await S(2500);
  if (!await page.locator('[data-guide="qma-ring"]').count() || /^AT YOUR PACE · /.test(await text())) throw new Error('the hub START did not run the coach');
}, /PREPARING|ROUND|GET READY/);
await check('fit hub: on the fullest day, with "At your pace" saved, the card still fits 412x811 and 360x740', async () => {
  await fullFitHub({ atYourPace: true });
  try { for (const [w, h] of [[412, 811], [360, 740]]) { await resizeTo(w, h); fitsHub(await hubMetrics(), `${w}x${h} At your pace`); } } finally { await resizeTo(390, 844); }
  if (!/\s·\s+At\s+your\s+pace/.test(await page.evaluate(() => document.querySelector('[data-guide="fit-today"]').innerText))) throw new Error('the card does not say At your pace');
}, /Quick Mission/i);
await check('quick mission: ▾ opens the card, ADJUST is a sheet', async () => {
  await quick();
  const n = Number((await page.locator('[data-guide="qm-expand"]').innerText()).match(/\d+/)?.[0] || 3);
  await expand();
  if (await card().locator('ol > li').count() !== n) throw new Error(`the open card does not list all ${n} moves`);
  if (!/about \d+ min/.test(await card().innerText())) throw new Error('no "about N min" line on the open card');
  await adjust();
  if (!await adjustSheet().count()) throw new Error('ADJUST did not open its sheet');
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab');
    if (!await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))) throw new Error(`Tab ${i + 1} left ADJUST`);
  }
  await adjustSheet().getByRole('radiogroup', { name: 'Focus' }).getByRole('radio', { name: 'UPPER', exact: true }).click({ timeout: 4000 });
  await adjustSheet().getByRole('radiogroup', { name: 'Level' }).getByRole('radio', { name: 'HARD', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  if (await adjustSheet().count()) throw new Error('DONE left ADJUST open');
  if (await page.evaluate(() => document.activeElement?.getAttribute('data-guide')) !== 'qm-adjust') throw new Error('focus did not come back to ADJUST');
  const c = await card().innerText();
  if (!/UPPER/i.test(c) || !/HARD/.test(c)) throw new Error('the card did not rebuild for UPPER · HARD');
  await page.locator('[data-guide="qm-expand"]').click({ timeout: 4000 }); await S(400);
  if (await card().locator('ol > li').count() !== 3) throw new Error('SHOW LESS did not fold the card');
}, /SEE ALL|SEE MORE/);
await check('quick mission: the ADJUST row on the open card shows its whole hint (cardio included) at 412x811 and 360x740', async () => {
  await quick(); await expand();
  try {
    for (const [w, h] of [[412, 811], [360, 740]]) {
      await resizeTo(w, h);
      const hint = await page.evaluate(() => {
        const sp = [...document.querySelectorAll('[data-guide="qm-adjust"] span')].find(x => /^·/.test(x.textContent));
        return { text: sp.textContent, cut: sp.scrollWidth > sp.clientWidth + 0.5 };
      });
      if (hint.cut || !/cardio/.test(hint.text)) throw new Error(`${w}x${h}: the ADJUST hint is cut off: "${hint.text}"`);
    }
  } finally { await resizeTo(390, 844); }
}, /SHOW LESS/);
await check('quick mission: TIME 45 and WEIGHTED start a weighted mission', async () => {
  await quick(); await timeTo(45); await gearKey('WEIGHTED').click({ timeout: 4000 }); await S(400);
  const c = await card().innerText();
  if (!/45 MIN/i.test(c) || !/WEIGHTED/.test(c)) throw new Error('the card is not a 45-minute weighted mission');
  if (await slider().getAttribute('aria-valuetext') !== '45 minutes') throw new Error('TIME does not say 45 minutes');
  await btn(/^START$/).click({ timeout: 4000 }); await S(4000);
  if (!/WEIGHTED/.test(await text())) throw new Error('no WEIGHTED on the status strip');
}, /ROUND|GET READY|PREPARING|WORK/);
// TIME on a touch screen: a swipe up or down that starts on the slider is a
// page scroll and changes nothing (not the minutes, the saved keys or a
// library mission on the card); a sideways drag from the knob sets it.
await check('quick mission: a scroll on TIME stays a scroll, a sideways drag sets it', async () => {
  await quick(); await putOnCard(V2_PUBLIC ? /^ONE-BELL 300/ : /^HALF MURPH/);
  const picked = await card().locator('h1').innerText();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const gesture = async (x0, y0, x1, y1) => {
    await touch('touchStart', x0, y0);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await S(16); }
    await touch('touchEnd'); await S(500);
  };
  const minute = async (v) => { const b = await slider().boundingBox(); return { x: b.x + 14 + (v - 5) / 55 * (b.width - 28), y: b.y + b.height / 2 }; };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('tm_qm_keys_v1') || '{}').duration);
  let p = await minute(50);
  await gesture(p.x, p.y, p.x, p.y - 160);
  if (await slider().inputValue() !== '20' || (await saved()) !== undefined) throw new Error('a swipe up on TIME changed or saved it');
  if (await card().locator('h1').innerText() !== picked) throw new Error('a swipe up on TIME dropped the library mission');
  p = await minute(50);
  await gesture(p.x, p.y, p.x, p.y + 160);
  if (await slider().inputValue() !== '20' || await card().locator('h1').innerText() !== picked) throw new Error('a swipe down on TIME changed it');
  const from = await minute(20), to = await minute(45);
  await gesture(from.x, from.y, to.x, to.y);
  if (await slider().inputValue() !== '45' || (await saved()) !== 45) throw new Error('a sideways drag did not set and save 45');
  if (await card().locator('h1').innerText() === picked) throw new Error('a new TIME kept the library mission');
}, /45 MIN/);
// ADD CARDIO runs after the mission, so switching it on keeps the card's moves.
await check('quick mission: ADD CARDIO keeps the moves', async () => {
  await quick(); await expand();
  const before = await card().locator('ol').innerText();
  await adjust();
  await adjustSheet().getByRole('switch', { name: 'Add cardio' }).click({ timeout: 4000 }); await S(600);
  await btn(/ADD TO WORKOUT/).click({ timeout: 4000 }); await S(600);
  if (await adjustSheet().getByRole('switch', { name: 'Add cardio' }).getAttribute('aria-checked') !== 'true') throw new Error('ADD CARDIO did not switch on');
  await done();
  if (await card().locator('ol').innerText() !== before) throw new Error('ADD CARDIO dealt new moves');
}, /\+ CARDIO/);
await check('quick mission: GEAR, TIME and the open card are remembered; LEVEL and SURPRISE are not', async () => {
  await quick(); await timeTo(30);
  await adjust(); await adjustSheet().getByRole('radiogroup', { name: 'Level' }).getByRole('radio', { name: 'HARD', exact: true }).click({ timeout: 4000 }); await done();
  // SURPRISE keeps GEAR and TIME and is not a choice: a choice made after it
  // saves only itself.
  await page.locator('[data-guide="qm-surprise"]').click({ timeout: 3000 }); await S(300);
  if (!/30 MIN/i.test(await card().innerText())) throw new Error('SURPRISE changed the TIME');
  await gearKey('HYBRID').click({ timeout: 4000 }); await S(300);
  await page.locator('button[aria-label="Back"]').click({ timeout: 3000 }); await S(800);
  await qmPage();
  if (await slider().inputValue() !== '30' || await gearKey('HYBRID').getAttribute('aria-checked') !== 'true') throw new Error('GEAR or TIME came back as the defaults');
  if (await page.locator('[data-guide="qm-expand"]').getAttribute('aria-expanded') !== 'true') throw new Error('the open card came back closed');
  // LEVEL is the athlete's own on every visit (a new athlete: EASY), so a pick, like a SURPRISE roll, does not come back.
  await adjust();
  if (await adjustSheet().getByRole('radio', { name: /^EASY/ }).getAttribute('aria-checked') !== 'true' || await adjustSheet().getByRole('radio', { name: 'HARD', exact: true }).getAttribute('aria-checked') === 'true') throw new Error('LEVEL came back as the pick or the SURPRISE roll, not as the athlete\'s own');
}, /EASY|YOUR LEVEL/);

// ── Quick Mission is for short notice, and starts at the athlete's level ─────
// TIME runs 5 to 60 by the minute and the card is built for the minutes asked
// (and follows the knob while it is held, saving only when it is let go); LEVEL
// opens on the athlete's own (level 1 EASY, level 5 MEDIUM, level 10 ADVANCED),
// marks it YOUR LEVEL in ADJUST, lets any be picked for the visit, and START
// stays above the tab bar with the slider and the four levels.
const minutesOnCard = async () => (await card().innerText()).match(/(\d+) MIN/)?.[1];
const bubbleText = () => page.locator('[data-qm-bubble]').innerText();
const tagLines = async () => (await card().innerText()).split('\n').map(l => l.trim());
const savedTime = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_qm_keys_v1') || '{}').duration; } catch { return undefined; } });
// The Quick Mission page as an athlete with this much Fit XP (the page reads their level on open).
const quickAs = async (xp) => {
  await home();
  await page.evaluate((x) => localStorage.setItem('tm_user_stats', JSON.stringify({ xp: x, sessions: [{ id: 'lv1', type: 'Fit Mode', xpEarned: x, completedAt: new Date().toISOString(), completedCount: 1, totalCount: 1 }] })), xp);
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000);
  await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await btn(/REMIND ME NEXT WEEK|EXPLORE ON MY OWN/).click({ timeout: 1200 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  await qmPage();
};
await check('quick mission: TIME runs 5 to 60 by the minute and the card is built for the minutes asked', async () => {
  await quick();
  if (await slider().getAttribute('min') !== '5' || await slider().getAttribute('max') !== '60' || await slider().getAttribute('step') !== '1') throw new Error('TIME is not a 5 to 60 slider in 1-minute steps');
  const ticks = await page.locator('[data-guide="qm-time"]').evaluate(el => [...el.querySelectorAll('span')].map(x => x.textContent.trim()).filter(t => /^\d+$/.test(t)));
  if (ticks.join() !== '5,10,15,20,30,45,60') throw new Error(`the marks are ${ticks.join()}`);
  const at20 = await card().locator('ol').innerText();
  await timeTo(8);
  if (await slider().getAttribute('aria-valuetext') !== '8 minutes' || await bubbleText() !== '8 MIN') throw new Error('the knob and the bubble do not read 8 minutes');
  if (await minutesOnCard() !== '8' || !(await tagLines()).includes('8 MIN')) throw new Error('the card does not read 8 MIN');
  if (await card().locator('ol').innerText() === at20) throw new Error('the moves did not change from 20 to 8 minutes');
  if (await savedTime() !== 8) throw new Error('a key press did not save the time');
  // The open card says how long it really takes, and it is the minutes asked, at every length.
  await expand();
  for (const m of [5, 8, 13, 20, 37, 60]) {
    await timeTo(m); await S(150);
    const c = await card().innerText();
    if (!new RegExp(`about ${m} min`).test(c)) throw new Error(`asked for ${m} minutes, the card says "${(c.match(/about \d+ min/) || ['nothing'])[0]}"`);
    const n = await card().locator('ol > li').count();
    if (n < 3 || (m === 5 && !/1 round\b/.test(c))) throw new Error(`${m} minutes deals ${n} moves, ${(c.match(/\d+ rounds?/) || ['no rounds'])[0]}`);
  }
  if (await page.locator('[data-guide="qm-expand"]').getAttribute('aria-expanded') !== 'true') throw new Error('SEE ALL did not keep its state as TIME moved');
  // The bubble stays on screen with the knob at either end.
  for (const m of [5, 60]) {
    await timeTo(m); await S(150);
    const b = await page.locator('[data-qm-bubble]').evaluate(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: window.innerWidth }; });
    if (b.l < 4 || b.r > b.w - 4) throw new Error(`at ${m} minutes the bubble runs from ${Math.round(b.l)} to ${Math.round(b.r)} on a ${b.w}px screen`);
  }
}, /60 MIN/);
await check('quick mission: the card follows the knob while it is held, saves only on release, and the layout does not jump', async () => {
  await quick();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const at = async (v) => { const b = await slider().boundingBox(); return { x: b.x + 14 + (v - 5) / 55 * (b.width - 28), y: b.y + b.height / 2 }; };
  const probe = async () => ({ bubble: await bubbleText(), tag: await minutesOnCard(), h: (await card().boundingBox()).height, y: (await slider().boundingBox()).y, saved: await savedTime() });
  const rest = await probe();
  const from = await at(20), to = await at(47);
  await touch('touchStart', from.x, from.y);
  const seen = new Set();
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', from.x + (to.x - from.x) * i / 10, from.y); await S(50);
    const p = await probe(); seen.add(p.tag);
    if (`${p.tag} MIN` !== p.bubble) throw new Error(`held: the knob says ${p.bubble}, the card ${p.tag} MIN`);
    if (p.saved !== undefined) throw new Error('held: the time was saved before the knob was let go');
    if (Math.abs(p.h - rest.h) > 0.6 || Math.abs(p.y - rest.y) > 0.6) throw new Error(`held: the card is ${p.h}px tall (was ${rest.h}) and TIME moved ${p.y - rest.y}px`);
  }
  if (seen.size < 6) throw new Error(`the card showed only ${seen.size} different minutes while the knob moved`);
  const held = await probe();
  await touch('touchEnd'); await S(500);
  const after = await probe();
  if (after.saved !== Number(held.tag) || after.tag !== held.tag) throw new Error(`let go at ${held.tag} but saved ${after.saved} and the card says ${after.tag}`);
  if (Math.abs(after.h - rest.h) > 0.6) throw new Error('the card jumped when the knob was let go');
  // A second drag, back down: it saves where it is let go too.
  const c0 = await at(47), c1 = await at(12);
  await touch('touchStart', c0.x, c0.y);
  for (let i = 1; i <= 4; i++) { await touch('touchMove', c0.x + (c1.x - c0.x) * i / 4, c0.y); await S(40); }
  await touch('touchEnd'); await S(400);
  if (await savedTime() !== Number(await minutesOnCard())) throw new Error('the second drag did not save where it was let go');
  // With the card open the list holds its height while the knob is held, so TIME stays under the finger.
  await expand();
  await page.evaluate(() => { const sc = document.querySelector('[data-guide="qm-card"]').closest('.no-scrollbar'); sc.scrollTo({ top: sc.scrollHeight }); }); await S(400);
  const cur = Number(await slider().inputValue());
  const o0 = await at(cur), o1 = await at(cur < 30 ? 55 : 8);
  const y0 = (await slider().boundingBox()).y;
  await touch('touchStart', o0.x, o0.y);
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', o0.x + (o1.x - o0.x) * i / 8, o0.y); await S(50);
    if (Math.abs((await slider().boundingBox()).y - y0) > 0.6) throw new Error('open card: TIME moved under the finger as the list changed');
  }
  await touch('touchEnd'); await S(500);
  if (await page.locator('[data-guide="qm-expand"]').getAttribute('aria-expanded') !== 'true') throw new Error('the open card closed during a drag');
}, /MIN/);
await check('quick mission: level 1, 5 and 10 athletes open on EASY, MEDIUM and ADVANCED, ADJUST marks YOUR LEVEL, and a pick does not survive leaving the page', async () => {
  for (const [xp, word] of [[300, 'EASY'], [2200, 'MEDIUM'], [4600, 'ADVANCED']]) {
    await quickAs(xp);
    if (!(await tagLines()).includes(word)) throw new Error(`a ${word} athlete: the card does not open on ${word} (${(await tagLines()).slice(2, 6).join(' / ')})`);
    await adjust();
    const group = adjustSheet().getByRole('radiogroup', { name: 'Level' });
    const names = await group.getByRole('radio').evaluateAll(els => els.map(e => ({ label: e.textContent.trim(), on: e.getAttribute('aria-checked') === 'true', x: e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2, h: e.getBoundingClientRect().height, cut: e.scrollWidth > e.clientWidth + 0.5 })));
    if (names.map(n => n.label).join() !== 'EASY,MEDIUM,HARD,ADVANCED') throw new Error(`LEVEL offers ${names.map(n => n.label).join()}`);
    if (names.filter(n => n.on).map(n => n.label).join() !== word || names.some(n => n.h < 43.5 || n.cut)) throw new Error(`LEVEL shows ${names.filter(n => n.on).map(n => n.label)} for a ${word} athlete (or a segment is short or cut)`);
    const marks = await adjustSheet().locator('[data-your-level]').evaluateAll(els => els.map(e => ({ t: e.textContent.trim(), x: e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2 })));
    const own = names.find(n => n.label === word);
    if (marks.length !== 1 || marks[0].t !== 'YOUR LEVEL' || Math.abs(marks[0].x - own.x) > 4) throw new Error(`YOUR LEVEL is not marked once, under ${word}: ${JSON.stringify(marks)}`);
    // Any level can be picked; the card follows it.
    const pick = word === 'EASY' ? 'HARD' : 'EASY';
    await group.getByRole('radio', { name: pick, exact: true }).click({ timeout: 4000 }); await S(300);
    await done();
    if (!(await tagLines()).includes(pick)) throw new Error(`a ${pick} pick did not reach the card`);
    // Leaving the page drops it: the next visit is the athlete's own level again.
    await page.locator('button[aria-label="Back"]').click({ timeout: 3000 }); await S(800);
    await qmPage();
    if (!(await tagLines()).includes(word)) throw new Error(`a ${pick} pick survived leaving the page for a ${word} athlete`);
    await adjust();
    if (await adjustSheet().getByRole('radiogroup', { name: 'Level' }).getByRole('radio', { name: pick, exact: true }).getAttribute('aria-checked') === 'true') throw new Error('ADJUST still shows the old pick');
  }
}, /MIN/);
await check('quick mission: SURPRISE never deals a level 1 athlete a HARD workout', async () => {
  await quickAs(300);
  for (let i = 0; i < 12; i++) {
    await page.locator('[data-guide="qm-surprise"]').click({ timeout: 3000 }); await S(120);
    const tag = (await tagLines()).filter(l => ['EASY', 'MEDIUM', 'HARD', 'ADVANCED'].includes(l)).join();
    if (tag !== 'EASY' && tag !== 'MEDIUM') throw new Error(`SURPRISE dealt ${tag} to a level 1 athlete`);
  }
}, /MIN/);
await check('quick mission: START stays above the tab bar at 412x811, 360x740 and 375x667 with the slider and the four levels', async () => {
  await quickAs(4600); // ADVANCED: the longest word on the level strip
  try {
    for (const [w, h] of [[412, 811], [360, 740], [375, 667]]) {
      await resizeTo(w, h);
      const g = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const start = [...document.querySelectorAll('button')].find(b => /^START$/.test(b.textContent.trim()));
        const ticks = [...document.querySelectorAll('[data-guide="qm-time"] span')].filter(x => /^\d+$/.test(x.textContent.trim())).map(x => r(x));
        const bub = r(document.querySelector('[data-qm-bubble]'));
        return { nav: r(document.querySelector('[data-guide="nav-tabs"]')).top, start: r(start), input: r(document.querySelector('[data-guide="qm-time"] input')), ticks, bub, vw: window.innerWidth };
      });
      const at = `${w}x${h}`;
      if (g.start.bottom > g.nav || g.start.height < 43.5) throw new Error(`${at}: START ends at ${Math.round(g.start.bottom)}, the tab bar starts at ${Math.round(g.nav)}`);
      if (g.input.height < 43.5) throw new Error(`${at}: the TIME slider is ${g.input.height}px tall`);
      if (g.ticks.length !== 7 || g.ticks.some((t, i) => i && t.left < g.ticks[i - 1].right + 2) || g.ticks[0].left < 0 || g.ticks[6].right > g.vw) throw new Error(`${at}: the TIME marks overlap or leave the screen`);
      if (g.bub.left < 0 || g.bub.right > g.vw) throw new Error(`${at}: the bubble leaves the screen`);
      await adjust();
      const sheet = await adjustSheet().evaluate((el) => {
        const r = (e) => e.getBoundingClientRect();
        const segs = [...el.querySelectorAll('[role="radiogroup"][aria-label="Level"] [role="radio"]')].map(b => ({ h: r(b).height, cut: b.scrollWidth > b.clientWidth + 0.5, l: r(b).left, rr: r(b).right }));
        const mark = el.querySelector('[data-your-level]');
        const doneB = [...el.querySelectorAll('button')].find(b => /DONE/.test(b.textContent));
        return { segs, mark: r(mark), panel: r(el.querySelector('[role="dialog"]') || el), done: r(doneB) };
      });
      if (sheet.segs.length !== 4 || sheet.segs.some(s => s.h < 43.5 || s.cut)) throw new Error(`${at}: the four-level strip is short or cut off ${JSON.stringify(sheet.segs)}`);
      if (sheet.mark.left < sheet.panel.left || sheet.mark.right > sheet.panel.right) throw new Error(`${at}: YOUR LEVEL leaves the sheet`);
      if (sheet.done.bottom > g.nav + 0.5 || sheet.done.height < 43.5) throw new Error(`${at}: DONE ends at ${Math.round(sheet.done.bottom)}, under the tab bar at ${Math.round(g.nav)}`);
      await done();
      // Fold the card again: the next size is measured closed, as the page opens.
      if (await page.locator('[data-guide="qm-expand"]').getAttribute('aria-expanded') === 'true') { await page.locator('[data-guide="qm-expand"]').click({ timeout: 4000 }); await S(400); }
    }
  } finally { await resizeTo(390, 844); }
}, /MIN/);
// TIME on a touch screen, the small cases: a swipe that starts ON the knob is a
// scroll (it must not drop a library mission from the card), a tap a few minutes
// from the knob is a nudge that jumps there (it used to count as a grab and do
// nothing), and a second finger on the band never takes the drag over, so the
// bubble, the card and what is saved agree once every finger is up.
await check('quick mission: a swipe that starts on the knob stays a scroll, a tap 3 minutes away jumps, and a second finger does not break the drag', async () => {
  await quick(); await putOnCard(V2_PUBLIC ? /^ONE-BELL 300/ : /^HALF MURPH/);
  const picked = await card().locator('h1').innerText();
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ x, y, id, radiusX: 4, radiusY: 4, force: 1 })) });
  const b = await slider().boundingBox();
  const y = b.y + b.height / 2, X = (v) => b.x + 14 + (v - 5) / 55 * (b.width - 28);
  // A swipe straight up from the knob (minute 20): nothing changes, the library mission stays, nothing is saved.
  await send('touchStart', [[1, X(20), y]]);
  for (let i = 1; i <= 10; i++) { await send('touchMove', [[1, X(20), y - 16 * i]]); await S(16); }
  await send('touchEnd', []); await S(500);
  if (await slider().inputValue() !== '20' || (await savedTime()) !== undefined) throw new Error('a swipe up from the knob changed or saved the time');
  if (await card().locator('h1').innerText() !== picked) throw new Error('a swipe up from the knob dropped the library mission');
  // A tap 3 minutes from the knob jumps there and brings today's mission back.
  await send('touchStart', [[1, X(23), y]]); await send('touchEnd', []); await S(500);
  if (await slider().inputValue() !== '23' || (await savedTime()) !== 23) throw new Error(`a tap on the 23 mark left TIME at ${await slider().inputValue()}, saved ${await savedTime()}`);
  if (await card().locator('h1').innerText() === picked) throw new Error('a tap on TIME kept the library mission');
  // A tap on the knob itself keeps its minute.
  await send('touchStart', [[1, X(23) + 3, y]]); await send('touchEnd', []); await S(500);
  if (await slider().inputValue() !== '23') throw new Error('a tap on the knob moved it');
  // Drag, add a second finger, lift the first, lift all: the bubble, the card and the saved minute agree, and the next key moves on from there.
  await send('touchStart', [[1, X(23), y]]);
  for (let i = 1; i <= 6; i++) { await send('touchMove', [[1, X(23) + (X(40) - X(23)) * i / 6, y]]); await S(20); }
  await send('touchStart', [[1, X(40), y], [2, X(10), y]]); await S(50);
  await send('touchMove', [[1, X(40), y], [2, X(12), y]]); await S(50);
  await send('touchEnd', [[2, X(12), y]]); await S(50);
  await send('touchEnd', []); await S(500);
  const v = await slider().inputValue();
  if (await bubbleText() !== `${v} MIN` || await minutesOnCard() !== v || (await savedTime()) !== Number(v)) throw new Error(`after two fingers the knob says ${await bubbleText()}, the card ${await minutesOnCard()}, saved ${await savedTime()}, TIME ${v}`);
  await slider().focus(); await page.keyboard.press('ArrowRight'); await S(300);
  if (await slider().inputValue() !== String(Number(v) + 1) || await bubbleText() !== `${Number(v) + 1} MIN`) throw new Error(`the next arrow key went to ${await slider().inputValue()}, the bubble says ${await bubbleText()}`);
}, /MIN/);
// At 360x740 the closed card's four tags (20 MIN, ADVANCED, FULL BODY, WEIGHTED) stay on one line
// and the first page does not scroll; with the card open WEIGHTED says its rest.
await check('quick mission: at 360x740 ADVANCED with WEIGHTED gear keeps the tag row on one line and the page does not scroll; the open card says the rest', async () => {
  await quickAs(4600);
  try {
    await resizeTo(360, 740);
    await gearKey('WEIGHTED').click({ timeout: 4000 }); await S(500);
    const g = await page.evaluate(() => {
      const row = document.querySelector('.qm-tags');
      const sc = document.querySelector('[data-guide="qm-card"]').closest('.no-scrollbar');
      return { tagH: row.getBoundingClientRect().height, sh: sc.scrollHeight, ch: sc.clientHeight, tags: [...row.children].map(c => c.textContent.trim()) };
    });
    if (g.tagH > 30) throw new Error(`the tag row is ${Math.round(g.tagH)}px tall (it wraps): ${g.tags.join(' / ')}`);
    if (g.sh > g.ch + 1) throw new Error(`the first page scrolls (${g.sh} on ${g.ch})`);
    await expand();
    if (!/about \d+ min · \d+ s rest\. Pick a safe weight/.test(await card().innerText())) throw new Error(`the open WEIGHTED card does not say its rest: ${(await card().innerText()).replace(/\n/g, ' / ').slice(0, 200)}`);
  } finally { await resizeTo(390, 844); }
}, /ADVANCED/);
// The Fit hub's Today's Mission starts on the athlete's level (a level 1 athlete
// EASY, a level 10 athlete ADVANCED); only a recovery pick stays EASY.
await check('fit hub: Today\'s Mission starts on the athlete\'s level, and a recovery pick stays EASY', async () => {
  const hubLine = async (stats) => {
    await home();
    await page.evaluate((v) => localStorage.setItem('tm_user_stats', JSON.stringify(v)), stats);
    await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000);
    await S(1500);
    await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
    await btn(/REMIND ME NEXT WEEK|EXPLORE ON MY OWN/).click({ timeout: 1200 }).catch(() => {});
    await tapSide(page, 'FIT MODE'); await S(1500);
    return page.locator('[data-guide="fit-today"]').innerText();
  };
  const row = (type, xp) => ({ xp, sessions: [{ id: 'h1', type, xpEarned: xp, completedAt: new Date().toISOString(), completedCount: 1, totalCount: 1 }] });
  const l10 = await hubLine(row('Cardio', 4600));
  if (!/12 min · Advanced · Full Body/.test(l10)) throw new Error(`a level 10 athlete's card reads: ${l10.replace(/\n/g, ' / ')}`);
  const l1 = await hubLine(row('Cardio', 300));
  if (!/12 min · Easy · Full Body/.test(l1)) throw new Error(`a level 1 athlete's card reads: ${l1.replace(/\n/g, ' / ')}`);
  const rec = await hubLine(row('Fit Mode', 4600));
  if (!/Recovery/i.test(rec) || !/10 min · Easy · Full Body/.test(rec)) throw new Error(`a recovery pick reads: ${rec.replace(/\n/g, ' / ')}`);
}, /./);
// A loaded set ends on DONE, at the athlete's own pace, and the run still lands on the minutes on the card:
// DONE early and the rest after the set is longer, DONE late and it is shorter. A 10 minute WEIGHTED mission
// on a fake clock, DONE tapped a quick or a slow time after each set begins, finishes within 30 s of 10 minutes.
for (const [name, tapSec] of [['quick', 28], ['slow', 62]]) {
  await check(`quick mission: a ${name} lifter (DONE ${tapSec} s into every set) still finishes a 10 minute weighted mission on time (fake clock)`, async () => {
    const ctx3 = await browser.newContext({ viewport: { width: 412, height: 811 }, isMobile: true, hasTouch: true });
    await ctx3.addInitScript(seedStorage);
    await ctx3.addInitScript(() => {
      try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch {}
      if (localStorage.getItem('__qmw')) return;
      localStorage.setItem('tm_qm_keys_v1', JSON.stringify({ workoutType: 'Weighted', duration: 10, focus: 'FULL BODY' }));
      localStorage.setItem('tm_user_stats', JSON.stringify({ xp: 3000, sessions: [{ id: 'w1', type: 'Fit Mode', xpEarned: 3000, completedAt: new Date().toISOString(), completedCount: 1, totalCount: 1 }] }));
      localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode: 'guided' }));
      localStorage.setItem('__qmw', '1');
    });
    const p3 = await ctx3.newPage();
    try {
      await p3.clock.install({ time: Date.now() });
      await p3.goto(BASE + '?__reset=1', { waitUntil: 'networkidle' }); await p3.waitForTimeout(2000);
      await p3.mouse.click(206, 120); await p3.waitForTimeout(1800);
      await p3.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
      await tapSide(p3, 'FIT MODE'); await p3.waitForTimeout(1200);
      await qmPage(p3); await p3.waitForTimeout(300);
      const c = await p3.locator('[data-guide="qm-card"]').innerText();
      if (!/10 MIN/.test(c) || !/WEIGHTED/.test(c)) throw new Error(`the card is not a 10 minute weighted mission: ${c.replace(/\n/g, ' / ').slice(0, 120)}`);
      const now = () => p3.evaluate(() => Date.now());
      await p3.clock.pauseAt((await now()) + 500);
      const t0 = await now();
      await p3.getByRole('button', { name: /^START$/ }).first().click({ timeout: 4000 });
      let finishAt = null, since = null, taps = 0;
      for (let i = 0; i < 1500 && finishAt === null; i++) {
        await p3.clock.runFor(1000);
        const info = await p3.evaluate(() => ({ t: document.body.innerText, now: Date.now(), done: [...document.querySelectorAll('button')].some(x => x.innerText.trim() === 'DONE' && x.offsetParent !== null) }));
        if (/SESSION COMPLETE|GOOD WORK/.test(info.t)) { finishAt = info.now - 1800; break; } // the finish bell rings 1.8 s before the result
        if (!info.done) { since = null; continue; }
        if (since === null) since = info.now;
        else if (info.now - since >= tapSec * 1000) { await p3.getByRole('button', { name: /^DONE$/ }).first().click({ timeout: 2000 }); taps += 1; since = null; }
      }
      if (finishAt === null) throw new Error('the mission did not finish inside 25 minutes of fake time');
      const took = (finishAt - t0) / 1000;
      if (taps < 4 || Math.abs(took - 600) > 30) throw new Error(`a ${name} lifter (${taps} sets) took ${Math.round(took)} s for a 10 minute mission (within 30 s of 600)`);
    } finally { await ctx3.close(); }
  }, /./);
}
// The real guided run, on a fake clock: a 5 minute mission has to run 5 minutes
// (within 30 seconds), start to its last set. The browser has no speech, so the
// coach's lines take no time and this is the timers alone; the minutes asked
// are what the card promises. (scripts/measure-qm-timeline.mjs runs the whole
// grid of lengths, gear and levels against the generator's model.)
await check('quick mission: a 5 minute guided mission really runs 5 minutes (fake clock)', async () => {
  const ctx3 = await browser.newContext({ viewport: { width: 412, height: 811 }, isMobile: true, hasTouch: true });
  await ctx3.addInitScript(seedStorage);
  await ctx3.addInitScript(() => {
    try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch {}
    if (localStorage.getItem('__qm5')) return;
    localStorage.setItem('tm_qm_keys_v1', JSON.stringify({ workoutType: 'Bodyweight', difficulty: 'NORMAL', duration: 5, focus: 'FULL BODY' }));
    localStorage.setItem('tm_qm_shelf_v1', JSON.stringify({ mode: 'guided' }));
    localStorage.setItem('__qm5', '1');
  });
  const p3 = await ctx3.newPage();
  try {
    await p3.clock.install({ time: Date.now() });
    await p3.goto(BASE + '?__reset=1', { waitUntil: 'networkidle' }); await p3.waitForTimeout(2000);
    await p3.mouse.click(206, 120); await p3.waitForTimeout(1800);
    await p3.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
    await tapSide(p3, 'FIT MODE'); await p3.waitForTimeout(1200);
    await qmPage(p3); await p3.waitForTimeout(300);
    if (!/5 MIN/.test(await p3.locator('[data-guide="qm-card"]').innerText())) throw new Error('the card is not a 5 minute mission');
    const now = () => p3.evaluate(() => Date.now());
    await p3.clock.pauseAt((await now()) + 500);
    const t0 = await now();
    await p3.getByRole('button', { name: /^START$/ }).first().click({ timeout: 4000 });
    let finishAt = null;
    for (let i = 0; i < 600 && finishAt === null; i++) {
      await p3.clock.runFor(1000);
      const info = await p3.evaluate(() => ({ t: document.body.innerText, now: Date.now() }));
      if (/SESSION COMPLETE|GOOD WORK/.test(info.t)) finishAt = info.now - 1800; // the finish bell rings 1.8 s before the result
    }
    if (finishAt === null) throw new Error('the 5 minute mission did not finish inside 10 minutes of fake time');
    const took = (finishAt - t0) / 1000;
    if (Math.abs(took - 300) > 30) throw new Error(`a 5 minute mission took ${Math.round(took)} s, not 300 (within 30)`);
  } finally { await ctx3.close(); }
}, /./);
// CHAOS ENGINE is a PRO classic: hidden from everyone but the owner (data/holdBacks).
await check('quick mission: weighted classic starts weighted', async () => { await ownerQuick(); await pickRow(/^CHAOS ENGINE/); await sheet().getByRole('button', { name: /^START$/ }).click({ timeout: 4000 }); await S(4000); }, /WEIGHTED/);
await check('quick mission: murph starts', async () => { await quick(); await putOnCard(/^MURPH$/); await btn(/^START$/).click({ timeout: 4000 }); await S(4000); }, /ROUND|EXERCISE|MILE/);
await check('quick mission: library pick + START', async () => {
  await quick(); await pickRow(V2_PUBLIC ? /^BEST OF 3/ : /^HALF MURPH/);
  if (!/ON TOP/.test(await sheet().innerText())) throw new Error('the picked row is not on top');
  await sheet().getByRole('button', { name: /^START$/ }).click({ timeout: 4000 }); await S(4500);
}, /ROUND|GET READY|PREPARING|EXERCISE/);
await check('owner: quick mission library filters', async () => {
  await ownerQuick(); await library();
  if (!await sheet().getByRole('radiogroup', { name: 'Loadout' }).count()) throw new Error('no LOADOUT chips');
}, /MISSIONS/);
await check('owner: quick mission swap sheet', async () => {
  await ownerQuick(); await putOnCard(/^TUTORIAL STAGE/);
  if (await page.locator('button[aria-label="Swap Sprawls"]').count()) throw new Error('a swap on the closed card');
  await expand();
  await page.locator('button[aria-label="Swap Sprawls"]').click({ timeout: 4000 }); await S(800);
}, /SWAP: SPRAWLS/);
await page.locator('button[aria-label="Close"]').first().click({ timeout: 1500 }).catch(() => {});
await check('owner: one-bell guided start', async () => { await ownerQuick(); await putOnCard(/^ONE-BELL 300/); await btn(/^START$/).click({ timeout: 4000 }); await S(5000); }, /ROUND|GET READY|PREPARING/);
await check('owner: turbo solo start', async () => {
  await ownerQuick(); await putOnCard(/^TURBO BUTTON/);
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await startPace();
  if (!/STOP/.test(await text())) throw new Error('no STOP on the SOLO screen');
}, /AT YOUR PACE/);
// The + on a library row (owner, 2026-11-24): the whole workout drops down under
// the row, one at a time; a pick, a tap elsewhere or the − closes it, and the
// row's own tap still picks. Both lists: the classic MISSION LIBRARY, and CHOOSE
// on the Fit card's workout card.
await check('owner: the library +: the whole workout drops down, one at a time; a pick, a tap elsewhere or the − closes it', async () => {
  await ownerQuick(); await library();
  const plus = (re) => sheet().locator('.ml-row', { has: page.getByRole('radio', { name: re }) }).getByRole('button', { name: /full workout/ });
  const drops = () => sheet().locator('[data-drop="true"]').count();
  const box = await plus(/^IRON CLOCK 16/).boundingBox();
  if (!box || box.width < 44 || box.height < 44) throw new Error(`the + is ${box && Math.round(box.width)}x${box && Math.round(box.height)}, under 44`);
  await plus(/^IRON CLOCK 16/).click({ timeout: 4000 }); await S(300);
  const panel = await sheet().locator('[data-drop="true"]').innerText();
  if (await drops() !== 1 || !/EMOM/.test(panel) || !/4 ROUNDS/.test(panel) || !/BARBELL/i.test(panel) || !/Deadlifts[\s\S]*Bent-Over Rows[\s\S]*Front Squats[\s\S]*Push Press/.test(panel)) throw new Error(`the dropped workout is not the whole IRON CLOCK 16: ${panel.replace(/\n/g, ' | ')}`);
  if (await plus(/^IRON CLOCK 16/).getAttribute('aria-expanded') !== 'true') throw new Error('the open + does not say aria-expanded');
  await plus(/^BEST OF 3/).click({ timeout: 4000 }); await S(300);
  if (await drops() !== 1 || !/Sprawls/.test(await sheet().locator('[data-drop="true"]').innerText())) throw new Error('opening a second row did not close the first');
  await sheet().getByRole('radio', { name: /^BEST OF 3/ }).click({ timeout: 4000 }); await S(300);
  if (await drops() !== 0) throw new Error('picking the row left its workout open');
  if (!/ON TOP/.test(await sheet().innerText())) throw new Error('the row tap no longer picks the workout');
  await plus(/^IRON CLOCK 16/).click({ timeout: 4000 }); await S(300);
  await sheet().locator('#ml-sub').click({ timeout: 4000 }); await S(300);
  if (await drops() !== 0) throw new Error('a tap elsewhere left the workout open');
  await plus(/^IRON CLOCK 16/).click({ timeout: 4000 }); await S(300);
  await plus(/^IRON CLOCK 16/).click({ timeout: 4000 }); await S(300);
  if (await drops() !== 0) throw new Error('the − did not close it');
}, /MISSION LIBRARY/);
await check('owner: CHOOSE on the workout card: the + drops the whole workout down, one at a time; the row still picks it', async () => {
  await preview();
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 3000 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  await page.locator('[data-guide="fit-quick"]').click({ timeout: 4000 }); await S(1200);
  await btn(/^CHOOSE$/).click({ timeout: 4000 }); await S(600);
  const plus = (re) => page.getByRole('button', { name: re }).first().locator('xpath=..').getByRole('button', { name: /full workout/ });
  const drops = () => page.locator('[data-drop="true"]').count();
  await plus(/^IRON CLOCK 16/).click({ timeout: 4000 }); await S(300);
  const panel = await page.locator('[data-drop="true"]').innerText();
  if (await drops() !== 1 || !/EMOM/.test(panel) || !/4 ROUNDS/.test(panel) || !/Deadlifts[\s\S]*Push Press/.test(panel)) throw new Error(`the dropped workout is not the whole IRON CLOCK 16: ${panel.replace(/\n/g, ' | ')}`);
  await plus(/^FULL BODY WARRIOR/).click({ timeout: 4000 }); await S(300);
  const warrior = await page.locator('[data-drop="true"]').innerText();
  if (await drops() !== 1 || !/Dive Bomber Push-Ups[\s\S]*Resistance Towel Curls/.test(warrior) || !/ROUNDS/.test(warrior)) throw new Error(`opening another row left the first open or FULL BODY WARRIOR is short: ${warrior.replace(/\n/g, ' | ')}`);
  await page.getByText('CHOOSE A WORKOUT', { exact: true }).click({ timeout: 4000 }); await S(300);
  if (await drops() !== 0) throw new Error('a tap elsewhere left the workout open');
  await plus(/^BEST OF 3/).click({ timeout: 4000 }); await S(300);
  await btn(/^BEST OF 3/).click({ timeout: 4000 }); await S(700);
  if (await drops() !== 0 || await page.locator('[data-look="choose"]').count() || !/BEST OF 3/.test(await text())) throw new Error('the row tap did not put BEST OF 3 on the card');
}, /BEST OF 3/);
// AT YOUR PACE on the first screen (owner, 2026-11-24: "I couldn't find a pause
// button"): the clock and the current move above PAUSE / STOP, which are a bar
// fixed above the tab bar, at 360x640, running and paused.
await check('quick mission: AT YOUR PACE keeps the clock, the current move and PAUSE / STOP on the first screen at 360x640, running and paused', async () => {
  await ownerQuick(); await putOnCard(/^IRON CLOCK 16/);
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await startPace();
  try {
    await resizeTo(360, 640);
    const read = () => page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const bar = document.querySelector('[data-run-bar]'), nav = document.querySelector('[data-guide="nav-tabs"]'), clock = document.querySelector('[role="timer"]'), lit = document.querySelector('[data-now="true"]');
      if (!bar || !nav || !clock || !lit) return { missing: { bar: !!bar, nav: !!nav, clock: !!clock, lit: !!lit } };
      const btns = [...bar.querySelectorAll('button')].map((b) => { const q = r(b); const el = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { t: b.innerText.trim(), h: Math.round(q.height), hit: !!el && b.contains(el) }; });
      return { bar: r(bar), nav: r(nav), clock: r(clock), lit: r(lit), btns };
    });
    const ok = (g, where, names) => {
      if (g.missing) throw new Error(`${where}: not on screen ${JSON.stringify(g.missing)}`);
      if (g.bar.bottom > g.nav.top + 1) throw new Error(`${where}: the bar runs under the tab bar`);
      if (g.clock.top < 0 || g.clock.bottom > g.bar.top) throw new Error(`${where}: the clock is not above the bar`);
      if (g.lit.top < 0 || g.lit.bottom > g.bar.top) throw new Error(`${where}: the current move is not above the bar`);
      if (g.btns.map((b) => b.t).join() !== names || g.btns.some((b) => b.h < 44 || !b.hit)) throw new Error(`${where}: the bar buttons are ${JSON.stringify(g.btns)}, not ${names} at 44px or more and uncovered`);
    };
    ok(await read(), 'running', 'PAUSE,STOP');
    await btn(/^PAUSE$/).click({ timeout: 4000 }); await S(500);
    ok(await read(), 'paused', 'RESUME,STOP');
  } finally { await resizeTo(390, 844); }
}, /PAUSED/);
// The owner's own workouts. BAR FIGHT runs GUIDED (the clean slate's mode):
// SKIP the brief, and GET READY names its first bar drill.
await check('owner: BAR FIGHT guided start', async () => {
  await ownerQuick(); await putOnCard(/^BAR FIGHT/);
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  const t = await text();
  if (!/BAR FIGHT/.test(t) || !/GET READY/.test(t) || !/Explosive Front Presses/i.test(t)) throw new Error('GET READY does not lead into the explosive front presses');
}, /ROUND 1\/4/);
// NO CONTINUES in SOLO: a count-up clock to the 30:00 cap, the safety line,
// + SET, and I PUT IT DOWN ends it as a finish that saves sets + reps.
await check('owner: NO CONTINUES solo, I PUT IT DOWN saves the score', async () => {
  await ownerQuick(); await putOnCard(/^NO CONTINUES/);
  if (!/Park the bell between your feet/.test(await card().innerText())) throw new Error('no safety line on the card');
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await startPace();
  let t = await text();
  if (!/\nCAP 30:00\nSET 1\nBoth Hands\b/i.test(t) || !/I PUT IT DOWN/.test(t) || !/Park the bell between your feet/.test(t)) throw new Error('not the until-down SOLO screen');
  await btn(/^SET$/).click({ timeout: 4000 }); await S(400);
  // The set in hand moves on (the old "SETS 1" line left the screen; the score panel below still says SETS 1).
  if (!/\nSET 2\nLeft Arm\b/i.test(await text()) || await btn(/^Undo set$/).isDisabled()) throw new Error('SET did not count a set');
  await S(10000); // past one set's honest floor, so the set pays
  await btn(/^I PUT IT DOWN$/).click({ timeout: 4000 }); await S(800);
  t = await text();
  if (!/YOUR SCORE/.test(t) || !/SETS\s*\n?\s*1/.test(t) || !/NOT YET/.test(t)) throw new Error('I PUT IT DOWN did not open the sets score');
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(3000);
  t = await text();
  if (!/1 \+ 0/.test(t)) throw new Error('the saved score is not 1 + 0');
}, /SESSION COMPLETE/);
// NO CONTINUES SOLO, STOP then END with no SET tap: no score and no taps,
// so no recap box (it read 'No round taps' on a mission that taps SET).
await check('owner: NO CONTINUES solo END with no taps shows no recap', async () => {
  await ownerQuick(); await putOnCard(/^NO CONTINUES/);
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await startPace();
  await btn(/^STOP$/).click({ timeout: 4000 }); await S(400);
  await btn(/^END$/).click({ timeout: 4000 }); await S(3000);
  const t = await text();
  if (/taps this run/.test(t) || await page.locator('[data-guide="qm-splits"]').count()) throw new Error('a recap box on a run with no taps and no score');
}, /MISSION FAILED/);
// UPPER LOWER DIPS in SOLO: the same until-failure engine counting ROUNDS.
// Two ROUND taps take two splits, I'M DONE ends it as a finish, and the
// complete screen shows the rounds, each round's time and the total.
await check('owner: UPPER LOWER DIPS solo, two ROUND taps and I\'M DONE', async () => {
  await ownerQuick(); await putOnCard(/^UPPER LOWER DIPS/);
  if (!/elbows reach 90°/.test(await card().innerText())) throw new Error('no safety line on the card');
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await startPace();
  let t = await text();
  if (!/\nCAP 30:00\nROUND 1\n/.test(t) || !/I'M DONE/.test(t) || !/elbows reach 90°/.test(t)) throw new Error('not the until-failure SOLO screen');
  await btn(/^ROUND$/).click({ timeout: 4000 }); await S(1500);
  await btn(/^ROUND$/).click({ timeout: 4000 }); await S(400);
  t = await text();
  // Round 3 is in hand after two taps (the old "ROUNDS 2" and "R1 · R2" lines left the run screen; the score and complete panels still show both splits, asserted below).
  if (!/\nROUND 3\n/.test(t) || (await page.getByRole('button', { name: 'Undo round' }).isDisabled())) throw new Error('ROUND did not take two splits');
  await S(38000); // past two rounds' honest floor (19 s each), so both pay
  await btn(/^I'M DONE$/).click({ timeout: 4000 }); await S(800);
  t = await text();
  if (!/YOUR SCORE/.test(t) || !/ROUNDS\s*\n?\s*2/.test(t) || !/NOT YET/.test(t)) throw new Error("I'M DONE did not open the rounds score");
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(3000);
  t = await text();
  if (!/2 \+ 0/.test(t) || !/ROUNDS 2/.test(t) || !/R1 0:0\d · R2 0:0\d/.test(t) || !/TOTAL 0:[3-5]\d/.test(t)) throw new Error('the complete screen does not show the score and the splits');
}, /SESSION COMPLETE/);
// GUIDED: the coach calls round 1, and I'M DONE sits on screen.
await check('owner: UPPER LOWER DIPS guided start', async () => {
  await ownerQuick(); await putOnCard(/^UPPER LOWER DIPS/);
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  const t = await text();
  if (!/GET READY/.test(t) || !/ROUND 1/.test(t) || !/I'M DONE/.test(t) || !/elbows reach 90°/.test(t)) throw new Error('GET READY does not lead into round 1');
}, /UPPER LOWER DIPS/);
// NO CONTINUES GUIDED: STOP then END is a quit, as in SOLO. A full cycle
// (3 sets) counted, and the complete screen pays nothing, shows no rounds out
// of the hidden 30-round backstop and no integrity banner beside the verdict
// (it read PARTIAL COMPLETION next to MISSION FAILED). A quit that pays
// nothing leaves the Mission of the Day to do, as in SOLO.
await check('owner: NO CONTINUES guided END saves nothing, like SOLO', async () => {
  await ownerQuick(); await putOnCard(/^NO CONTINUES/);
  await page.evaluate(() => {
    localStorage.setItem('dailyMissionActive', 'true'); localStorage.setItem('dailyMissionDate', new Date().toISOString().slice(0, 10));
    localStorage.setItem('dailyMissionActiveData', JSON.stringify({ action: 'quickMission' })); localStorage.removeItem('dailyMissionCompleted');
  });
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  for (let i = 0; i < 60 && !/SET 4/.test(await text()); i += 1) await S(2000); // the coach counts sets 1-3
  if (!/SET 4/.test(await text())) throw new Error('the first cycle never finished');
  await page.locator('[data-guide="qma-stop"]').click({ timeout: 4000 }); await S(500);
  if (!/END saves nothing/.test(await text())) throw new Error('the END confirm does not say END saves nothing');
  await btn(/^END MISSION$/).click({ timeout: 4000 }); await S(3000);
  const t = await text();
  if (!/Ended with no score\. I PUT IT DOWN saves your sets\./.test(t) || /\/30/.test(t) || /EXERCISES/.test(t)) throw new Error('GUIDED END paid or showed the backstop');
  if (/PARTIAL COMPLETION|All rounds verified/.test(t)) throw new Error('an integrity banner contradicts the verdict');
  const daily = await page.evaluate(() => localStorage.getItem('dailyMissionCompleted'));
  const rows = await qmRows();
  if (daily === 'true' || rows.length !== 1 || rows[0].xpEarned !== 0) throw new Error(`a quit completed the Mission of the Day or paid (${daily}, ${JSON.stringify(rows.map(r => r.xpEarned))})`);
}, /MISSION FAILED/);
// NO CONTINUES GUIDED: a SKIP undone by REWIND takes back the skip, not the
// set before it. Set 1, SKIP, REWIND, set 2, I PUT IT DOWN: two clean sets
// and the bonus (it saved 1 set, skipped 1 and SESSION STOPPED). Inside the
// finish bell REWIND, STOP and END MISSION do nothing: one row, 2 + 0.
await check('owner: NO CONTINUES guided SKIP then REWIND keeps the sets', async () => {
  await ownerQuick(); await putOnCard(/^NO CONTINUES/);
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  for (let i = 0; i < 60 && !/SET 2/.test(await text()); i += 1) await S(1000); // the coach counts set 1
  if (!/SET 2/.test(await text()) || !/BLOCK 2\/3/.test(await text())) throw new Error(`set 1 never finished: ${(await text()).replace(/\s+/g, ' ').slice(0, 300)}`);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(800);
  if (!/BLOCK 3\/3/.test(await text())) throw new Error('SKIP did not move on to block 3');
  await page.locator('[data-guide="qma-rewind"]').click({ timeout: 4000 }); await S(800);
  if (!/SET 2/.test(await text())) throw new Error('REWIND took back set 1');
  for (let i = 0; i < 60 && !/SET 3/.test(await text()); i += 1) await S(1000); // block 2 again
  if (!/SET 3/.test(await text())) throw new Error('block 2 never finished after REWIND');
  await btn(/^I PUT IT DOWN$/).click({ timeout: 4000 }); await S(500);
  if (!/That ends the run with 2 sets/.test(await text())) throw new Error('the BELL DOWN? dialog does not count 2 sets');
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(300);
  await tryTap(page.locator('[data-guide="qma-rewind"]'));
  await tryTap(page.locator('[data-guide="qma-stop"]'));
  await tryTap(btn(/^END MISSION$/));
  await S(3500);
  const t = await text();
  const rows = await qmRows();
  if (rows.length !== 1) throw new Error(`the run banked ${rows.length} times`);
  if (rows[0].score?.sets !== 2 || rows[0].score?.skipped || !(rows[0].xpEarned > 30)) throw new Error(`the saved score is not 2 clean sets with the bonus: ${JSON.stringify([rows[0].score, rows[0].xpEarned])}`);
  if (!/2 \+ 0/.test(t) || /SESSION STOPPED|PARTIAL COMPLETION|All rounds verified/.test(t)) throw new Error('the complete screen does not read 2 + 0, complete');
}, /SESSION COMPLETE/);
// GUIDED, a clock: an End Mission? left open while the last slot runs out
// closes with the finish, so END MISSION after 00:00 never banks it twice.
// TURBO BUTTON: every slot but the last is SKIPped (each rest jumps to its
// last seconds), STOP opens on the last one and stays open past 00:00.
await check('quick mission: GUIDED STOP left open as the clock ends banks once', async () => {
  await ownerQuick(); await putOnCard(/^TURBO BUTTON/);
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1200); // the brief
  let t = '';
  for (let i = 0; i < 220; i += 1) {
    t = await text();
    if (/EXERCISE 16\/16/.test(t) && /WORK/.test(t)) break;
    await page.locator('[data-guide="qma-skip"]').click({ timeout: 2000 }); await S(700);
  }
  if (!/EXERCISE 16\/16/.test(t)) throw new Error('never reached the last slot');
  await page.locator('[data-guide="qma-stop"]').click({ timeout: 2000 }); await S(300);
  if (!/End Mission\?/.test(await text())) throw new Error('STOP did not open End Mission?');
  for (let i = 0; i < 200 && !/\b00:00\b/.test(await text()); i += 1) await S(150); // the clock runs under the dialog
  await S(300);
  await tryTap(btn(/^END MISSION$/));
  await S(4000);
  const rows = await qmRows();
  if (rows.length !== 1) throw new Error(`the run banked ${rows.length} times: ${JSON.stringify(rows.map(r => r.xpEarned))}`);
}, /TURBO BUTTON/);
// TOUCH THE SKY SOLO: not a race. ROUND starts the timed 2:00 rest, FINISH
// is the last ROUND tap, and the score is the rounds held with the bar never down.
await check('owner: TOUCH THE SKY solo, the timed rest and rounds held', async () => {
  await ownerQuick(); await putOnCard(/^TOUCH THE SKY/);
  await expand();
  const c = await card().innerText();
  if (!/45 reps a round, bar never down/i.test(c) || !/The bar is already in the rack\./.test(c)) throw new Error('not the bar-never-down card');
  if (!/STANDARD/.test(c)) throw new Error('the card does not name the level (STANDARD)');
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await btn(/^START$/).click({ timeout: 4000 });
  await paceSkip();
  const info = await paceInfo(); // the pace targets moved to WORKOUTS' "i" sheet
  await paceGo();
  let t = await text();
  // The title strip's level word (STANDARD) is gone from the run and WORKOUTS (it stays on the setup card, read above): COMPLEX is the format.
  if (!/^AT YOUR PACE · COMPLEX\n/.test(t) || !/\nCAP 20:00\nTHIS ROUND\nROUND 1 OF 3\n/.test(t) || !/STANDARD\s*\n3\/3 rounds/.test(info)) throw new Error('not the rounds-held SOLO screen');
  // FINISH sits under the round timer, on screen above the tab bar without a scroll.
  const fin = await btn(/^FINISH$/).boundingBox();
  if (!fin || fin.y + fin.height > 760) throw new Error(`FINISH is off screen or under the tab bar (${fin && Math.round(fin.y)})`);
  await btn(/^ROUND$/).click({ timeout: 4000 }); await S(1500);
  if (!/\nREST\n1:5\d\n/.test(await text())) throw new Error('ROUND did not start the 2:00 rest');
  // ROUND rests with the athlete: a tap in the timed rest is no round.
  if (!(await btn(/^ROUND$/).isDisabled())) throw new Error('ROUND is live during the timed rest');
  await btn(/^FINISH$/).click({ timeout: 4000 }); await S(800);
  t = await text();
  // One ROUND tap of three: FINISH cannot know where rounds 2 and 3 split, so only R1 is timed.
  if (!/YOUR SCORE/.test(t) || !/ROUNDS, BAR NEVER DOWN\s*3/.test(t) || !/R1 0:0\d/.test(t) || /R2 \d/.test(t)) throw new Error('FINISH did not open rounds held with only the tapped round timed');
  await btn(/^SAVE$/).click({ timeout: 4000 }); await S(3000);
  t = await text();
  if (!/3\/3/.test(t) || !/ROUNDS 3/.test(t) || !/R2–R3 not timed/.test(t)) throw new Error('the complete screen does not show rounds held and the splits');
}, /Complex · Standard/);
// OVERTIME 20: GUIDED like the other AMRAPs, and SOLO has the round timer.
await check('quick mission: OVERTIME 20 guided start', async () => {
  await ownerQuick(); await putOnCard(/^OVERTIME 20/);
  await btn(/^START$/).click({ timeout: 4000 }); await S(3000);
  await page.locator('[data-guide="qma-skip"]').click({ timeout: 4000 }); await S(1500);
  if (!/GET READY/.test(await text())) throw new Error('no GET READY');
}, /OVERTIME 20/);
await check('quick mission: OVERTIME 20 solo shows the ROUND button', async () => {
  await ownerQuick(); await putOnCard(/^OVERTIME 20/);
  await adjust();
  await adjustSheet().getByRole('radiogroup', { name: 'Run mode' }).getByRole('radio', { name: 'AT YOUR PACE', exact: true }).click({ timeout: 4000 }); await S(300);
  await done();
  await startPace();
  let t = await text();
  if (!/^AT YOUR PACE · AMRAP\n/.test(t) || !/OVERTIME 20/.test(t) || !/AMRAP 20/.test(t) || !/ROUND 1\b/.test(t) || !(await btn(/^ROUND$/).isVisible())) throw new Error('no ROUND button on the SOLO screen');
  await btn(/^ROUND$/).click({ timeout: 4000 }); await S(400);
  t = await text();
  // The round panel: round 2 in hand and round 1's time as LAST (the old "R1 0:0x" and "ROUNDS 1" lines left the run screen).
  if (!/THIS ROUND\nROUND 2\n\d+:\d\d\nLAST 0:0\d/.test(t)) throw new Error('ROUND did not take a split');
}, /AT YOUR PACE/);
// A SOLO-only library mission starts SOLO from the sheet's own START, whatever
// the remembered run mode (GUIDED on a clean slate).
await check('quick mission: library BARBELL → HONOR ROUNDS starts SOLO', async () => {
  await ownerQuick(); await library();
  await sheet().getByRole('radiogroup', { name: 'Loadout' }).getByRole('radio', { name: /^BARBELL/ }).click({ timeout: 4000 }); await S(400);
  if (await sheet().getByRole('radio', { name: /^IRON CLOCK 16/ }).count() !== 1 || await sheet().getByRole('radio', { name: /^BEST OF 3/ }).count()) throw new Error('BARBELL did not filter the list');
  await sheet().getByRole('radio', { name: /^HONOR ROUNDS YOUR PACE ONLY$/ }).click({ timeout: 4000 }); await S(300);
  if (!/HONOR ROUNDS/.test(await sheet().locator('[aria-live="polite"]').innerText())) throw new Error('HONOR ROUNDS is not on top');
  await sheet().getByRole('button', { name: /^START$/ }).click({ timeout: 4000 }); await paceThrough();
  const t = await text();
  if (!/HONOR ROUNDS/.test(t) || !/FINISH/.test(t) || !/STOP/.test(t) || !/CAP 20:00/.test(t)) throw new Error('not the SOLO screen for HONOR ROUNDS');
}, /AT YOUR PACE/);
// START opens the ring warm-up (5 MIN until the athlete picks). Its SKIP is
// clicked for real, so the check fails if anything covers it: the old warm-up's
// SKIP sat under the tab bar, and this check still passed because the workout
// list stayed rendered beneath the overlay.
await check('build workout generate + start', async () => {
  await fit(); await page.locator('[data-guide="fit-builder"]').click(); await S(1200);
  await btn(/GENERATE WORKOUT/).click({ timeout: 4000 }); await S(2000);
  // START primes the voice first (a couple of seconds headless), then opens it.
  await btn(/^START/).click({ timeout: 4000 });
  await page.getByText('WARM UP · WORKOUT').first().waitFor({ timeout: 8000 }).catch(() => { throw new Error('START did not open the ring warm-up'); });
  await btn(/^SKIP → START WORKOUT$/).click({ timeout: 4000 }); await S(3000);
}, /GUIDED WORKOUT/);
// Build Workout part-way through, without lifting every set: generate one,
// take the live snapshot App keeps for the boot restore, mark all but `left`
// rows done (the open ones trimmed to one set of one rep, so a check can
// finish one for real in seconds), and reload. The app comes straight back
// into the list, the way it does after the OS kills it mid-session. With
// `chain` the open rows are one superset (one round: their single set).
// `activeIdx` is the row the snapshot was on ('last' for the last row);
// `list: false` when the app is not expected to come back to the list.
const builderAt = async (left, { chain = false, activeIdx = null, list = true } = {}) => {
  await fit(); await page.locator('[data-guide="fit-builder"]').click(); await S(1200);
  await btn(/GENERATE WORKOUT/).click({ timeout: 4000 }); await S(2000);
  const slots = JSON.parse(await page.evaluate(() => localStorage.getItem('trainingModePausedSession')) || '[]');
  const snap = slots.find((x) => x.screen === 'fit_workout');
  const st = snap?.internalState;
  if (!st?.exercises?.length) throw new Error('no live Build Workout snapshot to seed');
  const total = st.exercises.length;
  const done = total - left;
  st.exercises.forEach((r, i) => {
    delete r._chain;
    if (i < done) st.completed[r._uid] = true;
    else Object.assign(r, { sets: 1, reps: '1', equipment: 'Bodyweight' }, chain ? { _chain: 'c1' } : null);
  });
  Object.assign(st, { skipped: {}, chainRounds: {}, activeIdx: activeIdx === 'last' ? total - 1 : activeIdx });
  Object.assign(snap, { reason: 'lifecycle', timestamp: Date.now() });
  await page.evaluate((v) => sessionStorage.setItem('__smoke_seed', v), JSON.stringify([snap]));
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2500);
  if (list && !(await text()).includes(`${done}/${total} exercises`)) throw new Error(`the seeded list does not read ${done}/${total}`);
  return { total, done };
};
const finishDialog = () => page.getByRole('alertdialog', { name: 'Finish workout' });
// What the finish banked: exactly one Fit Mode row, with this XP.
const bankedOnce = async (xp) => {
  const stats = JSON.parse(await page.evaluate(() => localStorage.getItem('tm_user_stats')) || '{}');
  const fits = (stats.sessions || []).filter((s) => s.type === 'Fit Mode');
  if (fits.length !== 1 || fits[0].xpEarned !== xp || stats.xp !== xp) throw new Error(`banked ${JSON.stringify(fits.map((s) => s.xpEarned))} (total ${stats.xp}), not ${xp} once`);
};
// The owner's report: 6 of 8 done, two left open, and START was the only way
// on. FINISH WORKOUT under it asks first (KEEP GOING stays on the list);
// FINISH goes to the SESSION ENDED summary with n/total, banking 15 per
// exercise done and no +30, once.
await check('build workout: FINISH WORKOUT with rows left ends to the summary', async () => {
  const { total, done } = await builderAt(2);
  if (!await btn(/^START$/).isVisible()) throw new Error('START is not on the list');
  await btn(/^FINISH WORKOUT$/).click({ timeout: 4000 }); await S(400);
  const d = await finishDialog().innerText();
  if (!d.includes(`Finish with ${done} of ${total} done?`) || !d.includes("The 2 left won't count.")) throw new Error(`the confirm reads "${d.replace(/\n+/g, ' / ')}"`);
  await finishDialog().getByRole('button', { name: 'KEEP GOING' }).click({ timeout: 4000 }); await S(400);
  if (await finishDialog().count() || !(await text()).includes(`${done}/${total} exercises`)) throw new Error('KEEP GOING did not stay on the list');
  await btn(/^FINISH WORKOUT$/).click({ timeout: 4000 }); await S(400);
  await finishDialog().getByRole('button', { name: /^FINISH$/ }).click({ timeout: 4000 }); await S(3000);
  const t = await text();
  if (!/SESSION ENDED/.test(t) || !t.includes(`${done}/${total}`) || !t.includes(`+${done * 15}`)) throw new Error(`not the SESSION ENDED summary with ${done}/${total} and +${done * 15}`);
  await bankedOnce(done * 15);
}, /SESSION ENDED/);
// The last open exercise finishing goes straight to the summary after the
// done toast. It used to drop back on the list, where only COMPLETE WORKOUT
// reached the summary. The same for a superset that is the last of it.
const lastOneToSummary = async (left, opts) => {
  const { total } = await builderAt(left, opts);
  await btn(/^START$/).click({ timeout: 4000 });
  for (let i = 0; i < 60; i += 1) {
    await S(500);
    const t = await text();
    if (/COMPLETE WORKOUT/.test(t)) throw new Error('landed back on the list');
    if (/WORKOUT COMPLETE/.test(t)) break;
  }
  await S(1500);
  const t = await text();
  if (!/WORKOUT COMPLETE/.test(t) || !t.includes(`${total}/${total}`) || !t.includes(`+${total * 15 + 30}`)) throw new Error(`not the WORKOUT COMPLETE summary with ${total}/${total} and +${total * 15 + 30}`);
  await bankedOnce(total * 15 + 30);
};
await check('build workout: the last exercise done goes straight to the summary', () => lastOneToSummary(1), /WORKOUT COMPLETE/);
await check('build workout: the last superset done goes straight to the summary', () => lastOneToSummary(2, { chain: true }), /WORKOUT COMPLETE/);
// The map that slides up after an exercise, with the next one glowing, can
// end the session too: FINISH WORKOUT, the same confirm (KEEP GOING leaves
// the glow up), then the summary.
await check('build workout: FINISH WORKOUT on the completion map', async () => {
  const { total, done } = await builderAt(2);
  await btn(/^START$/).click({ timeout: 4000 });
  const glowStart = page.locator('button[aria-label^="Start "]').first();
  await glowStart.waitFor({ timeout: 30000 }).catch(() => { throw new Error('the completion map never slid up'); });
  await btn(/^FINISH WORKOUT$/).click({ timeout: 4000 }); await S(400);
  const d = await finishDialog().innerText();
  if (!d.includes(`Finish with ${done + 1} of ${total} done?`) || !d.includes("The 1 left won't count.")) throw new Error(`the confirm reads "${d.replace(/\n+/g, ' / ')}"`);
  await finishDialog().getByRole('button', { name: 'KEEP GOING' }).click({ timeout: 4000 }); await S(400);
  if (await finishDialog().count() || !await glowStart.isVisible()) throw new Error('KEEP GOING did not leave the map with the next one glowing');
  await btn(/^FINISH WORKOUT$/).click({ timeout: 4000 }); await S(400);
  await finishDialog().getByRole('button', { name: /^FINISH$/ }).click({ timeout: 4000 }); await S(3000);
  const t = await text();
  if (!/SESSION ENDED/.test(t) || !t.includes(`${done + 1}/${total}`) || !t.includes(`+${(done + 1) * 15}`)) throw new Error(`not the SESSION ENDED summary with ${done + 1}/${total}`);
  await bankedOnce((done + 1) * 15);
}, /SESSION ENDED/);
// Two quick taps, the way a thumb does it. FINISH swaps in the summary at
// once, and its RETURN HOME sits right under the confirm's FINISH: the second
// tap used to land there and skip the summary. On FINISH WORKOUT the second
// tap used to land on the confirm's backdrop and close it again.
const tapTwice = async (loc) => {
  const b = await loc.boundingBox();
  if (!b) throw new Error('nothing to tap');
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.touchscreen.tap(x, y); await S(150); await page.touchscreen.tap(x, y);
};
await check('build workout: double taps on FINISH WORKOUT and FINISH still end on the summary', async () => {
  const { total, done } = await builderAt(2);
  await tapTwice(btn(/^FINISH WORKOUT$/)); await S(500);
  if (!await finishDialog().count()) throw new Error('a double tap on FINISH WORKOUT closed its own confirm');
  await tapTwice(finishDialog().getByRole('button', { name: /^FINISH$/ })); await S(2500);
  const t = await text();
  if (!/SESSION ENDED/.test(t) || !t.includes(`${done}/${total}`)) throw new Error('the second tap on FINISH left the summary');
  await bankedOnce(done * 15);
}, /SESSION ENDED/);
// A list scrolled down to reach FINISH WORKOUT hands its scroll container to
// the summary unless the summary mounts its own: it opened with its top cut
// off. A short phone, so the list has to scroll.
await check('build workout: the summary opens at its top after a scrolled list', async () => {
  await page.setViewportSize({ width: 390, height: 640 });
  try {
    const { total, done } = await builderAt(2);
    const fin = btn(/^FINISH WORKOUT$/);
    // The athlete scrolls the list right down. Since 2026-12-01 the rows scroll in their own box and FINISH WORKOUT
    // sits pinned under it (the page itself is one screen), so the box is what scrolls.
    const listTop = await page.evaluate(() => {
      const el = document.querySelector('[data-ui="fw-rows"]');
      if (!el) return 0;
      el.scrollTop = el.scrollHeight;
      return el.scrollTop;
    });
    if (!listTop) throw new Error('the list did not scroll at 390x640');
    await fin.click({ timeout: 4000 }); await S(400);
    await finishDialog().getByRole('button', { name: /^FINISH$/ }).click({ timeout: 4000 }); await S(2500);
    const t = await text();
    if (!/SESSION ENDED/.test(t) || !t.includes(`${done}/${total}`)) throw new Error('not the SESSION ENDED summary');
    const off = await page.getByText('SESSION ENDED').first().evaluate((e) => {
      let n = 0;
      for (let el = e; el; el = el.parentElement) n += el.scrollTop || 0;
      return n;
    });
    if (off) throw new Error(`the summary opened ${off}px down`);
  } finally { await page.setViewportSize({ width: 390, height: 844 }); }
}, /SESSION ENDED/);
// The completion map on a short phone: the FINISH WORKOUT footer takes room
// from its list, and the glowing next exercise (the last row here) used to
// open hidden under it. Then Back during the map's 3-2-1: the start it was
// counting into used to fire anyway, a second later, pulling the athlete off
// the list and its open FINISH confirm into that exercise.
await check('build workout: the completion map shows the glow; Back in its count-in stays on the list', async () => {
  const { total, done } = await builderAt(2);
  await btn(/^START$/).click({ timeout: 4000 });
  await page.setViewportSize({ width: 360, height: 480 });
  try {
    const glowStart = page.locator('button[aria-label^="Start "]').first();
    await glowStart.waitFor({ timeout: 30000 }).catch(() => { throw new Error('the completion map never slid up'); });
    await S(500);
    const seen = await glowStart.evaluate((b) => {
      const r = b.getBoundingClientRect();
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!e && b.contains(e);
    });
    if (!seen) throw new Error('the glowing next exercise is hidden on the completion map');
  } finally { await page.setViewportSize({ width: 390, height: 844 }); }
  await S(400);
  await page.locator('button[aria-label="Close map"]').click({ timeout: 3000 }); await S(250);
  await page.locator('button[aria-label="Back"]').first().click({ timeout: 3000 }); await S(400);
  await btn(/^FINISH WORKOUT$/).click({ timeout: 4000 }); await S(2800);
  const t = await text();
  if (!await finishDialog().count() || t.includes(`Exercise ${total} of ${total}`)) throw new Error('the count-in started the next exercise after Back');
  if (!t.includes(`${done + 1}/${total} exercises`)) throw new Error('not on the list after Back');
  await finishDialog().getByRole('button', { name: 'KEEP GOING' }).click({ timeout: 4000 }); await S(300);
}, /exercises ·/);
// Killed in the done toast's beat after the last move: the session comes
// back with every row done, and goes to the summary, not to the list that
// only offers COMPLETE WORKOUT.
await check('build workout: a session back with every row done opens the summary', async () => {
  const { total } = await builderAt(0, { activeIdx: 'last', list: false });
  await S(1500);
  const t = await text();
  if (/COMPLETE WORKOUT/.test(t)) throw new Error('came back to the list');
  if (!/WORKOUT COMPLETE/.test(t) || !t.includes(`${total}/${total}`) || !t.includes(`+${total * 15 + 30}`)) throw new Error(`not the WORKOUT COMPLETE summary with ${total}/${total}`);
  await bankedOnce(total * 15 + 30);
}, /WORKOUT COMPLETE/);
// A finish whose stats write fails (a full or refusing storage) used to throw on the automatic path and take the
// app down to the crash screen, then (after that fix) strand the athlete on the list. A failed save no longer throws:
// the session is kept in memory, the athlete lands on the summary with the XP earned, and a notice says this phone
// is not keeping their progress.
await check('build workout: a finish whose stats write fails still lands on the summary, with the notice', async () => {
  const { total } = await builderAt(1);
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'tm_user_stats') throw new DOMException('quota', 'QuotaExceededError');
      return set.call(this, k, v);
    };
  });
  await btn(/^START$/).click({ timeout: 4000 });
  let landed = false;
  for (let i = 0; i < 60; i += 1) {
    await S(500);
    const t = await text();
    if (/Training Mode runtime error/.test(t)) throw new Error('the failed finish crashed the app');
    if (/WORKOUT COMPLETE/.test(t)) { landed = true; break; }
  }
  if (!landed) throw new Error('did not reach the WORKOUT COMPLETE summary with the stats write failing');
  const t = await text();
  if (!t.includes(`${total}/${total}`)) throw new Error(`the summary does not show ${total}/${total}`);
  const n = await page.locator('[data-testid="storage-notice"][data-kind="cannot-save"]').count();
  if (n !== 1) throw new Error('the screen has no "cannot save" notice (' + n + ')');
}, /WORKOUT COMPLETE/);
await check('programs', async () => { await fit(); await page.locator('[data-guide="fit-programs"]').click(); await S(1500); }, /PROGRAM/i);
// The workout card (switch fitCard, on under the preview): Quick Mission opens
// on it, + adds a round, and START runs it.
await check('owner: the workout card on Quick Mission: SHUFFLE, CHOOSE, the rounds, + and START', async () => {
  await preview();
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 3000 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  await page.locator('[data-guide="fit-quick"]').click({ timeout: 4000 }); await S(1200);
  const before = await page.locator('[data-guide="fc-rounds"]').innerText();
  await btn(/One round more/).click({ timeout: 4000 }); await S(300);
  if (before === await page.locator('[data-guide="fc-rounds"]').innerText()) throw new Error('+ did not add a round');
  await btn(/^START$/).click({ timeout: 4000 }); await S(4000);
}, /ROUND|WORK|EXERCISE/);
// The card's AT YOUR PACE CHECK-OFF run starts the way every AT YOUR PACE run does (owner, 2026-11-26,
// docs/quick-mission/CHECKOFF-START.md): WARM-UP (SKIP WARM-UP) -> WORKOUTS (every move, SWAP, START) -> GET READY -> the
// run. Nothing is saved or banked before the run starts, a swap made on WORKOUTS is in the run and in its saved state, and
// a run brought back from a pause or a reload goes straight back in (no warm-up, no WORKOUTS screen).
await check('owner: the Fit card CHECK-OFF starts with the warm-up, then WORKOUTS (a swap carries into the run), then the run; nothing is saved before the run; a paused or reloaded run comes straight back', async () => {
  await preview();
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 3000 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  await page.locator('[data-guide="fit-quick"]').click({ timeout: 4000 }); await S(1200);
  // The hub's START opens the review; ALL OPTIONS opens the full card with its run switch.
  await page.locator('[data-fc="all-options"]').click({ timeout: 4000 }); await S(800);
  await page.getByRole('radio', { name: 'AT YOUR PACE', exact: true }).first().click({ timeout: 4000 }); await S(300);
  await page.evaluate(() => { window.__ev = []; window.plausible = (n, o) => window.__ev.push([n, o?.props]); });
  const stash = () => page.evaluate(() => localStorage.getItem('trainingModePausedSession') || '');
  const stats = () => page.evaluate(() => localStorage.getItem('tm_user_stats') || '');
  const stats0 = await stats();
  const quiet = async (where) => {
    if (/"kind":"solo"/.test(await stash())) throw new Error(`${where}: a run is already saved for Continue`);
    if ((await qmRows()).length || await stats() !== stats0) throw new Error(`${where}: a session or XP is already recorded`);
  };
  const starts = async () => (await page.evaluate(() => window.__ev || [])).filter(e => e[0] === 'session_start').length;
  const trackerMoves = () => page.locator('[data-look="tracker"] button[role="checkbox"]').evaluateAll(els => els.map(e => e.getAttribute('aria-label').split(', ')[0]));
  await btn(/^START$/).click({ timeout: 4000 }); await S(1500);
  let t = await text();
  // The warm-up: the 5:00 ring, a way to skip it, and no run yet.
  if (!/WARM-UP · AT YOUR PACE/.test(t) || !/\n0(5:00|4:5\d)\n/.test(t) || !await btn(/^SKIP WARM-UP$/).isVisible()) throw new Error('START did not open the 5:00 warm-up with SKIP WARM-UP');
  if (await runClock().count() || await page.locator('[data-pace-workouts]').count() || await page.locator('[data-run-bar]').count() || await page.locator('[data-fc="checkoff"]').count()) throw new Error('the warm-up is already WORKOUTS or the run');
  await quiet('warm-up');
  const n0 = await starts();
  await paceSkip();
  t = await text();
  // WORKOUTS: every move in order with a SWAP, the CHECK-OFF format line, START and the "i"; no clock.
  const listed = runMoves(t);
  if (!/^AT YOUR PACE · WORKOUTS\n/.test(t) || !/CHECK-OFF · \d+ ROUNDS?/.test(t) || listed.length < 3) throw new Error(`WORKOUTS does not list the card's moves as CHECK-OFF: ${t.replace(/\n/g, ' | ').slice(0, 200)}`);
  if (!await btn(/^START$/).isVisible() || !await page.getByRole('button', { name: 'About this workout' }).isVisible() || /SKIP WARM-UP/.test(t)) throw new Error('WORKOUTS has no START or no "i"');
  if (await runClock().count() || await page.locator('[data-fc="checkoff"]').count()) throw new Error('the clock or the run is on the WORKOUTS screen');
  await quiet('WORKOUTS');
  // A swap here: the first move that can swap, its first stand-in.
  const swapBtn = page.getByRole('button', { name: /^Swap / }).first();
  const was = (await swapBtn.getAttribute('aria-label')).replace(/^Swap /, '');
  await swapBtn.click({ timeout: 4000 }); await S(500);
  const now = (await page.getByRole('button', { name: /^Swap to / }).first().getAttribute('aria-label')).replace(/^Swap to /, '');
  // As a person picks: open the first stand-in's row (its name), then USE THIS MOVE.
  await page.getByRole('button', { name: now, exact: true }).click({ timeout: 4000 }); await S(300);
  await page.getByRole('button', { name: 'USE THIS MOVE' }).click({ timeout: 4000 }); await S(500);
  t = await text();
  if (!runMoves(t).includes(now) || runMoves(t).includes(was) || !/SWAPPED/.test(t) || !await page.getByRole('button', { name: `Undo swap ${now}` }).isVisible()) throw new Error(`the swap of ${was} for ${now} did not show on WORKOUTS`);
  await quiet('WORKOUTS after a swap');
  if (await starts() !== n0) throw new Error('the warm-up or WORKOUTS counted another session start');
  await paceGo();
  // The run: the tick boxes with the swapped move, the clock on its own, not the warm-up's.
  const names = await trackerMoves();
  if (!names.includes(now) || names.includes(was) || !await page.locator('[data-run-bar]').count() || await btn(/^START$/).count()) throw new Error(`START did not open the run with ${now} in place of ${was}: ${names.join(', ')}`);
  await jump(20000); await S(1200);
  const sec = ((await runClock().innerText()).match(/(\d+):(\d\d)/) || []).slice(1).reduce((a, v) => a * 60 + Number(v), 0);
  if (sec < 20 || sec > 40) throw new Error(`the ring clock reads ${sec} s, 20 s into the run (the warm-up must not be in it)`);
  await page.locator('[data-look="tracker"] button[role="checkbox"][aria-checked="false"]').first().click({ timeout: 4000 }); await S(800);
  // Now it is a run: saved for Continue with the swap in it; nothing banked until the end.
  const saved = await stash();
  const st = (() => { try { return [].concat(JSON.parse(saved)).filter(x => x?.screen === 'qm_active').pop()?.internalState || {}; } catch { return {}; } })();
  const savedMoves = (st.mission?.exercises || []).map(e => e.name);
  if (st.kind !== 'solo' || st.checkOff !== true || !savedMoves.includes(now) || savedMoves.includes(was) || !(st.card?.exercises || []).some(e => e.name === now) || (await qmRows()).length) throw new Error(`the run is not saved for Continue with its swap (${was} -> ${now}), or it banked before the end: ${JSON.stringify({ kind: st.kind, checkOff: st.checkOff, savedMoves })} in ${saved.slice(0, 160)}`);
  if (await starts() !== n0) throw new Error('the run counted another session start');
  // Away and back through the paused-run card: straight into the run, the tick kept; then a reload.
  await page.locator('[data-guide="nav-tabs"] button').first().click({ timeout: 4000 }); await S(1800);
  await page.getByRole('button', { name: /RESUME/ }).first().click({ timeout: 4000 }); await S(2500);
  for (const how of ['the pause', 'the reload']) {
    if (how === 'the reload') { await page.reload({ waitUntil: 'networkidle' }); await S(2500); }
    t = await text();
    const back = await trackerMoves();
    const ticked = await page.locator('[data-look="tracker"] button[role="checkbox"][aria-checked="true"]').count();
    if (!/PAUSED/.test(t) || /SKIP WARM-UP|GET READY/.test(t) || await page.locator('[data-pace-workouts]').count() || !back.includes(now) || back.includes(was) || ticked < 1 || !await runClock().count()) throw new Error(`${how} did not bring the run back straight in with ${now} and its tick: ${t.replace(/\n/g, ' | ').slice(0, 160)}`);
  }
}, /CHECK-OFF/);
await check('cardio setup', async () => { await fit(); await page.locator('[data-guide="fit-cardio"]').click(); await S(1800); }, /START/);
await check('cardio GPS run start', async () => { await btn(/START RUN|^START$/).click({ timeout: 4000 }); for (let i = 0; i < 25; i++) { await S(1000); if (/ELAPSED|LOCKING GPS/.test(await text())) break; } }, /GPS LIVE|GPS ACQUIRING|LOCKING GPS|ELAPSED/);
await check('just train start', async () => { await fight(); await page.locator('.fb', { hasText: 'JUST TRAIN' }).first().click(); await S(1200); await btn(/START/).click({ timeout: 4000 }); await S(4000); }, /ROUND|WARM/i);
await check('fight focus start', async () => { await fight(); await page.locator('.fb', { hasText: 'FIGHT FOCUS' }).first().click(); await S(1200); await btn(/START SESSION/).click({ timeout: 4000 }); await S(4000); }, /ROUND|WARM/i);
await check('combo coach start', async () => { await fight(); await page.locator('.fb', { hasText: 'COMBO COACH' }).first().click(); await S(1200); await btn(/START COMBOS/).click({ timeout: 4000 }); await S(4000); }, /ROUND|WARM/i);

// ── Shared by the Combo Coach and Level page checks: seeded athletes and the Profile › Level page walk ──
// Seeded athletes: the stats go in after boot() wiped storage and before the
// next load, so the app boots with them. Every session is dated past the combo
// engine's 60-day replay window (so Home grants no streak-milestone XP and the
// numbers stay exactly what was seeded), except the `recent` ones, which sit
// on today and yesterday for a 2-day streak.
const seedStats = (spec, xp, recent = 0) => {
  const sessions = []; let n = 0;
  for (const [type, count, each] of spec) for (let k = 0; k < count; k += 1) sessions.push({ id: `seed${n++}`, type, xpEarned: each, completedCount: 1, totalCount: 1 });
  sessions.forEach((row, i) => {
    const fromEnd = sessions.length - 1 - i;
    const d = new Date(); d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (fromEnd < recent ? fromEnd : 65 + (fromEnd % 30)));
    row.completedAt = d.toISOString();
  });
  return { xp, sessions };
};
const profileFor = async (stats) => {
  await home();
  await page.evaluate((v) => localStorage.setItem('tm_user_stats', JSON.stringify(v)), stats);
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000);
  await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  // Many sessions and no Practice yet: Home offers the Practice invite first.
  await btn(/REMIND ME NEXT WEEK|EXPLORE ON MY OWN/).click({ timeout: 1200 }).catch(() => {});
  await btn(/^PROFILE$/).click({ timeout: 4000 }); await S(1500);
};
const mustSee = async (re, what) => { const t = await text(); if (!re.test(t)) throw new Error(`${what}: expected ${re} on screen`); };
const mustNotSee = async (re, what) => { const t = await text(); if (re.test(t)) throw new Error(`${what}: ${re} should not be on screen`); };
const openLevel = async () => { await page.locator('button[aria-label="Avatar and level"]').click({ timeout: 4000 }); await S(1200); };
// The Level page shows one tab panel at a time: AT YOUR LEVEL (open first), NEXT UNLOCK and DONE.
const levelTab = async (name) => { await page.getByRole('tab', { name }).click({ timeout: 4000 }); await S(400); };
const backToOverview = async () => { await page.locator('button[aria-label="Back"]').first().click({ timeout: 4000 }); await S(900); await mustSee(/YOUR STATS/, 'back from the Level page'); await mustNotSee(/YOUR LEVEL/, 'back from the Level page'); };

// A level-3 athlete: 11 sessions, 8 Fit (Fit Mode, Quick Mission, Cardio) and 3 Fight.
const L3 = seedStats([['Fit Mode', 5, 95], ['Fight Focus', 3, 110], ['Quick Mission', 2, 80], ['Cardio', 1, 70]], 1260);
// The owner's athlete: level 10, 57 sessions, 34 Fit and 23 Fight, a 2-day streak.
const L10 = seedStats([['Fit Mode', 20, 90], ['Quick Mission', 10, 85], ['Cardio', 4, 100], ['Fight Focus', 13, 88], ['Combo Coach', 10, 80]], 4960, 2);

// ── Combo Coach by level, and the Level page's AT YOUR LEVEL ─────────────────
// Combo Coach opens on the athlete's own level (Fight progress): level 1 EASY,
// level 10 ADVANCED, marked YOUR LEVEL under its chip. Any level can be picked,
// for this visit only, and the cadence follows the pick. The Level page shows
// what the level does (Quick Missions start at, Combo Coach deals), read from the
// same rules the app runs on.
const L1_FIGHT = seedStats([['Fight Focus', 4, 75]], 300);       // Fight level 1
const L10_FIGHT = seedStats([['Fight Focus', 4, 1150]], 4600);   // Fight level 10
// The Combo Coach setup as an athlete with these stats (the page reads their level on open).
const comboAs = async (stats) => {
  await home();
  await page.evaluate((v) => localStorage.setItem('tm_user_stats', JSON.stringify(v)), stats);
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000);
  await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await btn(/REMIND ME NEXT WEEK|EXPLORE ON MY OWN/).click({ timeout: 1200 }).catch(() => {});
  await tapSide(page, 'FIGHT MODE'); await S(1200);
  await page.locator('.fb', { hasText: 'COMBO COACH' }).first().click({ timeout: 4000 });
  await btn(/START COMBOS/).waitFor({ timeout: 12000 }); await S(500);
};
const diffState = () => page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, l: b.left, r: b.right, h: b.height }; };
  const chips = [...document.querySelectorAll('[role="radiogroup"][aria-label="Difficulty"] [role="radio"]')].map((e) => ({ label: e.textContent.replace('YOUR LEVEL', '').trim(), on: e.getAttribute('aria-checked') === 'true', cut: e.scrollWidth > e.clientWidth + 0.5, ...r(e) }));
  const marks = [...document.querySelectorAll('[data-your-level]')].map((e) => ({ t: e.textContent.trim(), ...r(e) }));
  const g = document.querySelector('[data-guide="cc-difficulty"]');
  const cad = document.querySelector('input[aria-label="CADENCE"]');
  return { chips, marks, text: g ? g.innerText : '', cadence: cad ? cad.value : undefined };
});
await check('combo coach: level 1 and level 10 athletes open on EASY and ADVANCED, YOUR LEVEL marks theirs, a pick lasts for the visit and the cadence follows it', async () => {
  for (const [stats, word, cadence, pick, pickCadence] of [[L1_FIGHT, 'EASY', '4.0', 'ADVANCED', '2.5'], [L10_FIGHT, 'ADVANCED', '2.5', 'EASY', '4.0']]) {
    await comboAs(stats);
    let s = await diffState();
    if (s.chips.map((c) => c.label).join() !== 'EASY,NORMAL,HARD,ADVANCED') throw new Error(`DIFFICULTY offers ${s.chips.map((c) => c.label)}`);
    if (s.chips.filter((c) => c.on).map((c) => c.label).join() !== word) throw new Error(`a ${word} athlete opens on ${s.chips.filter((c) => c.on).map((c) => c.label)}`);
    const own = s.chips.find((c) => c.label === word);
    if (s.marks.length !== 1 || s.marks[0].t !== 'YOUR LEVEL' || Math.abs(s.marks[0].x - own.x) > 4) throw new Error(`YOUR LEVEL is not marked once, under ${word}: ${JSON.stringify(s.marks)}`);
    if (s.chips.some((c) => c.h < 43.5 || c.cut)) throw new Error(`a difficulty chip is short or its word is cut off: ${JSON.stringify(s.chips.map((c) => [c.label, c.h, c.cut]))}`);
    if (!/STARTS AT YOUR LEVEL/.test(s.text) || !new RegExp(`^${word}:`, 'm').test(s.text)) throw new Error(`the line under the chips says: ${s.text.replace(/\n/g, ' / ')}`);
    if (s.cadence !== cadence) throw new Error(`a ${word} athlete opens on a ${s.cadence}s cadence, not ${cadence}s`);
    // Any level can be picked: the description, the hint and the cadence follow, and the mark stays on their own.
    await page.locator('[role="radiogroup"][aria-label="Difficulty"]').getByRole('radio', { name: new RegExp(`^${pick}`, 'i') }).click({ timeout: 4000 }); await S(300);
    s = await diffState();
    if (s.chips.filter((c) => c.on).map((c) => c.label).join() !== pick || !new RegExp(`^${pick}:`, 'm').test(s.text) || !/FOR TODAY ONLY/.test(s.text)) throw new Error(`a ${pick} pick did not take: ${s.text.replace(/\n/g, ' / ')}`);
    if (s.cadence !== pickCadence) throw new Error(`picking ${pick} left the cadence at ${s.cadence}s, not ${pickCadence}s`);
    if (s.marks.length !== 1 || Math.abs(s.marks[0].x - s.chips.find((c) => c.label === word).x) > 4) throw new Error('YOUR LEVEL moved off their own level');
    // Leaving the setup drops the pick: the next visit is the athlete's own level again.
    await page.locator('button[aria-label="Back to Fight Mode"]').click({ timeout: 4000 }); await S(900);
    await page.locator('.fb', { hasText: 'COMBO COACH' }).first().click({ timeout: 4000 });
    await btn(/START COMBOS/).waitFor({ timeout: 12000 }); await S(400);
    s = await diffState();
    if (s.chips.filter((c) => c.on).map((c) => c.label).join() !== word || s.cadence !== cadence) throw new Error(`a ${pick} pick survived leaving the setup for a ${word} athlete`);
  }
}, /START COMBOS/);
await check('combo coach: START stays above the tab bar at 412x811, 360x740 and 375x667, and ADVANCED fits its chip', async () => {
  await comboAs(L10_FIGHT);
  try {
    for (const [w, h] of [[412, 811], [360, 740], [375, 667]]) {
      await resizeTo(w, h);
      const g = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const start = [...document.querySelectorAll('button')].find((b) => /START COMBOS/.test(b.textContent));
        const chips = [...document.querySelectorAll('[role="radiogroup"][aria-label="Difficulty"] [role="radio"]')].map((e) => ({ h: r(e).height, cut: e.scrollWidth > e.clientWidth + 0.5, w: r(e).width }));
        const mark = r(document.querySelector('[data-your-level]'));
        const adv = r([...document.querySelectorAll('[role="radiogroup"][aria-label="Difficulty"] [role="radio"]')].pop());
        return { nav: r(document.querySelector('[data-guide="nav-tabs"]')).top, start: r(start), chips, markIn: mark.left >= adv.left && mark.right <= adv.right };
      });
      const at = `${w}x${h}`;
      if (g.start.bottom > g.nav || g.start.height < 43.5) throw new Error(`${at}: START COMBOS ends at ${Math.round(g.start.bottom)}, the tab bar starts at ${Math.round(g.nav)}`);
      if (g.chips.length !== 4 || g.chips.some((c) => c.h < 43.5 || c.cut)) throw new Error(`${at}: a difficulty chip is short or cut off ${JSON.stringify(g.chips)}`);
      if (!g.markIn) throw new Error(`${at}: YOUR LEVEL leaves the ADVANCED chip`);
    }
  } finally { await resizeTo(390, 844); }
}, /START COMBOS/);
await check('combo coach: an ADVANCED run starts', async () => {
  await comboAs(L10_FIGHT);
  await btn(/START COMBOS/).click({ timeout: 4000 }); await S(4000);
}, /ROUND|WARM/i);
await check('combo coach: a TECHNICAL run at EASY starts', async () => {
  await comboAs(L1_FIGHT);
  await page.locator('[role="radiogroup"][aria-label="MODE"]').getByRole('radio', { name: /TECHNICAL/i }).click({ timeout: 4000 }); await S(300);
  await btn(/START COMBOS/).click({ timeout: 4000 }); await S(4000);
}, /ROUND|WARM/i);
await check('level page: AT YOUR LEVEL for a level 3 and a level 10 athlete (Quick Mission start, Combo Coach mix, NEXT UNLOCK)', async () => {
  await profileFor(L3);
  await openLevel();
  await mustSee(/AT YOUR LEVEL/, 'level 3 block');
  await mustSee(/QUICK MISSION\s*\n\s*FIT LEVEL 2\s*\n\s*Quick Missions start at EASY\./, 'level 3: Quick Mission row');
  await mustSee(/COMBO COACH\s*\n\s*FIGHT LEVEL 2\s*\n\s*Combo Coach deals up to 3-strike combos, with no hard kicks\.\s*\n\s*You get single strikes and short combos\./, 'level 3: Combo Coach row');
  await mustSee(/Your own side counts in full and the other side at half, so these can sit below your level\./, 'level 3: which work counts');
  await mustNotSee(/NEXT TIER|top tier|difficult kicks/, 'level 3: no tier or difficult kicks wording');
  await levelTab('NEXT UNLOCK');
  await mustSee(/NEXT UNLOCK\s*\n\s*One more Fit level, and Quick Missions start at MEDIUM\./, 'level 3: next unlock');
  await backToOverview();
  await profileFor(L10);
  await openLevel();
  await mustSee(/AT YOUR LEVEL/, 'level 10 block');
  await mustSee(/QUICK MISSION\s*\n\s*FIT LEVEL 8\s*\n\s*Quick Missions start at HARD\./, 'level 10: Quick Mission row');
  await mustSee(/COMBO COACH\s*\n\s*FIGHT LEVEL 7\s*\n\s*Combo Coach deals mostly hard combos, with no limit on hard kicks\.\s*\n\s*About 2 in 10 combos are advanced\./, 'level 10: Combo Coach row');
  await levelTab('NEXT UNLOCK');
  await mustSee(/NEXT UNLOCK\s*\n\s*Two more Fit levels, and Quick Missions start at ADVANCED\./, 'level 10: next unlock');
  await mustNotSee(/secret|Peak Physique|Fight Ascendant|Final Form/i, 'no secret tier for a Max athlete');
  await levelTab('AT YOUR LEVEL');
  // One screen at both phone sizes: the page itself does not scroll (only the tab panel may), the last button clears the tab bar, nothing runs sideways.
  for (const [w, h] of [[412, 811], [360, 740]]) {
    await resizeTo(w, h);
    const g = await page.evaluate(() => {
      const sc = document.querySelector('[data-screen="level"]');
      sc.scrollTo({ top: sc.scrollHeight });
      const last = [...sc.querySelectorAll('button')].pop().getBoundingClientRect();
      const rows = [...sc.querySelectorAll('[data-at-level]')].map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right }; });
      return { nav: document.querySelector('[data-guide="nav-tabs"]').getBoundingClientRect().top, lastBottom: last.bottom, over: sc.scrollHeight - sc.clientHeight, wide: sc.scrollWidth > sc.clientWidth + 1, rows, vw: window.innerWidth, h2: [...sc.querySelectorAll('h2')].map((x) => x.textContent).join('|') };
    });
    if (g.lastBottom > g.nav + 0.5) throw new Error(`${w}x${h}: the page ends at ${Math.round(g.lastBottom)}, under the tab bar at ${Math.round(g.nav)}`);
    if (g.over > 1) throw new Error(`${w}x${h}: the Level page scrolls by ${g.over}px`);
    if (g.wide || g.rows.length !== 3 || g.rows.some((x) => x.l < 0 || x.r > g.vw)) throw new Error(`${w}x${h}: the block runs sideways ${JSON.stringify(g.rows)}`);
    if (g.h2 !== "AT YOUR LEVEL|WHAT LEVEL 10 MEANS|NEXT UNLOCK|NEXT|THE LADDER|WHAT YOU'VE DONE") throw new Error(`${w}x${h}: headings ${g.h2}`);
  }
  await resizeTo(390, 844);
}, /AT YOUR LEVEL/);

await check('training camp map', async () => { await fight(); await page.locator('.fb', { hasText: 'TRAINING CAMP' }).first().click(); await S(1800); }, /TRAINING CAMP/);
// ── Practice Mode: the Ladder ────────────────────────────────────────────────
// One scrolling list of a discipline's moves (data/practiceMoves.js). The next move not yet learned plays at the top
// (UP NEXT); a row opens the move card; DRILL IT starts a drill at once; finishing it marks the move LEARNED.
// The owner's shadowboxing clips (public/static/practice/shadow/index.json) are served or refused by each check, so a
// real delivery in public/ never changes what a check sees.
const SHADOW_LIST = '**/static/practice/shadow/index.json';
const SHADOW_FILES = '**/static/practice/shadow/*.{mp4,webp}';
// A real (tutorial) video stands in for a delivered clip, so playback can be checked.
const shadowVideo = () => fs.readFileSync(path.join(ROOT, 'static', 'practice', 'rear-knee.mp4'));
const noShadow = () => page.route(SHADOW_LIST, (r) => r.fulfill({ status: 404, body: '' }));
const practice = async () => { await fight(); await page.locator('.ft.prac').click(); await S(1800); };
// A practice check with no shadowboxing clips delivered.
const practiceWith = (fn) => async () => { await noShadow(); try { await fn(); } finally { await page.unroute(SHADOW_LIST); } };
const row = (id) => page.locator(`[data-testid="pm-move"][data-move="${id}"]`);
// The Ladder is an accordion (one group open at a time, owner's "Practice B"): open the group that holds a move.
const openGroupOf = async (id) => {
  for (const g of await page.locator('[data-testid="pm-group"][data-folded="true"]').all()) {
    if (await row(id).count()) return;
    await g.locator('[data-testid="pm-group-fold"]').click({ timeout: 4000 }); await S(300);
  }
  if (!(await row(id).count())) throw new Error(`no group lists ${id}`);
};
const learnedStore = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tm_practice_learned_v1') || '{}'); } catch { return {}; } });
const progressText = async () => (await page.locator('[data-testid="pm-progress"]').innerText()).replace(/\s+/g, ' ');
// A drill that runs 40 times faster than the clock: its calls, bells and rests all follow the elapsed time it reads.
const speedUpDrills = () => page.evaluate(() => { const now = performance.now.bind(performance); performance.now = () => now() * 40; });
const drillDone = async () => { await page.locator('[data-testid="practice-drill"][data-view="done"]').waitFor({ timeout: 20000 }); await S(300); };
const BEGINNER = { name: 'SMOKE', sex: 'male', age: '', heightVal: '', heightUnit: 'FT/IN', weightVal: '', weightUnit: 'LBS', experience: 'Beginner', goal: 'Learn Combat Basics', specialty: '', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'normal', callStyle: 'names', discipline: 'Boxing' };
const asBeginner = () => page.evaluate((p) => localStorage.setItem('tm_user_profile', JSON.stringify(p)), BEGINNER);

await check('practice mode', practiceWith(async () => { await practice(); }), /PRACTICE MODE/);

await check('practice: the Ladder shows UP NEXT, the progress count and the first group, and only a beginner reads the rule', practiceWith(async () => {
  await practice();
  const t = await text();
  if (!/\b0 OF \d+ LEARNED/.test(t)) throw new Error('no "0 OF n LEARNED" count: ' + t.slice(0, 200).replace(/\n/g, ' '));
  if (!/UP NEXT/.test(t) || !/DRILL IT · \d+:\d\d/.test(t) || !/\bCUES\b/.test(t)) throw new Error('UP NEXT, DRILL IT · m:ss or CUES is missing');
  if ((await page.locator('[data-testid="pm-upnext"]').getAttribute('data-move')) !== 'boxing:boxing-stance') throw new Error('Boxing does not start on its stance');
  if ((await page.locator('[data-testid="pm-group"]').first().getAttribute('data-group')) !== 'STANCE & GUARD') throw new Error('STANCE & GUARD is not the first group');
  if ((await page.locator('[data-testid="pm-group"][data-folded="false"]').getAttribute('data-group')) !== 'STANCE & GUARD') throw new Error('the group of UP NEXT is not the one open');
  await openGroupOf('shared:jab');
  if (await row('shared:jab').getAttribute('data-state') !== 'video' && (await row('shared:jab').getAttribute('data-state')) !== 'guide') throw new Error('Jab is not an open, unlearned row');
  if (await page.locator('[data-testid="pm-rule"]').count()) throw new Error('an athlete who is not a beginner learner reads the beginner rule');
  if (await page.getByRole('button', { name: /CONTINUE LEARNING|SEE ALL|DRILL A COMBO/ }).count()) throw new Error('a removed control (CONTINUE LEARNING, SEE ALL, DRILL A COMBO) is still on the screen');
  // A beginner learner is told what drilling does.
  await asBeginner(); await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await tapSide(page, 'FIGHT MODE'); await S(1200);
  await page.locator('.ft.prac').click(); await S(1500);
  if (!/Drill a strike once and Combo Coach starts calling it\./.test(await text())) throw new Error('a beginner learner does not read the rule');
}), /PRACTICE MODE/);

// A move with a tutorial (practiceData videoUrl) plays it on its card: Muay Thai › Rear Knee.
await check('practice tutorial plays', practiceWith(async () => {
  await practice();
  await page.getByRole('tab', { name: /MUAY THAI/i }).click({ timeout: 4000 }); await S(600);
  await openGroupOf('muay-thai:rear-knee');
  await row('muay-thai:rear-knee').click({ timeout: 4000 }); await S(2500);
  const card = page.locator('[data-testid="pm-card"]');
  if (!(await card.count())) throw new Error('the move card did not open');
  const v = await page.evaluate(() => { const el = document.querySelector('[data-testid="pm-card"] video'); return el ? { t: el.currentTime, muted: el.muted, loop: el.loop, paused: el.paused, src: el.getAttribute('src') } : null; });
  if (!v || !/rear-knee\.mp4$/.test(v.src || '') || !v.muted || !v.loop || v.paused || !(v.t > 0.5)) throw new Error('the video does not play muted and looping as the card opens: ' + JSON.stringify(v));
  if ((await card.locator('[data-testid="pm-video"]').getAttribute('data-playing')) !== 'true') throw new Error('the video is not marked playing');
  // The pause / play control, with no play button over the picture.
  await card.getByRole('button', { name: 'Pause the Rear Knee video' }).click({ timeout: 4000 }); await S(400);
  if (!(await page.evaluate(() => document.querySelector('[data-testid="pm-card"] video').paused))) throw new Error('PAUSE did not pause the video');
  await card.getByRole('button', { name: 'Play the Rear Knee video' }).click({ timeout: 4000 }); await S(600);
  if (await page.evaluate(() => document.querySelector('[data-testid="pm-card"] video').paused)) throw new Error('PLAY did not play the video');
  const t = await card.innerText();
  if (!/KEY POINTS/.test(t) || !/WATCH FOR/.test(t) || !/DRILL IT · \d+:\d\d/.test(t) || !/NEXT MOVE/.test(t)) throw new Error('the card lacks KEY POINTS, WATCH FOR, DRILL IT or NEXT MOVE');
  if (/GUIDE · VIDEO COMING/.test(t)) throw new Error('a move with a video shows the guide plate');
  // The coach reads the key points on a card with a video too (it used to be hidden there).
  if ((await card.getByRole('button', { name: /READ ALOUD/ }).count()) !== 1) throw new Error('a move with a video lacks its one READ ALOUD');
  const chips = await card.locator('[data-testid="pm-steps"] [data-step]').evaluateAll((els) => els.map((e) => e.getAttribute('data-step') + ':' + e.getAttribute('data-state')));
  if (chips.join('|') !== 'watch:on|drill:off|learned:off') throw new Error('step chips: ' + chips.join('|'));
  // Escape closes the card, and the video with it.
  await page.keyboard.press('Escape'); await S(500);
  if (await page.locator('[data-testid="pm-card"]').count()) throw new Error('Escape did not close the card');
}), /PRACTICE MODE/);

await check('practice: a move with no video shows the guide, its steps and one READ ALOUD, and NEXT MOVE goes on', practiceWith(async () => {
  await practice();
  await page.locator('[data-testid="pm-cues"]').click({ timeout: 4000 }); await S(700);
  const card = page.locator('[data-testid="pm-card"]');
  if ((await card.getAttribute('data-move')) !== 'boxing:boxing-stance') throw new Error('CUES did not open the UP NEXT move');
  const t = await card.innerText();
  if (!/GUIDE · VIDEO COMING/.test(t)) throw new Error('no guide plate');
  if ((await card.getByRole('button', { name: /READ ALOUD/ }).count()) !== 1) throw new Error('READ ALOUD is not exactly one button');
  if (!(await card.locator('[data-testid="pm-guide"]').count()) || (await card.locator('video').count())) throw new Error('the card has a video or no guide plate');
  await card.locator('[data-testid="pm-next-move"]').click({ timeout: 4000 }); await S(600);
  if ((await page.locator('[data-testid="pm-card"]').getAttribute('data-move')) !== 'boxing:guard-footwork') throw new Error('NEXT MOVE did not open the next move');
  await page.locator('[data-testid="pm-card"]').getByRole('button', { name: 'Close' }).click({ timeout: 4000 }); await S(400);
  if (await page.locator('[data-testid="pm-card"]').count()) throw new Error('Close did not close the card');
}), /PRACTICE MODE/);

await check('practice: DRILL IT starts round 1 at once, with no setup screen, and END banks nothing', practiceWith(async () => {
  await practice();
  await page.locator('[data-testid="pm-drill"]').click({ timeout: 4000 }); await S(2500);
  const drill = page.locator('[data-testid="practice-drill"]');
  if ((await drill.getAttribute('data-view')) !== 'live') throw new Error('the drill is not live right after DRILL IT');
  const t = await drill.innerText();
  if (!/ROUND 1 OF 1/.test(t) || !/PAUSE/.test(t) || !/\bEND\b/.test(t)) throw new Error('the live view lacks ROUND 1 OF 1, PAUSE or END: ' + t.replace(/\n/g, ' '));
  if (/START|SETUP|BEGIN/i.test(t.replace(/PRACTICE DRILL/, ''))) throw new Error('a setup screen is still in the way: ' + t.replace(/\n/g, ' '));
  const chips = await drill.locator('[data-step]').evaluateAll((els) => els.map((e) => e.getAttribute('data-step') + ':' + e.getAttribute('data-state')));
  if (!/drill:on/.test(chips.join('|'))) throw new Error('the DRILL chip is not lit: ' + chips.join('|'));
  if (!/^\d:\d\d$/.test((await drill.locator('[data-testid="drill-clock"]').innerText()).trim())) throw new Error('no clock');
  await drill.getByRole('button', { name: /^END$/ }).click({ timeout: 4000 }); await S(600);
  if (await page.locator('[data-testid="practice-drill"]').count()) throw new Error('END did not close the drill');
  if (Object.keys(await learnedStore()).length) throw new Error('END before the bell learned a move: ' + JSON.stringify(await learnedStore()));
  if (!/\b0 OF \d+ LEARNED/.test(await progressText())) throw new Error('the count moved after END');
}), /PRACTICE MODE/);

// The drill video plays the clip of the strike being called (the owner's cuts in static/practice/calls, listed in
// data/callClips.json), and a clip that will not load leaves that call as text.
const drillJab = async () => {
  await practice();
  await openGroupOf('shared:jab');
  await row('shared:jab').click({ timeout: 4000 }); await S(700);
  await page.locator('[data-testid="pm-card"] [data-testid="pm-drill"]').click({ timeout: 4000 });
};
await check('practice: the drill video plays the clip of the strike being called', practiceWith(async () => {
  await drillJab();
  // Every call of a Jab drill is a jab, a stance reset or a step: the clip on screen must be the one of the call.
  let jab = false;
  for (let i = 0; i < 40 && !jab; i++) {
    await S(500);
    const d = await page.evaluate(() => {
      const box = document.querySelector('[data-testid="drill-video"]');
      const vs = box ? [...box.querySelectorAll('video')].filter((v) => v.style.opacity === '1') : [];
      return { clip: box ? box.getAttribute('data-clip') : null, playing: vs.some((v) => !v.paused && v.currentTime > 0), muted: vs.every((v) => v.muted), label: (document.querySelector('[data-testid="drill-clip-label"]') || {}).textContent || '', call: (document.querySelector('[data-testid="drill-call"]') || {}).textContent || '' };
    });
    if (!d.clip) continue;
    if (/\/static\/practice\/calls\/jab\.mp4$/.test(d.clip)) {
      if (!d.playing || !d.muted) throw new Error('the jab clip is on screen but not playing, muted: ' + JSON.stringify(d));
      if (!/JAB/i.test(d.label) || !/^JAB/.test(d.call)) throw new Error('the label or the call does not name the jab: ' + JSON.stringify(d));
      jab = true;
    } else if (!(/\/stance-boxing\.mp4$/.test(d.clip) && /STANCE|GUARD/.test(d.call))) throw new Error('the clip of another strike plays while the jab is called: ' + JSON.stringify(d));
  }
  if (!jab) throw new Error('the jab clip never played');
  await page.getByRole('button', { name: /^END$/ }).click({ timeout: 4000 }); await S(400);
}), /PRACTICE MODE/);
await check('practice: when a call clip is missing (404) the drill shows that call as text and carries on', async () => {
  await noShadow();
  await page.route('**/static/practice/calls/jab.mp4', (r) => r.fulfill({ status: 404, body: '' }));
  try {
    await drillJab();
    let text1 = '';
    for (let i = 0; i < 40 && !text1; i++) {
      await S(500);
      // A "JAB" or "JAB × 2" call: with its clip there it would be a picture, so this is the 404 shown as text.
      const t = (await page.locator('[data-testid="drill-text-only"] [data-testid="drill-call"]').innerText().catch(() => '')).trim();
      if (/^JAB( × \d)?$/.test(t)) text1 = t;
    }
    if (!text1) throw new Error('a jab call whose clip is missing is never shown as text');
    if (await page.locator('[data-testid="drill-video"]').getAttribute('data-clip')) throw new Error('a clip is on screen for the call that has none');
    const c1 = await page.locator('[data-testid="drill-clock"]').innerText(); await S(2200);
    const c2 = await page.locator('[data-testid="drill-clock"]').innerText();
    if (c1 === c2) throw new Error('the drill stopped at the missing clip');
    await page.getByRole('button', { name: /^END$/ }).click({ timeout: 4000 }); await S(400);
  } finally { await page.unroute('**/static/practice/calls/jab.mp4'); await page.unroute(SHADOW_LIST); }
}, /PRACTICE MODE/);

await check('practice: finishing a drill marks the move LEARNED, moves UP NEXT on and the count up', practiceWith(async () => {
  await practice();
  await page.locator('[data-testid="pm-drill"]').click({ timeout: 4000 }); await S(1500);
  await speedUpDrills();
  await drillDone();
  const v = (await page.locator('[data-testid="drill-verdict"]').innerText()).trim();
  const c = (await page.locator('[data-testid="drill-count"]').innerText()).replace(/\s+/g, ' ');
  if (v !== 'LEARNED' || !/^1 of \d+ learned/.test(c)) throw new Error('the done view says ' + v + ' / ' + c);
  const done = await page.locator('[data-testid="practice-drill"]').innerText();
  if (!/\+\d+ XP/.test(done) || !/NEXT: GUARD \+ FOOTWORK/.test(done) || !/TAKE IT TO COMBO COACH/.test(done) || !/BACK TO THE LIST/.test(done)) throw new Error('the done view lacks XP, NEXT, TAKE IT TO COMBO COACH or BACK TO THE LIST: ' + done.replace(/\n/g, ' ').slice(0, 300));
  if (!/3 LEARNED|drilled/.test(done) && !/drilled \d+:\d\d/.test(done)) throw new Error('the done view does not say how long the drill ran');
  const chips = await page.locator('[data-testid="practice-drill"] [data-testid="pm-steps"] [data-step]').evaluateAll((els) => els.map((e) => e.getAttribute('data-state')));
  if (chips.join('|') !== 'done|done|done') throw new Error('the three steps are not all ticked: ' + chips.join('|'));
  if (!(await learnedStore())['boxing:boxing-stance']) throw new Error('the learned store has no Boxing Stance: ' + JSON.stringify(await learnedStore()));
  await page.locator('[data-testid="drill-back"]').click({ timeout: 4000 }); await S(600);
  if (await page.locator('[data-testid="practice-drill"]').count()) throw new Error('BACK TO THE LIST did not close the drill');
  if ((await row('boxing:boxing-stance').getAttribute('data-state')) !== 'learned') throw new Error('the stance row is not LEARNED');
  if ((await page.locator('[data-testid="pm-upnext"]').getAttribute('data-move')) !== 'boxing:guard-footwork') throw new Error('UP NEXT did not move on');
  if (!/\b1 OF \d+ LEARNED/.test(await progressText())) throw new Error('the count did not go to 1: ' + await progressText());
  // The new key outlives a reload.
  await page.reload({ waitUntil: 'networkidle' }); await S(2000); await S(1200);
  await tapSide(page, 'FIGHT MODE'); await S(1200); await page.locator('.ft.prac').click(); await S(1500);
  if ((await row('boxing:boxing-stance').getAttribute('data-state')) !== 'learned') throw new Error('LEARNED did not survive a reload');
  // NEXT: opens the next move's card (from the done view of a second drill).
  await page.locator('[data-testid="pm-drill"]').click({ timeout: 4000 }); await S(1500);
  await speedUpDrills(); await drillDone();
  await page.locator('[data-testid="drill-next"]').click({ timeout: 4000 }); await S(700);
  if (!(await page.locator('[data-testid="pm-card"]').count())) throw new Error('NEXT: did not open a card');
}), /PRACTICE MODE/);

await check('practice: TEST OUT marks a whole group learned and folds it', practiceWith(async () => {
  await practice();
  await page.getByRole('button', { name: 'Test out STANCE & GUARD' }).click({ timeout: 4000 }); await S(1500);
  await speedUpDrills(); await drillDone();
  const done = await page.locator('[data-testid="practice-drill"]').innerText();
  if (!/LEARNED/.test(done) || !/2 of \d+ learned/.test(done)) throw new Error('the test-out done view: ' + done.replace(/\n/g, ' ').slice(0, 200));
  await page.locator('[data-testid="drill-back"]').click({ timeout: 4000 }); await S(600);
  const g = page.locator('[data-testid="pm-group"][data-group="STANCE & GUARD"]');
  if ((await g.getAttribute('data-folded')) !== 'true') throw new Error('a fully learned group is not folded');
  if (await g.locator('[data-testid="pm-move"]').count()) throw new Error('a folded group still lists its moves');
  const store = await learnedStore();
  if (!store['boxing:boxing-stance'] || !store['boxing:guard-footwork']) throw new Error('not every move of the group is learned: ' + JSON.stringify(store));
  if ((await page.locator('[data-testid="pm-upnext"]').getAttribute('data-move')) !== 'shared:jab') throw new Error('UP NEXT is not the first move after the group');
  await g.locator('[data-testid="pm-group-fold"]').click({ timeout: 4000 }); await S(400);
  if ((await g.locator('[data-testid="pm-move"]').count()) !== 2 || (await g.locator('[data-state="learned"]').count()) !== 2) throw new Error('unfolding does not list the two learned moves');
  // One group open at a time: opening STANCE & GUARD shut PUNCHES. A group that is not finished keeps its TEST OUT
  // button (inside it, once it is open) and its "n of m".
  if ((await page.locator('[data-testid="pm-group"][data-folded="false"]').count()) !== 1) throw new Error('more than one group is open');
  await openGroupOf('shared:jab');
  if (!(await page.getByRole('button', { name: 'Test out PUNCHES' }).count())) throw new Error('PUNCHES has no TEST OUT');
}), /PRACTICE MODE/);

// Combo Coach: a beginner learner starts with Jab and Cross only; Practice adds the rest. (The pool itself is proved
// in test:practice-moves; this checks the screen the athlete sees.)
await check('practice: a beginner learner\'s Combo Coach calls only jab and cross until a move is learned, then Practice adds it', async () => {
  await noShadow();
  try {
    await fight(); await asBeginner();
    // The Fight hub sends a beginner to Practice until a first lesson is done; this athlete has done it, with the starter arsenal only.
    await page.evaluate(() => localStorage.setItem('trainingModeStartHereFirstLessonComplete', 'true'));
    await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
    await tapSide(page, 'FIGHT MODE'); await S(1200);
    await page.locator('.fb', { hasText: 'COMBO COACH' }).first().click(); await S(1500);
    await btn(/START COMBOS/).click({ timeout: 4000 }); await S(2500);
    const calls = new Set();
    for (let i = 0; i < 30; i++) { const c = await page.locator('[data-testid="cc-call"]').innerText().catch(() => ''); if (c.trim()) calls.add(c.trim().replace(/\s+/g, ' ')); await S(500); }
    if (calls.size < 2) throw new Error('fewer than two calls seen in 15 s: ' + [...calls].join(' | '));
    const bad = [...calls].filter((c) => /HOOK|UPPERCUT|KICK|KNEE|ELBOW|TEEP|OVERHAND|BODY|[3-9]/i.test(c));
    if (bad.length) throw new Error('a beginner learner is called more than jab and cross: ' + bad.join(' | '));
    // Learn Lead Hook in Practice (a fresh start: the run above left a paused session): Combo Coach banks it for every discipline.
    await fight(); await asBeginner();
    await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
    await tapSide(page, 'FIGHT MODE'); await S(1200);
    await page.locator('.ft.prac').click(); await S(1800);
    if (!/Drill a strike once and Combo Coach starts calling it\./.test(await text())) throw new Error('the rule is not on the Ladder');
    await openGroupOf('shared:lead-hook');
    await row('shared:lead-hook').click({ timeout: 4000 }); await S(700);
    await page.locator('[data-testid="pm-card"] [data-testid="pm-drill"]').click({ timeout: 4000 }); await S(1500);
    await speedUpDrills(); await drillDone();
    if (!/Combo Coach will now call it\./.test(await page.locator('[data-testid="drill-count"]').innerText())) throw new Error('the done view does not say Combo Coach calls the move now');
    const arsenal = await page.evaluate(() => JSON.parse(localStorage.getItem('tm_arsenal') || '{}'));
    if (!['boxing', 'kickboxing', 'muay-thai', 'mma'].every((k) => (arsenal[k] || []).includes('Hook'))) throw new Error('Lead Hook (the Hook token) is not banked for the four disciplines: ' + JSON.stringify(arsenal));
    await page.locator('[data-testid="drill-combo"]').click({ timeout: 4000 }); await S(1500);
    if (!/START COMBOS/.test(await text())) throw new Error('TAKE IT TO COMBO COACH did not open the setup');
  } finally { await page.unroute(SHADOW_LIST); }
}, /START COMBOS/);

// Shadowboxing in Practice: the owner's clips arrive as assets, so without that file Practice has no LEARN | SHADOWBOX
// switch, and with it SHADOWBOX opens the clips by discipline.
await check('practice: no LEARN | SHADOWBOX switch while no clips are delivered', practiceWith(async () => {
  await practice();
  if (await page.locator('[data-testid="shadow-entry"]').count()) throw new Error('the SHADOWBOX switch shows with no clip list');
}), /PRACTICE MODE/);
await check('practice: SHADOWBOX lists the clips by discipline, plays one and steps through them', async () => {
  // File order interleaves two groups: the screen groups them, and NEXT follows the screen.
  const clips = [
    { id: 'jab-cross', discipline: 'Boxing', group: 'Combinations', title: 'Jab, cross', video: 'jab-cross.mp4', seconds: 24, level: 'Beginner', note: 'Chin down.' },
    { id: 'pivot-flow', discipline: 'Boxing', group: 'Footwork', title: 'Pivot flow with a much longer title than the others so the card wraps', video: 'pivot-flow.mp4', seconds: 60, level: 'Advanced', note: 'Stay light on the front foot and turn off the line. Keep your hands up while you move.' },
    { id: 'slip-counter', discipline: 'Boxing', group: 'combinations', title: 'Slip and counter', video: 'slip-counter.mp4', seconds: 38 },
    { id: 'sprawl-flow', discipline: 'MMA', group: 'Defence', title: 'Sprawl flow', video: 'sprawl-flow.mp4', seconds: 15 },
    { id: 'bad one', discipline: 'Boxing', title: 'Not a clip', video: '../x.mp4' },
  ];
  await page.route(SHADOW_LIST, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clips }) }));
  await page.route(SHADOW_FILES, (r) => (/jab-cross\.mp4$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'video/mp4', body: shadowVideo() }) : r.fulfill({ status: 404, body: '' })));
  try {
    await practice();
    const entry = page.locator('[data-testid="shadow-entry"]');
    if (!(await entry.count())) throw new Error('no SHADOWBOX switch on Practice');
    if (!/LEARN/.test(await page.locator('[role="group"][aria-label="Practice section"]').innerText()) || !/SHADOWBOX/.test(await entry.innerText())) throw new Error('the switch does not read LEARN | SHADOWBOX');
    await entry.click({ timeout: 4000 }); await S(800);
    const t = await text();
    if (!/SHADOWBOXING/.test(t) || !/3 CLIPS/.test(t) || !/COMBINATIONS\s*·\s*2/.test(t) || !/FOOTWORK\s*·\s*1/.test(t)) throw new Error('the list is not 3 Boxing clips in two groups (a group in another letter case is the same group): ' + t.slice(0, 220).replace(/\n/g, ' '));
    if ((await page.locator('.sb-tile').count()) !== 3) throw new Error('not 3 tiles (the bad entry must be dropped)');
    const tiles = await page.locator('.sb-tile').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    if (tiles.join('|') !== 'Play Jab, cross|Play Slip and counter|Play Pivot flow with a much longer title than the others so the card wraps') throw new Error('tiles are not group by group: ' + tiles.join('|'));
    // The discipline is Practice's own: switch here, go Back, and Practice is on it.
    await page.getByRole('tab', { name: /MMA/i }).click({ timeout: 4000 }); await S(500);
    if ((await page.locator('.sb-tile').count()) !== 1 || !/Sprawl flow/.test(await text())) throw new Error('MMA does not list its one clip');
    await page.getByRole('button', { name: 'Back to Practice' }).click({ timeout: 4000 }); await S(600);
    if ((await page.getByRole('tab', { name: /MMA/i }).getAttribute('aria-selected')) !== 'true') throw new Error('Back to Practice is not on the MMA tab chosen on the clips screen');
    if (!(await page.locator('[data-testid="practice-ladder"]').count()) || !/\bOF \d+ LEARNED/.test(await progressText())) throw new Error('Back to Practice does not return to the Ladder');
    await page.locator('[data-testid="shadow-entry"]').click({ timeout: 4000 }); await S(500);
    await page.getByRole('tab', { name: /BOXING/i }).first().click({ timeout: 4000 }); await S(500);
    // The first clip plays (muted), shows its position and note, and PREVIOUS is off.
    await page.getByRole('button', { name: 'Play Jab, cross' }).click({ timeout: 4000 }); await S(2500);
    const dlg = page.locator('[data-testid="shadow-player"]');
    if (!(await dlg.count())) throw new Error('the clip card did not open');
    const v = await page.evaluate(() => { const el = document.querySelector('[data-testid="shadow-player"] video'); return el ? { src: el.getAttribute('src'), poster: el.getAttribute('poster'), muted: el.muted, t: el.currentTime } : null; });
    if (!v || v.src !== '/static/practice/shadow/jab-cross.mp4' || v.poster !== '/static/practice/shadow/jab-cross.webp') throw new Error('wrong video: ' + JSON.stringify(v));
    if (!v.muted || !(v.t > 0.5)) throw new Error('the clip did not play, muted (' + JSON.stringify(v) + ')');
    if (!/1 \/ 3/.test(await dlg.innerText()) || !/Chin down\./.test(await dlg.innerText())) throw new Error('the card shows no position or note');
    if (!(await dlg.getByRole('button', { name: /PREVIOUS/ }).isDisabled())) throw new Error('PREVIOUS is live on the first clip');
    // Keyboard: focus is inside the card, and Escape closes it.
    if (!(await page.evaluate(() => document.querySelector('[data-testid="shadow-player"]').contains(document.activeElement)))) throw new Error('focus did not move into the card');
    await page.keyboard.press('Escape'); await S(400);
    if (await page.locator('[data-testid="shadow-player"]').count()) throw new Error('Escape did not close the card');
    await page.getByRole('button', { name: 'Play Jab, cross' }).click({ timeout: 4000 }); await S(600);
    // NEXT follows the tiles on screen (Slip and counter is the second tile, though third in the file), and the
    // PREVIOUS / NEXT row stays put whatever the title and note.
    const navTop = async () => page.evaluate(() => { const b = [...document.querySelectorAll('[data-testid="shadow-player"] button')].find((x) => /NEXT/.test(x.innerText)); return Math.round(b.getBoundingClientRect().top); });
    const top1 = await navTop();
    await dlg.getByRole('button', { name: /NEXT/ }).click({ timeout: 4000 }); await S(500);
    if (!/Slip and counter/.test(await dlg.innerText()) || !/2 \/ 3/.test(await dlg.innerText())) throw new Error('NEXT did not go to the second tile');
    await dlg.getByRole('button', { name: /NEXT/ }).click({ timeout: 4000 }); await S(500);
    if (!/Pivot flow/.test(await dlg.innerText()) || !(await dlg.getByRole('button', { name: /NEXT/ }).isDisabled())) throw new Error('the last clip does not end the list');
    const top3 = await navTop();
    if (Math.abs(top1 - top3) > 1) throw new Error(`the NEXT button moved between clips (${top1} to ${top3})`);
    // A clip that cannot load says so and offers RETRY.
    await S(1200);
    if (!(await page.locator('[data-testid="shadow-failed"]').count()) || !/RETRY/.test(await page.locator('[data-testid="shadow-failed"]').innerText())) throw new Error('a clip that cannot load shows no message and RETRY');
    await dlg.getByRole('button', { name: 'Close' }).last().click({ timeout: 4000 }); await S(400);
    if (await page.locator('[data-testid="shadow-player"]').count()) throw new Error('the card did not close');
    // The card's action goes on to Combo Coach.
    await page.getByRole('button', { name: 'Play Pivot flow' }).click({ timeout: 4000 }); await S(600);
    await page.locator('[data-testid="shadow-player"]').getByRole('button', { name: /DRILL A COMBO/ }).click({ timeout: 4000 }); await S(1500);
    if (!/START COMBOS|COMBO COACH/i.test(await text())) throw new Error('DRILL A COMBO did not open Combo Coach');
  } finally {
    await page.unroute(SHADOW_LIST); await page.unroute(SHADOW_FILES);
  }
}, /START COMBOS|COMBO COACH/i);
// A delivered clip of a move is that move's watch video: a clip titled "Boxing Stance" plays on the stance card.
await check('practice: a delivered shadowboxing clip is the watch video of the move it is titled for', async () => {
  const clips = [{ id: 'boxing-stance', discipline: 'Boxing', group: 'Stance & Guard', title: 'Boxing Stance', video: 'boxing-stance.mp4', seconds: 8 }];
  await page.route(SHADOW_LIST, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clips }) }));
  await page.route(SHADOW_FILES, (r) => (/boxing-stance\.mp4$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'video/mp4', body: shadowVideo() }) : r.fulfill({ status: 404, body: '' })));
  try {
    await practice(); await S(1200);
    const up = page.locator('[data-testid="pm-upnext"]');
    if (!(await up.locator('[data-testid="pm-video"]').count())) throw new Error('UP NEXT shows no video for the stance');
    await page.locator('[data-testid="pm-cues"]').click({ timeout: 4000 }); await S(2000);
    const t = await page.evaluate(() => { const v = document.querySelector('[data-testid="pm-card"] video'); return v ? v.currentTime : -1; });
    if (!(t > 0.3)) throw new Error('the stance clip did not play on its card (' + t + ')');
  } finally { await page.unroute(SHADOW_LIST); await page.unroute(SHADOW_FILES); }
}, /PRACTICE MODE/);

// A clip filed under another title or another style (2026-12-09): Boxing's Overhand plays the Rear Overhand clip, and MMA's
// Lead Teep plays the Muay Thai Lead Teep clip (index entries as delivered).
await check('practice: Boxing Overhand and MMA Lead Teep play the clip filed as Rear Overhand and under Muay Thai', async () => {
  const clips = [{ id: 'boxing-rear-overhand', discipline: 'Boxing', group: 'Overhands', title: 'Rear Overhand', video: 'boxing-rear-overhand.mp4', seconds: 7 },
    { id: 'muay-thai-lead-teep', discipline: 'Muay Thai', group: 'Teeps', title: 'Lead Teep', video: 'muay-thai-lead-teep.mp4', seconds: 6 }];
  await page.route(SHADOW_LIST, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clips }) }));
  await page.route(SHADOW_FILES, (r) => (/(boxing-rear-overhand|muay-thai-lead-teep)\.mp4$/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'video/mp4', body: shadowVideo() }) : r.fulfill({ status: 404, body: '' })));
  const plays = async (id, file) => {
    await openGroupOf(id);
    if ((await row(id).getAttribute('data-state')) !== 'video') throw new Error(`${id} is not a row with a video`);
    await row(id).click({ timeout: 4000 }); await S(2500);
    const v = await page.evaluate(() => { const el = document.querySelector('[data-testid="pm-card"] video'); return el ? { t: el.currentTime, paused: el.paused, src: el.getAttribute('src') } : null; });
    if (!v || !v.src?.endsWith(`/${file}`) || v.paused || !(v.t > 0.3)) throw new Error(`${id} does not play ${file}: ${JSON.stringify(v)}`);
    await page.keyboard.press('Escape'); await S(500);
  };
  try {
    await practice(); await S(1200);
    await plays('boxing:overhand', 'boxing-rear-overhand.mp4');
    await page.getByRole('tab', { name: /^MMA$/i }).click({ timeout: 4000 }); await S(600);
    await plays('mma:lead-teep', 'muay-thai-lead-teep.mp4');
  } finally { await page.unroute(SHADOW_LIST); await page.unroute(SHADOW_FILES); }
}, /PRACTICE MODE/);

// The Ladder fits (the accordion, owner's "Practice B"): with the group of UP NEXT open, Boxing needs no scroll at
// 412x811 and 360x740 (on a 320x568 phone the ladder may scroll in its own box). A long group (PUNCHES, 9 moves) scrolls
// inside itself, its last row ends above the tab bar and the BETA chip, and the header and the switch stay put. With the
// switch showing (clips delivered).
await check('practice: the Ladder fits 412x811, 360x740 and 320x568 with its open group, a long group scrolls inside above the tab bar, and nothing runs sideways', async () => {
  const clips = [{ id: 'a', discipline: 'Boxing', group: 'Combinations', title: 'Jab, cross', video: 'a.mp4', seconds: 20 }];
  await page.route(SHADOW_LIST, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clips }) }));
  try {
    for (const [w, h] of [[412, 811], [360, 740], [320, 568]]) {
      await page.setViewportSize({ width: w, height: h });
      await practice();
      const box = () => page.evaluate(() => {
        const b = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, shown: r.width > 0 && r.height > 0 }; };
        const sc = document.querySelector('[data-testid="pm-scroll"]');
        return { w: innerWidth, h: innerHeight, nav: document.querySelector('[data-guide="nav-tabs"]').getBoundingClientRect().top, head: b(document.querySelector('[data-testid="practice-ladder"] header')), sw: b(document.querySelector('[data-testid="shadow-entry"]')), up: b(document.querySelector('[data-testid="pm-upnext"]')), drill: b(document.querySelector('[data-testid="pm-drill"]')), scrolls: sc.scrollHeight > sc.clientHeight + 1, doc: document.documentElement.scrollWidth, side: sc.scrollWidth > sc.clientWidth + 1 };
      });
      const at = `${w}x${h}`;
      const m = await box();
      if (m.doc > m.w + 1 || m.side) throw new Error(`${at}: the page scrolls sideways`);
      if (!m.sw || !m.sw.shown || m.sw.right > m.w + 1 || m.sw.left < -1) throw new Error(`${at}: the LEARN | SHADOWBOX switch is missing or runs off the screen`);
      if (!m.up || !m.up.shown || !m.drill || !m.drill.shown || m.drill.bottom > m.nav) throw new Error(`${at}: UP NEXT or DRILL IT is missing or under the tab bar`);
      if (m.scrolls && h >= 740) throw new Error(`${at}: the Ladder scrolls with the group of UP NEXT open`);
      // PUNCHES open: its rows scroll inside it, down to the last one, above the tab bar.
      await openGroupOf('shared:jab');
      const g = await page.evaluate(() => {
        const sc = document.querySelector('[data-testid="pm-scroll"]'); sc.scrollTo({ top: sc.scrollHeight });
        const rb = document.querySelector('[data-testid="pm-group-rows"]'); rb.scrollTo({ top: rb.scrollHeight });
        const rows = [...rb.querySelectorAll('[data-testid="pm-move"]')];
        return { inner: rb.scrollHeight > rb.clientHeight + 1, rows: rows.length, last: rows[rows.length - 1].getBoundingClientRect().bottom, box: rb.getBoundingClientRect().bottom, tall: rows.every((r) => r.getBoundingClientRect().height >= 49.5) };
      });
      await S(300);
      const after = await box();
      if (g.rows !== 9) throw new Error(`${at}: PUNCHES lists ${g.rows} moves, not 9`);
      if (!g.inner) throw new Error(`${at}: the 9 punches do not scroll inside their group`);
      if (g.last > g.box + 1 || g.box > after.nav + 0.5) throw new Error(`${at}: the last punch ends at ${Math.round(g.last)} (its box at ${Math.round(g.box)}), under the tab bar at ${Math.round(after.nav)}`);
      if (!g.tall) throw new Error(`${at}: a row is under 50 px tall`);
      if (Math.abs(m.head.top - after.head.top) > 1 || Math.abs(m.sw.top - after.sw.top) > 1) throw new Error(`${at}: the header or the switch scrolled away`);
    }
  } finally {
    await page.setViewportSize({ width: 390, height: 844 }); await page.unroute(SHADOW_LIST);
  }
}, /PRACTICE MODE/);
// The drill fits too: the call, the clock, PAUSE and END above the bottom edge, nothing sideways.
await check('practice: the drill fits 412x811, 360x740 and 320x568', async () => {
  await noShadow();
  try {
    for (const [w, h] of [[412, 811], [360, 740], [320, 568]]) {
      await page.setViewportSize({ width: w, height: h });
      await practice();
      await page.locator('[data-testid="pm-drill"]').click({ timeout: 4000 }); await S(2500);
      const m = await page.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
        const end = [...document.querySelectorAll('[data-testid="practice-drill"] button')].find((b) => /^END$/.test(b.innerText.trim()));
        const d = document.querySelector('[data-testid="practice-drill"]');
        return { w: innerWidth, h: innerHeight, end: box(end), clock: box(document.querySelector('[data-testid="drill-clock"]')), side: d.scrollWidth > d.clientWidth + 1, doc: document.documentElement.scrollWidth };
      });
      const at = `${w}x${h}`;
      if (!m.end || !m.clock) throw new Error(`${at}: END or the clock is missing`);
      if (m.end.bottom > m.h + 0.5 || m.clock.top < 0 || m.end.right > m.w + 1 || m.end.left < -1) throw new Error(`${at}: the drill runs off the screen (END ends at ${Math.round(m.end.bottom)} of ${m.h})`);
      if (m.side || m.doc > m.w + 1) throw new Error(`${at}: the drill scrolls sideways`);
      await page.getByRole('button', { name: /^END$/ }).click({ timeout: 4000 }); await S(300);
    }
  } finally { await page.setViewportSize({ width: 390, height: 844 }); await page.unroute(SHADOW_LIST); }
}, /PRACTICE MODE/);
// Combat Conditioning opens with a 5-minute warm-up unless the athlete chose otherwise (owner, 2026-12-08):
// START lands on the warm-up, and its SKIP hands over to the circuit.
const ccSetup = async () => { await fight(); await page.locator('.ft.cond').click(); await S(1500); };
const skipWarmup = async () => { await btn(/^SKIP/).click({ timeout: 4000 }); await S(4000); };
await check('combat conditioning start', async () => {
  await ccSetup(); await page.locator('text=GAS TANK').first().click(); await S(600); await btn(/START CIRCUIT/).click({ timeout: 4000 }); await S(2500);
  if (!/WARM/i.test(await text())) throw new Error('START did not open the warm-up');
  await skipWarmup();
}, /ROUND|DRILL/i);
// The warm-up (owner, 2026-12-09): no control on the page, a default 5 minutes the hero's time says it counts; inside
// CUSTOMIZE a WARM-UP stepper between EQUIPMENT and ROUNDS steps OFF, 5, 10, 15 (a typed length snaps), and the pick is kept.
await check('combat conditioning: the warm-up is 5 minutes by default and a WARM-UP stepper inside Customize', async () => {
  await ccSetup();
  const hero = page.locator('[data-guide="ccs-warmup"]');
  if (!/Incl\. 5 min warm-up/.test(await hero.innerText())) throw new Error('the hero does not say the 5-minute warm-up: ' + (await hero.innerText()));
  if (await page.locator('[data-testid="cc-warmup"]').count() || await page.getByRole('radio', { name: /^5 MIN$/ }).count()) throw new Error('a warm-up control is on the page outside Customize');
  await page.locator('text=GAS TANK').first().click(); await S(600);
  // The hero's time (the CUSTOMIZE row says the same; it is hidden while its capsule is open).
  const est = () => page.locator('[data-guide="ccs-warmup"]').innerText();
  // GAS TANK: 5 x 40 s work + 4 x 15 s rest = 4.3 min, plus the warm-up.
  if (!/~9 MIN/.test(await est())) throw new Error('the estimate does not count the default warm-up: ' + (await est()));
  await page.locator('[data-guide="ccs-customize"]').click(); await S(1200);
  const order = await page.locator('#cc-customize > *').evaluateAll((els) => els.map((e) => (e.querySelector('span') || e).innerText.trim()));
  if (order.join('|') !== 'INTENSITY|EQUIPMENT|WARM-UP|ROUNDS|WORK|REST') throw new Error('the Customize rows read ' + order.join(', '));
  const field = page.getByRole('textbox', { name: 'WARM-UP' });
  const up = page.getByRole('button', { name: 'Increase warm-up' });
  const down = page.getByRole('button', { name: 'Decrease warm-up' });
  const saved = () => page.evaluate(() => localStorage.getItem('tm_warmup_combatConditioning'));
  if ((await field.inputValue()) !== '5') throw new Error('the stepper starts on ' + (await field.inputValue()));
  await up.click(); await S(200);
  if ((await field.inputValue()) !== '10' || (await saved()) !== '10' || !/~14 MIN/.test(await est())) throw new Error(`+ gave ${await field.inputValue()}, saved ${await saved()}, ${await est()}`);
  await up.click(); await up.click(); await S(200);
  if ((await field.inputValue()) !== '15') throw new Error('the stepper went past 15: ' + (await field.inputValue()));
  for (let i = 0; i < 4; i++) await down.click();
  await S(200);
  if ((await field.inputValue()) !== 'OFF' || (await saved()) !== '0' || !/~4 MIN/.test(await est())) throw new Error(`down to the end gave ${await field.inputValue()}, saved ${await saved()}, ${await est()}`);
  // A typed length snaps to the nearest choice.
  await field.fill('12'); await field.press('Enter'); await S(300);
  if ((await field.inputValue()) !== '10' || (await saved()) !== '10') throw new Error('12 typed did not snap to 10: ' + (await field.inputValue()));
  // An older saved length snaps too, and the page says it.
  await page.evaluate(() => localStorage.setItem('tm_warmup_combatConditioning', '12'));
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await tapSide(page, 'FIGHT MODE'); await S(1200); await page.locator('.ft.cond').click(); await S(1500);
  if (!/Incl\. 10 min warm-up/.test(await page.locator('[data-guide="ccs-warmup"]').innerText())) throw new Error('12 minutes saved did not snap to 10');
}, /Incl\. 10 min warm-up/);
// One screen (owner, 2026-12-09): the setup never scrolls, Customize shut or open, and START sits whole above the
// BETA row and the tab bar, at the owner's phone (394 x 716) and the usual sizes.
await check('combat conditioning: the setup fits one screen with Customize shut and open', async () => {
  try {
    for (const [w, h] of [[394, 716], [360, 740], [390, 844], [430, 932]]) {
      await page.setViewportSize({ width: w, height: h });
      await ccSetup();
      await page.locator('text=GAS TANK').first().click(); await S(600);
      for (const state of ['shut', 'open']) {
        if (state === 'open') { await page.locator('[data-guide="ccs-customize"]').click(); await S(1200); }
        const m = await page.evaluate(() => {
          const body = document.querySelector('[data-cc-body]');
          const start = document.querySelector('[data-guide="ccs-start"] button').getBoundingClientRect();
          const beta = document.querySelector('button[aria-label="Report beta feedback"]')?.getBoundingClientRect();
          return { page: document.scrollingElement.scrollHeight, h: innerHeight, inner: body.scrollHeight - body.clientHeight, side: document.documentElement.scrollWidth > innerWidth + 1, startBottom: start.bottom, startTop: start.top, betaTop: beta ? beta.top : innerHeight };
        });
        const at = `${w}x${h} ${state}`;
        if (m.page > m.h + 1 || m.inner > 1) throw new Error(`${at}: the setup scrolls (page ${m.page} of ${m.h}, ${m.inner}px more inside)`);
        if (m.side) throw new Error(`${at}: the setup scrolls sideways`);
        if (m.startTop < 0 || m.startBottom > m.betaTop) throw new Error(`${at}: START ends at ${Math.round(m.startBottom)}, under the BETA row at ${Math.round(m.betaTop)}`);
        if (state === 'open') { await page.keyboard.press('Escape'); await S(800); }
      }
    }
  } finally { await page.setViewportSize({ width: 390, height: 844 }); }
}, /START CIRCUIT/);
// WORKOUTS: once a circuit is picked the setup lists every drill it runs, and START runs exactly that list.
await check('combat conditioning: the workouts listed on the setup are the session that runs', async () => {
  await ccSetup();
  if (await page.locator('[data-testid="cc-workouts"]').count()) throw new Error('a list shows before a circuit is picked');
  await page.locator('text=POWER & EXPLOSION').first().click(); await S(800);
  // The row names every drill; tapped, its capsule lists one row per drill (2026-12-18: a compact capsule, not inline).
  const names = await page.locator('[data-testid="cc-workouts"] [data-cc-names]').innerText();
  await page.locator('[data-testid="cc-workouts"] button').first().click(); await S(1200);
  const listed = await page.locator('#cc-workout-rows li[data-cc-drill]').evaluateAll((els) => els.map((e) => e.getAttribute('data-cc-drill')));
  if (listed.length < 3) throw new Error('the list shows ' + listed.length + ' drills');
  if (names !== listed.join(' · ')) throw new Error('the folded header reads "' + names + '"');
  await btn(/DONE/).click({ timeout: 4000 }); await S(800);
  if (await page.locator('#cc-workout-rows').count()) throw new Error('DONE did not close the WORKOUTS capsule');
  await btn(/START CIRCUIT/).click({ timeout: 4000 }); await S(1500); await skipWarmup();
  const slots = JSON.parse(await page.evaluate(() => localStorage.getItem('trainingModePausedSession')) || '[]');
  const snap = slots.find((x) => x.screen === 'cc_active');
  const ran = (snap?.ccMission?.drills || []).map((d) => d.name);
  if (ran.join('|') !== listed.join('|')) throw new Error(`listed ${listed.join(', ')} but ran ${ran.join(', ')}`);
}, /ROUND|DRILL/i);
// A rep drill the athlete used to finish with DONE (Trap Bar Deadlift: manual-done, not cadence-safe) is counted
// by the coach and ends by itself: a one-drill circuit of 2 reps reaches its summary with no tap on DONE.
await check('combat conditioning: a manual-done rep drill counts itself to the end', async () => {
  await home();
  const mission = {
    missionName: 'Smoke Count', style: 'Boxing', difficulty: 'Normal', focus: 'strike-strength', format: 'Circuit', totalRounds: 1, totalDrills: 1,
    drills: [{ name: 'Trap Bar Deadlift', workType: 'reps', workSeconds: null, reps: 2, restSeconds: 0, coachingCue: '', safetyNote: '', isCadenceSafe: false, isManualDone: true, secPerRep: 4, loop: null, category: 'Strength' }],
    voiceOn: false, cadenceMs: 2000, cadenceCount: true, warmupMin: 0, sourceType: 'generated',
  };
  await page.evaluate((m) => sessionStorage.setItem('__smoke_seed', JSON.stringify([{ screen: 'cc_active', disc: 'Boxing', cfg: {}, ccMission: m, reason: 'nav', timestamp: Date.now(), internalState: { phase: 'ready', drillIdx: 0, round: 1, roundsCompleted: 0, drillsCompleted: 0, remaining: 0, repCount: 0 } }])), mission);
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await btn(/RESUME/).click({ timeout: 4000 }); await S(1500);
  await page.locator('[data-guide="cca-pause"]').click({ timeout: 4000 });
  let sawRep = false;
  for (let i = 0; i < 30; i++) {
    await S(500);
    const t = await text();
    if (/REP [12] \/ 2/.test(t)) sawRep = true;
    if (/RETURN HOME/.test(t)) break;
  }
  if (!sawRep) throw new Error('the coach never counted a rep');
}, /RETURN HOME/);

// A phone that will not keep what the app saves (full or blocked storage, an in-app browser, wiped site data)
// used to freeze the finished circuit on its last screen, and said nothing. The circuit must still end on its
// summary, the summary must lead Home or to the Fight hub, and the app must say it cannot save.
const startCircuit = async () => { await ccSetup(); await page.locator('text=GAS TANK').first().click(); await S(600); await btn(/START CIRCUIT/).click({ timeout: 4000 }); await S(1500); await skipWarmup(); };
const endCircuit = async () => { await page.locator('[data-guide="cca-stop"]').first().click({ timeout: 4000 }); await S(500); await btn(/^END SESSION$/).click({ timeout: 4000 }); await S(1500); };
await check('combat conditioning ends on its summary when the stats cannot be saved', async () => {
  await startCircuit();
  await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'tm_user_stats') throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; });
  await endCircuit();
  const n = await page.locator('[data-testid="storage-notice"][data-kind="cannot-save"]').count();
  if (n !== 1) throw new Error('the screen has no "cannot save" notice (' + n + ')');
}, /RETURN HOME/);
await check('combat conditioning summary: RETURN HOME goes Home', async () => { await startCircuit(); await endCircuit(); await btn(/^RETURN HOME$/).click({ timeout: 4000 }); await S(1200); }, /FIT MODE/);
await check('combat conditioning summary: BACK TO FIGHT MODE goes to the Fight hub, not Fit Mode', async () => {
  await startCircuit(); await endCircuit(); await btn(/^BACK TO FIGHT MODE$/).click({ timeout: 4000 }); await S(1200);
  if (process.env.SMOKE_DEBUG) console.log('--- fight hub text:\n' + (await text()).slice(0, 600));
  if (!(await page.locator('.ft.cond').count())) throw new Error('the Combat Conditioning tile of the Fight hub is not on screen');
});
// The circuit ended and the phone was locked inside the 1.8 s hand-off: the page was stashed as a finished circuit,
// and used to come back as a dead "complete" screen that banked nothing. It must be banked on return, once.
await check('combat conditioning: a finished circuit stashed in its hand-off is banked once on return', async () => {
  await startCircuit();
  const slots = JSON.parse(await page.evaluate(() => localStorage.getItem('trainingModePausedSession')) || '[]');
  const snap = slots.find((x) => x.screen === 'cc_active');
  if (!snap?.internalState || !snap.ccMission) throw new Error('no live Combat Conditioning snapshot to seed');
  Object.assign(snap.internalState, { phase: 'complete', roundsCompleted: snap.ccMission.totalRounds, drillsCompleted: snap.ccMission.drills.length * snap.ccMission.totalRounds });
  Object.assign(snap, { reason: 'lifecycle', timestamp: Date.now() });
  await page.evaluate((v) => sessionStorage.setItem('__smoke_seed', v), JSON.stringify([snap]));
  await page.goto(BASE, { waitUntil: 'networkidle' }); await S(3500);
  const stats = JSON.parse(await page.evaluate(() => localStorage.getItem('tm_user_stats')) || '{"sessions":[]}');
  const rows = (stats.sessions || []).filter((x) => /combat/i.test(JSON.stringify(x)));
  if (rows.length !== 1) throw new Error('expected one Combat Conditioning row banked, found ' + rows.length);
}, /RETURN HOME/);
// The owner's "small things that were there before", fixed for everyone (2026-11-23). On a page that scrolls the
// BETA pill and the scroll chevron sit on the shelf over the tab bar (inside its solid part); elsewhere nothing
// that shows (a text's glyphs, a button) is under the pill. The end-screen banner is the stats row's width, and
// the end screen's recap/chips card shows on a short phone.
const bottomRow = () => page.evaluate(() => {
  const r = (el) => el && el.getBoundingClientRect();
  const pill = r(document.querySelector('button[aria-label="Report beta feedback"]'));
  const chev = r(document.querySelector('[data-ui="scroll-chevron"]'));
  const shelfEl = document.querySelector('[data-ui="nav-shelf"]');
  const shelf = r(shelfEl), fade = Number(shelfEl?.dataset.fade) || 0;
  const onShelf = (x) => !!shelf && x.top >= shelf.top + fade - 1 && x.bottom <= shelf.bottom + 1;
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const clipped = (el, x) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const c = e.getBoundingClientRect(); x = { left: Math.max(x.left, c.left), top: Math.max(x.top, c.top), right: Math.min(x.right, c.right), bottom: Math.min(x.bottom, c.bottom) }; } } return x; };
  const under = [];
  if (pill && !onShelf(pill)) {
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[aria-label="Report beta feedback"]') || el.closest('[data-guide="nav-tabs"]')) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      const boxes = el.tagName === 'BUTTON' ? [el.getBoundingClientRect()] : own.flatMap((n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()]; });
      if (boxes.some((x) => { const v = clipped(el, x); return v.right > v.left && v.bottom > v.top && hit(v, pill); }) && getComputedStyle(el).visibility !== 'hidden') under.push((el.innerText || el.textContent || '').trim().slice(0, 30));
    }
  }
  return { under, pillOnShelf: pill ? onShelf(pill) : null, chevOk: !chev || onShelf(chev), hasShelf: !!shelf };
});
const rowClear = async (at) => {
  const g = await bottomRow();
  if (g.under.length) throw new Error(`${at}: the BETA pill sits on ${JSON.stringify(g.under.slice(0, 3))}`);
  if (!g.chevOk) throw new Error(`${at}: the scroll chevron is not on the shelf`);
  return g;
};
await check('owner fixes: the BETA pill and the chevron cover nothing; the end-screen banner spans the cards; the chips show on a short phone', async () => {
  try {
    // Combat Conditioning's summary (an end screen that scrolls) at 430 wide: the banner lines up with the stats.
    await resizeTo(430, 932);
    await startCircuit(); await endCircuit(); await S(1500);
    const g = await rowClear('cc summary 430x932');
    // The summary fits one screen now (owner, 2026-12-09): with no scroll there is no shelf and rowClear already holds that
    // nothing is under the pill; a summary that does scroll must still seat the pill on its shelf.
    if (g.hasShelf && !g.pillOnShelf) throw new Error('the CC summary has a shelf but the BETA pill is not on it');
    const al = await page.evaluate(() => { const a = document.querySelector('[data-ui="integrity-banner"]')?.getBoundingClientRect(); const b = document.querySelector('[data-ui="mc-stats"]')?.getBoundingClientRect(); return a && b ? [a.left - b.left, a.right - b.right] : null; });
    if (!al || Math.abs(al[0]) > 1 || Math.abs(al[1]) > 1) throw new Error(`the banner is not the stats row's width (${JSON.stringify(al)})`);
    // Build Workout ended early on a short phone: its SESSION SUMMARY chips show (they were dropped under 812 px).
    await resizeTo(360, 640);
    const { done, total } = await builderAt(2);
    await btn(/^FINISH WORKOUT$/).click({ timeout: 4000 }); await S(400);
    await finishDialog().getByRole('button', { name: /^FINISH$/ }).click({ timeout: 4000 }); await S(3000);
    if (!(await text()).includes(`${done}/${total}`)) throw new Error('not the Build Workout summary');
    if (!(await page.locator('.mc-extra').first().isVisible())) throw new Error('the SESSION SUMMARY chips are hidden at 360x640');
    await rowClear('build workout summary 360x640');
    await page.evaluate(() => { const sc = document.querySelector('.no-scrollbar'); sc.scrollTop = sc.scrollHeight; }); await S(800);
    await rowClear('build workout summary scrolled to its end');
    // One-screen pages that scroll inside: Quick Mission's page at 360x780 and Build Workout's at 360x640.
    await resizeTo(360, 780); await fit(); await page.locator('[data-guide="fit-quick"]').click(); await S(1500);
    await rowClear('quick mission 360x780');
    await resizeTo(360, 640); await fit(); await page.locator('[data-guide="fit-builder"]').click(); await S(1500);
    await rowClear('build workout 360x640');
    await fight(); await S(500); await rowClear('fight hub 360x640');
  } finally { await resizeTo(390, 844); }
}, /FIGHT/);
// A session paused (left by the tab bar) puts its RESUME pill on the right of the shelf, and the pill reaches past
// the middle (RESUME · COMBAT CONDITIONING runs 107..344 at 360 wide), where the scroll chevron sat under it. While
// the pill shows the chevron stays off, and the pill sits inside the shelf's solid part, clear of the BETA pill.
// Swiped away (the session dropped), the chevron comes back: the page still has more below.
const pausedRow = () => page.evaluate(() => {
  const r = (el) => el && el.getBoundingClientRect();
  const pill = r(document.querySelector('[data-ui="resume-pill"]'));
  const beta = r(document.querySelector('button[aria-label="Report beta feedback"]'));
  const shelfEl = document.querySelector('[data-ui="nav-shelf"]');
  const shelf = r(shelfEl), fade = Number(shelfEl?.dataset.fade) || 0;
  const sc = document.querySelector('.no-scrollbar');
  return {
    pill: pill && { left: pill.left, right: pill.right, top: pill.top, bottom: pill.bottom },
    pillOnShelf: !!pill && !!shelf && pill.top >= shelf.top + fade - 1 && pill.bottom <= shelf.bottom + 1,
    apart: !pill || !beta || beta.right + 4 <= pill.left,
    chevron: !!document.querySelector('[data-ui="scroll-chevron"]'),
    more: !!sc && sc.scrollHeight - sc.clientHeight > 200,
  };
});
await check('owner fixes: a paused session\'s RESUME pill sits on the shelf, with no scroll chevron under it', async () => {
  try {
    await resizeTo(360, 780);
    await home();
    await page.evaluate(() => sessionStorage.setItem('__smoke_seed', JSON.stringify([{ screen: 'cc_active', disc: 'Boxing', cfg: {}, reason: 'nav', timestamp: Date.now() }])));
    await page.goto(BASE, { waitUntil: 'networkidle' }); await S(2000); await page.mouse.click(180, 120); await S(1800);
    await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
    await btn(/^PROGRESS$/).click({ timeout: 4000 }); await S(1200);
    await btn(/^TROPHIES$/).click({ timeout: 4000 }); await S(1500);
    const g = await pausedRow();
    if (!g.pill) throw new Error('no RESUME pill on Progress with a session paused');
    if (!g.more) throw new Error('TROPHIES does not scroll at 360x780 (the check needs a page with more below)');
    if (g.chevron) throw new Error('the scroll chevron shows while the RESUME pill is on the row');
    if (!g.pillOnShelf) throw new Error(`the RESUME pill is not inside the shelf's solid part (${Math.round(g.pill.top)}..${Math.round(g.pill.bottom)})`);
    if (!g.apart) throw new Error('the RESUME pill runs into the BETA pill');
    // Swipe the pill away: the paused session goes, and with it the reason to keep the chevron off.
    const y = (g.pill.top + g.pill.bottom) / 2, x = (g.pill.left + g.pill.right) / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    for (let i = 1; i <= 8; i++) { await page.mouse.move(x - i * 25, y); await S(16); }
    await page.mouse.up(); await S(1200);
    const after = await pausedRow();
    if (after.pill) throw new Error('the RESUME pill did not swipe away');
    if (!after.chevron) throw new Error('the scroll chevron did not come back once the paused session was dropped');
  } finally { await resizeTo(390, 844); }
}, /TROPHIES/);
// A page of the app in a fresh browser context (own storage, own user agent), for the storage notices.
const inContext = async (name, ctxOpts, initScript, run) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...ctxOpts });
  if (initScript) await c.addInitScript(initScript);
  const p = await c.newPage();
  p.on('pageerror', (e) => failures.push(name + ': uncaught ' + String(e.message).slice(0, 200)));
  try { await p.goto(BASE, { waitUntil: 'networkidle' }); await p.waitForTimeout(2000); await p.waitForTimeout(1800); return await run(p); } finally { await c.close(); }
};
const noticeKind = (p) => p.locator('[data-testid="storage-notice"]').first().getAttribute('data-kind', { timeout: 3000 }).catch(() => null);
await check('storage notice: Instagram in-app browser', async () => {
  const kind = await inContext('storage notice: Instagram in-app browser', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.12.108' }, null, noticeKind);
  if (kind !== 'inapp') throw new Error('expected an in-app browser notice, got ' + kind);
});
await check('storage notice: storage that refuses writes', async () => {
  const kind = await inContext('storage notice: storage that refuses writes', {}, () => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; }, noticeKind);
  if (kind !== 'cannot-save') throw new Error('expected a cannot-save notice, got ' + kind);
});
await check('storage notice: saved progress that was wiped', async () => {
  const kind = await inContext('storage notice: saved progress that was wiped', {}, () => { document.cookie = 'tm_seen=1; path=/; max-age=3600'; }, noticeKind);
  if (kind !== 'wiped') throw new Error('expected a wiped notice, got ' + kind);
});
await check('storage notice: a normal phone sees none', async () => {
  const kind = await inContext('storage notice: a normal phone sees none', {}, null, noticeKind);
  if (kind !== null) throw new Error('unexpected notice ' + kind);
});
// The hub's Arcade tile by its guide anchor: a live concept drop's card also says ARCADE.
await check('arcade', async () => { await home(); await page.locator('[data-guide="home-arcade"]').first().click({ timeout: 5000 }); await S(3000); }, /TRAINING ARCADE/);
// The START badge lives inside a scroll-snapping carousel card; a real-mouse
// click can time out on actionability, and this test is about mounting, so
// the element is clicked directly.
// A live concept drop's gauntlet can sit first in the carousel, locked until
// its first week is done — page past it to a saga that can START.
await check('arcade saga', async () => {
  let hit = false;
  for (let i = 0; i < 8 && !hit; i++) {
    hit = await page.evaluate(() => { const b = [...document.querySelectorAll('button,[role="button"]')].find((x) => /\bSTART\b[\s\S]*CLEARED/.test(x.innerText)); if (b) b.click(); return !!b; });
    if (!hit) { await page.locator('button[aria-label="Next saga"]').click({ force: true, timeout: 3000 }); await S(900); }
  }
  if (!hit) throw new Error('no START badge on the carousel'); await S(2500);
}, /STAGE|CLIMB/i);
// The tap effects (switch tapFx, shared/TapFx), on for everyone: a Fit
// row glows, holds and opens its screen once at 500 ms, a second tap ignored;
// Back during the glow cancels it; a concept card glows, pixelates, flashes and
// opens; reduced motion opens after about 150 ms with no mosaic. The phases are
// read off the overlay's data-tapfx as they change.
const fxOn = async () => {
  await preview(); // the concept cards show only in the owner preview; the effect itself is on for everyone
  await page.evaluate(() => { localStorage.removeItem('tm_tapfx_off'); });
  await page.reload({ waitUntil: 'networkidle' }); await S(2000); await S(1500);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await tapSide(page, 'FIT MODE'); await S(1200);
  await page.evaluate(() => {
    window.__fx = { phases: [], overlays: 0 };
    new MutationObserver((ms) => {
      for (const m of ms) {
        for (const n of m.addedNodes || []) if (n.nodeType === 1 && n.hasAttribute('data-tapfx-overlay')) window.__fx.overlays += 1;
        if (m.type === 'attributes' && m.target.hasAttribute('data-tapfx-overlay')) { const ph = m.target.getAttribute('data-tapfx'); if (ph && window.__fx.phases.at(-1) !== ph) window.__fx.phases.push(ph); }
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tapfx'] });
  });
};
const fxSeen = () => page.evaluate(() => window.__fx);
await check('tap effect: a Fit row glows, holds and lands once', async () => {
  await fxOn();
  const row = page.locator('[data-guide="fit-cardio"]');
  await row.click({ timeout: 4000 }); await row.click({ timeout: 1000 }).catch(() => {}); // the second tap lands mid-effect
  await S(120);
  if (!(await page.locator('[data-guide="fit-cardio"][data-tapfx]').count())) throw new Error('the Cardio row shows no data-tapfx phase');
  if (await page.locator('[data-guide="cm-method"]').count()) throw new Error('Cardio opened before ARRIVE');
  await S(1300);
  const fx = await fxSeen();
  if (fx.phases.join() !== 'glow,hold') throw new Error(`phases ${fx.phases.join()} (want glow,hold)`);
  if (fx.overlays !== 1) throw new Error(`${fx.overlays} effects started for two taps (want 1)`);
  if (await page.locator('[data-tapfx-overlay]').count()) throw new Error('the overlay was left on the page');
  if (!(await page.locator('[data-guide="cm-method"]').count())) throw new Error('the Cardio row did not open Cardio');
});
await check('tap effect: Back during the glow cancels it', async () => {
  await fxOn();
  await page.locator('[data-guide="fit-programs"]').click({ timeout: 4000 }); await S(120);
  await page.locator('button[aria-label="Back"]').first().click({ timeout: 2000 }); await S(1200);
  if (!(await page.locator('[data-guide="home-modes"]').count())) throw new Error('Back did not return Home, or the row opened its screen anyway');
  if (await page.locator('[data-tapfx-overlay]').count()) throw new Error('the overlay was left on the page');
});
await check('tap effect: a concept card glows, pixelates, flashes and opens', async () => {
  await fxOn();
  await page.locator('[data-guide="fit-concept"]').click({ timeout: 4000 }); await S(450);
  if (!(await page.locator('[data-tapfx-overlay="arcade"] canvas').count())) throw new Error('no pixel canvas at 450 ms');
  await S(1200);
  const fx = await fxSeen();
  if (fx.phases.join() !== 'glow,pixelate,flash') throw new Error(`phases ${fx.phases.join()} (want glow,pixelate,flash)`);
  if (await page.locator('[data-tapfx-overlay]').count()) throw new Error('the overlay was left on the page');
  if (await page.locator('[data-guide="fit-concept"]').count()) throw new Error('still on the Fit hub');
}, /WEEK \d OF \d/);
await check('tap effect: reduced motion opens after about 150 ms, no mosaic', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await fxOn();
    await page.locator('[data-guide="fit-concept"]').click({ timeout: 4000 }); await S(40);
    if (await page.locator('[data-tapfx-overlay] canvas').count()) throw new Error('a pixel canvas under reduced motion');
    await S(600);
    const fx = await fxSeen();
    if (fx.phases.join() !== 'hold') throw new Error(`phases ${fx.phases.join()} (want hold)`);
    if (await page.locator('[data-guide="fit-concept"]').count()) throw new Error('did not open within 640 ms');
  } finally { await page.emulateMedia({ reducedMotion: null }); }
}, /WEEK \d OF \d/);
// Concept drops are hidden from users until their window, so these run with
// the owner's preview flag on.
await check('concept drop pop-up + page', async () => { await preview(); await btn(/START THE REGIME/).click({ timeout: 5000 }); await S(1500); }, /WEEK 1 OF 4/);
await check('concept fit day start', async () => { await btn(/^▶ START /).click({ timeout: 4000 }); await S(2500); }, /NECK CURLS|SQUAT JUMP/i);
await check('concept fight day start', async () => { await preview(); await page.locator('button[aria-label="Close"]').first().click({ timeout: 3000 }).catch(() => {}); await tapSide(page, 'FIGHT MODE'); await S(1200); await page.locator('button', { hasText: 'CONCEPT PROGRAM' }).first().click({ timeout: 4000 }); await S(1500); await btn(/START DAY 1/).click({ timeout: 4000 }); await S(4000); }, /ROUND|WARM/i);
await check("coach's tapes shelf (owner-only)", async () => { await preview(); await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 3000 }).catch(() => {}); await tapSide(page, 'FIT MODE'); await S(1200); await page.locator('[data-guide="fit-tapes"]').click({ timeout: 4000 }); await S(1500); }, /COACH'S TAPES/);
// The gauntlet the carousel opens on is the LIVE drop's, and drops change every two months (data/concepts CONCEPT_SCHEDULE): seed them
// all as 16 workouts done, so the test does not break the day a window ends (Shoto ended 2026-11-30 and this check went red on Dec 1).
await check('concept gauntlet stage start', async () => { await preview(); await page.evaluate(() => { const done = { fitDone: 16, popupSeen: true }; localStorage.setItem('tm_concepts_v1', JSON.stringify(Object.fromEntries(['shoto', 'ultra-ego', 'flow-state', 'one-hundred', 'warrior-queen', 'night-vigilante'].map((id) => [id, done])))); }); await page.reload({ waitUntil: 'networkidle' }); await S(2000); await S(1500); await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {}); await page.locator('[data-guide="home-arcade"]').first().click({ force: true, timeout: 5000 }); await S(2500); await page.evaluate(() => { const s = [...document.querySelectorAll('.saga-slide')].find((x) => x.style.opacity === '1'); s && s.click(); }); await S(2500); await page.locator('button').filter({ hasText: /GOT IT|LET'S GO|CLOSE/ }).first().click({ force: true, timeout: 1500 }).catch(() => {}); await S(600); await page.locator('.ladder-node').last().click({ force: true, timeout: 4000 }); await S(800); await page.locator('button').filter({ hasText: 'BOTH' }).last().click({ force: true, timeout: 3000 }); await page.locator('button').filter({ hasText: 'ENTER STAGE' }).first().click({ force: true, timeout: 4000 }); await S(4000); }, /ROUND|WARM/i);
await check('progress', async () => { await home(); await btn(/^PROGRESS$/).click({ timeout: 4000 }); await S(1500); }, /PROGRESS|XP/i);
await check('profile', async () => { await home(); await btn(/^PROFILE$/).click({ timeout: 4000 }); await S(1500); }, /PROFILE/);

// ── Profile › the avatar opens the Level page ───────────────────────────────
// (the seeded athletes and helpers are defined above, with the Combo Coach checks)
await check('level page: the AVATAR button opens it (level 3)', async () => {
  await profileFor(L3);
  await mustSee(/LVL 3 · COMBAT ROOKIE/, 'overview');
  // The overview is still one screen: nothing in the avatar card pushed it past the fold.
  const over = await page.evaluate(() => { let e = document.querySelector('[data-guide="pr-avatar"]'); while (e && !/(auto|scroll)/.test(getComputedStyle(e).overflowY)) e = e.parentElement; return e ? e.scrollHeight - e.clientHeight : 999; });
  if (over > 1) throw new Error(`the Profile overview scrolls by ${over}px`);
  await openLevel();
  await mustSee(/YOUR LEVEL/, 'level page');
  await mustSee(/LEVEL 3\b/, 'level page'); await mustSee(/Rookie/i, 'level page');
  await mustSee(/240 XP to LEVEL 4/, 'xp bar');
  await mustSee(/Level 3 is the last step of Rookie: XP 1,000 to 1,499\./, 'what level 3 means');
  await mustSee(/SESSIONS\s*\n\s*11/, 'sessions tile');
  await levelTab('DONE');
  await mustSee(/You have finished 11 sessions: 8 in Fit Mode and 3 in Fight Mode\./, 'the recap matches the seed');
  await mustSee(/SESSIONS\s*\n\s*11/, 'sessions fact'); await mustSee(/TOTAL XP\s*\n\s*1,260/, 'xp fact');
  await levelTab('NEXT UNLOCK');
  await mustSee(/THE LADDER/, 'ladder'); await mustSee(/NOVICE/, 'ladder'); await mustSee(/CHAMPION/, 'ladder');
  const states = await page.evaluate(() => [...document.querySelectorAll('[data-tier]')].map((n) => n.getAttribute('data-state')).join());
  if (states !== 'current,ahead,ahead,ahead,ahead') throw new Error(`ladder states ${states}`);
  await mustSee(/NEXT/, 'next'); await mustSee(/Level 4 is your first step into Novice\./, 'next tier');
  await mustNotSee(/secret|Peak Physique|Fight Ascendant|Final Form/i, 'no secret tier for a Rookie');
  await backToOverview();
}, /LVL 3/);
await check('level page: the portrait and the level line open the same page', async () => {
  await profileFor(L3);
  await page.locator('button[aria-label="View your level"]').click({ timeout: 4000 }); await S(1200);
  await mustSee(/YOUR LEVEL/, 'portrait tap'); await mustSee(/Level 3 is the last step of Rookie/, 'portrait tap');
  await backToOverview();
  // The level line is named by its own text, so a screen reader and voice control hear what is on screen.
  await btn(/^LVL 3 · COMBAT ROOKIE$/).click({ timeout: 4000 }); await S(1200);
  await mustSee(/YOUR LEVEL/, 'level line tap'); await mustSee(/LEVEL 3\b/, 'level line tap');
}, /YOUR LEVEL/);
await check('level page: CHANGE AVATAR opens the editor, and the stats tile still does too', async () => {
  await profileFor(L3);
  await openLevel();
  await btn(/CHANGE AVATAR/).click({ timeout: 4000 }); await S(1000);
  await mustSee(/EDIT PROFILE/, 'CHANGE AVATAR');
  // Back from the editor returns to where it was opened: the Level page.
  await page.locator('button[aria-label="Back"]').first().click({ timeout: 4000 }); await S(900);
  await mustSee(/YOUR LEVEL/, 'back from the editor lands on the Level page');
  await backToOverview();
  // Opened from the stats tile, Back goes to the overview, and stays so after a Level trip.
  await btn(/^AVATAR\s+MALE/).click({ timeout: 4000 }); await S(1000);
  await mustSee(/EDIT PROFILE/, 'the stats tile');
  await page.locator('button[aria-label="Back"]').first().click({ timeout: 4000 }); await S(900);
  await mustSee(/YOUR STATS/, 'back from the editor (stats tile)'); await mustNotSee(/YOUR LEVEL/, 'back from the editor (stats tile)');
  await btn(/^AVATAR\s+MALE/).click({ timeout: 4000 }); await S(1000);
}, /EDIT PROFILE/);

await check('level page: tap areas, focus and structure', async () => {
  await profileFor(L3);
  // The three controls that open the page are each about a finger tall, and the card did not grow.
  const sizes = await page.evaluate(() => {
    const r = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
    const lvl = [...document.querySelectorAll('button')].find((b) => /^LVL 3/.test(b.textContent.trim()));
    return { portrait: r(document.querySelector('button[aria-label="View your level"]')), avatar: r(document.querySelector('button[aria-label="Avatar and level"]')), line: lvl ? r(lvl) : null };
  });
  for (const [k, [w, h]] of Object.entries({ ...sizes, line: sizes.line || [0, 0] })) if (h < 36 || w < 36) throw new Error(`${k} tap area is ${w}x${h}`);
  await openLevel();
  const focus1 = await page.evaluate(() => document.activeElement && document.activeElement.tagName);
  if (focus1 !== 'H1') throw new Error(`focus lands on ${focus1}, not the page heading`);
  const shape = await page.evaluate(() => ({
    h1: document.querySelectorAll('h1').length, h2: [...document.querySelectorAll('h2')].map((h) => h.textContent),
    items: [...document.querySelectorAll('ol li[data-tier]')].map((li) => li.textContent.match(/^[^.]*\./)?.[0] || ''),
    named: [...document.querySelectorAll('[data-screen="level"] section')].filter((x) => !x.getAttribute('aria-labelledby') && !x.getAttribute('aria-label')).length,
  }));
  if (shape.h1 !== 1) throw new Error(`${shape.h1} h1 on the Level page`);
  if (shape.h2.join('|') !== "AT YOUR LEVEL|WHAT LEVEL 3 MEANS|NEXT UNLOCK|NEXT|THE LADDER|WHAT YOU'VE DONE") throw new Error(`h2s: ${shape.h2.join('|')}`);
  if (shape.named) throw new Error(`${shape.named} unnamed sections`);
  const cut = await page.evaluate(() => [...document.querySelectorAll('[data-screen="level"] [aria-hidden="true"]')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  if (cut.length) throw new Error(`cut off on the Level page: ${cut.join(', ')}`);
  if (shape.items.length !== 5 || shape.items[0] !== 'Rookie, levels 1 to 3, you are here at level 3.' || shape.items[1] !== 'Novice, levels 4 to 6, still ahead.') throw new Error(`ladder says: ${shape.items.join(' / ')}`);
  // Every tile, tab and button on the page is a finger tall, and a tile opens the tab behind its number.
  const lowTaps = await page.evaluate(() => [...document.querySelectorAll('[data-screen="level"] button')].filter((b) => !b.classList.contains('tm-cue')).map((b) => ({ t: b.textContent.trim().slice(0, 24), h: Math.round(b.getBoundingClientRect().height) })).filter((x) => x.h < 44));
  if (lowTaps.length) throw new Error(`taps under 44px: ${JSON.stringify(lowTaps)}`);
  await page.locator('[data-tile="ladder"]').click({ timeout: 4000 }); await S(500);
  const opened = await page.evaluate(() => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent);
  if (opened !== 'NEXT UNLOCK') throw new Error(`THE LADDER tile opened ${opened}`);
  await mustSee(/Novice, levels 4 to 6|NOVICE/, 'ladder after the tile');
  await page.locator('button[aria-label="Back"]').first().click({ timeout: 4000 }); await S(900);
  const focus2 = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('aria-label'));
  if (focus2 !== 'View your level') throw new Error(`after Back focus is on ${focus2}`);
}, /YOUR STATS/);

await check('level page: level 10 athlete (Max, 57 sessions)', async () => {
  await profileFor(L10);
  await openLevel();
  await mustSee(/LEVEL 10\b/, 'level 10'); await mustSee(/COMBAT MAX/, 'level 10');
  await mustSee(/40 XP to LEVEL 11/, 'level 10 xp bar');
  await mustSee(/Level 10 is the first step of Max: XP 4,500 to 4,999\./, 'what level 10 means');
  await levelTab('DONE');
  await mustSee(/You have finished 57 sessions: 34 in Fit Mode and 23 in Fight Mode\./, 'level 10 recap');
  await mustSee(/DAY STREAK\s*\n\s*2/, 'streak'); await mustSee(/MOST SESSIONS\s*\n\s*Fit Mode/, 'most sessions');
  await levelTab('NEXT UNLOCK');
  await mustSee(/Champion starts at Level 13, 3 levels away\./, 'next tier');
  const states = await page.evaluate(() => [...document.querySelectorAll('[data-tier]')].map((n) => n.getAttribute('data-state')).join());
  if (states !== 'passed,passed,passed,current,ahead') throw new Error(`ladder states ${states}`);
  await backToOverview();
}, /LVL 10/);
await check('level page: a brand-new athlete sees no fake numbers', async () => {
  await profileFor({ xp: 0, sessions: [] });
  await openLevel();
  await mustSee(/LEVEL 1\b/, 'level 1'); await mustSee(/Rookie/i, 'level 1');
  await levelTab('DONE');
  await mustSee(/You have not trained yet\. Your first session is the first step\./, 'empty recap');
  await mustNotSee(/TOTAL XP|DAY STREAK|MOST SESSIONS|You have finished|building the habit/, 'empty recap shows no numbers or claims');
  await mustSee(/500 XP to LEVEL 2/, 'level 1 xp bar');
  await backToOverview();
}, /LVL 1/);

// Review fixes: one rank everywhere, award rows are not sessions, the portrait is whole.
const toProgress = async () => { await btn(/^PROGRESS$/).click({ timeout: 4000 }); await S(1500); };
for (const [xp, lv, label] of [[1260, 3, 'COMBAT ROOKIE'], [1520, 4, 'COMBAT NOVICE'], [4300, 9, 'COMBAT WARRIOR']]) {
  await check(`progress tab ranks like the level page (level ${lv} is ${label})`, async () => {
    await profileFor(seedStats([['Fit Mode', 5, 90]], xp));
    await mustSee(new RegExp(`LVL ${lv} · ${label}`), 'profile');
    await openLevel(); await mustSee(new RegExp(`LEVEL ${lv}\\b`), 'level page'); await mustSee(new RegExp(label), 'level page');
    await backToOverview();
    await toProgress();
    await mustSee(new RegExp(`${label} · LV ${lv}`), 'progress rank');
  }, new RegExp(`${label} · LV ${lv}`));
}
await check('level page: award rows are not sessions (Profile and the Level page count the same)', async () => {
  const st = seedStats([['Fit Mode', 5, 95], ['Mission of the Day', 3, 25], ['Hybrid Training Bonus', 1, 40], ['Start Here', 2, 20]], 1260);
  await profileFor(st);
  await mustSee(/(^|\n)5\s*\nSESSIONS/, 'profile counter shows 5');
  await openLevel();
  await levelTab('DONE');
  await mustSee(/You have finished 5 sessions, all in Fit Mode\./, 'level page recap');
  await mustSee(/SESSIONS\s*\n\s*5\b/, 'level page sessions fact'); await mustSee(/TOTAL XP\s*\n\s*1,260/, 'xp still counts the awards');
}, /YOUR LEVEL/);
await check('level page: a secret-tier portrait is shown whole, not cropped', async () => {
  await profileFor(seedStats([['Fit Mode', 30, 300], ['Fight Focus', 10, 200]], 13000));
  await mustSee(/Peak Physique/i, 'secret tier on profile');
  await openLevel();
  await mustSee(/PEAK PHYSIQUE/, 'level page');
  await mustSee(/passed Champion|XP leans toward Fit Mode/, 'secret meaning');
  await levelTab('NEXT UNLOCK'); await mustSee(/Secret tier · LVL 25\+/, 'secret row');
  await page.waitForFunction(() => { const i = document.querySelector('[data-screen="level"] img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 5000 });
  const m = await page.evaluate(() => { const i = document.querySelector('[data-screen="level"] img'); const b = i.getBoundingClientRect(); const c = i.parentElement.getBoundingClientRect(); return { shown: b.width / b.height, art: i.naturalWidth / i.naturalHeight, h: b.height, boxH: c.height }; });
  if (Math.abs(m.shown - m.art) / m.art > 0.02) throw new Error(`portrait drawn ${m.shown.toFixed(3)} but the art is ${m.art.toFixed(3)}`);
  if (m.h > m.boxH + 1) throw new Error(`portrait ${m.h}px in a ${m.boxH}px box`);
}, /PEAK PHYSIQUE/);

await browser.close();
server.close();
if (failures.length) { console.log(`\nsmoke-web: ${failures.length} failure(s)`); failures.forEach((f) => console.log('FAIL ' + f)); process.exit(1); }
console.log(`\nsmoke-web: every screen mounted and ran — no crash screen, no uncaught errors`);
