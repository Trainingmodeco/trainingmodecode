// Home lock preview: the Home hub must fit one screen and never slide (owner,
// 2026-11-24). Every state below is seeded, opened on the web dev server at
// every phone size, photographed, and checked:
//   - nothing on the page can scroll: every scroller has scrollHeight <=
//     clientHeight + 1, and a mouse wheel and a finger swipe leave it at 0;
//   - every block of the hub is whole, inside the screen and above the BETA
//     pill's row and the tab bar (96px from the bottom);
//   - no two blocks overlap;
//   - every tap target on the hub is at least 44px high; a button's tap area
//     counts its hit-slop child;
//   - the mode picker (layout B3, "Joined Tabs"): both tabs and both cards
//     are there, and a tap inside each card's slanted side lands on that card;
//   - a toast never covers the gold START button;
//   - a 1UP or POWER notice (owner, 2026-12-01) is a pop-up over the hub
//     (shared/HomeNoticeModal): in a state with `notice:` it is open, of that
//     kind, its card centred in the screen and wholly inside it, its X and
//     GOT IT at least 44px; in every other state none is open. The hub is
//     measured as it lies under it (the pop-up set aside for the hit tests),
//     so a pop-up never changes the lock.
//   - COMING SOON's poster (owner, 2026-12-01; states with `poster:`): after
//     the hub is checked, a tap on the banner opens the announcement poster
//     (shared/ComingSoonPoster): an aria-modal dialog, its card centred and
//     wholly inside the screen, the date block, title and footer from the
//     schedule, no text cut or running off the card, X and GOT IT 44px or
//     more. It is photographed (<state>-poster-<size>.png); GOT IT closes it
//     and the Training Arcade is showing (`poster: 'arcade'`), or the drop's
//     own page for the owner preview (`poster: 'concept'`).
//
//   node scripts/home-lock-preview.mjs <out-dir> [--base http://localhost:8081] [--only <regex>] [--sizes 360x640,390x844]
//
// Needs the dev server (CI=1 EXPO_NO_TELEMETRY=1 npx expo start --web --port 8081;
// restart it after an edit) and Chrome (CHROME_PATH, or Playwright's "chrome").
// Exits 1 when any state fails at any size. See docs/HOME-LOCK.md.
// The blocks it knows: header, POWER line, also paused, top card, the mode
// picker (tabs + the two cards, .mc), the one Arcade banner (NEW CAMPAIGN while
// a drop is new, COMING SOON in the 14 days before the next drop, else TRAINING
// ARCADE, with the path's next-up line when there is one) and the three Quick
// Access tiles. There is no separate NEXT UP row any more (2026-12-01): a
// button[data-retention="next-up"] on Home fails the check.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const OUT = args.find((a, i) => !a.startsWith('--') && !['--base', '--only', '--sizes'].includes(args[i - 1]));
if (!OUT) { console.error('usage: node scripts/home-lock-preview.mjs <out-dir> [--base URL] [--only regex] [--sizes WxH,...]'); process.exit(2); }
const BASE = (opt('--base') || 'http://localhost:8081').replace(/\/$/, '') + '/';
const ONLY = opt('--only') ? new RegExp(opt('--only')) : null;
const SIZES = (opt('--sizes') || '320x568,360x640,360x696,375x667,360x780,390x844,412x915,430x932,600x960,768x1024')
  .split(',').map((x) => x.split('x').map(Number));
fs.mkdirSync(OUT, { recursive: true });

// ── sample data (the same shapes as scripts/retention-preview.mjs) ─────────
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const LIVE_DROP = new Date(2026, 10, 19, 10, 0, 0, 0); // a Thursday; SHOTO featured, past its first week (regular banner)
const NO_DROP = new Date(2026, 9, 15, 10, 0, 0, 0); // a Thursday before the first drop
const NEW_DROP = new Date(2026, 9, 27, 10, 0, 0, 0); // a Tuesday, SHOTO's 5th day: NEW CAMPAIGN while untouched
const QUIET = new Date(2027, 0, 10, 10, 0, 0, 0); // a Sunday in the catch-up: SHOTO free, nothing featured, Ultra Ego 16 days out (no COMING SOON)
const SOON = new Date(2027, 0, 20, 10, 0, 0, 0); // a Wednesday, nothing live but SHOTO's catch-up: Ultra Ego in 6 days (COMING SOON)

