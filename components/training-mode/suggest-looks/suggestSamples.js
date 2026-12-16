// Sample finished sessions for the after-workout suggestion looks
// (/suggest-looks) and its test. Each is what an end screen would know (see
// docs/retention/SUGGESTION-CONCEPT.md) plus the end screen's own top lines,
// so the card is drawn over the screen it would sit on. Sample data only.
const NOW = new Date(2026, 11, 16, 18, 0).getTime();
const DAY = 86400000;
// A week with a core session two days ago (so the no-abs rule stays quiet).
const CORE_WEEK = [{ kind: 'quick', focus: 'Core', at: NOW - 2 * DAY }, { kind: 'combo', groups: [], at: NOW - DAY }];
// A week with no core at all.
const NO_CORE_WEEK = [{ kind: 'build', groups: ['Chest', 'Back'], at: NOW - 3 * DAY }, { kind: 'bag', groups: [], at: NOW - DAY }];

export const SAMPLES = {
  combos: {
    label: 'Combos', note: 'Combo Coach · Muay Thai · 6 rounds, 30 min. Core trained 2 days ago.',
    session: { kind: 'combo', outcome: 'pass', minutes: 30, side: 'fight' }, history: CORE_WEEK, pro: false, now: NOW,
    end: { eyebrow: 'SESSION COMPLETE', title: 'COMBO COACH', sub: 'Muay Thai · Hard · 6 × 3:00', xp: '+170', stat: ['412', 'STRIKES'], tone: '#3D7BFF' },
    expect: 'cooldown,circuit',
  },
  bag: {
    label: 'Bag, short', note: 'Just Train · Bag preset cut to 3 rounds, 12 min. Core trained 2 days ago.',
    session: { kind: 'bag', outcome: 'pass', minutes: 12, preset: 'Bag 6×3', side: 'fight' }, history: CORE_WEEK, pro: false, now: NOW,
    end: { eyebrow: 'SESSION COMPLETE', title: 'JUST TRAIN', sub: 'Boxing · Bag · 3 × 3:00', xp: '+55', stat: ['3/3', 'ROUNDS'], tone: '#3D7BFF' },
    expect: 'circuit,cooldown',
  },
  full: {
    label: 'Full body', note: 'Workout Builder · chest, back, legs, core · 35 min.',
    session: { kind: 'build', outcome: 'pass', minutes: 35, groups: ['Chest', 'Back', 'Quads', 'Hamstrings', 'Core'], side: 'fit' }, history: NO_CORE_WEEK, pro: false, now: NOW,
    end: { eyebrow: 'WORKOUT COMPLETE', title: 'BUILD WORKOUT', sub: 'Full body · Hybrid · Normal', xp: '+165', stat: ['9/9', 'EXERCISES'], tone: '#9D6CFF' },
    expect: 'stretch,circuit',
  },
  noabs: {
    label: 'No abs', note: 'Workout Builder · chest and triceps · 18 min. No core in the last 7 days.',
    session: { kind: 'build', outcome: 'pass', minutes: 18, groups: ['Chest', 'Triceps'], side: 'fit' }, history: NO_CORE_WEEK, pro: false, now: NOW,
    end: { eyebrow: 'WORKOUT COMPLETE', title: 'BUILD WORKOUT', sub: 'Chest + Triceps · Weighted · Normal', xp: '+120', stat: ['6/6', 'EXERCISES'], tone: '#9D6CFF' },
    expect: 'abs,circuit,stretch',
  },
  shortFree: {
    label: 'Short · free', note: 'Quick Mission · Lower · 8 min. Free athlete (paywall on).',
    session: { kind: 'quick', outcome: 'pass', minutes: 8, focus: 'Lower', side: 'fit' }, history: CORE_WEEK, pro: false, now: NOW,
    end: { eyebrow: 'MISSION COMPLETE', title: 'QUICK MISSION', sub: 'Lower · Bodyweight · Medium', xp: '+60', stat: ['8:04', 'TIME'], tone: '#9D6CFF' },
    expect: 'circuit,stretch',
  },
  shortPro: {
    label: 'Short · Pro', note: 'The same 8 min mission, Pro athlete: the Pro classic BURPEE HELL joins.',
    session: { kind: 'quick', outcome: 'pass', minutes: 8, focus: 'Lower', side: 'fit' }, history: CORE_WEEK, pro: true, now: NOW,
    end: { eyebrow: 'MISSION COMPLETE', title: 'QUICK MISSION', sub: 'Lower · Bodyweight · Medium', xp: '+60', stat: ['8:04', 'TIME'], tone: '#9D6CFF' },
    expect: 'circuit,burpee-hell,stretch',
  },
  cardio: {
    label: 'After cardio', note: 'Cardio Mode · 5 km run, 27 min. No core in 7 days.',
    session: { kind: 'cardio', outcome: 'pass', minutes: 27, side: 'fit' }, history: NO_CORE_WEEK, pro: false, now: NOW,
    end: { eyebrow: 'RUN COMPLETE', title: 'CARDIO', sub: '5.00 km · 5:32 /km', xp: '+155', stat: ['27:41', 'TIME'], tone: '#9D6CFF' },
    expect: 'cooldown,stretch,abs',
  },
  boss: {
    label: 'Boss · recovery only', note: 'An arcade boss cleared, 40 min: only recovery, never more work.',
    session: { kind: 'arcade-fight', outcome: 'pass', minutes: 40, boss: true, side: 'fight' }, history: NO_CORE_WEEK, pro: true, now: NOW,
    end: { eyebrow: 'STAGE CLEAR', title: 'THE GRAPPLER', sub: 'TRAINING ARCADE · Boss', xp: '+300', stat: ['12/12', 'ROUNDS'], tone: '#3D7BFF' },
    expect: 'cooldown',
  },
};
