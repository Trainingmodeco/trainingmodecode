// Training Camp per discipline (the owner, 2026-12-18: "It shouldn't have the
// same level for each discipline. It should have the specific level that
// they're at per discipline."): each of Boxing, Kickboxing, Muay Thai and MMA
// has its own level, title flag and S1/S2 state; the old single camp moves to
// ONE discipline on the first read (the latest camp session's, else the
// profile's, else Boxing), once, keeping the old keys; the stars read only the
// discipline's own rows; and every caller asks for the discipline it shows.
// Run with `npm run test:camp-disc`.
const store = new Map();
let campWrites = 0;
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (k === 'tm_camp_v2') campWrites++; store.set(k, String(v)); },
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
  key: (i) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
};
globalThis.localStorage = ls;
globalThis.window = { localStorage: ls, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } };
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };

const fs = await import('node:fs');
const C = await import('../components/training-mode/data/campProgress.js');
const CS = await import('../components/training-mode/data/campSessions.js');
const UP = await import('../components/training-mode/data/userProfile.js');
const N = await import('../components/training-mode/data/pathNextUp.js');
const CB = await import('../components/training-mode/data/comeback.js');
const { SYNC_KEYS } = await import('../components/training-mode/data/cloudSync.js');
const { campLevels } = await import('../components/training-mode/protocol/content.ts');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const section = (t) => console.log(`\n${t}`);
const levels = () => Object.fromEntries(C.CAMP_DISCIPLINES.map((d) => [d, C.loadCampProgress(d)]));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// A fresh phone: nothing stored, the profile's pick (or none).
const fresh = (disc) => { store.clear(); UP.saveProfile(disc ? { discipline: disc } : {}); campWrites = 0; };
const legacy = (level, { done = false, sessions = null } = {}) => {
  store.set('tm_camp_progress', String(level));
  if (done) { store.set('tm_camp_complete', '1'); store.set('tm_camp_complete_at', '2026-12-01T10:00:00.000Z'); }
  if (sessions) store.set('tm_camp_sessions', typeof sessions === 'string' ? sessions : JSON.stringify(sessions));
};
const lastSession = (kind, disc) => store.set('tm_last_session_v1', JSON.stringify({ kind, cfg: { level: 3 }, disc, at: Date.now() }));
const campRow = (level, slot, disc) => ({ id: `r${level}${slot}${disc || ''}`, type: 'Training Camp', completedAt: '2026-12-10T10:00:00.000Z', completedCount: 6, totalCount: 6, xpEarned: 100, campLevel: level, camp: { slot, verified: true, cut: 0, startedAt: '2026-12-10T09:30:00.000Z', ...(disc ? { disc } : {}) } });

section('a new athlete: four camps at level 1');
fresh('MMA');
check('every discipline at level 1, none complete', eq(levels(), { Boxing: 1, Kickboxing: 1, 'Muay Thai': 1, MMA: 1 }) && C.CAMP_DISCIPLINES.every((d) => !C.isCampComplete(d)));
check('no old camp to own the old rows', C.readCampStore().legacyDisc === null);

section('per-discipline advance, each on its own');
check('clearing Boxing L1 moves Boxing to 2', C.completeCampLevel(1, 'Boxing') === 2);
C.completeCampLevel(1, 'Kickboxing'); C.completeCampLevel(2, 'Kickboxing');
for (let l = 1; l <= 4; l++) C.completeCampLevel(l, 'MMA');
check('Boxing 2, Kickboxing 3, Muay Thai 1, MMA 5', eq(levels(), { Boxing: 2, Kickboxing: 3, 'Muay Thai': 1, MMA: 5 }), JSON.stringify(levels()));
check('replaying an earlier level never moves the cursor', C.completeCampLevel(1, 'MMA') === 5 && C.loadCampProgress('MMA') === 5);
check('a level ahead of the cursor is not skipped to by another discipline', C.completeCampLevel(4, 'Muay Thai') === 5 && C.loadCampProgress('Boxing') === 2);
C.resetCampProgress('Muay Thai');
check('resetting one discipline leaves the others', eq(levels(), { Boxing: 2, Kickboxing: 3, 'Muay Thai': 1, MMA: 5 }));
check('names as the tabs or the content keys spell them', C.loadCampProgress('mma') === 5 && C.loadCampProgress('muay_thai') === 1 && C.loadCampProgress('KICKBOXING') === 3);
check('left out: the stored profile discipline (MMA here), not Boxing', C.loadCampProgress() === 5);
UP.saveProfile({ ...UP.loadProfile(), discipline: 'Kickboxing' });
check('… and follows the pick', C.loadCampProgress() === 3);