function sample(NOW) {
  const NOW_MS = NOW.getTime();
  const todayIdx = (NOW.getDay() + 6) % 7;
  const monday = (wb) => { const d = new Date(NOW); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - todayIdx - 7 * wb); return d; };
  let n = 0;
  const row = (date, type = 'Fight Focus') => ({ id: `p${++n}`, type, completedAt: date.toISOString(), completedCount: 3, totalCount: 3, xpEarned: 90 });
  const trainWeek = (wb, idxs) => idxs.flatMap((i) => { const d = monday(wb); d.setDate(d.getDate() + i); return wb === 0 && i >= todayIdx ? [] : [row(d)]; });
  const history = (onTarget, thisWeek) => { const r = []; for (let w = onTarget; w >= 1; w--) r.push(...trainWeek(w, [0, 2, 4, 5])); r.push(...trainWeek(0, [0, 1, 2, 3].slice(0, thisWeek))); return r; };
  const stats = (rows, xp) => JSON.stringify({ xp, sessions: rows });
  const dayAgo = (d) => { const x = new Date(NOW); x.setDate(x.getDate() - d); x.setHours(18, 0, 0, 0); return x; };
  const FIGHTER = { name: 'TRAINEE', sex: 'male', experience: 'Some Training', goal: 'Train Like a Fighter', discipline: 'Boxing', voiceCoach: 'FEMALE', coachStyle: 'STANDARD', encouragement: 'normal', callStyle: 'names' };
  const FF = { kind: 'timer', cfg: { difficulty: 'Normal', mode: 'Technical', rounds: 3, roundMin: 3, restSec: 60, voiceOn: true, rushMode: false, encouragement: 'normal', warmupMin: 0, ghostChallengeId: null }, disc: 'Boxing', at: NOW_MS - DAY };
  const QM = { kind: 'quick_mission', cfg: { workoutType: 'Bodyweight', duration: 12, difficulty: 'Normal', focus: 'Core', format: 'Auto', cardioFinisher: false, cadenceCount: true, cadencePreset: 'moderate', cadenceMs: 1000, voiceOn: true, cardioAddon: null }, disc: null, at: NOW_MS - DAY };
  const ARCADE = { kind: 'arcade', cfg: { seriesId: 'one-punch-protocol', title: 'One Hundred', stageNumber: 5, mode: 'fit', settings: null }, disc: null, at: NOW_MS - DAY };
  const opProgress = JSON.stringify({ 'one-punch-protocol': { completedStages: Object.fromEntries([3, 3, 2, 1, 3].map((st, i) => [`op-stage-${i + 1}`, { fit: true, fight: true, completed: true, completedAt: NOW_MS - (8 - i) * DAY, stars: st }])), unlockedStages: [1], currentStage: 6, xpEarned: 0, badges: [], statXp: {}, attempts: [] } });
  const paused = (...screens) => JSON.stringify(screens.map((screen, i) => ({ screen, disc: 'Boxing', cfg: {}, reason: 'nav', timestamp: NOW_MS - (10 + i) * 60000 })));
  const held = (bout, done = false) => JSON.stringify({ v: 3, date: bout.date, bout, done, doneAt: done ? new Date(NOW_MS - 3600000).toISOString() : null, xp: done ? 25 : 0 });
  const today = iso(NOW);
  const yesterday = iso(new Date(NOW_MS - DAY));
  const repeat = (date) => ({ date, bonusXp: 25, kind: 'last', turn: 'repeat', side: 'fight', title: 'Fight Focus', parts: ['Boxing · 3 rounds', 'Normal'], cta: 'START', minutes: 11, why: 'Same as last time', run: { type: 'replay', last: FF } });
  const fresh = { date: yesterday, bonusXp: 25, kind: 'fresh', turn: 'fresh', side: 'fight', title: 'One Round: Boxing', parts: ['Fight Focus', 'Hard'], cta: 'START', minutes: 3, why: 'Something new today', run: { type: 'replay', last: { ...FF, cfg: { ...FF.cfg, rounds: 1, difficulty: 'Hard', freshBout: yesterday }, at: null } } };
  const base = (last = FF, rows = history(3, 2), xp = 3200) => ({ tm_tapfx_off: '1', tm_user_profile: JSON.stringify(FIGHTER), tm_user_stats: stats(rows, xp), tm_last_session_v1: JSON.stringify(last) });
  const powerRows = (daysAgo) => [24, 21, 17, 14, 10, 7, 3, 0].map((k) => row(dayAgo(daysAgo + k)));
  const ghost = (toast) => JSON.stringify({ active: { id: 'g1', kind: 'beat', seen: true, offeredAt: NOW_MS - 2 * DAY, declinedAt: toast ? NOW_MS - DAY : undefined }, lastOffered: {}, beaten: 0, toast: toast ? 'declined' : null });
  return { NOW_MS, today, yesterday, history, row, stats, base, FF, QM, ARCADE, opProgress, paused, held, repeat, fresh, powerRows, ghost, dayAgo };
}

const wait = (page, ms) => page.waitForTimeout(ms);
async function home(page, w) {
  await page.goto(BASE, { waitUntil: 'networkidle' }); await wait(page, 1800);
  await page.mouse.click(Math.round(w / 2), 120); await wait(page, 1800);
  await page.locator('button[aria-label="Close"]').first().click({ force: true, timeout: 1200 }).catch(() => {});
  // The weekly coach interstitial some sample weeks bring up: put off.
  await page.getByRole('button', { name: /REMIND ME NEXT WEEK/i }).first().click({ timeout: 800 }).then(() => wait(page, 900)).catch(() => {});
  await wait(page, 900);
}
async function rustyLater(page) {
  await page.locator('[data-retention="rusty-card"] button', { hasText: 'LATER' }).first().click({ timeout: 4000 });
  await wait(page, 900);
}

