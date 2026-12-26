#!/usr/bin/env node
// audit-no-scroll: the primary screens fit one phone screen (owner's rule,
// 2026-12-09). Serves dist/, reaches each screen through the app's own taps
// (a fresh phone each time), and measures at each viewport: the page's
// scrollHeight against innerHeight, and every inner box that scrolls
// (overflow-y auto or scroll) with more content than room. A screen that may
// scroll (Profile, History, Settings, long lists, guides) is not listed here.
//
//   npm run -s build:web
//   node scripts/audit-no-scroll.mjs [--dist dist] [--only <regex>] [--sizes 394x716,360x640]
//        [--paused] [--classic] [--shots <dir>] [--scale 2] [--json <out>]
// --paused  puts a paused session in place first, so the resume pill shows.
// The screens are the simplified app's (switch simplify, on for everyone since
// 2026-12-13), with every first-visit tip already seen. --classic audits the
// screens from before it instead (the test hook tm_classic_ui=1).
// A screen it cannot reach is reported UNREACHED and fails the run too.
// Exit 1 when a screen scrolls by more than 2 px at any size.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : d; };
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(opt('dist', path.join(REPO, 'dist')));
const ONLY = opt('only', null) ? new RegExp(opt('only')) : null;
const SIZES = opt('sizes', '394x716,360x640,360x740,390x844,430x932').split(',').map((s) => s.split('x').map(Number));
const PAUSED = argv.includes('--paused');
// --storage 'k=v;k2=v2': extra keys seeded before the app loads (tm_owner_preview=1, a look's key).
const STORAGE = Object.fromEntries(String(opt('storage', '')).split(';').map((kv) => kv.split('=')).filter(([k]) => k && k.trim()).map(([k, ...v]) => [k.trim(), v.join('=')]));
const CLASSIC = argv.includes('--classic');
const SHOTS = opt('shots', null);
const JSON_OUT = opt('json', null);
const PAR = Math.max(1, Number(opt('parallel', 3)) || 3);
const SCALE = Math.max(1, Number(opt('scale', 1)) || 1); // --scale 2: shots for the owner at device scale 2
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error(`${DIST}/index.html missing: run npm run -s build:web first`); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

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
const exe = process.env.CHROME_PATH || ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
// CI has Chrome installed as a channel (the smoke test launches it the same way); a sandbox passes CHROME_PATH or has /opt/pw-browsers.
const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(exe ? { executablePath: exe } : { channel: 'chrome' }) });

