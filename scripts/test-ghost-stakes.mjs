// Ghost challenge stakes (retention switch `ghostStakes`,
// data/ghostChallenges STAKES): every outcome and amount, the taper by day,
// the decline floor guard at several XP levels (exactly at a level boundary
// too), once per challenge both ways, a reload mid-race, a race abandoned by
// closing the app, a friend's link, the analytics events, and the switch off
// leaving today's numbers exactly. Run with `npm run test:ghost`.
import fs from 'node:fs';

const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
const events = [];
globalThis.localStorage = ls;
globalThis.window = {
  localStorage: ls, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  location: { search: '', origin: 'https://example.test', pathname: '/', hash: '' },
  history: { replaceState() {} },
  plausible: (name, opts) => events.push({ name, props: opts?.props || {} }),
};
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };

const G = await import('../components/training-mode/data/ghostChallenges.js');
const U = await import('../components/training-mode/data/userStats.js');
const C = await import('../components/training-mode/data/concepts/index.js');
const R = await import('../components/training-mode/data/retentionFlags.js');
const { SYNC_KEYS } = await import('../components/training-mode/data/cloudSync.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const src = (p) => fs.readFileSync(new URL(`../components/training-mode/${p}`, import.meta.url), 'utf8');

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date('2026-12-01T12:00:00Z').getTime();
const KEY = 'tm_ghost_challenge_v1';
const xp = () => U.loadStats().xp || 0;
// loadStats caches; set the total through userStats so the cache agrees.
const putXp = (n) => { U.addBonusXp(n - xp()); };
const ghost = { ghostId: 'g-own-1', ownerName: 'You', ownerId: 'me', createdAt: T0 - 10 * DAY, totalStrikes: 412, buckets: [1], verified: true, source: { mode: 'fight_focus', disciplineOrCampaign: 'Boxing', difficulty: 'normal', roundsConfig: { rounds: 3, roundSec: 180 } } };
const run = { unit: 'mi', goal: 2, surface: 'gps', totalSec: 1100, createdAt: T0 - 10 * DAY, ghostId: 'r-1' };
const fightCh = (extra = {}) => ({ id: 'c1', kind: 'fight', from: 'self', ghost, disc: 'Boxing', offeredAt: T0, ...extra });
const cardioCh = (extra = {}) => ({ id: 'c2', kind: 'cardio', from: 'self', run, offeredAt: T0, ...extra });
const seed = (active) => { ls.setItem(KEY, JSON.stringify({ active, lastOffered: {}, beaten: 0, toast: null })); };
const state = () => JSON.parse(ls.getItem(KEY));
// Off is the classic app (tm_classic_ui=1, no owner preview): the switch is on for everyone since 2026-12-13.
const reset = (on = true, startXp = 1234) => { store.clear(); events.length = 0; C.setOwnerPreview(on); if (!on) store.set('tm_classic_ui', '1'); putXp(startXp); };
const last = (name) => [...events].reverse().find((e) => e.name === name);

console.log('constants and switch');
check('STAKES live in one place: participation 40, decline 10', G.STAKES.participation === 40 && G.STAKES.declineCost === 10);
store.clear();
check('ghostStakes is on for everyone (2026-12-13)', R.retentionOn('ghostStakes') === true);
reset(false);
check('ghostStakes is off with the classic screens (tm_classic_ui=1, no preview)', R.retentionOn('ghostStakes') === false);
reset(true);
check('ghostStakes is on in the owner preview', R.retentionOn('ghostStakes') === true);
check('tm_ghost_challenge_v1 is synced', SYNC_KEYS.includes(KEY));

console.log('taper by day (participation like the bonus)');
for (const [d, bonus, part] of [[0, 50, 40], [3, 50, 40], [4, 25, 20], [6, 25, 20], [7, 0, 0], [20, 0, 0]]) {
  const ch = fightCh();
  const now = T0 + d * DAY + 60 * 1000;
  check(`day ${d}: bonus ${bonus}, participation ${part}`, G.bonusFor(ch, now) === bonus && G.participationFor(ch, now) === part, `${G.bonusFor(ch, now)}/${G.participationFor(ch, now)}`);
}

console.log('level floor');
check('floor of 0 XP is 0', U.levelFloorXp(0) === 0);
check('floor of 499 is 0', U.levelFloorXp(499) === 0);
check('floor of 500 (exactly level 2) is 500', U.levelFloorXp(500) === 500);
check('floor of 1234 is 1000', U.levelFloorXp(1234) === 1000);

console.log('decline: cost and floor guard');
for (const [have, cost] of [[0, 0], [5, 5], [10, 10], [1234, 10], [500, 0], [503, 3], [510, 10], [1000, 0], [1009, 9], [12000, 0]]) {
  reset(true, have);
  seed(fightCh());
  const shown = G.declineCostFor(G.getActiveChallenge());
  const lvl = U.getLevel(xp());
  const taken = G.declineChallenge(T0 + 60 * 1000);
  check(`at ${have} XP: shows -${cost}, takes ${cost}, level kept`, shown === cost && taken === cost && xp() === have - cost && U.getLevel(xp()) === lvl, `shown ${shown} taken ${taken} xp ${xp()}`);
}
reset(true, 1234);
seed(fightCh());
G.declineChallenge(T0 + 1000);
check('a declined challenge stays live', G.getActiveChallenge()?.id === 'c1' && G.getActiveChallenge().declinedAt);
check('second decline is free', G.declineChallenge(T0 + 2000) === 0 && xp() === 1224);
check('...and the modal shows no cost now', G.declineCostFor(G.getActiveChallenge()) === 0);
check('decline events carry the amount (-10, then 0)', events.filter((e) => e.name === 'ghost_challenge_declined').map((e) => e.props.xp).join() === '-10,0');
check('Home toast names the cost once', G.consumeGhostNudge(T0 + 3000)?.text === '−10 XP · IT’LL WAIT.' && G.consumeGhostNudge(T0 + 4000) === null);
reset(true, 1234);
seed(fightCh({ startedAt: T0, raceOpen: true }));
check('no decline cost once the race was started', G.declineCostFor(G.getActiveChallenge()) === 0 && G.declineChallenge(T0 + 1000) === 0 && xp() === 1234);

console.log('accept then win');
reset(true, 1234);
seed(fightCh());
G.acceptChallenge(T0 + 1000);
check('accept is recorded once', state().active.acceptedAt === T0 + 1000 && (G.acceptChallenge(T0 + 5000), state().active.acceptedAt === T0 + 1000));
check('accepted event carries the stakes', last('ghost_challenge_accepted')?.props.win === 90 && last('ghost_challenge_accepted')?.props.lose === 40 && last('ghost_challenge_accepted')?.props.decline === 10);
check('race starts on the challenge ghost only', !G.markRaceStarted('fight', { ghostId: 'other' }, T0 + 2000) && G.markRaceStarted('fight', ghost, T0 + 2000));
let r = G.settleChallenge('fight', ghost, 'victory', { at: T0 + 3000 }, T0 + 3000);
check('win pays bonus 50 + participation 40 = 90', r?.xp === 90 && r.bonus === 50 && r.participation === 40 && xp() === 1324, JSON.stringify(r));
check('win settles the challenge and counts a hunt', G.getActiveChallenge() === null && G.ghostHunter().beaten === 1);
check('won event with amounts', last('ghost_challenge_won')?.props.xp === 90);
check('a second settle (double tap) pays nothing', G.settleChallenge('fight', ghost, 'victory', { at: T0 + 3000 }, T0 + 3500) === null && xp() === 1324);

console.log('accept then lose, re-accept, then win');
reset(true, 1234);
seed(fightCh());
G.acceptChallenge(T0);
G.markRaceStarted('fight', ghost, T0 + 1000);
r = G.settleChallenge('fight', ghost, 'defeat', { at: T0 + 2000 }, T0 + 2000);
check('loss pays participation 40', r?.lost && r.xp === 40 && xp() === 1274, JSON.stringify(r));
check('a loss leaves the ghost waiting', G.getActiveChallenge()?.id === 'c1');
check('lost event with amount', last('ghost_challenge_lost')?.props.xp === 40);
check('the same result again pays nothing', G.settleChallenge('fight', ghost, 'defeat', { at: T0 + 2000 }, T0 + 2100) === null && xp() === 1274);
G.acceptChallenge(T0 + DAY);
G.markRaceStarted('fight', ghost, T0 + DAY);
r = G.settleChallenge('fight', ghost, 'defeat', { at: T0 + DAY + 1 }, T0 + DAY + 1);
check('a second loss pays participation 0 (once per challenge)', r?.lost && r.xp === 0 && xp() === 1274, JSON.stringify(r));
check('the modal now shows LOSE +0 and WIN = bonus only', G.stakesFor(G.getActiveChallenge(), T0 + DAY).lose === 0 && G.stakesFor(G.getActiveChallenge(), T0 + DAY).win === 50);
G.markRaceStarted('fight', ghost, T0 + 2 * DAY);
r = G.settleChallenge('fight', ghost, 'victory', { at: T0 + 2 * DAY + 1 }, T0 + 2 * DAY + 1);
check('a later win pays the bonus only', r?.xp === 50 && r.participation === 0 && xp() === 1324, JSON.stringify(r));

console.log('quit after the start, and before it');
reset(true, 1234);
seed(fightCh());
check('no start, no participation: an END with no race pays nothing', G.settleChallenge('fight', ghost, 'quit', {}, T0 + 1000) === null && xp() === 1234);
G.markRaceStarted('fight', ghost, T0 + 2000);
r = G.settleChallenge('fight', ghost, 'quit', {}, T0 + 3000);
check('quit after the start pays participation', r?.lost && r.xp === 40 && xp() === 1274);
check('quit event says so', last('ghost_challenge_lost')?.props.quit === true);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 5000);
r = G.settleChallenge('fight', ghost, 'victory', { at: T0 + 1000 }, T0 + 6000);
check('an older battle\'s win does not count for this race (a quit instead)', r?.lost && r.xp === 40 && G.getActiveChallenge()?.id === 'c1');

