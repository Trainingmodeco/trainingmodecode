// A distance is a goal, not a limit (simplify.cardio): the pure rule in
// data/goalNotLimit.js, and a run that went past its goal flowing through
// everything that reads a finished run: the ghost recorded for next time
// (a ghost of the GOAL distance, timed at the goal), the run log (the real
// distance, the target verdict at the goal), the cardio session and its XP,
// the ghost race against it, and the spoken lines. Run with `npm run test:goal-limit`.
const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
globalThis.localStorage = ls;
globalThis.window = {
  localStorage: ls, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  location: { search: '', origin: 'https://example.test', pathname: '/', hash: '' },
  history: { replaceState() {} },
};
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };

const L = await import('../components/training-mode/data/goalNotLimit.js');
const RG = await import('../components/training-mode/data/runGhosts.js');
const RL = await import('../components/training-mode/data/runLog.js');
const CS = await import('../components/training-mode/data/cardioSessions.js');
const RC = await import('../components/training-mode/data/runCoach.js');

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { if (ok) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name} ${extra}`); } };

// ── 1 · the rule ────────────────────────────────────────────────────────────
check('1 no goal: always run', ['run'].includes(L.goalStep({ dist: 9, goal: null, keepGoing: true, reached: false })) && L.goalStep({ dist: 9, goal: 0, keepGoing: false, reached: false }) === 'run');
check('1 short of the goal: run (switch on or off)', L.goalStep({ dist: 2.99, goal: 3, keepGoing: true, reached: false }) === 'run' && L.goalStep({ dist: 2.99, goal: 3, keepGoing: false, reached: false }) === 'run');
check('1 switch off: the goal finishes the run, as today', L.goalStep({ dist: 3, goal: 3, keepGoing: false, reached: false }) === 'finish' && L.goalStep({ dist: 3.4, goal: 3, keepGoing: false, reached: false }) === 'finish');
check('1 switch on: the goal is reached once', L.goalStep({ dist: 3, goal: 3, keepGoing: true, reached: false }) === 'reach');
check('1 switch on, already reached: keep running', L.goalStep({ dist: 3.01, goal: 3, keepGoing: true, reached: true }) === 'run' && L.goalStep({ dist: 26, goal: 3, keepGoing: true, reached: true }) === 'run');
check('1 a float a hair short still reaches', L.goalStep({ dist: 3 - 1e-10, goal: 3, keepGoing: true, reached: false }) === 'reach');
check('1 STOP completes only past the goal, and only with the switch on',
  L.stopCompletes({ keepGoing: true, reached: true }) && !L.stopCompletes({ keepGoing: true, reached: false }) && !L.stopCompletes({ keepGoing: false, reached: true }));
check('1 the estimate is held at the goal only with the switch off',
  L.estimateShown({ estDist: 3.6, goal: 3, keepGoing: false }) === 3 && L.estimateShown({ estDist: 3.6, goal: 3, keepGoing: true }) === 3.6 && L.estimateShown({ estDist: 3.6, goal: null, keepGoing: false }) === 3.6);
const mark = L.goalMark({ goal: 3, elapsedSec: 1754.4 });
check('1 the goal mark: time, distance, pace at the goal', mark.sec === 1754 && mark.dist === 3 && Math.abs(mark.paceSec - 1754 / 3) < 1e-9);

// ── 2 · a 3-mile goal run to 3.62 miles ─────────────────────────────────────
const trace = [];
for (let t = 0; t <= 2120; t += 3) trace.push({ t, d: +(t / 585.6).toFixed(4) });
const result = {
  completed: true, freeRun: false, completedTimeSeconds: 2120, completedDistance: 3.62, distanceUnit: 'mi',
  gps: true, measured: true, surface: 'gps', avgPaceSec: 2120 / 3.62, targetPaceSec: 600, targetSec: 1800, eliteSec: 1200,
  beatTarget: 1754 <= 1800, beatElite: false, goal: 3, goalTimeSeconds: 1754, keptGoing: true,
  splits: [{ marker: 0.5, elapsedSec: 293 }, { marker: 1, elapsedSec: 586 }, { marker: 3, elapsedSec: 1754 }, { marker: 3.5, elapsedSec: 2050 }],
  trace, route: [], calories: 380, id: 'run-test-1', gaps: [], totalGapMs: 0, chase: null, bonuses: [], program: null,
};
const g = L.ghostAtGoal(result, mark);
check('2 the ghost is of the goal: time and distance at the goal', g.completedTimeSeconds === 1754 && g.completedDistance === 3);
check('2 the ghost trace ends at the goal point', g.trace[g.trace.length - 1].t === 1754 && g.trace[g.trace.length - 1].d === 3 && g.trace.every((p) => p.d <= 3 && p.t <= 1754));
check('2 the ghost splits stop at the goal', g.splits.every((s) => s.marker <= 3) && g.splits.length === 3);
check('2 the run itself is untouched', result.completedDistance === 3.62 && result.trace.length === trace.length);
const rec = RG.recordRunGhost(g);
check('2 recorded as a 3-mile ghost at 29:14', rec.ghost && rec.ghost.goal === 3 && rec.ghost.totalSec === 1754 && rec.newBest === true);
const best = RG.getRunGhost('mi', 3, 'best', 'gps');
check('2 the ghost is found for a 3-mile race', best && best.totalSec === 1754);
check('2 racing it: the ghost has 3 miles at its end, never past', RG.ghostDistanceAt(best, 1754) <= 3 + 1e-6 && RG.ghostDistanceAt(best, 5000) === 3 && Math.abs(RG.ghostTimeAt(best, 3) - 1754) < 3);

const logged = RL.logRun(result, { source: 'Cardio Mode', methodLabel: 'Running' });
check('2 the run log keeps the real distance and time', logged && logged.distance === 3.62 && logged.seconds === 2120 && logged.goal === 3);
check('2 the run log keeps the time at the goal for the target verdict', logged.goalSec === 1754 && logged.beatTarget === true);
const plain = RL.logRun({ ...result, id: 'run-test-2', goalTimeSeconds: undefined, keptGoing: undefined });
check('2 a run that stopped at its goal has no goal time (as today)', plain && plain.goalSec === undefined);

const session = CS.createCardioSession({
  sourceMode: 'Cardio Mode', cardioType: 'outdoor-run', methodLabel: 'Running', targetType: 'distance', targetTimeSeconds: null,
  targetDistance: 3, completedTimeSeconds: 2120, completedDistance: '3.62 mi', calories: 380, notes: '', completed: true, runId: logged.id,
});
const { xpEarned } = CS.logCardioSession(session, { awardXp: true });
check('2 the cardio session saves past the goal, with XP', session && Number.isFinite(xpEarned) && xpEarned > 0, `xp=${xpEarned}`);

// ── 3 · the lines ───────────────────────────────────────────────────────────
check('3 the goal line is one short sentence, no numbers', RC.GOAL_REACHED_LINE === 'Goal reached, keep going.' && !/\d/.test(RC.GOAL_REACHED_LINE));
const end = RC.freeRunEndLine({ dist: 3.62, unit: 'mi', elapsedSec: 2120 });
check('3 STOP past the goal says the whole run', /^Run complete\. 3 point 6 miles\. Your time: 35 minutes, 20 seconds\./.test(end), end);
check('3 the ghost verdict is at the goal time', RC.ghostFinishLine({ elapsedSec: 1754, ghostTotalSec: 1800, ownerId: 'me' }) === 'Ghost defeated. You beat your ghost: 46 seconds.');

console.log(`\ngoal, not a limit: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