section('completion per discipline');
for (let l = 5; l <= 11; l++) C.completeCampLevel(l, 'MMA');
check('MMA at 12, the cap', C.completeCampLevel(12, 'MMA') === 12);
check('the title won in MMA: true once', C.markCampComplete('MMA') === true && C.markCampComplete('MMA') === false);
check('MMA complete with its time; Boxing and Kickboxing not', C.isCampComplete('MMA') && typeof C.campCompletedAt('MMA') === 'string' && !C.isCampComplete('Boxing') && !C.isCampComplete('Kickboxing') && C.campCompletedAt('Boxing') === null);
check('the best camp is the won one', C.bestCamp().disc === 'MMA' && C.bestCamp().done);

section('S1/S2 per discipline');
CS.markCampSessionDone(4, 's1', 'Boxing');
check('S1 of L4 in Boxing is not S1 of L4 in MMA', CS.campSessionState(4, 'Boxing').s1 === true && !CS.campSessionState(4, 'MMA').s1);
const st = CS.markCampSessionDone(4, 's2', 'Boxing');
check('both sessions: the level\'s state says so', st.s1 && st.s2);
check('the default is the profile discipline (Kickboxing): nothing there', eq(CS.loadCampSessions(), {}));
CS.resetCampSessions('Boxing');
check('reset clears that discipline\'s sessions only', eq(CS.loadCampSessions('Boxing'), {}) && C.loadCampProgress('Boxing') === 2);

section('migration: global level 5, last camp session in MMA');
fresh('Boxing');
legacy(5, { sessions: { 4: { s1: true, s2: true }, 5: { s1: true } } });
lastSession('camp', 'MMA');
check('MMA gets level 5, the others 1', eq(levels(), { Boxing: 1, Kickboxing: 1, 'Muay Thai': 1, MMA: 5 }), JSON.stringify(levels()));
check('… and its S1/S2 state', CS.campSessionState(5, 'MMA').s1 === true && !CS.campSessionState(5, 'Boxing').s1);
check('the old keys are untouched', store.get('tm_camp_progress') === '5' && JSON.parse(store.get('tm_camp_sessions'))[5].s1 === true);
check('MMA owns the rows banked before per-discipline camps', C.readCampStore().legacyDisc === 'MMA');

section('second run: a no-op');
const before = store.get('tm_camp_v2');
campWrites = 0;
UP.saveProfile({ ...UP.loadProfile(), discipline: 'Kickboxing' });
lastSession('timer', 'Kickboxing');
levels(); C.readCampStore(); CS.loadCampSessions('MMA');
check('reads after the migration write nothing', campWrites === 0 && store.get('tm_camp_v2') === before);
check('a later profile change does not move the old camp', eq(levels(), { Boxing: 1, Kickboxing: 1, 'Muay Thai': 1, MMA: 5 }));

section('migration: no camp session on record, profile Kickboxing');
fresh('Kickboxing');
legacy(7, { done: false });
check('Kickboxing gets level 7', eq(levels(), { Boxing: 1, Kickboxing: 7, 'Muay Thai': 1, MMA: 1 }), JSON.stringify(levels()));
fresh('Muay Thai');
legacy(12, { done: true });
lastSession('timer', 'Boxing');   // the last session was not a camp session: says nothing
check('a won camp moves whole (level, title, time) to the profile\'s Muay Thai', C.loadCampProgress('Muay Thai') === 12 && C.isCampComplete('Muay Thai') && C.campCompletedAt('Muay Thai') === '2026-12-01T10:00:00.000Z' && !C.isCampComplete('Boxing'));
fresh(null);
legacy(3);
check('no profile pick either: Boxing', eq(levels(), { Boxing: 3, Kickboxing: 1, 'Muay Thai': 1, MMA: 1 }));
fresh('Boxing');
legacy(6);
store.set('tm_user_stats', JSON.stringify({ xp: 10, sessions: [campRow(5, 's1', 'Kickboxing'), { type: 'Fight Focus', completedAt: '2026-12-11T10:00:00.000Z' }] }));
lastSession('camp', 'MMA');
check('a camp row that records its discipline wins over Home\'s last session', C.loadCampProgress('Kickboxing') === 6 && C.loadCampProgress('MMA') === 1);
fresh('MMA');
check('nothing old: nothing moves, everyone at 1', eq(levels(), { Boxing: 1, Kickboxing: 1, 'Muay Thai': 1, MMA: 1 }));