console.log('taper on a late result');
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 5 * DAY);
r = G.settleChallenge('fight', ghost, 'defeat', {}, T0 + 5 * DAY + 1000);
check('day 5 loss pays 20', r?.xp === 20 && xp() === 1254);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 5 * DAY);
r = G.settleChallenge('fight', ghost, 'victory', {}, T0 + 5 * DAY + 1000);
check('day 5 win pays 25 + 20', r?.xp === 45 && xp() === 1279);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 9 * DAY);
r = G.settleChallenge('fight', ghost, 'victory', {}, T0 + 9 * DAY + 1000);
check('day 9 win: pride only (0)', r?.xp === 0 && xp() === 1234 && G.ghostHunter().beaten === 1);

console.log('reload mid-race and a race abandoned by closing the app');
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0);
// A reload re-reads everything from storage (the module keeps no state).
check('started race is persisted', state().active.raceOpen === true && state().active.startedAt === T0);
check('reload 10 min in: nothing paid, race still open', G.settleAbandoned(T0 + 10 * 60 * 1000) === 0 && state().active.raceOpen === true && xp() === 1234);
r = G.settleChallenge('fight', ghost, 'victory', { at: T0 + 20 * 60 * 1000 }, T0 + 20 * 60 * 1000);
check('the resumed race finishes as a win and pays 90', r?.xp === 90 && xp() === 1324);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0);
check('closed app: next open after 90 min counts a loss (40)', G.settleAbandoned(T0 + 91 * 60 * 1000) === 40 && xp() === 1274 && state().active.raceOpen === false);
check('...once', G.settleAbandoned(T0 + 3 * 60 * 60 * 1000) === 0 && xp() === 1274);
check('abandoned event', last('ghost_challenge_lost')?.props.abandoned === true);
reset(true, 1234);
seed(fightCh());
check('accepted but never started: no award on the next open', (G.acceptChallenge(T0), G.settleAbandoned(T0 + 5 * 60 * 60 * 1000)) === 0 && xp() === 1234);
reset(true, 1234);
seed(cardioCh());
G.markRaceStarted('cardio', { unit: 'mi', goal: 2, surface: 'gps' }, T0);
check('a run keeps 12 h to resume', G.settleAbandoned(T0 + 2 * 60 * 60 * 1000) === 0 && G.settleAbandoned(T0 + 13 * 60 * 60 * 1000) === 40);

