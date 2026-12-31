// How hard Pad Work and Night Shift are (owner, 2026-12-25: they should unlock the way Practice and Fight Mode do).
// The athlete does not pick. It is the app's one rule (data/athleteLevel): the side's XP gives a level, and the level a
// tier. Everyone starts on EASY, NORMAL opens at level 3 and HARD at level 6. The games have three steps, so the app's
// ADVANCED (level 10) plays as HARD. Pad Work reads the Fight side, Night Shift the Fit side. A Beginner, or any
// profile, starts the same way: the XP decides, as in Combo Coach.
import { athleteStart, TIER_START_LEVEL } from './athleteLevel';

export const GAME_DIFFICULTIES = ['easy', 'normal', 'hard'];
// The athlete level that opens the step after this one, or null at the top.
const OPENS_AT = [TIER_START_LEVEL.NORMAL, TIER_START_LEVEL.HARD, null];

export function gameLevel(stats, side = 'fight') {
  const index = Math.min(athleteStart(stats, side).index, GAME_DIFFICULTIES.length - 1);
  return { index, difficulty: GAME_DIFFICULTIES[index], nextAt: OPENS_AT[index] };
}
