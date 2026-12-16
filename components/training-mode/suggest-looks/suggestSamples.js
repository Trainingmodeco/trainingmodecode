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

// ── PRO: sample athletes (the personal layer) ───────────────────────────────
// Each is a Pro athlete's banked rows (the shape tm_user_stats keeps, plus the
// new stamps the doc asks for: kind, groups, focus, minutes), profile, gear
// and week target, and the session that just ended. The same card machinery
// gives each of them a different card. Sample data only.
const at = (now, daysAgo, hour = 18, min = 0) => { const d = new Date(now - daysAgo * DAY); d.setHours(hour, min, 0, 0); return d.toISOString(); };
const r = (now, daysAgo, type, extra = {}, hour = 18) => ({ type, completedAt: at(now, daysAgo, hour), completedCount: 1, totalCount: 1, xpEarned: 60, ...extra });
const MORNING = new Date(2026, 11, 16, 7, 40).getTime();
const LATE = new Date(2026, 11, 16, 22, 15).getTime();

// Maya: strength, mornings, 30 minutes, light weights; upper and legs, no core in 3 weeks, legs only quads.
const mayaRows = [];
for (let d = 29; d >= 1; d -= 2) {
  const upperDay = (d % 4) === 1;
  mayaRows.push(r(MORNING, d, 'Fit Mode', upperDay ? { kind: 'build', groups: ['Chest', 'Back', 'Shoulders'], minutes: 30, from: 'buildWorkout' } : { kind: 'build', groups: d > 20 ? ['Quads', 'Core'] : ['Quads', 'Glutes'], minutes: 30, from: 'buildWorkout' }, 7));
}
// Dan: Muay Thai, 6 days of the last 7, long sessions (his usual week is about 150 minutes).
const danRows = [];
for (let d = 34; d >= 8; d -= 3) danRows.push(r(NOW, d, 'Combo Coach', { kind: 'combo', minutes: 45 }));
for (let d = 6; d >= 1; d--) danRows.push(r(NOW, d, d % 2 ? 'Fight Focus' : 'Combo Coach', { kind: d % 2 ? 'bag' : 'combo', minutes: d % 2 ? 50 : 40, justTrain: d % 2 === 1 }));
// Sam: lost weight with Quick Missions for a month, then 16 days off.
const samRows = [];
for (let d = 45; d >= 16; d -= 3) samRows.push(r(NOW, d, 'Quick Mission', { kind: 'quick', focus: d % 2 ? 'Full Body' : 'Core', minutes: 15 }, 19));
// Leo: boxing, conditioning goal, bag and rope at home, week target 5; no cardio in 2 weeks.
const leoRows = [];
for (let d = 30; d >= 3; d--) {
  if ([1, 3].includes(d % 7)) continue; // two days off a week
  if (d === 12 || d === 4) leoRows.push(r(NOW, d, 'Quick Mission', { kind: 'quick', focus: 'Core', minutes: 20 }));
  else if (d > 16 && d % 5 === 0) leoRows.push(r(NOW, d, 'Cardio', { kind: 'cardio', completedTimeSeconds: 1800, method: 'Run' }));
  else leoRows.push(r(NOW, d, d % 2 ? 'Fight Focus' : 'Combo Coach', { kind: d % 2 ? 'bag' : 'combo', minutes: 35, justTrain: d % 2 === 1 }));
}
// Ana: fit, trains at 7 in the morning, upper and legs, no core in 2 weeks. Tonight she is late.
const anaRows = [];
for (let d = 20; d >= 1; d -= 2) anaRows.push(r(LATE, d, 'Quick Mission', { kind: 'quick', focus: d % 4 === 0 ? 'Lower' : d > 15 ? 'Core' : 'Upper', minutes: 25 }, 7));

// Kai: Get Fit, usually 30 min; a busy day, 10 min of upper body. No core and no cardio in 2 weeks.
const kaiRows = [];
const LUNCH = new Date(2026, 11, 16, 13, 10).getTime();
for (let d = 27; d >= 1; d -= 2) kaiRows.push(r(LUNCH, d, 'Quick Mission', { kind: 'quick', focus: d % 4 === 1 ? 'Lower' : d > 18 ? 'Core' : 'Upper', minutes: 30 }, 12));

