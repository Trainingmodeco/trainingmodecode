// FIGHT ROUNDS' coach box (owner chose look D, 2026-12-15): the state mapping
// and the EXAMPLE the box shows, as plain data and functions so they can be tested.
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

// One short EXAMPLE per level, so the difficulty chips show the progression
// (owner, 2026-12-16: "the example must change with the difficulty, and be
// short"). Display only: nothing here is spoken. A real session deals its own
// calls at random; these show the size of a call at each level.
//
// Combos: strike names as the app writes them (comboCoachData), each one the
// coach really calls (a clip of its own in both voices: test:rounds-coach
// checks). The owner's boxing lines, with three names the coach has no clip
// for written as the app writes them: "Double Hook" → "Hook, Hook",
// "Hook to the Body" → "Body Hook", "Power Cross" → "Cross".
// Focus: Fight Focus has three levels (FIGHT_DIFFICULTIES), so three lines;
// `strikes` names the moves a line mentions, checked the same way.
export const COACH_EXAMPLES = {
  combos: {
    boxing: {
      Easy: ['Jab', 'Cross'],
      Normal: ['Double Jab', 'Cross', 'Hook'],
      Hard: ['Jab', 'Cross to the Body', 'Hook', 'Hook', 'Cross'],
      Advanced: ['Jab', 'Step Back', 'Jab', 'Cross', 'Hook', 'Cross', 'Hook', 'Rear Uppercut', 'Body Hook', 'Cross'],
    },
    kickboxing: {
      Easy: ['Jab', 'Low Kick'],
      Normal: ['Jab', 'Cross', 'Body Kick'],
      Hard: ['Jab', 'Cross', 'Lead Hook', 'Switch Kick'],
      Advanced: ['Jab', 'Cross', 'Lead Hook', 'Low Kick', 'Teep', 'Cross', 'Hook', 'Spinning Back Kick'],
    },
    'muay-thai': {
      Easy: ['Teep', 'Cross'],
      Normal: ['Jab', 'Cross', 'Roundhouse'],
      Hard: ['Jab', 'Rear Elbow', 'Lead Knee', 'Low Kick'],
      Advanced: ['Teep', 'Jab', 'Cross', 'Lead Hook', 'Rear Elbow', 'Clinch', 'Rear Knee', 'Switch Kick'],
    },
    mma: {
      Easy: ['Jab', 'Cross'],
      Normal: ['Jab', 'Cross', 'Low Kick'],
      Hard: ['Jab', 'Cross', 'Level Change', 'Sprawl'],
      Advanced: ['Feint Shot', 'Jab', 'Cross', 'Lead Hook', 'Body Kick', 'Sprawl', 'Superman Punch'],
    },
  },
  focus: {
    boxing: {
      Easy: { text: 'Jab, hand only', strikes: ['Jab'] },
      Normal: { text: 'Short combos', strikes: [] },
      Hard: { text: 'High-rep combos, step back', strikes: ['Step Back'] },
    },
    kickboxing: {
      Easy: { text: 'Teep, lead leg only', strikes: ['Teep'] },
      Normal: { text: 'Punches into a low kick', strikes: ['Low Kick'] },
      Hard: { text: 'High-rep kicks, step back', strikes: ['Step Back'] },
    },
    'muay-thai': {
      Easy: { text: 'Teep, lead leg only', strikes: ['Teep'] },
      Normal: { text: 'Knees from the clinch', strikes: ['Clinch'] },
      Hard: { text: 'Elbows, then a body kick', strikes: ['Body Kick'] },
    },
    mma: {
      Easy: { text: 'Jab, then circle out', strikes: ['Jab', 'Circle Out'] },
      Normal: { text: 'Short combos, then sprawl', strikes: ['Sprawl'] },
      Hard: { text: 'Level change off the combo', strikes: ['Level Change'] },
    },
  },
};

// sessionGenerator's discipline key ('Muay Thai' → 'muay-thai').
const slug = (d) => String(d || '').trim().toLowerCase().replace(/\s+/g, '-');

// The EXAMPLE for a path, discipline and level, or null (the timer alone, a
// discipline or level with no example: the bubble is then left out).
export function coachExample({ path, discipline, level }) {
  const kind = choiceOf(path);
  const row = kind && COACH_EXAMPLES[kind][slug(discipline)];
  const ex = row && row[level];
  if (!ex) return null;
  return kind === 'combos' ? ex.join(', ') : ex.text;
}

// RUSH on Fight Rounds (owner preview only for now: tm_owner_preview; for
// everyone once the held-back row, RUSH_ROW, is turned on). Surges are dealt
// at random once Rush is activated, so RANDOM SURGES is the default timing.
export const DEFAULT_RUSH = Object.freeze({ on: false, pattern: 'random', mix: 'explosive', beat: false });
// The row shows when it is released (held = false) or for the owner, never on
// a ghost challenge (which locks surprise rushes on by itself).
export const showRushRow = ({ held = true, owner = false, challenge = null }) => (!held || owner) && !challenge;
// What every start hands the runner about Rush, on all three paths.
export const rushStartCfg = (rush) => ({ rushMode: rush.on, rushPattern: rush.pattern, rushMix: rush.mix || 'explosive', rushBeat: !!rush.beat });

// PACE BEAT on its own row (owner chose look B, 2026-12-17): the beat at the
// level's cadence (data/paceBeat.js) all through each coached round, with or
// without Rush. Owner preview only for now (tm_owner_preview), like the Rush
// row: a feature Google's reviewers did not see stays hidden until the
// screen's BEAT_ROW constant is turned on. Coach on only (combos or focus),
// never on a ghost challenge.
export const showBeatRow = ({ held = true, owner = false, path, challenge = null }) => (!held || owner) && path !== 'jt' && !challenge;
// What every start hands the runner about it: on only while the row shows.
export const beatStartCfg = ({ shown, on }) => ({ paceBeat: !!shown && !!on });

// The stepper ranges: Just Train's with the coach off, Fight Focus and Combo
// Coach's (the same two) with it on, so a coached round is never set to a
// length the coach screens never offered.
export const RANGE = {
  off: { rMax: 20, lMin: 10, lMax: 600, lStep: 30, sMax: 300, sStep: 15 },
  on: { rMax: 12, lMin: 30, lMax: 480, lStep: 30, sMax: 120, sStep: 5 },
};
// A round shape held to the coach's range: only { rounds, lenSec, restSec },
// never anything else of the object it is given (the coach off keeps it as is).
export const fitRange = (v, coach) => {
  if (!coach) return { rounds: v.rounds, lenSec: v.lenSec, restSec: v.restSec };
  const r = RANGE.on;
  return {
    rounds: Math.min(r.rMax, v.rounds),
    lenSec: Math.min(r.lMax, Math.max(r.lMin, Math.round(v.lenSec / 30) * 30)),
    restSec: Math.min(r.sMax, Math.round(v.restSec / 5) * 5),
  };
};
// COACH OFF / COACH ON on the screen's state. The bug this replaces (live since
// the Fight Rounds screen, found 2026-12-16): `{ ...c, coach: on, ...fitRange(c, on) }`
// with the coach off spread the whole old state (coach: true) back over the
// new value, so COACH OFF never turned the coach off once it was on.
export const withCoach = (c, on) => ({ ...c, ...fitRange(c, on), coach: on });