section('migration: corrupt storage');
fresh('Boxing');
store.set('tm_camp_progress', 'abc'); store.set('tm_camp_complete', 'yes'); store.set('tm_camp_sessions', '{bad json');
check('unreadable old keys: no progress, no throw', eq(levels(), { Boxing: 1, Kickboxing: 1, 'Muay Thai': 1, MMA: 1 }));
fresh('Boxing');
store.set('tm_camp_progress', '99'); store.set('tm_camp_sessions', JSON.stringify({ 4: { s1: true, s2: 'yes' }, 99: { s1: true }, x: 1, 5: null }));
check('a level past 12 reads 12; only real S1/S2 flags of real levels are kept', C.loadCampProgress('Boxing') === 12 && eq(CS.loadCampSessions('Boxing'), { 4: { s1: true } }));
fresh('Boxing');
store.set('tm_camp_progress', '-4');
check('a level under 1 reads 1', C.loadCampProgress('Boxing') === 1);
fresh('Boxing');
legacy(4);
lastSession('camp', 'MMA');
store.set('tm_camp_v2', '{not json');
check('an unreadable new store is rebuilt from the old keys', C.loadCampProgress('MMA') === 4 && JSON.parse(store.get('tm_camp_v2')).v === 2);
store.set('tm_camp_v2', JSON.stringify({ v: 2, legacyDisc: 'MMA', legacySig: C.readCampStore().legacySig, discs: { MMA: { level: 'x', done: 'yes', sessions: [1] }, Boxing: null, Kickboxing: { level: 40 } } }));
check('junk inside the store is cleaned per discipline', eq(levels(), { Boxing: 1, Kickboxing: 12, 'Muay Thai': 1, MMA: 1 }) && !C.isCampComplete('MMA') && eq(CS.loadCampSessions('MMA'), {}));
store.set('tm_user_stats', '{broken');
store.set('tm_last_session_v1', '{broken');
fresh('Boxing'); legacy(2);
store.set('tm_user_stats', '{broken'); store.set('tm_last_session_v1', '{broken');
check('broken stats and last session: the profile pick', C.loadCampProgress('Boxing') === 2);
{
  // Storage that throws on every call: the camp still reads level 1.
  const saved = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  let ok = true;
  try { ok = C.loadCampProgress('MMA') === 1 && C.isCampComplete('MMA') === false && C.completeCampLevel(1, 'MMA') >= 1 && C.loadCampProgress('MMA') === 1; } catch { ok = false; }
  globalThis.localStorage = saved;
  check('blocked storage: no throw, level 1 (a clear that cannot be saved is not kept)', ok);
}

section('the old keys rewritten after the migration (a restore from an older build)');
fresh('Boxing');
legacy(3);
lastSession('camp', 'Muay Thai');
C.completeCampLevel(3, 'Muay Thai');
C.completeCampLevel(1, 'Boxing');
check('Muay Thai at 4 after the migration', C.loadCampProgress('Muay Thai') === 4);
legacy(6, { sessions: { 6: { s1: true } } });
check('the further progress is folded into the owner (6), others kept', eq(levels(), { Boxing: 2, Kickboxing: 1, 'Muay Thai': 6, MMA: 1 }) && CS.campSessionState(6, 'Muay Thai').s1 === true);
legacy(2);
check('an older restore never takes progress away', C.loadCampProgress('Muay Thai') === 6);

section('the stars read the discipline\'s own rows');
fresh('Boxing');
legacy(5);
lastSession('camp', 'MMA');
const rows = [campRow(2, 'one', null), campRow(3, 'one', 'Boxing'), campRow(3, 'one', 'MMA'), { type: 'Training Camp', campLevel: 2, completedAt: '2026-12-01T00:00:00.000Z' }, { type: 'Fight Focus' }];
const ids = (rs) => rs.map((r) => r.id || r.type).join();
check('MMA: the old row (no discipline) and its own, plus rows that are not camp runs',
  ids(C.campRowsFor(rows, 'MMA')) === ids([rows[0], rows[2], rows[3], rows[4]]), ids(C.campRowsFor(rows, 'MMA')));
check('Boxing: its own row only, plus rows that are not camp runs', ids(C.campRowsFor(rows, 'Boxing')) === ids([rows[1], rows[3], rows[4]]));