function seed({ extra }) {
  if (localStorage.getItem('__audit_seeded')) return;
  localStorage.clear();
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('trainingModeTourComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name: 'AUDIT', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'high', callStyle: 'names', discipline: 'Boxing', weightUnit: 'LBS', heightUnit: 'FT/IN' }));
  localStorage.setItem('tm_arcade_intro_seen', '{}');
  localStorage.setItem('tm_camp_parq', JSON.stringify({ done: true, anyYes: false, ts: Date.now() }));
  localStorage.setItem('tm_practice_invite_v1', JSON.stringify({ introShownAt: new Date().toISOString() }));
  localStorage.setItem('tm_tapfx_off', '1');
  localStorage.setItem('tm_first_tips_v1', JSON.stringify(['home', 'fit_hub', 'fight_hub', 'arcade', 'progress', 'profile', 'qm_setup', 'fit_setup', 'programs', 'cardio_mode', 'rounds', 'cc_setup', 'training_camp', 'practice']));
  for (const [k, v] of Object.entries(extra || {})) localStorage.setItem(k, v);
  localStorage.setItem('__audit_seeded', '1');
}

// ── how to reach each screen ────────────────────────────────────────────────
const btn = (a, re) => a.page.getByRole('button', { name: re }).first();
const jsBtn = async (a, re) => { await a.page.evaluate((src) => { const r = new RegExp(src, 'i'); const b = [...document.querySelectorAll('button,[role=button]')].find((x) => r.test(`${x.getAttribute('aria-label') || ''} ${x.innerText.replace(/\s+/g, ' ')}`)); if (!b) throw new Error(`no button ${src}`); b.click(); }, re.source || re); await a.wait(1200); };
const tap = async (a, loc) => { await loc.click({ timeout: 5000 }); await a.wait(1200); };
const fight = async (a) => { await a.page.locator('button[aria-label="FIGHT MODE"]').first().evaluate((el) => el.click()); await a.wait(1800); };
const fit = async (a) => { await a.page.locator('button[aria-label="FIT MODE"]').first().evaluate((el) => el.click()); await a.wait(1800); };
const run = (a, ms) => a.page.clock.runFor(ms);
// Level 1's card: the classic map's BASICS row, or (switch path) the path's Level 1 node.
const campLevel1 = async (a) => { const node = a.page.locator('[aria-label^="Level 1,"]').first(); await tap(a, (await node.count()) ? node : btn(a, /BASICS/)); };
const campStart = async (a) => {
  await fight(a); await tap(a, a.page.locator('.fb.camp, [data-guide="fh-camp"]').first()); await campLevel1(a); await tap(a, btn(a, /START SESSION/));
  for (const q of ['SLEEP', 'ENERGY', 'SORENESS', 'STRESS', 'MOOD']) await a.page.getByRole('button', { name: `${q} 4`, exact: true }).click().catch(() => {});
  await a.page.getByRole('button', { name: 'NO', exact: true }).click().catch(() => {});
  await tap(a, btn(a, /CHECK IN/)); await tap(a, btn(a, /CONTINUE/));
};
const arcadeStage = async (a) => {
  await tap(a, btn(a, /Training Arcade/)); await a.wait(1200);
  await a.page.getByRole('button', { name: /^Go to Gravity/i }).first().evaluate((el) => el.click()); await a.wait(1500);
  await tap(a, a.page.locator('.saga-slide[style*="scale(1)"]')); await a.wait(1000);
  await tap(a, btn(a, /START THE CLIMB/)); await tap(a, btn(a, /ENTER STAGE/));
};
const skipWarm = async (a) => { await btn(a, /SKIP/).click({ timeout: 4000 }).catch(() => {}); await a.wait(1500); };

// Screens whose page must not scroll but which hold a list that scrolls inside
// by design (the Workout Builder's exercise list): only the page is held to it.
// Training Camp's map is a path of 12 levels (switch path, on for everyone since 2026-12-13): the
// road scrolls inside a locked page, opening on the current level, as Arcade sagas do.
// Combat Conditioning's WORKOUTS capsule: the drill list scrolls inside it under a fixed header.
// practice_ladder_owner: the Ladder's list scrolls inside its own box when the group headings alone do not fit (360x640),
// with the MORE / UP pills (PracticeMode.jsx). The ladder everyone sees does the same by the same +70 px there: the owner
// preview adds nothing to its height (the LEARN | SHADOWBOX switch row is already shown to everyone).
const INNER_OK = new Set(['practice_tabs_muay_thai', 'builder_workout', 'camp_map', 'camp_muay_thai', 'camp_kickboxing', 'camp_mma', 'cc_workouts', 'cc_prison_workouts', 'practice_ladder_owner']);

const CLASSIC_SCREENS = {
  home: async () => {},
  fit_hub: fit,
  fight_hub: fight,
  just_train_setup: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'JUST TRAIN' })); },
  fight_focus_setup: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'FIGHT FOCUS' })); },
  combo_coach_setup: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'COMBO COACH' })); },
  camp_map: async (a) => { await fight(a); await tap(a, a.page.locator('.fb.camp')); },
  camp_level_card: async (a) => { await fight(a); await tap(a, a.page.locator('.fb.camp')); await tap(a, btn(a, /BASICS/)); },
  camp_readiness: async (a) => { await fight(a); await tap(a, a.page.locator('.fb.camp')); await tap(a, btn(a, /BASICS/)); await tap(a, btn(a, /START SESSION/)); },
  cc_setup: async (a) => { await fight(a); await tap(a, a.page.locator('.ft.cond')); },
  qm_setup: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-quick"]')); },
  builder_setup: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-builder"]')); },
  builder_workout: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-builder"]')); await tap(a, btn(a, /GENERATE WORKOUT/)); await a.wait(1500); },
  cardio_setup: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-cardio"]')); await a.wait(600); },
  arcade_landing: async (a) => { await tap(a, btn(a, /Training Arcade/)); },
  arcade_series: async (a) => { await tap(a, btn(a, /Training Arcade/)); await a.page.getByRole('button', { name: /^Go to Gravity/i }).first().evaluate((el) => el.click()); await a.wait(1500); await tap(a, a.page.locator('.saga-slide[style*="scale(1)"]')); },
  arcade_stage_card: async (a) => { await arcadeStage(a); },
  // players
  just_train_player: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'JUST TRAIN' })); await tap(a, btn(a, /START TIMER|^START/)); await run(a, 8000); },
  fight_focus_player: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'FIGHT FOCUS' })); await tap(a, btn(a, /START SESSION/)); await skipWarm(a); await run(a, 8000); },
  combo_coach_player: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'COMBO COACH' })); await tap(a, btn(a, /START COMBOS/)); await skipWarm(a); await run(a, 8000); },
  cc_player: async (a) => { await fight(a); await tap(a, a.page.locator('.ft.cond')); await tap(a, a.page.getByText('GAS TANK').first()); await tap(a, btn(a, /START CIRCUIT|^START/)); await skipWarm(a); await run(a, 8000); },
  qm_player: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-quick"]')); await tap(a, btn(a, /^START$/)); await skipWarm(a); await run(a, 8000); },
  builder_player: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-builder"]')); await tap(a, btn(a, /GENERATE WORKOUT/)); await a.wait(1500); await tap(a, btn(a, /^START/)); await skipWarm(a); await tap(a, btn(a, /^START/)).catch(() => {}); await run(a, 5000); },
  cardio_run_player: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-cardio"]')); await a.page.getByRole('radiogroup', { name: 'Activity' }).getByRole('radio', { name: /^RUN/ }).click().catch(() => {}); await tap(a, btn(a, /START RUN|^START/)); await run(a, 8000); },
  camp_warmup: async (a) => { await campStart(a); await run(a, 3000); },
  camp_player: async (a) => { await campStart(a); await skipWarm(a); await run(a, 8000); },
  arcade_player: async (a) => { await arcadeStage(a); await tap(a, a.page.getByRole('button', { name: /^▶ START$/ })); await skipWarm(a); await run(a, 8000); },
  practice_drill: async (a) => { await tap(a, a.page.getByRole('button', { name: 'START', exact: true })); await a.page.locator('button[aria-label="Close"]').first().click({ timeout: 1500 }).catch(() => {}); await tap(a, btn(a, /DRILL IT/)); await run(a, 5000); },
  // Practice in the owner preview (Pad Work is held: only the owner sees it and the Practice order's hand-offs).
  // Shadowbox is a long clip list that scrolls by design, so it is not listed.
  practice_ladder_owner: async (a) => { await ownerOn(a); await practiceOwner(a); },
  practice_drill_end_owner: async (a) => { await ownerOn(a); await practiceOwner(a); await tap(a, btn(a, /DRILL IT/)); await run(a, 10 * 60 * 1000); await a.wait(1500); },
  practice_padwork_intro: async (a) => { await ownerOn(a); await practiceOwner(a); await padWork(a); },
  practice_padwork_round: async (a) => { await ownerOn(a); await practiceOwner(a); const f = await padWork(a); await f.locator('#touch').evaluate((el) => el.click()); await run(a, 8000); await a.wait(800); },
  practice_padwork_result: async (a) => { await ownerOn(a); await practiceOwner(a); const f = await padWork(a); await f.locator('#touch').evaluate((el) => el.click()); await run(a, 8000); await f.locator('#stop').evaluate((el) => el.click()); await run(a, 2000); await a.wait(800); },
  // The tabbed Practice Mode (owner, 2026-12-21): PRACTICE | PAD WORK binder tabs under the discipline tabs, on a kick discipline.
  practice_tabs_muay_thai: async (a) => { await ownerOn(a); await practiceOwner(a); await tap(a, discTab(a, 'MUAY THAI')); },
  practice_padwork_tab_kickboxing: async (a) => { await ownerOn(a); await practiceOwner(a); await tap(a, discTab(a, 'KICKBOXING')); await padWork(a); },
  // end screens: the session played out on the page's clock
  just_train_end: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'JUST TRAIN' })); await tap(a, btn(a, /START TIMER|^START/)); await run(a, 60 * 60 * 1000); await a.wait(2500); },
  fight_focus_end: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'FIGHT FOCUS' })); await tap(a, btn(a, /START SESSION/)); await skipWarm(a); await run(a, 60 * 60 * 1000); await a.wait(2500); },
  combo_coach_end: async (a) => { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'COMBO COACH' })); await tap(a, btn(a, /START COMBOS/)); await skipWarm(a); await run(a, 60 * 60 * 1000); await a.wait(2500); },
  cc_end: async (a) => { await fight(a); await tap(a, a.page.locator('.ft.cond')); await tap(a, a.page.getByText('GAS TANK').first()); await tap(a, btn(a, /START CIRCUIT|^START/)); await skipWarm(a); await run(a, 90 * 60 * 1000); await a.wait(2500); },
  qm_end: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-quick"]')); await tap(a, btn(a, /^START$/)); await skipWarm(a); await run(a, 90 * 60 * 1000); await a.wait(2500); },
};