export const PRO_SAMPLES = {
  maya: {
    label: 'Maya · core gap', note: 'Build Strength, light weights. Usually 30 min at 07:00. Today 18 min of chest and triceps. No core in 14 days; no hamstrings this month.',
    session: { kind: 'build', outcome: 'pass', minutes: 18, groups: ['Chest', 'Triceps'], side: 'fit' }, now: MORNING,
    athlete: { rows: mayaRows, profile: { goal: 'Build Strength', experience: 'Some Training' }, equipment: ['LIGHT_WEIGHTS', 'MAT'], weekSettings: { target: 4 }, gamePlan: { setup: true, sessionMinutes: 30, preferredTime: 'morning' } },
    end: { eyebrow: 'WORKOUT COMPLETE', title: 'BUILD WORKOUT', sub: 'Chest + Triceps · Weighted · Normal', xp: '+120', stat: ['6/6', 'EXERCISES'], tone: '#9D6CFF' },
    expect: { mode: 'build', top: 'pro-core', minutes: 12 },
  },
  dan: {
    label: 'Dan · big week', note: 'Muay Thai, Train Like a Fighter. Trained every day this week, 40 to 50 min each; his usual week is about 105 min. Today 40 min of combos.',
    session: { kind: 'combo', outcome: 'pass', minutes: 40, side: 'fight' }, now: NOW,
    athlete: { rows: danRows, profile: { goal: 'Train Like a Fighter', discipline: 'Muay Thai', experience: 'Experienced' }, equipment: ['HEAVY_BAG'], weekSettings: { target: 4 } },
    end: { eyebrow: 'SESSION COMPLETE', title: 'COMBO COACH', sub: 'Muay Thai · Hard · 8 × 3:00', xp: '+210', stat: ['520', 'STRIKES'], tone: '#3D7BFF' },
    expect: { mode: 'recover', top: 'stretch' },
  },
  sam: {
    label: 'Sam · comeback', note: 'Lose Weight, beginner. Quick Missions every few days, then 18 days off (POWER drained). Today a 15 min Full Body: stretch first, then a short, easy one.',
    session: { kind: 'quick', outcome: 'pass', minutes: 15, focus: 'Full Body', side: 'fit' }, now: NOW,
    athlete: { rows: samRows, profile: { goal: 'Lose Weight', experience: 'Beginner' }, equipment: [], weekSettings: { target: 3 } },
    end: { eyebrow: 'MISSION COMPLETE', title: 'QUICK MISSION', sub: 'Full Body · Bodyweight · Easy', xp: '+70', stat: ['15:02', 'TIME'], tone: '#9D6CFF' },
    expect: { mode: 'comeback', top: 'stretch', second: 'pro-cardio' },
  },
  leo: {
    label: 'Leo · cardio gap, streak', note: 'Boxing, Build Fight Conditioning, bag and rope. Usually 35 min. Today 20 min of combos. No cardio in 14 days. Week target 5: his 4-week streak needs every day left.',
    session: { kind: 'combo', outcome: 'pass', minutes: 20, side: 'fight' }, now: NOW,
    athlete: { rows: leoRows, profile: { goal: 'Build Fight Conditioning', discipline: 'Boxing', experience: 'Some Training' }, equipment: ['HEAVY_BAG', 'ROPE'], weekSettings: { target: 5 } },
    end: { eyebrow: 'SESSION COMPLETE', title: 'COMBO COACH', sub: 'Boxing · Normal · 4 × 3:00', xp: '+110', stat: ['268', 'STRIKES'], tone: '#3D7BFF' },
    expect: { mode: 'build', top: 'pro-cardio', minutes: 15 },
  },
  ana: {
    label: 'Ana · late night', note: 'Get Fit, experienced, always trains at 07:00. Tonight at 22:15, 20 min of upper body. No core in 14 days.',
    session: { kind: 'quick', outcome: 'pass', minutes: 20, focus: 'Upper', side: 'fit' }, now: LATE,
    athlete: { rows: anaRows, profile: { goal: 'Get Fit', experience: 'Experienced' }, equipment: [], weekSettings: { target: 4 } },
    end: { eyebrow: 'MISSION COMPLETE', title: 'QUICK MISSION', sub: 'Upper · Bodyweight · Hard', xp: '+95', stat: ['20:11', 'TIME'], tone: '#9D6CFF' },
    expect: { mode: 'late', top: 'stretch' },
  },
  kai: {
    label: 'Kai · short day, 4 picks', note: 'Get Fit, usually 30 min at lunch. Today at 13:10, only 10 min of upper body. No core and no cardio in 14 days: the longest Pro list.',
    session: { kind: 'quick', outcome: 'pass', minutes: 10, focus: 'Upper', side: 'fit' }, now: LUNCH,
    athlete: { rows: kaiRows, profile: { goal: 'Get Fit', experience: 'Some Training' }, equipment: ['MAT'], weekSettings: { target: 3 } },
    end: { eyebrow: 'MISSION COMPLETE', title: 'QUICK MISSION', sub: 'Upper · Bodyweight · Medium', xp: '+60', stat: ['10:03', 'TIME'], tone: '#9D6CFF' },
    expect: { mode: 'build', top: 'pro-core', minutes: 20 },
  },
  newbie: {
    label: 'New Pro · learning', note: 'Joined Pro this week, 1 session banked: Pro has nothing personal yet, so the free picks show with a line saying so.',
    session: { kind: 'bag', outcome: 'pass', minutes: 12, preset: 'Bag 6×3', side: 'fight' }, now: NOW,
    athlete: { rows: [r(NOW, 2, 'Fight Focus', { kind: 'bag', minutes: 12, justTrain: true })], profile: { goal: 'Learn Combat Basics', discipline: 'Boxing' }, equipment: [], weekSettings: { target: 3 } },
    end: { eyebrow: 'SESSION COMPLETE', title: 'JUST TRAIN', sub: 'Boxing · Bag · 3 × 3:00', xp: '+55', stat: ['3/3', 'ROUNDS'], tone: '#3D7BFF' },
    expect: { mode: 'learning' },
  },
};