section('callers ask for the discipline they show');
// NEXT UP: the camp of the last camp session's discipline, at its own level.
fresh('Boxing');
C.completeCampLevel(1, 'Boxing');
for (let l = 1; l <= 2; l++) C.completeCampLevel(l, 'Kickboxing');
for (let l = 1; l <= 4; l++) C.completeCampLevel(l, 'MMA');
lastSession('camp', 'Kickboxing');
let nu = N.loadNextUp();
check('NEXT UP after a Kickboxing camp session: Kickboxing, level 3', nu?.kind === 'camp' && nu.disc === 'Kickboxing' && nu.number === 3, JSON.stringify(nu));
lastSession('camp', 'MMA');
nu = N.loadNextUp();
check('… after an MMA one: MMA, level 5', nu?.disc === 'MMA' && nu.number === 5);
const calls = [];
N.openNextUp(nu, { goTrainingCamp: (d) => calls.push(d) });
check('its tap makes MMA the pick, so the map opens on MMA\'s level', calls[0] === 'MMA' && UP.loadProfile().discipline === 'MMA' && N.takePathFocus('camp'));
// The camp end screen's stars: the session's discipline.
check('end stars: level 2 cleared in Boxing reads stars; level 2 not cleared in Muay Thai reads none',
  N.campSessionEndStars({ level: 2, discipline: 'Kickboxing', sessionValid: true }, [campRow(2, 'one', 'Kickboxing')]) !== null
  && N.campSessionEndStars({ level: 2, discipline: 'Muay Thai', sessionValid: true }, [campRow(2, 'one', 'Muay Thai')]) === null);
check('end stars read the discipline\'s own rows: an MMA run does not star Kickboxing',
  N.campSessionEndStars({ level: 1, discipline: 'Kickboxing', sessionValid: true }, [campRow(1, 'one', 'MMA')])?.stars === 1
  && N.campSessionEndStars({ level: 1, discipline: 'MMA', sessionValid: true }, [campRow(1, 'one', 'MMA')])?.stars === 3);
// Comeback: the camp of the current (profile) discipline.
{
  const DAY = 86400000, now = Date.parse('2026-12-18T12:00:00Z');
  store.set('tm_user_stats', JSON.stringify({ xp: 0, sessions: [
    { type: 'Fight Focus', completedAt: new Date(now - 60 * DAY).toISOString() },
    { type: 'Fight Focus', completedAt: new Date(now - 2 * DAY).toISOString() },
    { type: 'Fight Focus', completedAt: new Date(now - 1 * DAY).toISOString() },
  ] }));
  store.set('tm_comeback_v1', JSON.stringify({ cc: { nextAt: now + 99 * DAY } }));
  UP.saveProfile({ ...UP.loadProfile(), discipline: 'Kickboxing' });
  const a = CB.dueComeback(now);
  UP.saveProfile({ ...UP.loadProfile(), discipline: 'MMA' });
  const b = CB.dueComeback(now);
  check('comeback names the current discipline\'s level (Kickboxing 3, MMA 5)', a?.view === 'camp' && a.level === 3 && b?.level === 5, JSON.stringify([a, b]));
}
// The screens, read from their source: each passes its discipline.
const src = (f) => fs.readFileSync(new URL(`../components/training-mode/${f}`, import.meta.url), 'utf8');
const app = src('App.jsx'), map = src('TrainingCampMap.jsx'), hub = src('FightModeHub.jsx'), tro = src('data/fightTrophies.js'), router = src('ScreenRouter.jsx');
const noBare = (s) => !/\b(loadCampProgress|isCampComplete|loadCampSessions|markCampComplete|campCompletedAt|resetCampProgress)\(\)/.test(s)
  && !/\bcompleteCampLevel\(level\)/.test(s) && !/\bcampSessionState\(level\)/.test(s) && !/\bmarkCampSessionDone\(level, '?s?[12a-z]*'?\)/.test(s);
check('App: every camp read and write passes the session\'s discipline', noBare(app)
  && (app.match(/campDiscipline\)/g) || []).length >= 10 && /const campDiscipline = campCtx\?\.discipline;/.test(app));
check('App: new camp rows record their discipline', (app.match(/disc: campDisc\(campDiscipline\)/g) || []).length === 2);
check('the camp map reads the picked tab\'s camp, and again on a switch', noBare(map)
  && /loadCampProgress\(discipline\), \[discipline\]/.test(map) && /isCampComplete\(discipline\), \[discipline\]/.test(map)
  && /loadCampSessions\(discipline\), \[discipline\]/.test(map) && /campRowsFor\(allRows, discipline\)/.test(map));
check('the hub card shows the tabs\' discipline', noBare(hub) && /loadCampProgress\(disc\)/.test(hub));
check('trophies count the furthest camp (an athlete\'s trophy never goes with a tab)', /bestCamp\(\)/.test(tro) && !/loadCampProgress/.test(tro));
check('RETRY carries the session\'s discipline to the map', /requestCampRetry\(r\.level, r\.discipline\)/.test(router));
check('the new store is synced (the old keys stay listed)', SYNC_KEYS.includes('tm_camp_v2') && SYNC_KEYS.includes('tm_camp_progress'));
check('the camp\'s levels are the twelve the store caps at', campLevels.length === C.CAMP_LEVELS);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
