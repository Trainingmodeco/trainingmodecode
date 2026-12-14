// Extra capture states for the website packs. How: copy scripts/retention-preview.mjs, add to BASE_KEYS tm_first_tips_v1 (all tips seen),
// tm_concepts_v1 (drop pop-ups seen) and tm_comeback_v1 (nextAt far ahead), paste this block before "// ── run ──", serve dist/ (SPA fallback)
// and run with --sizes 390x844 --only "^(f1-home-mission-ready|f1-end-day-kept|f2-camp-path|f4-home-power-draining|f4-rusty-popup-male|w-.*)$".
// Tapes: seeded video links and the owner chip / link buttons hidden for the public look; Rush: the headless caption hidden.
// ── website release packs: extra states (appended to a copy of retention-preview) ──
// YOUR GO-TOS: last full week (Mon 9 - Sun 15 Nov): 3 Combo Coach, 2 Fight Focus (tagged), 1 Cardio;
// 3 and 2 weeks back some Quick Mission; this week Mon-Wed trained. 14+ days, 6+ sessions.
const typedRow = (weeksBack, idx, type, extra = {}) => { const d = monday(weeksBack); d.setDate(d.getDate() + idx); return row(d, type, extra); };
const GOTO_ROWS = () => [
  typedRow(3, 0, 'Quick Mission'), typedRow(3, 2, 'Quick Mission'), typedRow(2, 1, 'Quick Mission'), typedRow(2, 4, 'Fight Focus', { from: 'fightFocus' }),
  typedRow(1, 0, 'Combo Coach'), typedRow(1, 1, 'Fight Focus', { from: 'fightFocus' }), typedRow(1, 2, 'Combo Coach'), typedRow(1, 4, 'Combo Coach'),
  typedRow(1, 5, 'Fight Focus', { from: 'fightFocus' }), typedRow(1, 3, 'Cardio', { cardioType: 'run', completedCount: 1, totalCount: 1 }),
  typedRow(0, 0, 'Combo Coach'), typedRow(0, 1, 'Combo Coach'), typedRow(0, 2, 'Fight Focus', { from: 'fightFocus' }),
];
const GOTO_SEED = () => ({ tm_tapfx_off: '1', tm_user_profile: JSON.stringify(FIGHTER), tm_user_stats: stats(GOTO_ROWS(), 4100), tm_last_session_v1: JSON.stringify(FF_LAST) });

// Martial Monster (v2 saga, Fit / Fight): stages 1-5 cleared with 3, 3, 2, 1, 2 stars (one star per path); stage 6 is current.
const MM_PATHS = { 3: ['fight', 'fit', 'both'], 2: ['fit', 'fight'], 1: ['fit'] };
const MM_SEED = () => ({
  tm_tapfx_off: '1', tm_user_profile: JSON.stringify(FIGHTER), tm_user_stats: stats(history({ onTarget: 3, thisWeek: Math.min(2, todayIdx) }), 4200),
  tm_arcade_intro_seen: JSON.stringify({ 'martial-monster-protocol': true }),
  tm_arcade_progress: JSON.stringify(sagaProgress('martial-monster-protocol', Object.fromEntries([3, 3, 2, 1, 2].map((st, i) => [`ARC_MARTIALMONSTER_STG0${i + 1}`, stageEntry(i, { paths: MM_PATHS[st], stars: st })])))),
  tm_last_session_v1: JSON.stringify({ kind: 'arcade', cfg: { seriesId: 'martial-monster-protocol', title: 'Martial Monster', stageNumber: 5, mode: 'both', settings: { difficulty: 'normal', voiceCoach: true, sound: 'on' } }, disc: null, at: NOW_MS - DAY }),
});

// A coach-on Fight Focus (3 x 3 min) as the last session, the Surprise Rush demo on (owner preview).
const RUSH_LAST = { kind: 'timer', cfg: { difficulty: 'Normal', mode: 'Technical', rounds: 3, roundMin: 3, restSec: 60, voiceOn: true, rushMode: false, encouragement: 'normal', warmupMin: 0, ghostChallengeId: null }, disc: 'Boxing', at: NOW_MS - DAY };
const RUSH_SEED = () => ({ tm_tapfx_off: '1', tm_surprise_demo: '1', tm_user_profile: JSON.stringify(FIGHTER), tm_user_stats: stats(history({ onTarget: 3, thisWeek: Math.min(2, todayIdx) })), tm_last_session_v1: JSON.stringify(RUSH_LAST) });
async function rushBurst(page, w) {
  await home(page, w);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
  await page.locator('[data-guide="home-continue"] button.hm-go, [data-retention="todays-bout"] button.hm-go').first().click({ timeout: 4000 });
  for (let i = 0; i < 300; i++) {
    await page.clock.runFor(500);
    const t = await page.evaluate(() => document.body.innerText);
    if (/RUSH MODE/.test(t)) { await wait(page, 500); return; }
    const skip = page.getByRole('button', { name: /SKIP/ });
    if (/SKIP → START/.test(t) && await skip.count()) await skip.first().dispatchEvent('click', {}, { timeout: 2000 }).catch(() => {});
  }
  throw new Error('no RUSH MODE card');
}

const GHOST = () => JSON.stringify({ active: { id: 'relpack', kind: 'fight', from: 'friend', seen: false, disc: 'Boxing', offeredAt: NOW_MS, ghost: { totalStrikes: 312, createdAt: NOW_MS - 9 * DAY, source: { roundsConfig: { rounds: 3, roundSec: 180 }, difficulty: 'normal' } } }, lastOffered: {}, beaten: 0 });
const GHOST_SEED = () => ({ tm_tapfx_off: '1', tm_user_profile: JSON.stringify(FIGHTER), tm_user_stats: stats(history({ onTarget: 3, thisWeek: Math.min(2, todayIdx) })), tm_last_session_v1: JSON.stringify(FF_LAST), tm_ghost_challenge_v1: GHOST() });

async function openTapes(page, w) {
  await home(page, w);
  await page.locator('button[aria-label="FIGHT MODE"]').click({ timeout: 5000, position: { x: Math.max(8, w * 0.7), y: 120 } }); await wait(page, 1500);
  await page.locator('[data-guide="fh-tapes"]').first().scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  await page.locator('[data-guide="fh-tapes"]').first().click({ timeout: 4000 }); await wait(page, 1800);
}

STATES.push(
  { name: 'w-home-gotos', note: 'Home: YOUR GO-TOS row.', seed: GOTO_SEED, open: home, after: scrollTo('[data-guide="home-quick"]'), check: ['[data-guide="home-quick"]'], expect: /YOUR GO-TOS/ },
  { name: 'w-saga-path-mm', note: 'Martial Monster as a path with stars.', seed: MM_SEED, open: continueLast, check: ['[data-retention="path-map"]', 'header'] },
  { name: 'w-saga-replay-mm', note: 'Martial Monster replay sheet.', seed: MM_SEED, open: tapNode('[aria-label^="Stage 3,"]'), check: ['[data-retention="replay-sheet"]'] },
  { name: 'w-rush', note: 'Surprise Rush burst card.', seed: RUSH_SEED, open: rushBurst, check: [] },
  { name: 'w-ghost-stakes', note: 'Ghost challenge with stakes.', seed: GHOST_SEED, open: async (page, w) => { await page.goto(BASE, { waitUntil: 'networkidle' }); await wait(page, 2500); }, check: ['[role="alertdialog"]'], expect: /WIN[\s\S]*LOSE[\s\S]*DECLINE/ },
  { name: 'w-tapes', note: "Coach's Tapes shelf.", seed: FF_SEED(0), open: openTapes, check: [] },
);