// ── the quiet Pro note on a FREE card (data/suggestions proHintDue) ─────────
// Two free athletes after the same session: one trains about once a day, 5
// days a week for 2 weeks (the note shows), one trains 3 days a week (it
// never does). `rows` are their banked rows, this session's included.
const freeRows = (days) => days.map((d) => r(NOW, d, d % 3 ? 'Quick Mission' : 'Combo Coach', { kind: d % 3 ? 'quick' : 'combo', focus: d % 3 ? 'Upper' : undefined, minutes: 20 }));
const HINT_SESSION = { kind: 'build', outcome: 'pass', minutes: 18, groups: ['Chest', 'Triceps'], side: 'fit' };
const HINT_END = { eyebrow: 'WORKOUT COMPLETE', title: 'BUILD WORKOUT', sub: 'Chest + Triceps · Weighted · Normal', xp: '+120', stat: ['6/6', 'EXERCISES'], tone: '#9D6CFF' };
export const HINT_SAMPLES = {
  frequent: {
    label: 'Free · trains often', note: 'Free athlete: 13 sessions in 14 days, 5 days in each week. The quiet note shows (then not again for 30 days).',
    session: HINT_SESSION, now: NOW, end: HINT_END, expectHint: true,
    rows: [...freeRows([0, 1, 2, 3, 5, 7, 8, 9, 10, 12]), ...freeRows([1, 3, 8])],
  },
  occasional: {
    label: 'Free · 3 days a week', note: 'Free athlete: 6 sessions in 14 days. No note: the card is the same, nothing about Pro.',
    session: HINT_SESSION, now: NOW, end: HINT_END, expectHint: false,
    rows: freeRows([0, 2, 4, 7, 9, 11]),
  },
};
