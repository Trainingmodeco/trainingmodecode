// The classic Arcade's end screen (ArcadeStageClearOverlay) picks one of its
// four screens from the result the player hands it. Pure, so the choice can be
// tested without rendering.
//
// A player's own flags win (invalid / partial / hardFail / missionFailed);
// otherwise the engine decides from the counts, the same resolveOutcome call
// every other mode uses. A result with no counts reads as 0 of 1, a fail: the
// normal (non-benchmark) clear used to carry none, so a cleared stage showed
// MISSION FAILED over a clear that was already saved. normalClearResult puts
// them on, the way ArcadeBenchmarkPlayer does.
import { resolveOutcome } from '../shared/sessionOutcome';

// → { verdict (null when a flag decided), screen: 'invalid'|'failed'|'partial'|'cleared' }
export function arcadeOverlayOutcome(result) {
  const flagged = result?.invalid === true || result?.partial === true
    || result?.hardFail === true || result?.missionFailed === true;
  const verdict = flagged ? null : resolveOutcome({
    completed: result?.completedTasks ?? result?.completedRounds,
    total: result?.totalTasks ?? result?.totalRounds,
    difficulty: result?.difficulty,
    integrityResult: result?.integrityResult,
    safetyFlag: result?.safetyFlag,
  });
  const isInvalid = result?.invalid === true || verdict?.outcome === 'validation_failed';
  const isPartial = result?.partial === true || verdict?.outcome === 'partial';
  const isHardFail = result?.hardFail === true || result?.missionFailed === true || verdict?.outcome === 'fail';
  const screen = isInvalid ? 'invalid' : isHardFail ? 'failed' : isPartial ? 'partial' : 'cleared';
  return { verdict, screen };
}

// The result of a normal stage cleared in full: every task of every block it
// ran is done (`taskCount`, at least 1), with the run's time and stars.
export function normalClearResult({ xp = 0, statRewards = null, taskCount = 1, ...run } = {}) {
  const n = Math.max(1, Math.round(Number(taskCount) || 0));
  return {
    invalid: false,
    rank: null,
    points: xp,
    xpEarned: xp,
    statRewards,
    ...run, // elapsedSeconds / stars / newBest from the timed run
    completedTasks: n,
    totalTasks: n,
  };
}

// The classic stage's clock (ArcadeSessionPlayer): best time and stars are
// the wall time from the end of the briefing to the clear. A RETRY starts the
// run again from its briefing, so it starts the clock again too: before, the
// retried run kept the first attempt's start, and its time (and stars)
// counted the failed run's minutes. For everyone (owner, 2026-11-23).
//   stageClockStart(startedAt, now): the briefing is done; a clock already
//     running (a resumed session) keeps its start.
//   STAGE_CLOCK_RETRY: the clock a RETRY leaves (none: the next briefing starts it).
//   stageElapsedSeconds(startedAt, now): whole seconds, or null with no clock.
export const STAGE_CLOCK_RETRY = null;
export function stageClockStart(startedAt, now = Date.now()) {
  return startedAt == null ? now : startedAt;
}
export function stageElapsedSeconds(startedAt, now = Date.now()) {
  return startedAt ? Math.round((now - startedAt) / 1000) : null;
}

// The clock across a restore (a kill, a phone call that closed the app). The
// clock's definition stays the one above: wall time since the briefing while
// the stage is open in the app, in-app pauses and the between-blocks prompt
// included (they always counted in a live run). What the app was dead for
// does not count. The player's autosave carries the elapsed milliseconds at
// the clock's start (clockStartedAt) and App stamps each stash with savedAt, so
// the elapsed time is current when the stash is made (savedStageElapsedMs); a
// restore starts the clock that far back (stageClockResume), so a run killed
// before its last task cannot buy a cheaper time. Before, a restore restarted
// the clock at the restore. The dead time between the stash and the restore is
// not counted (the stash is at most one 5 s autosave old).
//   stageElapsedMs(startedAt, now): ms since the start, or null with no clock.
//   stageClockResume(savedElapsedMs, now): the start for a restored run. An old
//     save without the field, or a bad value (not a number, negative, over
//     STAGE_CLOCK_MAX_MS), counts as 0: the clock starts at the restore.
export const STAGE_CLOCK_MAX_MS = 12 * 60 * 60 * 1000;
export function stageElapsedMs(startedAt, now = Date.now()) {
  return startedAt ? Math.max(0, now - startedAt) : null;
}
// The elapsed time a save recorded. The player reports the clock's START (wall ms) and App stamps the save
// with the time it was made (savedAt), so the value is current at the moment of the stash, however long the
// player had gone without a report (a cadence task or the cardio changes none of the state it reports while
// running). An older save that carried elapsedMs directly is still read; anything else gives null (a clock
// that starts at the restore).
export function savedStageElapsedMs(saved) {
  if (!saved || typeof saved !== 'object') return null;
  const { clockStartedAt, savedAt, elapsedMs } = saved;
  if (typeof clockStartedAt === 'number' && Number.isFinite(clockStartedAt) && clockStartedAt > 0
      && typeof savedAt === 'number' && Number.isFinite(savedAt) && savedAt >= clockStartedAt) return savedAt - clockStartedAt;
  return typeof elapsedMs === 'number' ? elapsedMs : null;
}
export function stageClockResume(savedElapsedMs, now = Date.now()) {
  const ms = typeof savedElapsedMs === 'number' && Number.isFinite(savedElapsedMs)
    && savedElapsedMs > 0 && savedElapsedMs <= STAGE_CLOCK_MAX_MS ? Math.round(savedElapsedMs) : 0;
  return now - ms;
}
