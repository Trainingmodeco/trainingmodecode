// Surprise Rush: the coach's burst calls, one pool per discipline.
//
// A surprise burst is a short, strikes-only call the coach makes during a coach-on
// round: at most one per session, never in the last seconds of a round, with an
// off switch in Settings ("Surprise bursts"). The Rush visuals do not change when
// one fires. This file is the one source of the calls: the burst feature reads its
// pool from here, and scripts/sweeps/surprise-rush.mjs plans every line against the
// recorded banks (npm run -s test:spoken).
//
// Each line is ONE sentence and ONE recording in each voice (bank key: its phrases
// joined with ", ", e.g. "jab, cross, non stop"). A line shared by several pools is
// one recording. Edit a line here and it needs a new take in both voices.
// Final lists from the owner, 2026-12-12 (55 lines, 42 unique): "Come on, go!" and "Go,
// come on!" (shouted) in every pool, and "Hammer fists, non-stop!" in place of "Hammer fists on the bag, non-stop!".

export const BOXING = [
  'Speed straights, non-stop!',
  'Jab, cross, non-stop!',
  'Machine-gun jabs, fast hands!',
  'Body hooks, non-stop!',
  'Lead hook, rear hook, keep them coming!',
  'Uppercuts, both hands, non-stop!',
  'Jab to the body, jab to the head, non-stop!',
  'Cross, lead hook, cross, again and again!',
  'Triple jab, cross, repeat!',
  'Body cross, lead hook, no breaks!',
  'Hands up, keep throwing!',
  'Rear hook, rear uppercut, over and over!',
  'Come on, go!',
  'Go, come on!',
];

export const KICKBOXING = [
  'Speed straights, non-stop!',
  'Jab, cross, low kick, non-stop!',
  'Low kicks, alternate legs, non-stop!',
  'Switch kicks, non-stop!',
  'Front kicks, alternate legs, fast!',
  'Check kicks, alternate legs, non-stop!',
  'Check, then roundhouse, non-stop!',
  'Body kicks, both legs, non-stop!',
  'Cross, lead hook, low kick, again and again!',
  'Double jab, cross, low kick, repeat!',
  'Hooks and kicks, keep it flowing!',
  'Hands up, keep throwing!',
  'Come on, go!',
  'Go, come on!',
];

export const MUAY_THAI = [
  'Speed straights, non-stop!',
  'Teeps, alternate legs, non-stop!',
  'Knees, alternate legs, non-stop!',
  'Switch knees, as fast as you can!',
  'Elbows, both sides, non-stop!',
  'Low kicks, switch and repeat!',
  'Teep, cross, low kick, repeat!',
  'Jab, cross, knee, elbow, again and again!',
  'Roundhouse kicks, both legs, non-stop!',
  'Cross, switch knee, cross, switch knee!',
  'Clinch knees, drive them in, non-stop!',
  'Come on, go!',
  'Go, come on!',
];

export const MMA = [
  'Speed straights, non-stop!',
  'Jab, cross, level change, repeat!',
  'Overhand, knee, non-stop!',
  'Low kicks and straights, non-stop!',
  'Hammer fists, non-stop!',
  'Elbows and knees, both sides!',
  'Level change, cross, hook, repeat!',
  'Cross, lead hook, low kick, again and again!',
  'Clinch knees, drive them in, non-stop!',
  'Speed jabs, then overhand!',
  'Jab, low kick, cross, elbow, repeat!',
  'Hands up, keep throwing!',
  'Come on, go!',
  'Go, come on!',
];

// Discipline name (as the Fight Focus setup writes it) -> its pool.
export const SURPRISE_RUSH_LINES = {
  Boxing: BOXING,
  Kickboxing: KICKBOXING,
  'Muay Thai': MUAY_THAI,
  MMA,
};

// Every distinct line, for preloading and for the voice tests.
export const ALL_SURPRISE_RUSH_LINES = [...new Set(Object.values(SURPRISE_RUSH_LINES).flat())];