// The simplified app's screens (what every user gets). FIGHT ROUNDS is Just Train, Fight Focus and
// Combo Coach as one setup: COACH OFF, COACH ON with "Calls the combos", and with "Sets a focus each round".
const rounds = async (a, kind, level = null) => {
  await fight(a); await tap(a, a.page.locator('[data-guide="fh-top"] button', { hasText: /^START$/ }).first());
  const radio = (g, re) => a.page.getByRole('radiogroup', { name: g }).getByRole('radio', { name: re });
  if (kind === 'off') { await radio('Coach', /^COACH OFF$/).click({ timeout: 5000 }); await a.wait(400); return; }
  await radio('Coach', /^COACH ON$/).click({ timeout: 5000 }); await a.wait(400);
  await radio('What the coach does', kind === 'focus' ? /^Sets a focus each round$/ : /^Calls the combos$/).click({ timeout: 5000 }); await a.wait(400);
  if (level) { await radio('Difficulty', new RegExp(`^${level}`)).click({ timeout: 5000 }); await a.wait(400); }
};
// Owner preview on, then the app again from Home (the screens read it as they open).
const ownerOn = async (a) => {
  await a.page.evaluate(() => localStorage.setItem('tm_owner_preview', '1'));
  await a.page.reload({ waitUntil: 'networkidle' }); await a.wait(1800);
  await a.page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
  await a.wait(300);
};
const practiceOwner = async (a) => { await fight(a); await tap(a, a.page.locator('[data-guide="fh-practice"]')); await a.page.locator('button[aria-label="Close"]').first().click({ timeout: 1500 }).catch(() => {}); };
const discTab = (a, name) => a.page.getByRole('tab', { name, exact: true }).first();
// PAD WORK from the Ladder: its page loads in a frame (the page's clock runs on the audit's fake clock too).
const padWork = async (a) => {
  await tap(a, a.page.locator('[data-testid="pad-work-entry"]'));
  const f = a.page.frameLocator('[data-testid="pad-work-frame"]');
  for (let i = 0; i < 20 && !(await f.locator('#touch').isVisible().catch(() => false)); i++) { await run(a, 500); await a.wait(250); }
  return f;
};
const rushOpen = async (a) => { await a.page.getByText('RUSH MODE', { exact: true }).first().click({ timeout: 5000 }); await a.wait(700); };
const rushActivate = async (a) => { await a.page.getByRole('button', { name: /ACTIVATE/ }).first().click({ timeout: 5000 }); await a.wait(700); };
const rushBeat = async (a) => { await a.page.getByRole('button', { name: /PACE BEAT/ }).first().click({ timeout: 5000 }); await a.wait(400); };
const moreOpen = async (a) => { await a.page.locator('[data-guide="fr-more"]').first().click({ timeout: 5000 }); await a.wait(1100); };
const moreOpts = (a) => a.page.getByRole('group', { name: 'More options' });
const moreBeat = async (a) => { await moreOpts(a).getByRole('switch', { name: 'Pace beat' }).click({ timeout: 5000 }); await a.wait(400); };
const moreDone = async (a) => { await moreOpts(a).getByRole('button', { name: /DONE/ }).click({ timeout: 5000 }); await a.wait(700); };
const qm = async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-today"] button', { hasText: /^START$/ }).first()); };
const builder = async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-tabs-build"]')); await tap(a, btn(a, /^NEW WORKOUT$/)); };
const cc = async (a) => { await fight(a); await tap(a, a.page.locator('[data-guide="fh-conditioning"]')); };
// Re-pick GAS TANK until its pool deals a Prison routine (the bag drill leads the WORKOUTS row).
const prisonDeal = async (a) => {
  for (let i = 0; i < 25; i++) {
    await a.page.locator('.cc-preset', { hasText: 'GAS TANK' }).first().click({ timeout: 5000 }); await a.wait(400);
    if (/Round-Based Bag Work/.test(await a.page.locator('[data-testid="cc-workouts"]').innerText())) return;
  }
  throw new Error('no Prison deal in 25 picks');
};
const camp = async (a) => { await fight(a); await tap(a, a.page.locator('[data-guide="fh-camp"]')); };
const firstRun = async (a, picks) => {
  await a.page.evaluate(() => { localStorage.removeItem('trainingModeOnboardingComplete'); localStorage.removeItem('tm_user_profile'); });
  await a.page.reload({ waitUntil: 'networkidle' }); await a.wait(2500);
  for (const re of picks) { await a.page.getByRole('radio', { name: re }).first().click({ timeout: 5000 }); await a.wait(900); }
};
const SCREENS = !CLASSIC ? {
  home: async () => {},
  first_run_q1: async (a) => firstRun(a, []),
  first_run_q2: async (a) => firstRun(a, [/^Learn to Fight/]),
  first_run_q3: async (a) => firstRun(a, [/^Learn to Fight/, /^Muay Thai/]),
  fit_hub: fit,
  fit_night_shift: async (a) => { await ownerOn(a); await fit(a); await tap(a, a.page.locator('[data-testid="night-shift-entry"]')); await a.wait(1200); },
  fit_hub_build: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-tabs-build"]')); },
  fit_hub_programs: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-tabs-prog"]')); },
  fight_hub: fight,
  rounds_coach_off: async (a) => rounds(a, 'off'),
  rounds_combos: async (a) => rounds(a, 'combos'),
  // The discipline tabs on FIGHT ROUNDS (owner, 2026-12-18): Kickboxing picked.
  rounds_kickboxing: async (a) => { await rounds(a, 'combos'); await a.page.getByRole('tab', { name: 'KICKBOXING' }).click({ timeout: 5000 }); await a.wait(500); },
  rounds_focus: async (a) => rounds(a, 'focus'),
  // The owner's RUSH row (owner preview only for now: each turns tm_owner_preview on itself): the
  // Rush Mode row and its modal (PACE BEAT inside), at Hard so the beat says its pace.
  rounds_rush_off: async (a) => { await ownerOn(a); await rounds(a, 'combos'); },
  rounds_rush_on: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); await rushOpen(a); await rushActivate(a); },
  rounds_rush_beat: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); await rushOpen(a); await rushBeat(a); await rushActivate(a); },
  rounds_rush_modal: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); await rushOpen(a); },
  rounds_rush_modal_beat: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); await rushOpen(a); await rushBeat(a); },
  rounds_rush_timer_beat: async (a) => { await ownerOn(a); await rounds(a, 'off'); await rushOpen(a); await rushBeat(a); await rushActivate(a); },
  // The owner's MORE OPTIONS (owner preview only for now) in the CALLS line's place: the line with the
  // beat off and on, combos and focus, its modal (CALL STYLE, MODE, CADENCE, PACE BEAT) open, and the beat
  // on beside an active Rush row.
  rounds_more_modal: async (a) => { await rounds(a, 'combos', 'Hard'); await moreOpen(a); },
  rounds_beat_off: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); },
  rounds_beat_on: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); await moreOpen(a); await moreBeat(a); await moreDone(a); },
  rounds_beat_modal: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Hard'); await moreOpen(a); await moreBeat(a); },
  rounds_beat_focus_on: async (a) => { await ownerOn(a); await rounds(a, 'focus', 'Hard'); await moreOpen(a); await moreBeat(a); await moreDone(a); },
  rounds_beat_focus_modal: async (a) => { await ownerOn(a); await rounds(a, 'focus', 'Hard'); await moreOpen(a); await moreBeat(a); },
  rounds_beat_rush_on: async (a) => { await ownerOn(a); await rounds(a, 'combos', 'Advanced'); await moreOpen(a); await moreBeat(a); await moreDone(a); await rushOpen(a); await rushBeat(a); await rushActivate(a); },
  // Each level's EXAMPLE (the longest is Advanced's ten-strike combo): the bubble keeps two lines' room.
  rounds_combos_normal: async (a) => rounds(a, 'combos', 'Normal'),
  rounds_combos_hard: async (a) => rounds(a, 'combos', 'Hard'),
  rounds_combos_advanced: async (a) => rounds(a, 'combos', 'Advanced'),
  rounds_focus_easy: async (a) => rounds(a, 'focus', 'Easy'),
  rounds_focus_hard: async (a) => rounds(a, 'focus', 'Hard'),
  camp_map: camp,
  // The discipline tabs on the camp map (owner, 2026-12-18): Muay Thai picked.
  camp_muay_thai: async (a) => { await camp(a); await a.page.getByRole('tab', { name: 'MUAY THAI' }).click({ timeout: 5000 }); await a.wait(500); },
  // Each discipline has its own camp level (2026-12-18); seed tm_camp_v2 with --storage to see them differ.
  camp_kickboxing: async (a) => { await camp(a); await a.page.getByRole('tab', { name: 'KICKBOXING' }).click({ timeout: 5000 }); await a.wait(500); },
  camp_mma: async (a) => { await camp(a); await a.page.getByRole('tab', { name: 'MMA' }).click({ timeout: 5000 }); await a.wait(500); },
  camp_level_card: async (a) => { await camp(a); await campLevel1(a); },
  camp_readiness: async (a) => { await camp(a); await campLevel1(a); await tap(a, btn(a, /START SESSION/)); },
  cc_setup: cc,
  // CUSTOMIZE and WORKOUTS open in a compact capsule (shared/OpenCapsule compact) over the locked page.
  cc_custom: async (a) => { await cc(a); await tap(a, a.page.locator('.cc-preset', { hasText: 'GAS TANK' }).first()); await tap(a, a.page.locator('[data-guide="ccs-customize"]')); await a.wait(1200); },
  cc_workouts: async (a) => { await cc(a); await tap(a, a.page.locator('.cc-preset', { hasText: 'GAS TANK' }).first()); await tap(a, a.page.locator('[data-testid="cc-workouts"] button')); await a.wait(1200); },
  // The owner's Prison Fighter pools (owner preview only: CombatConditioningSetup PRISON_POOLS): the four
  // presets as always; GAS TANK re-picked until its pool deals a Prison routine, its Customize, its player.
  cc_setup_owner: async (a) => { await ownerOn(a); await cc(a); },
  cc_prison: async (a) => { await ownerOn(a); await cc(a); await prisonDeal(a); },
  cc_prison_custom: async (a) => { await ownerOn(a); await cc(a); await prisonDeal(a); await tap(a, a.page.locator('[data-guide="ccs-customize"]')); await a.wait(1200); },
  cc_prison_workouts: async (a) => { await ownerOn(a); await cc(a); await prisonDeal(a); await tap(a, a.page.locator('[data-testid="cc-workouts"] button')); await a.wait(1200); },
  cc_prison_player: async (a) => { await ownerOn(a); await cc(a); await prisonDeal(a); await tap(a, btn(a, /START CIRCUIT/)); await skipWarm(a); await run(a, 8000); },
  qm_setup: qm,
  builder_setup: builder,
  builder_workout: async (a) => { await builder(a); await tap(a, btn(a, /^BUILD WORKOUT$/)); await a.wait(1500); },
  // (SEE ALL PROGRAMS opens the program library, a long list that may scroll: not listed.)
  cardio_setup: async (a) => { await fit(a); await tap(a, a.page.locator('[data-guide="fit-cardio"]')); await a.wait(600); },
  settings: async (a) => { await tap(a, btn(a, /^PROFILE$/)); await tap(a, btn(a, /^⚙ SETTINGS/)); },
  arcade_landing: async (a) => { await tap(a, btn(a, /Training Arcade/)); },
  arcade_series: async (a) => { await tap(a, btn(a, /Training Arcade/)); await a.page.getByRole('button', { name: /^Go to Gravity/i }).first().evaluate((el) => el.click()); await a.wait(1500); await tap(a, a.page.locator('.saga-slide[style*="scale(1)"]')); },
  arcade_stage_card: async (a) => { await arcadeStage(a); },
  // players
  just_train_player: async (a) => { await rounds(a, 'off'); await tap(a, btn(a, /START TIMER/)); await run(a, 8000); },
  fight_focus_player: async (a) => { await rounds(a, 'focus'); await tap(a, btn(a, /START SESSION/)); await skipWarm(a); await run(a, 8000); },
  combo_coach_player: async (a) => { await rounds(a, 'combos'); await tap(a, btn(a, /START COMBOS/)); await skipWarm(a); await run(a, 8000); },
  cc_player: async (a) => { await cc(a); await tap(a, a.page.getByText('GAS TANK').first()); await tap(a, btn(a, /START CIRCUIT|^START/)); await skipWarm(a); await run(a, 8000); },
  qm_player: async (a) => { await qm(a); await tap(a, btn(a, /^START$/)); await skipWarm(a); await run(a, 8000); },
  builder_player: async (a) => { await builder(a); await tap(a, btn(a, /^BUILD WORKOUT$/)); await a.wait(1500); await tap(a, btn(a, /OPEN WORKOUT/)); await tap(a, btn(a, /^START/)).catch(() => {}); await skipWarm(a); await tap(a, btn(a, /^START/)).catch(() => {}); await run(a, 5000); },
  cardio_run_player: CLASSIC_SCREENS.cardio_run_player,
  camp_warmup: CLASSIC_SCREENS.camp_warmup,
  camp_player: CLASSIC_SCREENS.camp_player,
  arcade_player: CLASSIC_SCREENS.arcade_player,
  // Through the Fight hub's PRACTICE (Home's START is RESUME while a session is paused).
  practice_drill: async (a) => { await fight(a); await tap(a, a.page.locator('[data-guide="fh-practice"]')); await a.page.locator('button[aria-label="Close"]').first().click({ timeout: 1500 }).catch(() => {}); await tap(a, btn(a, /DRILL IT/)); await run(a, 5000); },
  // Practice in the owner preview (Pad Work is held: only the owner sees it and the Practice order's hand-offs).
  // Shadowbox is a long clip list that scrolls by design, so it is not listed.
  practice_ladder_owner: async (a) => { await ownerOn(a); await practiceOwner(a); },
  practice_drill_end_owner: async (a) => { await ownerOn(a); await practiceOwner(a); await tap(a, btn(a, /DRILL IT/)); await run(a, 10 * 60 * 1000); await a.wait(1500); },
  practice_padwork_intro: async (a) => { await ownerOn(a); await practiceOwner(a); await padWork(a); },
  practice_padwork_round: async (a) => { await ownerOn(a); await practiceOwner(a); const f = await padWork(a); await f.locator('#touch').evaluate((el) => el.click()); await run(a, 8000); await a.wait(800); },
  practice_padwork_result: async (a) => { await ownerOn(a); await practiceOwner(a); const f = await padWork(a); await f.locator('#touch').evaluate((el) => el.click()); await run(a, 8000); await f.locator('#stop').evaluate((el) => el.click()); await run(a, 2000); await a.wait(800); },
  // The tabbed Practice Mode (owner, 2026-12-21): PRACTICE | PAD WORK binder tabs under the discipline tabs, on a kick discipline.
  practice_tabs_muay_thai: async (a) => { await ownerOn(a); await practiceOwner(a); await tap(a, discTab(a, 'MUAY THAI')); },
  practice_padwork_tab_kickboxing: async (a) => { await ownerOn(a); await practiceOwner(a); await tap(a, discTab(a, 'KICKBOXING')); await padWork(a); },
  // end screens: the session played out on the page's clock
  just_train_end: async (a) => { await rounds(a, 'off'); await tap(a, btn(a, /START TIMER/)); await run(a, 60 * 60 * 1000); await a.wait(2500); },
  fight_focus_end: async (a) => { await rounds(a, 'focus'); await tap(a, btn(a, /START SESSION/)); await skipWarm(a); await run(a, 60 * 60 * 1000); await a.wait(2500); },
  combo_coach_end: async (a) => { await rounds(a, 'combos'); await tap(a, btn(a, /START COMBOS/)); await skipWarm(a); await run(a, 60 * 60 * 1000); await a.wait(2500); },
  cc_end: async (a) => { await cc(a); await tap(a, a.page.getByText('GAS TANK').first()); await tap(a, btn(a, /START CIRCUIT|^START/)); await skipWarm(a); await run(a, 90 * 60 * 1000); await a.wait(2500); },
  qm_end: async (a) => { await qm(a); await tap(a, btn(a, /^START$/)); await skipWarm(a); await run(a, 90 * 60 * 1000); await a.wait(2500); },
} : CLASSIC_SCREENS;