console.log('cardio');
reset(true, 1234);
seed(cardioCh());
check('another distance is not the challenge run', !G.markRaceStarted('cardio', { unit: 'mi', goal: 3, surface: 'gps' }, T0));
G.markRaceStarted('cardio', { unit: 'mi', goal: 2, surface: 'gps' }, T0);
r = G.settleChallenge('cardio', { unit: 'mi', goal: 2, surface: 'gps' }, 'defeat', {}, T0 + 1000);
check('cardio loss pays 40', r?.lost && r.xp === 40);
r = G.settleChallenge('cardio', { unit: 'mi', goal: 2, surface: 'gps' }, 'victory', {}, T0 + 2000);
check('cardio win then pays 50', r?.xp === 50 && xp() === 1324);

console.log('when a race has begun (no award for zero effort)');
check('start after 60 s', G.STAKES.startAfterSec === 60);
check('fight: the countdown is not a start', !G.fightRaceBegun({ roundIdx: 0, phase: 'round', countdown: '3', roundSec: 180, remaining: 180 }));
check('fight: 59 s into round 1 is not a start', !G.fightRaceBegun({ roundIdx: 0, phase: 'round', countdown: null, roundSec: 180, remaining: 121 }));
check('fight: 60 s into round 1 is a start', G.fightRaceBegun({ roundIdx: 0, phase: 'round', countdown: null, roundSec: 180, remaining: 120 }));
check('fight: round 1 over (rest or round 2) is a start', G.fightRaceBegun({ roundIdx: 0, phase: 'rest', countdown: null, roundSec: 30, remaining: 0 }) && G.fightRaceBegun({ roundIdx: 1, phase: 'round', countdown: '3', roundSec: 30, remaining: 30 }));
check('run: 59 s is not a start, 60 s is', !G.runRaceBegun({ running: true, elapsedSec: 59 }) && G.runRaceBegun({ running: true, elapsedSec: 60 }));
check('run: a paused or unstarted run is not a start', !G.runRaceBegun({ running: false, elapsedSec: 600 }) && !G.runRaceBegun(null));
reset(true, 1234);
seed(fightCh());
G.acceptChallenge(T0);
// The modal's FIGHT, the VS screen, then END at once: nothing marks the race.
check('accept then END before a minute of fighting pays nothing', G.settleChallenge('fight', ghost, 'quit', {}, T0 + 30 * 1000) === null && xp() === 1234);
check('...and nothing later on the next open', G.settleAbandoned(T0 + 20 * 60 * 60 * 1000) === 0 && xp() === 1234);
reset(true, 1234);
seed(cardioCh());
G.acceptChallenge(T0);
check('a run that never started (GPS denied, back out) pays nothing on the next open', G.settleAbandoned(T0 + 13 * 60 * 60 * 1000) === 0 && xp() === 1234);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 1000);
check('a resumed race keeps its first start', G.markRaceStarted('fight', ghost, T0 + 50 * 60 * 1000) && state().active.startedAt === T0 + 1000);

