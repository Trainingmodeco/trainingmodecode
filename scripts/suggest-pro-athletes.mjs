// Realistic athlete histories for the PRO after-workout card (data/suggestCard
// proSuggestion), shared by scripts/test-suggestions.mjs (the rules on the real
// store shapes) and scripts/suggest-live-check.mjs (seeded into a real phone's
// storage, then a real Just Train TABATA is finished on a fake clock).
//
// Each athlete: { label, start: [h, m] (the clock when the TABATA starts, local),
// profile, equipment (null: never set), gamePlan, rows(now) }. `rows(now)` are
// tm_user_stats rows as the app banks them (with the stage 1 stamp: kind,
// focus / groups, minutes), at the athlete's usual hour, `d` days before `now`.

const TYPE = { rounds: 'Fight Focus', combo: 'Combo Coach', conditioning: 'Combat Conditioning', quick: 'Quick Mission', build: 'Fit Mode', cardio: 'Cardio' };

// One banked row, `d` days before `now`, at `hour` local.
export function row(now, d, kind, minutes, extra = {}, hour = 7) {
  const t = new Date(now - d * 86400000);
  t.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0);
  const base = { id: `seed-${kind}-${d}-${hour}`, type: TYPE[kind], completedAt: t.toISOString(), completedCount: 5, totalCount: 5, xpEarned: 60, kind, minutes };
  if (kind === 'rounds') base.justTrain = true;
  if (kind === 'cardio') { base.completedTimeSeconds = minutes * 60; base.cardioType = 'run'; }
  return { ...base, ...extra };
}

export const ATHLETES = {
  // A boxer who trains 3 to 4 mornings a week and has skipped core for 14 days:
  // rounds, conditioning and leg missions, core last on day 15.
  boxer: {
    label: 'Boxer, no core in 14 days, 07:20',
    start: [7, 20],
    profile: { goal: 'Train Like a Fighter', discipline: 'Boxing', experience: 'Some Training' },
    equipment: ['HEAVY_BAG', 'ROPE'],
    gamePlan: { setup: true, daysPerWeek: 4, sessionMinutes: 30, preferredTime: 'morning', restDays: [] },
    rows: (now) => [
      row(now, 29, 'rounds', 30), row(now, 26, 'quick', 30, { focus: 'Upper' }), row(now, 24, 'conditioning', 30),
      row(now, 22, 'combo', 30), row(now, 19, 'quick', 20, { focus: 'Core' }), row(now, 17, 'rounds', 30),
      row(now, 15, 'quick', 30, { focus: 'Core' }), row(now, 12, 'quick', 30, { focus: 'Lower' }), row(now, 10, 'conditioning', 30),
      row(now, 8, 'combo', 30), row(now, 5, 'quick', 30, { focus: 'Lower' }), row(now, 3, 'conditioning', 30), row(now, 1, 'rounds', 30),
    ],
    expect: { mode: 'build', top: 'pro-core' },
  },
  // Trained every day of the last 6 (and today): the recovery call.
  heavy: {
    label: 'Heavy week, 7 days in a row, 12:10',
    start: [12, 10],
    profile: { goal: 'Get Fit', discipline: 'Kickboxing', experience: 'Experienced' },
    equipment: ['LIGHT_WEIGHTS'],
    gamePlan: { setup: true, daysPerWeek: 4, sessionMinutes: 30, preferredTime: 'midday', restDays: [] },
    rows: (now) => [
      ...[34, 31, 29, 27, 24, 22, 20, 17, 15, 13, 10, 8].map((d, i) => row(now, d, ['build', 'quick', 'combo'][i % 3], 25, i % 3 === 0 ? { groups: ['chest', 'back'] } : i % 3 === 1 ? { focus: 'Core' } : {}, 12)),
      row(now, 6, 'cardio', 30, {}, 12), row(now, 5, 'quick', 25, { focus: 'Core' }, 12), row(now, 4, 'combo', 40, {}, 12),
      row(now, 3, 'quick', 30, { focus: 'Lower' }, 12), row(now, 2, 'conditioning', 35, {}, 12), row(now, 1, 'build', 40, { groups: ['chest', 'back'] }, 12),
    ],
    expect: { mode: 'recover', top: 'stretch' },
  },
  // A morning athlete back after 9 days off, training at 19:26 tonight.
  comeback: {
    label: 'Comeback after 9 days off, 19:26',
    start: [19, 26],
    profile: { goal: 'Lose Weight', discipline: 'Boxing', experience: 'Some Training' },
    equipment: null,
    gamePlan: { setup: true, daysPerWeek: 3, sessionMinutes: 25, preferredTime: 'morning', restDays: [] },
    rows: (now) => [
      row(now, 24, 'quick', 25, { focus: 'Core' }), row(now, 22, 'cardio', 25), row(now, 20, 'conditioning', 25),
      row(now, 17, 'quick', 25, { focus: 'Lower' }), row(now, 15, 'cardio', 25), row(now, 13, 'quick', 25, { focus: 'Upper' }),
      row(now, 11, 'cardio', 25), row(now, 10, 'quick', 25, { focus: 'Lower' }), row(now, 9, 'conditioning', 25),
    ],
    expect: { mode: 'comeback', top: 'stretch', second: 'pro-core' },
  },
  // A Muay Thai fighter with a bag, no cardio and no rounds in 14 days (core and
  // legs done). After the TABATA: a cardio circuit sized to the usual minutes
  // left; after that circuit is logged: Muay Thai rounds on the bag.
  muayThai: {
    label: 'Muay Thai, bag, no cardio or rounds in 14 days, 07:20',
    start: [7, 20],
    profile: { goal: 'Train Like a Fighter', discipline: 'Muay Thai', experience: 'Experienced' },
    equipment: ['HEAVY_BAG'],
    gamePlan: { setup: true, daysPerWeek: 4, sessionMinutes: 30, preferredTime: 'morning', restDays: [] },
    rows: (now) => [
      row(now, 25, 'rounds', 30), row(now, 22, 'cardio', 30), row(now, 19, 'combo', 30), row(now, 16, 'rounds', 30),
      row(now, 13, 'quick', 30, { focus: 'Core' }), row(now, 11, 'quick', 30, { focus: 'Lower' }), row(now, 9, 'quick', 30, { focus: 'Core' }),
      row(now, 6, 'quick', 30, { focus: 'Lower' }), row(now, 4, 'quick', 30, { focus: 'Core' }), row(now, 2, 'quick', 30, { focus: 'Lower' }),
    ],
    expect: { mode: 'build', top: 'pro-cardio' },
  },
  // A FREE athlete who trains about once a day (5 days in each of the last 2
  // weeks, 12 sessions with today's): the free card with the quiet Pro note.
  frequentFree: {
    label: 'Free, trains about daily (12 sessions, 5 + 5 days)',
    start: [18, 5],
    profile: { goal: 'Get Fit', discipline: 'Boxing', experience: 'Some Training' },
    equipment: null,
    gamePlan: { setup: false },
    rows: (now) => [11, 10, 9, 8, 8, 7, 4, 3, 2, 2, 1].map((d, i) => row(now, d, i % 2 ? 'combo' : 'quick', 20, i % 2 ? {} : { focus: 'Upper' }, 18)),
    free: true,
  },
};

// The finished TABATA as App hands it to the end screen (data/suggestCard fightSession).
export const TABATA = { kind: 'rounds', outcome: 'pass', minutes: 8 * (20 / 60) + 7 * (10 / 60) };