async function measure(page) {
  return page.evaluate(() => {
    const vh = window.innerHeight;
    const doc = document.scrollingElement || document.documentElement;
    const boxes = [];
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (!/(auto|scroll)/.test(cs.overflowY)) continue;
      const over = el.scrollHeight - el.clientHeight;
      if (over <= 2 || el.clientHeight < 40) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 100 || r.bottom <= 0 || r.top >= vh) continue;
      // A box the athlete cannot see (a full-screen overlay sits over it, as the
      // practice drill sits over the Practice ladder) is not this screen's: it
      // counts only where some of it is on top.
      const top = Math.max(0, r.top), bottom = Math.min(vh, r.bottom);
      const seen = [0.25, 0.5, 0.75].some((f) => {
        const hit = document.elementFromPoint(r.left + r.width / 2, top + (bottom - top) * f);
        return !hit || el.contains(hit) || hit.contains(el);
      });
      if (!seen) continue;
      const label = (el.getAttribute('data-guide') || el.className || el.tagName).toString().slice(0, 40);
      // The content's own overflow, without the bottom padding a box adds once it scrolls.
      const content = over - (parseFloat(cs.paddingBottom) || 0);
      boxes.push({ over, content: Math.round(content), h: el.clientHeight, label, text: el.innerText.replace(/\s+/g, ' ').slice(0, 60) });
    }
    boxes.sort((x, y) => y.over - x.over);
    return { vh, page: doc.scrollHeight - vh, boxes: boxes.slice(0, 3), title: document.body.innerText.replace(/\s+/g, ' ').slice(0, 80) };
  });
}

