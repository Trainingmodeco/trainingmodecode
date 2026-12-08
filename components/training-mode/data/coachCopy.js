// The coach's opening and closing lines. There used to be a COACH STYLE
// setting (Standard / Hype / Calm, plus an older Drill) with its own wording
// for each; the owner took the picker out of Settings on 2026-12-08, so every
// athlete hears the standard wording. A coachStyle an old profile still has
// saved is ignored on purpose (it is left in storage, not migrated).
const COPY = {
  sessionStart: {
    STANDARD: 'Quick Mission started.',
  },
  sessionComplete: {
    STANDARD: 'Mission complete. Good work.',
  },
  fightComplete: {
    STANDARD: 'Session complete. Good work.',
  },
};

export function getCoachCopy(key) {
  return COPY[key]?.STANDARD || '';
}