console.log('an abandoned race pays the taper of the day it was raced');
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 3 * DAY + 11 * 60 * 60 * 1000);
check('raced day 3, reopened day 4: full 40', G.settleAbandoned(T0 + 4 * DAY + 60 * 60 * 1000) === 40 && xp() === 1274);
reset(true, 1234);
seed(cardioCh());
G.markRaceStarted('cardio', { unit: 'mi', goal: 2, surface: 'gps' }, T0 + 3 * DAY);
check('raced day 3, reopened day 7: still 40', G.settleAbandoned(T0 + 7 * DAY) === 40 && xp() === 1274);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 5 * DAY);
check('raced day 5, reopened day 9: 20', G.settleAbandoned(T0 + 9 * DAY) === 20 && xp() === 1254);

console.log('the abandoned award is said on Home, once');
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0);
G.settleAbandoned(T0 + 2 * 60 * 60 * 1000);
check('Home toast names the award', G.consumeGhostNudge(T0 + 2 * 60 * 60 * 1000)?.text === '+40 XP · FOR RACING THE GHOST');
check('...once', G.consumeGhostNudge(T0 + 2 * 60 * 60 * 1000 + 1000) === null);
reset(true, 1234);
seed(fightCh());
G.markRaceStarted('fight', ghost, T0 + 9 * DAY);
G.settleAbandoned(T0 + 10 * DAY);
check('no toast when the award was 0', G.consumeGhostNudge(T0 + 10 * DAY) === null);

