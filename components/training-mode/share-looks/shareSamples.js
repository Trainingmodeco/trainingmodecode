// SHARE LOOKS: sample sessions for the share card concept (docs/retention/SHARE-CARD-CONCEPT.md).
// Looks only. Every row a card shows is one the app has at the end of that session today, or is
// marked `gap` (the concept's gap list: the smallest change that would record it). The numbers
// follow the app's own rates (data/userStats: Just Train 10 XP a round + 25 for the full card,
// Combo Coach 20 + 50, Fit 15 an exercise + 30, Cardio 20 + 5 a minute), so a tally adds up.
//
// A card:
//   feature   the feature's name, as the app says it
//   side      'fight' | 'fit' (the accent)
//   title     what was trained (discipline, workout, stage)
//   date      the day it was done
//   rows      [{ k, label, value, gap?, list? }]: the scoreboard lines, in the order they count up
//   tally     [{ label, value }]: what the stage score is made of (it adds up to `score`)
//   score     this session's XP: the STAGE SCORE (the number the app banks, never a made-up one)
//   total     { before, after, level, tier }: lifetime XP before and after, the level after
//   streak    the week streak, as the app counts it
//   board     { place, of, value, unit, name } when the session posted to a world board, else null
//   code      a short code from the session row's id: the unique line, and the link's ?c=
export const FIGHT = '#3D7BFF';
export const FIT = '#9D6CFF';
export const GOLD = '#fde047';

