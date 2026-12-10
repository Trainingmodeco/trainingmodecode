// END in an Arcade player's stop prompt leaves the stage WITHOUT credit: the prompts say so ("Progress on this
// exercise will not be saved", "No cardio credit will be awarded"). It was written `onExit?.() || onSkip?.()`, but the
// session player's save-for-later returns nothing, so the skip ran as well: skip-and-complete banks the task, and on the
// last task of a stage (the cardio one, in every stage from 2 to 10) that is a full Fit Mode session, its XP and the
// block marked complete, after the athlete had left (owner check, 2026-12-10: a cardio stopped at 5 seconds paid 90 XP).
//
// The skip BUTTONS are a deliberate skip and keep calling onSkip. Only when no exit was handed in does END fall back to it.
export function leaveWithoutCredit({ onExit, onSkip } = {}) {
  if (typeof onExit === 'function') { onExit(); return 'exit'; }
  if (typeof onSkip === 'function') { onSkip(); return 'skip'; }
  return 'none';
}