console.log('offers and a friend\'s link');
reset(true, 1234);
ls.setItem('tm_ghosts_v1', JSON.stringify({ best: { 'fight_focus|Boxing': ghost }, recent: [] }));
const offer = G.maybeOfferChallenge('Boxing', T0);
check('own ghost offered', offer?.from === 'self' && offer.kind === 'fight');
check('offered event with amounts', last('ghost_challenge_offered')?.props.win === 90 && last('ghost_challenge_offered')?.props.decline === 10);
reset(true, 1234);
const friend = { ...ghost, ghostId: 'g-friend', ownerName: 'Sam', ownerId: 'sam' };
const h = G.takeHaunt(friend, T0);
check('a friend\'s link becomes the live challenge', h.from === 'friend' && G.getActiveChallenge()?.ghost.ownerName === 'Sam');
check('friend offer event with amounts', last('ghost_challenge_offered')?.props.from === 'friend' && last('ghost_challenge_offered')?.props.lose === 40);
check('declining a friend costs the same, once', G.declineChallenge(T0 + 1000) === 10 && G.declineChallenge(T0 + 2000) === 0 && xp() === 1224);
G.markRaceStarted('fight', friend, T0 + 3000);
r = G.settleChallenge('fight', friend, 'victory', { at: T0 + 4000 }, T0 + 4000);
check('beating the friend pays 90', r?.xp === 90 && xp() === 1314);