export const SAMPLES = {
  justTrain: {
    feature: 'JUST TRAIN', side: 'fight', title: 'BOXING · BAG WORK', date: 'MON 14 DEC 2026',
    rows: [
      { k: 'warmup', label: 'WARM-UP', value: '5:00', gap: 'warm-up done or skipped is not recorded' },
      { k: 'rounds', label: 'ROUNDS', value: '6 / 6' },
      { k: 'round', label: 'ROUND LENGTH', value: '3:00' },
      { k: 'rest', label: 'REST', value: '1:00' },
      { k: 'work', label: 'WORK TIME', value: '18:00' },
      { k: 'time', label: 'TOTAL TIME', value: '28:00', gap: 'from the plan; the clock is not recorded' },
      { k: 'strikes', label: 'STRIKES ✓', value: '1,284' },
    ],
    tally: [
      { label: '6 ROUNDS × 10', value: 60 },
      { label: 'FULL CARD', value: 25 },
    ],
    score: 85,
    total: { before: 12480, after: 12565, level: 26, tier: 'ELITE' },
    streak: '4-WEEK STREAK',
    board: { place: '6TH', of: '214', value: '1,284', unit: 'STRIKES ✓', name: 'BOXING · BAG 6×3' },
    code: 'TM-7F3K',
  },
  comboCoach: {
    feature: 'COMBO COACH', side: 'fight', title: 'MUAY THAI · HARD · COMBO', date: 'SUN 13 DEC 2026',
    rows: [
      { k: 'warmup', label: 'WARM-UP', value: '3:00', gap: 'warm-up done or skipped is not recorded' },
      { k: 'rounds', label: 'ROUNDS', value: '5 / 5' },
      { k: 'round', label: 'ROUND LENGTH', value: '3:00' },
      { k: 'rest', label: 'REST', value: '0:45', gap: 'the end screen drops the set rest (shows 60 s)' },
      { k: 'cadence', label: 'CADENCE', value: '3.0 S' },
      { k: 'strikes', label: 'STRIKES CALLED', value: '412' },
      { k: 'streak', label: 'BEST STREAK', value: '18' },
    ],
    tally: [
      { label: '5 ROUNDS × 20', value: 100 },
      { label: 'FULL CARD', value: 50 },
    ],
    score: 150,
    total: { before: 12330, after: 12480, level: 25, tier: 'ELITE' },
    streak: '4-WEEK STREAK',
    board: null,
    code: 'TM-2QD9',
  },
  fit: {
    feature: 'WORKOUT BUILDER', side: 'fit', title: 'UPPER BODY · DUMBBELLS · NORMAL', date: 'SAT 12 DEC 2026',
    rows: [
      { k: 'exercises', label: 'EXERCISES', value: '8 / 8' },
      { k: 'muscles', label: 'MUSCLES', value: 'CHEST · BACK · ARMS' },
      { k: 'level', label: 'LEVEL', value: 'NORMAL' },
      { k: 'moves', label: 'MOVES', list: ['Push-Ups', 'Dumbbell Rows', 'Shoulder Press', 'Hammer Curls', 'Floor Press', 'Reverse Flys', 'Skull Crushers', 'Plank Hold'], gap: 'names are in the plan; which were done is not passed' },
      { k: 'time', label: 'TOTAL TIME', value: '31:40', gap: 'the workout clock is not recorded' },
    ],
    tally: [
      { label: '8 EXERCISES × 15', value: 120 },
      { label: 'FULL WORKOUT', value: 30 },
    ],
    score: 150,
    total: { before: 12180, after: 12330, level: 25, tier: 'ELITE' },
    streak: '4-WEEK STREAK',
    board: null,
    code: 'TM-K81P',
  },
  quickMission: {
    feature: 'QUICK MISSION', side: 'fit', title: 'FULL BODY WARRIOR · AT YOUR PACE', date: 'FRI 11 DEC 2026',
    rows: [
      { k: 'rounds', label: 'ROUNDS', value: '5 / 5' },
      { k: 'reps', label: 'REPS', value: '495' },
      { k: 'time', label: 'TIME', value: '38:12' },
      { k: 'best', label: 'FASTEST ROUND', value: '7:02' },
      { k: 'level', label: 'LEVEL', value: 'NORMAL' },
      { k: 'moves', label: 'MOVES', list: ['Dive Bomber Push-Ups', 'Jump Squats', 'Pull-Ups', 'Reverse Lunges', 'Mountain Climbers', 'Reverse Curls', 'Burpees', 'Leg Raises'] },
    ],
    tally: [
      { label: 'MISSION · 38 MIN', value: 525 },
      { label: 'FULL MISSION', value: 30 },
    ],
    score: 555,
    total: { before: 11625, after: 12180, level: 25, tier: 'ELITE' },
    streak: '3-WEEK STREAK',
    board: { place: '19TH', of: '2,310', value: '38:12', unit: 'TIME', name: 'FULL BODY WARRIOR · NORMAL' },
    code: 'TM-W4XA',
  },
  arcade: {
    feature: 'ARCADE', side: 'fit', title: 'STAGE 4 · PRESSURE ROUND', date: 'THU 10 DEC 2026',
    rows: [
      { k: 'time', label: 'STAGE TIME', value: '4:52' },
      { k: 'stars', label: 'STARS', value: '★★★' },
      { k: 'best', label: 'PERSONAL BEST', value: 'NEW BEST' },
      { k: 'tasks', label: 'TASKS', value: '6 / 6' },
      { k: 'side', label: 'SIDE', value: 'FIT' },
    ],
    tally: [
      { label: 'STAGE REWARD', value: 100 },
    ],
    score: 100,
    total: { before: 11525, after: 11625, level: 24, tier: 'WARRIOR' },
    streak: '3-WEEK STREAK',
    board: { place: '4TH', of: '38', value: '4:52', unit: 'TIME', name: 'STAGE 4 · FIT SIDE' },
    code: 'TM-9C2H',
  },
  cardio: {
    feature: 'CARDIO', side: 'fit', title: '5 KM RUN · GPS', date: 'WED 9 DEC 2026',
    rows: [
      { k: 'distance', label: 'DISTANCE', value: '5.00 KM' },
      { k: 'time', label: 'TIME', value: '27:41' },
      { k: 'pace', label: 'AVG PACE', value: '5:32 /KM' },
      { k: 'fastest', label: 'FASTEST KM', value: '5:18' },
      { k: 'splits', label: 'SPLITS', value: '5:41 · 5:35 · 5:33 · 5:34 · 5:18' },
    ],
    tally: [
      { label: 'RUN', value: 20 },
      { label: '28 MIN × 5', value: 140 },
    ],
    score: 160,
    total: { before: 11365, after: 11525, level: 24, tier: 'WARRIOR' },
    streak: '3-WEEK STREAK',
    board: { place: '12TH', of: '156', value: '27:41', unit: 'TIME', name: '5 KM RUN' },
    code: 'TM-R5TB',
  },
};

// The SCORE BOARD card: one board, your place, the top three. Names are the board's own display
// names (opt-in, filtered on the server: SCOREBOARD-DESIGN.md); a CPU house row says CPU; your row
// says YOU unless you choose to show your board name.
export const BOARD_SAMPLE = {
  feature: 'JUST TRAIN', side: 'fight', board: 'BOXING · BAG 6×3', unit: 'STRIKES ✓',
  place: '6TH', of: '214 PLAYERS', value: '1,284', best: true, date: 'MON 14 DEC 2026',
  name: 'KAIRO',
  top: [
    { place: '1ST', name: 'NOVA_K', level: 41, value: '1,611' },
    { place: '2ND', name: 'HEAVY BAG', level: 30, value: '1,540', cpu: true },
    { place: '3RD', name: 'TITAN', level: 36, value: '1,502' },
  ],
  near: [
    { place: '5TH', name: 'JABJAB', level: 22, value: '1,301' },
    { place: '6TH', you: true, level: 26, value: '1,284', best: true },
    { place: '7TH', name: 'SPEED BAG', level: 18, value: '1,190', cpu: true },
  ],
  code: 'TM-7F3K',
};
