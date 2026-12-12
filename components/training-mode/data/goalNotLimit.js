// A distance is a goal, not a limit (simplify.cardio, the owner's Cardio):
// a run with a goal distance does not end at the goal. The goal is marked
// once (a gold GOAL REACHED card and one short line), the run keeps tracking
// distance, time and pace, and STOP ends it as a completed run. Off the
// switch (`keepGoing` false) the run finishes at the goal, as it always has.
// Time goals, programmes and intervals are not touched by any of this.

// What the coach does at this distance:
//   'run'    nothing to do (no goal, short of it, or already past it)
//   'reach'  the goal was just reached: mark it, say the line, keep running
//   'finish' the goal ends the run (the switch is off)
export function goalStep({ dist, goal, keepGoing, reached }) {
  if (!(goal > 0) || !(dist >= goal - 1e-9)) return 'run';
  if (!keepGoing) return 'finish';
  return reached ? 'run' : 'reach';
}

// STOP after the goal is a completed run; before it, the run ended short.
export const stopCompletes = ({ keepGoing, reached }) => !!(keepGoing && reached);

// The time-only estimate (no GPS, no machine) was held at the goal because the
// goal ended the run; past a goal that is not a limit it keeps counting.
export const estimateShown = ({ estDist, goal, keepGoing }) => (!(goal > 0) || keepGoing ? estDist : Math.min(goal, estDist));

// The goal moment: what the card shows and what every goal-based verdict
// (target time, elite time, the ghost race, the ghost recorded for next time)
// is judged on, since those are all times AT the goal distance.
export function goalMark({ goal, elapsedSec }) {
  const sec = Math.round(Number(elapsedSec) || 0);
  return { sec, dist: goal, paceSec: goal > 0 ? sec / goal : null };
}

// A run that went past its goal is recorded as a ghost of the goal distance
// only: its time at the goal, its trace up to the goal (closed at the goal
// point), its splits up to the goal. A later race against it is the same run.
export function ghostAtGoal(result, mark) {
  if (!result || !mark || !(result.goal > 0)) return result;
  const g = result.goal;
  const trace = (result.trace || []).filter(p => p.t < mark.sec && p.d < g);
  trace.push({ t: mark.sec, d: g });
  return {
    ...result,
    completedTimeSeconds: mark.sec,
    completedDistance: g,
    trace,
    splits: (result.splits || []).filter(s => s.marker <= g + 1e-9),
  };
}