console.log('switch off: today\'s numbers exactly');
reset(false, 1234);
seed(fightCh());
check('no stakes shown', G.declineCostFor(G.getActiveChallenge()) === 0);
check('decline is free', G.declineChallenge(T0 + 1000) === 0 && xp() === 1234 && G.getActiveChallenge()?.declinedAt);
check('decline event as before', JSON.stringify(last('ghost_challenge_declined')?.props) === JSON.stringify({ kind: 'fight' }));
check('Home toast as before', G.consumeGhostNudge(T0 + 2000)?.text === 'IT’LL WAIT. IT ALWAYS DOES.');
check('accept and start record nothing', (G.acceptChallenge(T0), !G.markRaceStarted('fight', ghost, T0)) && !state().active.acceptedAt && !state().active.startedAt);
check('a loss pays nothing and returns null', G.settleChallenge('fight', ghost, 'defeat') === null && G.settleChallenge('fight', ghost, 'quit') === null && xp() === 1234);
check('abandon pays nothing', G.settleAbandoned(T0 + 100 * DAY) === 0);
r = G.settleChallenge('fight', ghost, 'victory');
check('a win pays the bonus only, same shape as before', r && Object.keys(r).join() === 'bonus,hunter' && xp() === 1234 + r.bonus);
reset(false, 1234);
ls.setItem('tm_ghosts_v1', JSON.stringify({ best: { 'fight_focus|Boxing': ghost }, recent: [] }));
G.maybeOfferChallenge('Boxing', T0);
check('offer event as before', JSON.stringify(last('ghost_challenge_offered')?.props) === JSON.stringify({ kind: 'fight' }));
check('beaten event name as before', (G.settleChallenge('fight', ghost, 'victory'), !!last('ghost_challenge_beaten')));
reset(false, 1234);
G.takeHaunt({ ...ghost, ghostId: 'g-f2' }, T0);
check('haunt opens with no offer event', !last('ghost_challenge_offered'));

console.log('wiring');
const app = src('App.jsx');
check('App settles abandoned races on open', /settleAbandoned\(\);/.test(app));
check('App records an accept', /acceptChallenge\(\);/.test(app));
check('App settles a quit when the battle is not this race', /settleChallenge\('fight', c\.ghost, 'quit'\)/.test(app));
check('the VS screen no longer starts the race', !src('ScreenRouter.jsx').includes('markRaceStarted'));
const timer = src('FightFocusTimer.jsx');
check('the fight timer starts the race after real fighting', /fightRaceBegun\(\{ roundIdx, phase, countdown, roundSec, remaining \}\)/.test(timer) && /markRaceStarted\('fight', ghost\)/.test(timer));
check('a race fought to the bell says so (ghostBattled)', /ghostBattled: true/.test(timer));
const cardio = src('CardioMode.jsx');
const startFn = cardio.slice(cardio.indexOf('const startCardio = () => {'), cardio.indexOf('const startCardio = () => {') + 600);
check('the START tap no longer starts the race', !/markRaceStarted/.test(startFn));
check('the run clock starts the race (runRaceBegun)', /runRaceBegun\(st\)/.test(cardio) && /onState=\{onRunState\}/.test(cardio));
check('App: only a battle fought to the bell is this race', /fs\.ghostBattled && battle\?\.ghost\?\.ghostId/.test(app) && /ghostBattled: battleHere/.test(app));
const router = src('ScreenRouter.jsx');
check('router: no old battle shown for a quit', /session\.ghostBattled !== false/.test(router));
check('router: the plain summary gets the challenge line', /<SessionSummary[\s\S]*?challenge=\{session\.challengeWin\}/.test(router));
check('plain summary shows the quit line', src('SessionSummary.jsx').includes('XP FOR FIGHTING'));
const gc = src('GhostChallenge.jsx');
check('modal: FIGHT THE GHOST and DECLINE with its cost', gc.includes("'FIGHT THE GHOST'") && gc.includes('`DECLINE · −${stakes.decline} XP`'));
check('modal: no close button under stakes', /\{!stakesMode && <button[^>]*aria-label="Close"/.test(gc.replace(/\n\s*/g, ' ')));
check('modal: one answer only', /if \(answered\) return;/.test(gc));
check('modal: scrolls under stakes (answers never clipped)', /stakesMode \? \{ overflowX: 'hidden', overflowY: 'auto', overscrollBehavior: 'contain' \}/.test(gc));
check('modal: drops the art on a short screen', /const SHORT_SCREEN = 560;/.test(gc) && /\{!\(stakesMode && shortScreen\) && <div/.test(gc));
check('result screens show the line', src('shared/GhostResultScreen.jsx').includes('XP FOR FIGHTING') && src('CardioSummary.jsx').includes('XP for racing'));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