// { name, owner (preview on), at (clock), seed(s), open?, expect?: RegExp,
//   notice?: 'earned'|'saved'|'low'|'revive' (the notice pop-up expected open) }
const S = (at) => sample(at);
const STATES = [
  // ── the public app (owner preview off) ──
  { name: 'off-continue', owner: false, at: LIVE_DROP, seed: (s) => s.base(s.QM), expect: /CONTINUE[\s\S]*START[\s\S]*FIT MODE[\s\S]*TAP TO GO[\s\S]*ARCADE/i, absent: /SURPRISE ME|ADJUST|NEW CAMPAIGN|NEW DROP/ },
  { name: 'off-continue-long', owner: false, at: LIVE_DROP, seed: (s) => s.base(s.FF), expect: /CONTINUE[\s\S]*START/i },
  { name: 'off-continue-nodrop', owner: false, at: NO_DROP, seed: (s) => s.base(s.FF), absent: /NEW DROP|NEW CAMPAIGN/ },
  // The Arcade banner's NEW CAMPAIGN state (bigger, glowing): SHOTO in its first week, not started.
  { name: 'off-new-campaign', owner: false, at: NEW_DROP, seed: (s) => s.base(s.QM), expect: /NEW CAMPAIGN[\s\S]*SHOTO[\s\S]*0 of 3 done[\s\S]*PLAY/ },
  // … and back to the regular banner once a workout in it has counted.
  { name: 'off-new-campaign-started', owner: false, at: NEW_DROP, seed: (s) => ({ ...s.base(s.QM), tm_concepts_v1: JSON.stringify({ shoto: { fitDone: 1, popupSeen: true, startedAt: new Date(s.NOW_MS - DAY).toISOString() } }) }), expect: /ARCADE/, absent: /NEW CAMPAIGN/ },
  // The catch-up (2027): SHOTO still free, nothing featured: the regular banner.
  { name: 'off-quiet', owner: false, at: QUIET, seed: (s) => s.base(s.FF), expect: /TRAINING[\s\S]*ARCADE/, absent: /NEW CAMPAIGN|NEW DROP|COMING SOON/ },
  // COMING SOON: Ultra Ego ("The Destroyer") starts Jan 26, six days after this clock (calmer than NEW, no glow).
  { name: 'off-coming-soon', owner: false, at: SOON, seed: (s) => s.base(s.FF), expect: /COMING SOON[\s\S]*THE DESTROYER[\s\S]*Starts Jan 26 · 6 days/i, absent: /NEW CAMPAIGN|NEW DROP/, banner: 'soon', poster: 'arcade' },
  { name: 'on-coming-soon', at: SOON, seed: (s) => s.base(s.FF), expect: /COMING SOON[\s\S]*Starts Jan 26 · 6 days/i, absent: /NEW CAMPAIGN/, banner: 'soon', poster: 'concept' },
  { name: 'off-paused', owner: false, at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF), trainingModePausedSession: s.paused('timer') }) },
  { name: 'off-paused-alt', owner: false, at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF), trainingModePausedSession: s.paused('timer', 'qm_active') }), expect: /Also paused/i },
  { name: 'off-paused-alt-nodrop', owner: false, at: NO_DROP, seed: (s) => ({ ...s.base(s.FF), trainingModePausedSession: s.paused('timer', 'qm_active') }), expect: /Also paused/i },
  { name: 'off-ghost-toast', owner: false, at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF), tm_ghost_challenge_v1: s.ghost(true) }) },
  { name: 'off-reminder', owner: false, at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF), tm_reminder_card_dismissed: '' }) },
  // ── owner preview on ──
  { name: 'on-bout-fresh', at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF, s.history(9, 3), 6750), tm_daily_mission_v2: s.held(s.repeat(s.yesterday)) }), expect: /TODAY'S BOUT/ },
  { name: 'on-bout-repeat', at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF, s.history(9, 3), 6750), tm_daily_mission_v2: s.held(s.fresh) }), expect: /TODAY'S BOUT/ },
  { name: 'on-bout-done', at: LIVE_DROP, seed: (s) => ({ ...s.base(s.FF, [...s.history(3, 2), { ...s.row(new Date(s.NOW_MS - 3600000)), id: 'pd' }, { id: 'pbonus', type: 'Mission of the Day', completedAt: new Date(s.NOW_MS - 3600000).toISOString(), completedCount: 1, totalCount: 1, xpEarned: 25, bout: s.today }], 4200), tm_daily_mission_v2: s.held(s.repeat(s.today), true), tm_week_moments_v1: JSON.stringify({ day: s.today, seen: [] }) }), expect: /TRAIN AGAIN/ },
  { name: 'on-1up-notice', at: LIVE_DROP, seed: (s) => s.base(s.FF, s.history(4, 0), 3000), expect: /1UP earned/, notice: 'earned' },
  { name: 'on-power-draining', at: LIVE_DROP, seed: (s) => s.base({ ...s.FF, at: s.NOW_MS - 10 * DAY }, s.powerRows(10), 2650), expect: /POWER/ },
  { name: 'on-power-low', at: LIVE_DROP, seed: (s) => s.base({ ...s.FF, at: s.NOW_MS - 19 * DAY }, s.powerRows(19), 2650), expect: /running\slow/, notice: 'low' },
  // Trained yesterday after 22 days away: the revive pop-up.
  { name: 'on-power-revive', at: LIVE_DROP, seed: (s) => s.base({ ...s.FF, at: s.NOW_MS - DAY }, [...s.powerRows(22), s.row(s.dayAgo(1))], 2650), expect: /Revived: your fighter is back to 100% power\./, notice: 'revive' },
  // NEXT UP now rides in the Arcade banner: its second line, no row of its own.
  { name: 'on-next-up', at: LIVE_DROP, seed: (s) => ({ ...s.base(s.ARCADE), tm_arcade_progress: s.opProgress, tm_daily_mission_v2: s.held(s.repeat(s.today)) }), expect: /TRAINING[\s\S]*ARCADE[\s\S]*Next: One Hundred · Stage 6 · The Standard Hundred/, absent: /NEXT UP ·/, banner: 'next' },
  // The fullest the hub gets: POWER low with its notice, a ghost, and the
  // Arcade banner with its next-up line, or (the first) the bigger NEW
  // CAMPAIGN banner, which outranks the next-up line.
  { name: 'on-fullest-new', at: NEW_DROP, seed: (s) => ({ ...s.base({ ...s.ARCADE, at: s.NOW_MS - 19 * DAY }, s.powerRows(19), 2650), tm_arcade_progress: s.opProgress, tm_daily_mission_v2: s.held({ ...s.repeat(s.today), title: 'Fight Focus — 3 Round Starter' }), tm_ghost_challenge_v1: s.ghost(false) }), expect: /NEW CAMPAIGN[\s\S]*running\slow/, banner: 'new', notice: 'low' },
  { name: 'on-fullest', at: LIVE_DROP, seed: (s) => ({ ...s.base({ ...s.ARCADE, at: s.NOW_MS - 19 * DAY }, s.powerRows(19), 2650), tm_arcade_progress: s.opProgress, tm_daily_mission_v2: s.held({ ...s.repeat(s.today), title: 'Fight Focus — 3 Round Starter' }), tm_ghost_challenge_v1: s.ghost(false) }), expect: /Next: One Hundred[\s\S]*running\slow/, banner: 'next', notice: 'low' },
  // ── the simplified Home (switch simplify.home, owner preview): no shortcut row on day one; YOUR GO-TOS after 14 days and 6 sessions ──
  { name: 'simplify-day-one', simplify: true, quick: false, at: LIVE_DROP, seed: (s) => s.base(s.FF, [s.row(s.dayAgo(0))], 90), absent: /YOUR GO-TOS|QUICK MISSION|JUST TRAIN/ },
  { name: 'simplify-go-tos', simplify: true, at: LIVE_DROP, seed: (s) => s.base(s.FF, [20, 17, 14, 10, 7, 3, 1].map((k) => s.row(s.dayAgo(k))), 630), expect: /YOUR GO-TOS/ },
  { name: 'on-rusty', at: LIVE_DROP, seed: (s) => s.base({ ...s.FF, at: s.NOW_MS - 34 * DAY }, s.powerRows(34), 2650), open: async (page, w) => { await home(page, w); await rustyLater(page); }, expect: /RUSTY/ },
];