async function runOne(name, [w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: SCALE, permissions: ['geolocation'], geolocation: { latitude: 40, longitude: -74, accuracy: 8 } });
  await ctx.addInitScript(seed, { extra: { ...(CLASSIC ? { tm_classic_ui: '1' } : {}), ...STORAGE } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
  await page.clock.install();
  const a = { page, wait: (ms) => page.waitForTimeout(ms) };
  let out;
  try {
    await page.goto(BASE, { waitUntil: 'networkidle' }); await a.wait(1800);
    await page.mouse.click(w / 2, 120); await a.wait(1600);
    await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1500 }).catch(() => {});
    await a.wait(300);
    if (PAUSED) await makePaused(a);
    await SCREENS[name](a);
    await a.wait(800);
    out = await measure(page);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}${PAUSED ? '-paused' : ''}-${w}x${h}.png`) });
  } catch (e) { out = { unreached: String(e.message).split('\n')[0].slice(0, 160) }; }
  await ctx.close();
  return { name, w, h, errors, ...out };
}
// A paused session: start Just Train, leave it from the tab bar (the app pauses it), back to Home.
async function makePaused(a) {
  if (CLASSIC) { await fight(a); await tap(a, a.page.locator('.fb', { hasText: 'JUST TRAIN' })); } else await rounds(a, 'off');
  await tap(a, btn(a, /START TIMER|^START/)); await a.wait(2500);
  await tap(a, a.page.getByRole('button', { name: /^HOME$/ }).first());
  await a.page.getByRole('button', { name: /PAUSE|LEAVE|YES/ }).first().click({ timeout: 1500 }).catch(() => {});
  await a.wait(1500);
}

const names = Object.keys(SCREENS).filter((n) => !ONLY || ONLY.test(n));
const jobs = []; for (const n of names) for (const s of SIZES) jobs.push([n, s]);
const results = []; let next = 0;
await Promise.all(Array.from({ length: Math.min(PAR, jobs.length) }, async () => {
  while (next < jobs.length) {
    const [n, s] = jobs[next++];
    const r = await runOne(n, s);
    results.push(r);
    const box = r.boxes && r.boxes[0];
    console.log(`${n.padEnd(20)} ${`${s[0]}x${s[1]}`.padEnd(8)} ${r.unreached ? `UNREACHED ${r.unreached}` : `page +${Math.max(0, r.page)}px  box ${box ? `+${box.over}px [content +${box.content}] (${box.label}: ${box.text.slice(0, 40)})` : '-'}`}${r.errors.length ? `  ERR ${r.errors[0]}` : ''}`);
  }
}));
await browser.close(); server.close();
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(results, null, 1));
const bad = results.filter((r) => !r.unreached && (r.page > 2 || (!INNER_OK.has(r.name) && r.boxes && r.boxes.length)));
const unreached = results.filter((r) => r.unreached);
console.log(`\n${bad.length} screen-size pairs scroll; ${unreached.length} unreached`);
process.exit(bad.length || unreached.length ? 1 : 0);
