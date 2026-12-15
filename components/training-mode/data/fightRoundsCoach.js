import { generateFightFocusSession, generateComboCoachRoundPlans } from './sessionGenerator';
import { formatCall } from './strikeNumbering';
import { DISCIPLINES } from './comboMix';

// FIGHT ROUNDS' coach box (owner chose look D, 2026-12-15): the state mapping
// and the "you'll hear" preview, as plain functions so they can be tested.
//
// The mapping is the screen's own, unchanged:
//   COACH OFF                                   → 'jt' Just Train
//   COACH ON · "Calls the combos" (focus off)   → 'cc' Combo Coach
//   COACH ON · "Sets a focus each round"        → 'ff' Fight Focus
//   a ghost battle or a ghost challenge         → 'ff' (coach and focus forced on)
export function coachPath({ coach, focus, ghost = null, challenge = null }) {
  return ghost || challenge || (coach && focus) ? 'ff' : coach ? 'cc' : 'jt';
}
// The two-way choice the box shows for a path, and the focus flag a choice sets.
export const choiceOf = (path) => (path === 'ff' ? 'focus' : path === 'cc' ? 'combos' : null);
export const focusFor = (choice) => choice === 'focus';

// sessionGenerator's discipline key ('Muay Thai' → 'muay-thai').
const slug = (d) => String(d || '').trim().toLowerCase().replace(/\s+/g, '-');

/**
 * Up to two lines the coach really says on this path, at this level, for this
 * discipline: dealt by the session's own generators (`peek`, so no history is
 * written) and worded as the runners say them.
 *  - Combo Coach: two calls of round 1's deal (the level's mix, Combo or
 *    Technical mode, a beginner's learned strikes only), in the call style
 *    (formatCall's speech: NUMBERS says "one, two, three").
 *  - Fight Focus: the bell line of rounds 1 and 2, FightFocusTimer's words
 *    (`Round N. <title>. <cue>`; a round of 45 s or less says only `Round N.`).
 * Empty for the timer alone, and for a discipline the data has no lines for
 * (the generators would fall back to another discipline's: never shown).
 */
export function coachPreviewLines({ path, discipline, level, mode = 'Combo', callStyle = 'names', arsenalOnly = false, arsenal = null, ms = 3500, rounds = 3, lenSec = 180 }) {
  if (path === 'jt' || !DISCIPLINES.includes(slug(discipline))) return [];
  try {
    if (path === 'ff') {
      const dealt = generateFightFocusSession({ discipline, difficulty: level, rounds: Math.max(1, rounds), peek: true }) || [];
      const short = lenSec <= 45;
      return dealt.slice(0, 2).map((r, i) => (short
        ? `Round ${i + 1}.`
        : `Round ${i + 1}. ${r.round_title || 'Free flow'}.${r.coach_prompt ? ` ${r.coach_prompt}` : ''}`));
    }
    const { plans } = generateComboCoachRoundPlans({
      discipline, difficulty: level, speed: ms / 1000 >= 5.5 ? 'slow' : ms / 1000 <= 3.5 ? 'turbo' : 'medium',
      rounds: 1, roundDuration: lenSec / 60, mode, arsenalOnly, arsenal, byLevel: true,
      callsPerRound: 12, secondsPerCall: Math.max(2, ms / 1000 + 1.2), seed: 1, peek: true,
    });
    const calls = [...new Set((plans?.[0] || []).filter((c) => typeof c === 'string' && c.trim()))].slice(0, 2);
    return calls.map((c) => formatCall(c, callStyle).speech);
  } catch {
    return [];
  }
}