// ── the checks, run in the page ────────────────────────────────────────────
function measure({ noticeKind, quick }) {
  const fails = [];
  const H = window.innerHeight; const W = window.innerWidth;
  const shown = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  // 0. the 1UP / POWER notice pop-up (an overlay): open when the state brings
  // one, centred, inside the screen, its taps 44px; then set aside so the hub
  // under it is measured as it lies.
  const modals = [...document.querySelectorAll('[data-home-notice]')].filter(shown);
  const notice = { kind: modals[0]?.getAttribute('data-home-notice') || null };
  if (!noticeKind && modals.length) fails.push(`a notice pop-up is open ("${notice.kind}") in a state without one`);
  if (noticeKind) {
    if (!modals.length) fails.push(`no notice pop-up open (expected "${noticeKind}")`);
    else {
      if (modals.length > 1) fails.push(`${modals.length} notice pop-ups open at once`);
      const m = modals[0];
      if (notice.kind !== noticeKind) fails.push(`notice pop-up is "${notice.kind}", expected "${noticeKind}"`);
      if (m.getAttribute('role') !== 'dialog' || m.getAttribute('aria-modal') !== 'true') fails.push('notice pop-up is not an aria-modal dialog');
      const mr = m.getBoundingClientRect();
      if (mr.top > 0.5 || mr.bottom < H - 0.5) fails.push(`notice scrim does not cover the screen (${Math.round(mr.top)}..${Math.round(mr.bottom)})`);
      const card = m.querySelector('[data-home-notice-card]');
      const r = card?.getBoundingClientRect();
      if (!r) fails.push('notice pop-up has no card');
      else {
        notice.card = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
        if (r.top < -0.5 || r.left < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) fails.push(`notice card not inside the screen (${notice.card.join(',')})`);
        if (Math.abs((r.left + r.right) / 2 - W / 2) > 2) fails.push(`notice card not centred across (${Math.round((r.left + r.right) / 2)} vs ${W / 2})`);
        if (r.height + 44 <= H && Math.abs((r.top + r.bottom) / 2 - H / 2) > 2) fails.push(`notice card not centred down (${Math.round((r.top + r.bottom) / 2)} vs ${H / 2})`);
      }
      const btns = [...m.querySelectorAll('button')].filter(shown);
      for (const want of [/GOT IT/, /close/i]) {
        const b = btns.find((x) => want.test(x.innerText) || want.test(x.getAttribute('aria-label') || ''));
        if (!b) { fails.push(`notice pop-up has no ${want.source} button`); continue; }
        const br = b.getBoundingClientRect();
        if (br.height < 43.5 || br.width < 43.5) fails.push(`notice ${want.source} button ${Math.round(br.width)}x${Math.round(br.height)} (< 44)`);
        if (br.top < -0.5 || br.bottom > H + 0.5 || br.left < -0.5 || br.right > W + 0.5) fails.push(`notice ${want.source} button off the screen`);
        const hit = document.elementFromPoint((br.left + br.right) / 2, (br.top + br.bottom) / 2);
        if (!hit || !b.contains(hit)) fails.push(`a tap on the notice's ${want.source} lands on ${hit ? hit.className || hit.tagName : 'nothing'}`);
      }
    }
  }
  const setAside = modals.map((m) => [m, m.style.visibility]);
  for (const [m] of setAside) m.style.visibility = 'hidden';
  try { return { ...hub(), notice }; } finally { for (const [m, v] of setAside) m.style.visibility = v; }

  function hub() {
  // 1. nothing can scroll
  const scrollers = [document.scrollingElement, ...document.querySelectorAll('*')].filter((el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    return el === document.scrollingElement || cs.overflowY === 'auto' || cs.overflowY === 'scroll';
  });
  for (const el of scrollers) {
    if (el.scrollHeight > el.clientHeight + 1 && (el === document.scrollingElement || shown(el))) fails.push(`scrolls: ${el.className || el.tagName} (${el.scrollHeight} > ${el.clientHeight})`);
  }
  // 2. the blocks
  const col = document.querySelector('.hm-col');
  if (!col) return { fails: ['no .hm-col on screen (not Home?)'], blocks: [] };
  const pick = (sel, name) => [...col.querySelectorAll(sel)].filter(shown).map((el, i, a) => ({ el, name: a.length > 1 ? `${name}#${i + 1}` : name }));
  const blocks = [
    ...pick('header[data-guide="home-level"]', 'header'),
    ...pick('[data-retention="power"]', 'power line'),
    ...pick('[data-lock="alt"]', 'also paused'),
    ...pick('section[data-guide="home-continue"]', 'top card'),
    ...pick('button[data-retention="next-up"]', 'old NEXT UP row'),
    ...pick('.hm-picker', 'mode picker'),
    ...pick('[data-guide="home-arcade"]', 'arcade'),
    ...pick('.hm-quick-tile', 'quick tile'),
  ];
  const LIMIT = H - 96; // the BETA pill's top (72 + 24) and the tab bar under it
  for (const b of blocks) {
    const r = b.el.getBoundingClientRect();
    if (r.top < -0.5 || r.left < -0.5 || r.right > W + 0.5) fails.push(`${b.name} off the screen (${Math.round(r.left)},${Math.round(r.top)})`);
    if (r.bottom > LIMIT + 0.5) fails.push(`${b.name} reaches the BETA row / tab bar (bottom ${Math.round(r.bottom)} > ${LIMIT})`);
  }
  for (const must of ['header', 'top card', 'mode picker', 'arcade', ...(quick ? ['quick tile#1', 'quick tile#2', 'quick tile#3'] : [])]) {
    if (!blocks.some((b) => b.name === must)) fails.push(`missing block: ${must}`);
  }
  if (!quick && blocks.some((b) => b.name.startsWith('quick tile'))) fails.push('quick tiles on screen where the simplified Home hides them');
  for (const t of col.querySelectorAll('.hm-goto-title')) {
    // It sits on the row's top edge (no height of its own): clear of the Arcade banner above and of the tiles' labels.
    const r = t.getBoundingClientRect(); const a = col.querySelector('[data-guide="home-arcade"]')?.getBoundingClientRect();
    const lab = [...col.querySelectorAll('.hm-quick-tile span')].map((x) => x.getBoundingClientRect());
    if (shown(t) && ((a && r.top < a.bottom - 0.5) || lab.some((l) => l.top < r.bottom - 0.5 && l.left < r.right && l.right > r.left))) fails.push('YOUR GO-TOS title runs into the Arcade banner or a tile label');
  }
  if (blocks.some((b) => b.name.startsWith('old NEXT UP row'))) fails.push('a separate NEXT UP row is on Home (it lives in the Arcade banner now)');
  // 2a. the Arcade banner's text lines are whole: one line each, cut with an
  // ellipsis, never wrapped or clipped by the banner.
  const arc = col.querySelector('[data-guide="home-arcade"]');
  if (arc && shown(arc)) {
    const ar = arc.getBoundingClientRect();
    for (const el of arc.querySelectorAll('span')) {
      // Skip text that is not seen: an ancestor at opacity 0 (the hover-only STAGES line).
      let hidden = false;
      for (let a = el; a && a !== arc; a = a.parentElement) if (getComputedStyle(a).opacity === '0') { hidden = true; break; }
      if (hidden || !shown(el) || el.children.length || !el.textContent.trim()) continue;
      const r = el.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.3;
      if (r.top < ar.top - 0.5 || r.bottom > ar.bottom + 0.5) fails.push(`arcade banner: "${el.textContent.slice(0, 24)}" cut by the banner's edge (${Math.round(r.top - ar.top)}..${Math.round(r.bottom - ar.top)} of ${Math.round(ar.height)}px)`);
      const cs = getComputedStyle(el);
      const inner = r.height - ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((t, k) => t + (parseFloat(cs[k]) || 0), 0);
      if (inner > lh * 1.6) fails.push(`arcade banner: "${el.textContent.slice(0, 24)}" wraps (${Math.round(inner)}px)`);
    }
  }
  // 2b. the mode picker: two tabs, two cards, and a tap inside each slanted
  // side lands on its own card (the two buttons share one box; the art's clip
  // decides which one takes the tap). The cards are the block that gives
  // height back: never thinner than 44px.
  const picker = col.querySelector('.hm-picker');
  if (picker) {
    const tabs = [...picker.querySelectorAll('.mt-tab')].filter(shown);
    if (tabs.length !== 2) fails.push(`mode picker: ${tabs.length} tabs`);
    const stage = picker.querySelector('.hmp-stage'); const sr = stage?.getBoundingClientRect();
    for (const [key, fx] of [['fit', 0.12], ['fight', 0.88]]) {
      const card = picker.querySelector(`.mc.${key}`);
      if (!card || !sr) { fails.push(`mode picker: no ${key} card`); continue; }
      const hit = document.elementFromPoint(sr.left + sr.width * fx, sr.top + sr.height / 2);
      if (!hit || !card.contains(hit)) fails.push(`mode picker: a tap on the ${key} side lands on ${hit ? hit.className || hit.tagName : 'nothing'}`);
    }
    if (sr && sr.height < 44) fails.push(`mode cards only ${Math.round(sr.height)}px high`);
    const tr = picker.querySelector('.mt')?.getBoundingClientRect();
    if (tr && sr && Math.abs(tr.bottom - sr.top) > 1) fails.push(`tabs not joined to the cards (${Math.round(sr.top - tr.bottom)}px apart)`);
  }
  // 3. no overlap
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
    const a = blocks[i].el.getBoundingClientRect(); const c = blocks[j].el.getBoundingClientRect();
    if (blocks[i].el.contains(blocks[j].el) || blocks[j].el.contains(blocks[i].el)) continue;
    const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left); const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
    if (ox > 0.5 && oy > 0.5) fails.push(`${blocks[i].name} overlaps ${blocks[j].name}`);
  }
  // 4. tap targets (the hub's own; a toast is transient and its own component)
  const minTap = 44;
  for (const btn of col.querySelectorAll('button')) {
    if (!shown(btn) || btn.closest('[role="status"]')) continue;
    let top = Infinity; let bottom = -Infinity;
    for (const el of [btn, ...btn.querySelectorAll('*')]) {
      if (el !== btn && getComputedStyle(el).position !== 'absolute') continue;
      const r = el.getBoundingClientRect(); top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom);
    }
    const h = bottom - top;
    if (h < minTap - 0.5) fails.push(`tap target ${Math.round(h)}px high (< ${minTap}): ${(btn.getAttribute('aria-label') || btn.innerText || btn.className).trim().slice(0, 30)}`);
  }
  // 5. START never covered
  const go = [...col.querySelectorAll('.hm-go, .rt-go')].find((el) => shown(el) && el.closest('section[data-guide="home-continue"]'));
  if (go) {
    const r = go.getBoundingClientRect();
    for (const [x, y] of [[r.left + 6, r.top + 4], [r.right - 6, r.top + 4], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]]) {
      const hit = document.elementFromPoint(x, y);
      if (hit && !go.contains(hit) && !go.parentElement.contains(hit)) { fails.push(`START covered at (${Math.round(x)},${Math.round(y)}) by ${hit.tagName}.${hit.className}`); break; }
    }
  } else fails.push('no START button in the top card');
  return { fails, blocks: blocks.map((b) => { const r = b.el.getBoundingClientRect(); return `${b.name}:${Math.round(r.top)}-${Math.round(r.bottom)}`; }) };
  }
}
// COMING SOON's poster, open: the checks in the page.
function measurePoster() {
  const fails = [];
  const H = window.innerHeight; const W = window.innerWidth;
  const shown = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const ms = [...document.querySelectorAll('[data-announcement="coming-soon"]')].filter(shown);
  if (ms.length !== 1) return { fails: [`${ms.length} coming-soon posters open (expected 1)`] };
  const m = ms[0];
  if (m.getAttribute('role') !== 'dialog' || m.getAttribute('aria-modal') !== 'true') fails.push('poster is not an aria-modal dialog');
  const card = m.querySelector('[data-announcement-card]');
  const r = card.getBoundingClientRect();
  const box = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
  if (r.top < -0.5 || r.left < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) fails.push(`poster card not inside the screen (${box.join(',')})`);
  if (Math.abs((r.left + r.right) / 2 - W / 2) > 2) fails.push(`poster not centred across (${Math.round((r.left + r.right) / 2)} vs ${W / 2})`);
  if (r.height + 44 <= H && Math.abs((r.top + r.bottom) / 2 - H / 2) > 2) fails.push(`poster not centred down (${Math.round((r.top + r.bottom) / 2)} vs ${H / 2})`);
  const btns = [...m.querySelectorAll('button')].filter(shown);
  for (const want of [/GOT IT/, /close/i]) {
    const b = btns.find((x) => want.test(x.innerText) || want.test(x.getAttribute('aria-label') || ''));
    if (!b) { fails.push(`poster has no ${want.source} button`); continue; }
    const br = b.getBoundingClientRect();
    if (br.height < 43.5 || br.width < 43.5) fails.push(`poster ${want.source} button ${Math.round(br.width)}x${Math.round(br.height)} (< 44)`);
    if (br.top < -0.5 || br.bottom > H + 0.5 || br.left < -0.5 || br.right > W + 0.5) fails.push(`poster ${want.source} button off the screen`);
    const hit = document.elementFromPoint((br.left + br.right) / 2, (br.top + br.bottom) / 2);
    if (!hit || !b.contains(hit)) fails.push(`a tap on the poster's ${want.source} lands on ${hit ? hit.className || hit.tagName : 'nothing'}`);
  }
  // No text cut: every line of text inside the card, none running past its box.
  for (const el of card.querySelectorAll('*')) {
    if (el.tagName === 'BUTTON' || !shown(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const er = el.getBoundingClientRect();
    if (er.left < r.left - 0.5 || er.right > r.right + 0.5 || er.top < r.top - 0.5 || er.bottom > r.bottom + 0.5) fails.push(`poster text "${el.textContent.trim().slice(0, 24)}" cut by the card`);
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) fails.push(`poster text "${el.textContent.trim().slice(0, 24)}" runs past its box (${el.scrollWidth} > ${el.clientWidth})`);
  }
  // The date block sits on the art, clear of the title.
  const date = card.querySelector('[data-announcement-date]'); const cap = card.querySelector('.ap-cap');
  if (!date) fails.push('poster has no date block');
  else if (cap && date.getBoundingClientRect().bottom > cap.getBoundingClientRect().top + 0.5) fails.push('poster date block overlaps the title');
  return { fails, card: box, text: card.innerText };
}
const scrollTops = () => [document.scrollingElement, ...document.querySelectorAll('*')].filter((el) => el && el.scrollTop > 0).map((el) => `${el.className || el.tagName}=${el.scrollTop}`);

// ── run ────────────────────────────────────────────────────────────────────
const tries = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{ channel: 'chrome' }, { executablePath: '/usr/bin/google-chrome' }];
let browser;
for (const t of tries) { try { browser = await chromium.launch({ headless: true, ...t }); break; } catch (e) { if (t === tries.at(-1)) throw e; } }

let failures = 0;
const report = [];
for (const st of STATES) {
  if (ONLY && !ONLY.test(st.name)) continue;
  for (const [w, h] of SIZES) {
    const s = S(st.at);
    // The owner states before the simplified app hold it off with the test hook (`tm_classic_ui`): only the simplify-* states run it.
    const seed = { trainingModeOnboardingComplete: 'true', trainingModeTourComplete: 'true', tm_arcade_intro_seen: '{}', tm_reminder_card_dismissed: st.at.toDateString(), ...(st.owner === false ? {} : { tm_owner_preview: '1' }), ...(st.simplify ? {} : { tm_classic_ui: '1' }), ...st.seed(s) };
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await ctx.addInitScript((sd) => {
      try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch { /* read-only */ }
      if (localStorage.getItem('__hl')) return;
      localStorage.clear();
      for (const [k, v] of Object.entries(sd)) localStorage.setItem(k, v);
      localStorage.setItem('__hl', '1');
    }, seed);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
    await page.clock.install({ time: st.at.getTime() });
    let res;
    try {
      await (st.open || home)(page, w);
      await wait(page, 500);
      res = await page.evaluate(measure, { noticeKind: st.notice || null, quick: st.quick !== false });
      const text = await page.evaluate(() => document.body.innerText);
      if (st.expect && !st.expect.test(text)) res.fails.push(`expected ${st.expect} on screen`);
      if (st.absent && st.absent.test(text)) res.fails.push(`not expected on screen: ${st.absent}`);
      if (st.banner) {
        const kind = await page.evaluate(() => document.querySelector('[data-guide="home-arcade"]')?.getAttribute('data-arcade'));
        if (kind !== st.banner) res.fails.push(`Arcade banner is "${kind}", expected "${st.banner}"`);
      }
      // A wheel and a finger swipe must not move anything.
      await page.mouse.move(w / 2, h / 2); await page.mouse.wheel(0, 800); await wait(page, 300);
      const cdp = await ctx.newCDPSession(page);
      const pt = (y) => [{ x: w / 2, y }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(h * 0.7) });
      for (let k = 1; k <= 8; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(h * 0.7 - k * h * 0.06) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait(page, 500);
      const moved = await page.evaluate(scrollTops);
      if (moved.length) res.fails.push(`moved by wheel/swipe: ${moved.join(', ')}`);
      if (moved.length) await page.evaluate(() => { for (const el of document.querySelectorAll('*')) el.scrollTop = 0; });
    } catch (e) { res = { fails: [`could not open: ${e.message.split('\n')[0]}`], blocks: [] }; }
    const file = path.join(OUT, `${st.name}-${w}x${h}.png`);
    await page.screenshot({ path: file }).catch(() => {});
    if (st.poster && !res.fails.some((f) => f.startsWith('could not open'))) {
      try {
        await page.locator('[data-guide="home-arcade"][data-arcade="soon"]').click({ timeout: 3000 });
        await wait(page, 1600); // the pop, the tag and the date block land
        const p = await page.evaluate(measurePoster);
        for (const f of p.fails) res.fails.push(f);
        if (!/DROPS[\s\S]*JAN 26[\s\S]*IN 6 DAYS/.test(p.text || '')) res.fails.push('poster date block is not DROPS / JAN 26 / IN 6 DAYS');
        if (!/THE DESTROYER/.test(p.text || '') || !/Opens Jan 26\. Finish all three to earn the DESTROYER title\./.test(p.text || '')) res.fails.push('poster title or footer not from the schedule');
        res.poster = p.card;
        await page.screenshot({ path: path.join(OUT, `${st.name}-poster-${w}x${h}.png`) }).catch(() => {});
        await page.locator('[data-announcement="coming-soon"] button', { hasText: 'GOT IT' }).click({ timeout: 3000 });
        await wait(page, 1800);
        const after = await page.evaluate(() => ({
          poster: !!document.querySelector('[data-announcement]'),
          home: !!document.querySelector('.hm-col'),
          arcade: !!document.querySelector('[data-guide="ar-carousel"]'),
          text: document.body.innerText,
        }));
        if (after.poster) res.fails.push('poster still open after GOT IT');
        if (after.home) res.fails.push('still on Home after the poster closed');
        if (st.poster === 'arcade' && !after.arcade) res.fails.push('the Training Arcade is not showing after the poster closed');
        if (st.poster === 'concept' && (after.arcade || !/THE DESTROYER/.test(after.text))) res.fails.push("the drop's own page is not showing after the poster closed (owner preview)");
        await page.screenshot({ path: path.join(OUT, `${st.name}-after-poster-${w}x${h}.png`) }).catch(() => {});
      } catch (e) { res.fails.push(`poster step: ${e.message.split('\n')[0]}`); }
    }
    if (errors.length) res.fails.push(`page errors: ${errors.join(' | ')}`);
    const ok = !res.fails.length;
    if (!ok) failures++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${st.name} @${w}x${h}`);
    for (const f of res.fails) console.log(`       ✗ ${f}`);
    report.push({ state: st.name, size: `${w}x${h}`, file, fails: res.fails, blocks: res.blocks, notice: res.notice, poster: res.poster });
    await ctx.close();
  }
}
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ base: BASE, at: new Date().toISOString(), results: report }, null, 2));
await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall states locked');
process.exit(failures ? 1 : 0);
