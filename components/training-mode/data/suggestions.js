// AFTER-WORKOUT SUGGESTION (concept, docs/retention/SUGGESTION-CONCEPT.md).
// When a session ends, the coach suggests what to do next: one tap into a
// workout the app already has. Pure functions only: nothing here reads
// storage, starts a session or is called by a real screen. The hidden page
// /suggest-looks draws it with sample sessions; scripts/test-suggestions.mjs
// holds every rule.
//
//   suggestNext(session, { history, pro, sessionsToday, now, limit })
//     → { show, gate, intro, items: [{ id, title, why, minutes, target,
//          needsNewRoutine, standIn, pro, rule }], say: [line, ...] }
//
// `session` is what the finished session knows at its end screen (App holds
// the config in memory there; the banked row in userStats keeps less, see the
// doc): { kind, outcome, minutes, groups, focus, preset, equipment, boss,
// maxEffort, cardioDone, side }.
// `history` is recent sessions, newest last: [{ kind, groups, focus, at }]
// (`at` in ms). A row with no groups and no focus is "unknown": it never
// counts as core.
//
// PRO (the personal layer, owner 2026-12-16: the card is free for everyone,
// Pro gets a card built from the athlete's own training):
//
//   athleteFacts({ rows, session, profile, gamePlan, equipment, weekSettings, level, now })
//     → what the app knows about this athlete (gaps, load, comeback, usual
//       minutes and hour, week streak, goal, gear), from the banked rows
//       BEFORE this session plus the session itself.
//   suggestPro(session, facts, { sessionsToday, now, limit })
//     → the free result's shape plus { pro, mode, chips, tomorrow, learning },
//       up to 5 picks, each with `because` (a reason in the athlete's own
//       numbers) and `tag` (the same, short, for a row).
//   proHintDue(...) → whether a free athlete's card may carry the quiet
//       one-line note of what Pro adds (never a button): only for an athlete
//       who trains often (frequentTrainer), then at most every 30 days.

import { isTrainingRow, localIso, computeWeekStreak, weekdayIndex, addDaysIso } from './weekStreak';
import { powerAt } from './power';

// The kinds a session can be, by the side of the app it belongs to.
export const STRIKING_KINDS = ['combo', 'bag', 'rounds', 'conditioning', 'camp', 'arcade-fight'];
export const FIT_KINDS = ['quick', 'build', 'program', 'classic', 'arcade-fit'];
// Lessons are for learning a move, not a workout: no suggestion after them.
export const QUIET_KINDS = ['practice', 'lesson'];

export const LIMIT = 3;
// A session this long (or a boss, MAX OUT, a third session today) has done
// enough: only recovery is offered, never more work.
export const RECOVERY_ONLY_MINUTES = 45;
// Under this a session is "short": the top pick is more work, recovery last.
export const SHORT_MINUTES = 15;
// From this a session is long enough that recovery leads.
export const LONG_MINUTES = 25;
// The window the no-abs rule looks back over (rolling, not the calendar week).
export const ABS_WINDOW_DAYS = 7;
// The cardio circuit's length: 20 minutes after a session under 20, else 15.
export const CIRCUIT_LONG = 20;
export const CIRCUIT_SHORT = 15;
// retrySafety's daily cap: three sessions in a day is done for today.
export const SESSIONS_A_DAY = 3;

// The muscle names the app uses (data/workoutPrograms CHIP_GROUPS) by region.
const UPPER = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'upper'];
const LOWER = ['quads', 'hamstrings', 'glutes', 'calves', 'lower'];
const CORE = ['core', 'abs'];

const lc = (a) => (Array.isArray(a) ? a : []).map((x) => String(x).toLowerCase());

// The regions a session trained, from its muscle groups and its focus
// (Quick Mission's FULL BODY / UPPER / LOWER / CORE / COMBAT).
export function regionsOf(s) {
  const g = lc(s?.groups);
  const f = String(s?.focus || '').toLowerCase();
  const out = new Set();
  if (f === 'full body' || f === 'full') { out.add('upper'); out.add('lower'); out.add('core'); }
  if (f === 'upper') out.add('upper');
  if (f === 'lower') out.add('lower');
  if (f === 'core') out.add('core');
  if (g.some((m) => UPPER.includes(m))) out.add('upper');
  if (g.some((m) => LOWER.includes(m))) out.add('lower');
  if (g.some((m) => CORE.includes(m))) out.add('core');
  return out;
}

export const isFullBody = (s) => { const r = regionsOf(s); return r.has('upper') && r.has('lower'); };
export const trainedCore = (s) => regionsOf(s).has('core');
export const isStriking = (s) => STRIKING_KINDS.includes(s?.kind);
export const isFit = (s) => FIT_KINDS.includes(s?.kind);

// Was core trained in the window before `now` (the session itself aside)?
export function coreInWindow(history, now, days = ABS_WINDOW_DAYS) {
  const from = now - days * 86400000;
  return (Array.isArray(history) ? history : []).some((h) => h && Number(h.at) >= from && Number(h.at) <= now && trainedCore(h));
}

// The workouts a suggestion opens. Each names the App action that starts it
// and what that action is handed; every one exists today except the two
// routines the owner films in 2027 (cool-down, stretch), which carry a
// stand-in that does.
export const TARGETS = {
  abs: { action: 'goQuickMissionActive', screen: 'qm_active', with: { quickMissionConfig: { duration: 10, focus: 'CORE', workoutType: 'Bodyweight' } }, label: 'Quick Mission · Core · 10 min' },
  circuit: (min) => ({
    action: 'goCardioMode', screen: 'cardio_mode',
    with: { entry: { setup: { categoryId: 'rounds', roundFormat: 'custom', style: 'intervals', intervalMode: 'target', cfgByStyle: { intervals: circuitCfg(min) } } } },
    label: `Cardio Mode · Rounds · ${min} min`,
  }),
  burpeeHell: { action: 'goQuickMissionActive', screen: 'qm_active', with: { classic: 'burpee_hell' }, label: 'Quick Mission classic · BURPEE HELL', pro: true },
  // Stand-ins, until the filmed routines exist (2027). Wired (data/suggestCard,
  // App startSuggested): the jog is Cardio Mode's RUNNING on JOG / EASY, a free
  // run the athlete ends (GPS has no time limit); the mobility block is
  // shared/MobilityBlock on its own screen ('mobility').
  walkOff: { action: 'goCardioMode', screen: 'cardio_mode', with: { entry: { setup: { categoryId: 'running', effortMode: 'jog', effortTier: 'easy', goalTimeSeconds: 300 } } }, label: 'Cardio Mode · easy jog · 5 min', short: 'For now: an easy jog, about 5 minutes' },
  mobility: { action: 'goMobility', screen: 'mobility', with: {}, label: 'Mobility block · 6 moves · 90 s (shared/MobilityBlock, screen mobility)', short: 'For now: the 90-second mobility block' },
};

// 40 s on, 20 s off: 20 min = 2 warm-up + 16 rounds + 2 cool-down; 15 min = 1 + 12 + 2.
export function circuitCfg(min) {
  return min >= CIRCUIT_LONG
    ? { warmupMin: 2, workSec: 40, restSec: 20, rounds: 16, cooldownMin: 2 }
    : { warmupMin: 1, workSec: 40, restSec: 20, rounds: 12, cooldownMin: 2 };
}
export const circuitMinutes = (c) => Math.round(((c.warmupMin || 0) * 60 + c.rounds * (c.workSec + c.restSec) + (c.cooldownMin || 0) * 60) / 60);

// What the coach says for each suggestion. Names and numbers stand in their
// own sentence or after a colon (CLAUDE.md), so they reuse clips.
export const SAY = {
  intro: 'Nice work.',
  cooldown: 'Up next: cool down.',
  stretch: 'Up next: stretch.',
  abs: 'Up next: abs.',
  noAbs: 'No abs this week.',
  circuit: 'Up next: cardio circuit.',
  burpeeHell: 'Up next: Burpee Hell.',
  minutes: (n) => `${n} minutes.`,
  out: 'Or call it a day.',
};

const where = (s) => (s.kind === 'combo' ? 'all those combos' : s.kind === 'bag' ? 'the bag' : 'the rounds');

function cooldownBase(s) {
  return {
    id: 'cooldown', title: 'COOL-DOWN', minutes: 5, rule: 'striking',
    why: isStriking(s) ? `Bring your heart rate down after ${where(s)}.` : 'Bring your heart rate down slowly.',
    target: 'needs-new-routine', needsNewRoutine: true, standIn: TARGETS.walkOff, pro: false, say: [SAY.cooldown, SAY.minutes(5)],
  };
}
function stretchBase(s) {
  return {
    id: 'stretch', title: 'STRETCH', minutes: 5, rule: isFullBody(s) ? 'full-body' : 'recovery',
    why: isFullBody(s) ? 'Every big muscle worked today. Give them five minutes.' : 'Loosen up what you just trained.',
    target: 'needs-new-routine', needsNewRoutine: true, standIn: TARGETS.mobility, pro: false, say: [SAY.stretch, SAY.minutes(5)],
  };
}
function circuit(s) {
  const min = (Number(s.minutes) || 0) < CIRCUIT_LONG ? CIRCUIT_LONG : CIRCUIT_SHORT;
  const c = circuitCfg(min);
  return {
    id: 'circuit', title: 'CARDIO CIRCUIT', minutes: circuitMinutes(c), rule: 'circuit',
    why: `${c.rounds} rounds: ${c.workSec} seconds on, ${c.restSec} off.`,
    target: TARGETS.circuit(min), needsNewRoutine: false, standIn: null, pro: false, say: [SAY.circuit, SAY.minutes(circuitMinutes(c))],
  };
}
function abs() {
  return {
    id: 'abs', title: 'ABS', minutes: 10, rule: 'no-abs',
    why: `No core work in the last ${ABS_WINDOW_DAYS} days.`,
    target: TARGETS.abs, needsNewRoutine: false, standIn: null, pro: false, say: [SAY.noAbs, SAY.abs, SAY.minutes(10)],
  };
}
function burpeeHell() {
  return {
    id: 'burpee-hell', title: 'BURPEE HELL', minutes: 9, rule: 'short-pro',
    why: 'A short one today. Nine minutes of burpees to finish it.',
    target: TARGETS.burpeeHell, needsNewRoutine: false, standIn: null, pro: true, say: [SAY.burpeeHell, SAY.minutes(9)],
  };
}

// Why no card shows, or null when one does.
export function gateFor(session) {
  if (!session || typeof session !== 'object') return 'no-session';
  if (session.outcome !== 'pass') return 'not-finished';           // the near-miss panel's place
  if (QUIET_KINDS.includes(session.kind)) return 'lesson';
  if ((Number(session.minutes) || 0) < 3) return 'too-short';       // a tap-through, not a workout
  return null;
}

export function recoveryOnly(session, { sessionsToday = 0 } = {}) {
  return !!(session.boss || session.maxEffort || (Number(session.minutes) || 0) >= RECOVERY_ONLY_MINUTES || sessionsToday >= SESSIONS_A_DAY);
}

export function suggestNext(session, { history = [], pro = false, proWorkouts = true, sessionsToday = 0, now = Date.now(), limit = LIMIT } = {}) {
  const gate = gateFor(session);
  if (gate) return { show: false, gate, intro: null, items: [], say: [] };
  const s = session;
  const min = Number(s.minutes) || 0;
  const short = min < SHORT_MINUTES;
  const long = min >= LONG_MINUTES;
  const restOnly = recoveryOnly(s, { sessionsToday });
  const cardioDone = s.kind === 'cardio' || !!s.cardioDone;
  const needAbs = !trainedCore(s) && !coreInWindow(history, now);

  // [item, score]: pushed in rule order, so a tie keeps that order.
  const c = [];
  const recoveryScore = 50 + (long ? 30 : 0) - (short ? 30 : 0);
  if (isStriking(s)) {
    if (!cardioDone && !restOnly) c.push([circuit(s), 45 + (min < CIRCUIT_LONG ? 20 : 0)]);
    c.push([cooldownBase(s), recoveryScore]);
  } else if (s.kind === 'cardio') {
    c.push([cooldownBase(s), 60]);
    c.push([stretchBase(s), 50]);
  } else {
    // Fit (and an unknown kind): a stretch, and cardio unless it was done.
    c.push([stretchBase(s), recoveryScore]);
    if (!cardioDone && !restOnly) c.push([circuit(s), 45 + (min < CIRCUIT_LONG ? 20 : 0)]);
  }
  if (needAbs && !restOnly) c.push([abs(), 40 + (min < LONG_MINUTES ? 25 : 0) + (isFit(s) && !isFullBody(s) ? 10 : 0)]);
  if (short && !restOnly && pro && proWorkouts) c.push([burpeeHell(), 30]);

  const items = c
    .map(([it, score], i) => ({ it, score, i }))
    .filter(({ it }) => pro || !it.pro)                            // a free athlete never meets a lock here
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ it }) => it)
    .filter((it, i, a) => a.findIndex((x) => x.id === it.id) === i)
    .slice(0, Math.max(1, limit));

  const top = items[0];
  return {
    show: items.length > 0, gate: null, intro: SAY.intro, items, restOnly,
    say: top ? [SAY.intro, ...top.say, SAY.out] : [],
  };
}

// Every line the card could say, for the voice report (test-suggestions).
export function allSpokenLines() {
  const mins = new Set([5, 9, 10, CIRCUIT_SHORT, CIRCUIT_LONG]);
  return [SAY.intro, SAY.cooldown, SAY.stretch, SAY.abs, SAY.noAbs, SAY.circuit, SAY.burpeeHell, SAY.out, ...[...mins].map(SAY.minutes)];
}

// ─────────────────────────────────────────────────────────────────────────────
// PRO: the personal layer. Same gates, same targets, same free rules
// underneath; what changes is that the picks come from this athlete's own
// rows, and each says why in their own numbers.

export const PRO_LIMIT = 5;
// The window a "gap" is counted over, and the month the weakest muscle is.
export const GAP_DAYS = 14;
export const MONTH_DAYS = 30;
// A region trained on this many days of the last 14, or fewer, is a gap.
export const GAP_MAX_DAYS = 1;
// A comeback (owner, 2026-12-16): the first session MORE than 7 days after the
// last one. Stretch first, then a short workout of 10 minutes or under.
export const COMEBACK_DAYS = 7;
export const COMEBACK_WORK_MAX = 10;
export const isComeback = (daysSincePrev) => daysSincePrev !== null && daysSincePrev !== undefined && daysSincePrev > COMEBACK_DAYS;
// Load: recovery leads when the last 7 days ran this far over the usual week
// (and at least LOAD_FLOOR_MIN minutes), or on BUSY_DAYS training days of 7,
// or after HARD_RUN hard days in a row.
export const LOAD_RATIO = 1.5;
export const LOAD_FLOOR_MIN = 90;
export const BUSY_DAYS = 6;
export const HARD_RUN = 3;
// The late reminder (owner, 2026-12-16): a session from 18:00 (through 22:00
// and on into the night, until 04:00) is late for an athlete who usually trains
// before 17:00: wind down, extras capped at 10 minutes. Someone who usually
// trains in the evening (usual hour 17:00 or later) never gets it.
export const LATE_FROM = 18;
export const LATE_UNTIL_AM = 4;
export const USUAL_EVENING = 17;
export const isLate = (hour, usualHour) => (hour >= LATE_FROM || hour < LATE_UNTIL_AM) && (usualHour === null || usualHour === undefined || usualHour < USUAL_EVENING);
// Below this many banked sessions Pro has nothing personal to say yet.
export const LEARN_ROWS = 3;
// A finisher sized to the minutes the athlete usually has left: 5 to 20.
export const FINISHER_MIN = 5;
export const FINISHER_MAX = 20;
// The quiet "what Pro adds" note on a free card (owner, 2026-12-16): only for a
// free athlete who trains often, about a session a day and 4+ days in each of
// the last 2 weeks; then again at most once every 30 days.
export const FREQUENT_WEEKS = 2;
export const FREQUENT_DAYS_A_WEEK = 4;
export const FREQUENT_SESSIONS = 12; // in the 14 days: "about one a day"
export const PRO_HINT_REPEAT_DAYS = 30;
export const PRO_HINT = 'PRO builds this card from your own training.';

const DAY = 86400000;

// The rules' kind for a row banked today (no `kind` stamp yet).
const TYPE_KIND = { 'Fight Focus': 'rounds', 'Combo Coach': 'combo', 'Fit Mode': 'build', 'Quick Mission': 'quick', 'Combat Conditioning': 'conditioning', 'Training Camp': 'camp', Cardio: 'cardio' };
export const REGIONS = ['upper', 'lower', 'core', 'cardio', 'fight'];
const REGION_NAME = { upper: 'Upper body', lower: 'Legs', core: 'Core', cardio: 'Cardio', fight: 'Rounds' };
const REGION_TITLE = { upper: 'UPPER BODY', lower: 'LEGS', core: 'CORE', cardio: 'CARDIO CIRCUIT', fight: 'ROUNDS' };
const QM_FOCUS = { upper: 'UPPER', lower: 'LOWER', core: 'CORE' };
// What each goal (data/profileOptions GOALS) cares about, first = tie-break.
export const GOAL_REGIONS = {
  'Build Strength': ['core', 'lower', 'upper'],
  'Get Fit': ['core', 'cardio', 'lower', 'upper'],
  'Lose Weight': ['cardio', 'core', 'lower', 'upper'],
  'Build Fight Conditioning': ['cardio', 'core', 'fight', 'lower'],
  'Train Like a Fighter': ['fight', 'cardio', 'core', 'lower'],
  'Learn Combat Basics': ['fight', 'cardio', 'core'],
};
const DEFAULT_REGIONS = ['core', 'cardio', 'lower', 'upper'];
const MUSCLES = { upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'], lower: ['quads', 'hamstrings', 'glutes', 'calves'], core: [] };
const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const median = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const hourOf = (ms) => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// One banked row as the facts read it, or null for a row that is no training
// (a bonus row, a refused session; weekStreak isTrainingRow). Reads the new
// stamps (`kind`, `groups`, `focus`, `minutes`, `hard`, `cardioDone`) when the
// row has them and falls back to what rows hold today.
export function rowFacts(row) {
  if (!row || typeof row !== 'object' || !isTrainingRow(row)) return null;
  const at = Date.parse(row.completedAt);
  if (!Number.isFinite(at)) return null;
  const kind = row.kind || (row.arcade ? (row.type === 'Fit Mode' ? 'arcade-fit' : 'arcade-fight') : row.justTrain ? 'rounds' : TYPE_KIND[row.type]) || 'other';
  const secs = [row.completedTimeSeconds, row.elapsedSec, row.workedSec].find((x) => Number(x) > 0);
  const minutes = Number(row.minutes) > 0 ? Number(row.minutes) : secs ? Math.round(secs / 60) : null;
  const regions = regionsOf(row);
  if (STRIKING_KINDS.includes(kind)) regions.add('fight');
  if (kind === 'conditioning' || kind === 'cardio' || row.cardioDone) regions.add('cardio');
  // A fit row with neither groups nor focus: what it trained is not known.
  const unknown = !STRIKING_KINDS.includes(kind) && kind !== 'cardio' && !regionsOf(row).size;
  const hard = !!(row.hard || row.boss || row.maxEffort || (minutes || 0) >= RECOVERY_ONLY_MINUTES || /^(hard|advanced)$/i.test(String(row.difficulty || '')));
  return { at, day: localIso(at), kind, minutes, regions, unknown, hard, groups: lc(row.groups), focus: row.focus || null };
}

// The just-finished session as a row (it is banked at `now`).
function sessionRow(session, now) {
  return { type: 'Session', kind: session.kind, completedAt: new Date(now).toISOString(), completedCount: 1, xpEarned: 1, minutes: session.minutes, groups: session.groups, focus: session.focus, hard: session.boss || session.maxEffort || session.hard, cardioDone: session.cardioDone };
}

export function athleteFacts({ rows = [], session = null, profile = {}, gamePlan = {}, equipment = [], weekSettings = {}, level = null, now = Date.now() } = {}) {
  const today = localIso(now);
  const before = (Array.isArray(rows) ? rows : []).map(rowFacts).filter((r) => r && r.at <= now).sort((a, b) => a.at - b.at);
  const cur = session && session.kind ? rowFacts(sessionRow(session, now)) : null;
  const all = cur ? [...before, cur] : before;
  const since = (days) => all.filter((r) => r.at > now - days * DAY);

  // Gaps: on how many days of the last 14 each region was trained.
  const w14 = since(GAP_DAYS);
  const days14 = Object.fromEntries(REGIONS.map((g) => [g, new Set(w14.filter((r) => r.regions.has(g)).map((r) => r.day)).size]));
  // Upper, legs and core are only known when every fit row of the window says
  // what it trained (rows banked before the stamp do not): no claim otherwise.
  const bodyKnown = !w14.some((r) => r.unknown);
  const regions = GOAL_REGIONS[profile?.goal] || DEFAULT_REGIONS;

  // The weakest muscle of the month, from rows that name their groups.
  const m30 = since(MONTH_DAYS).filter((r) => r.groups.length);
  let weakestMuscle = null;
  if (m30.length >= 4 && !since(MONTH_DAYS).some((r) => r.unknown)) {
    for (const g of regions) for (const m of MUSCLES[g] || []) {
      const d = new Set(m30.filter((r) => r.groups.includes(m)).map((r) => r.day)).size;
      if (!weakestMuscle || d < weakestMuscle.days) weakestMuscle = { muscle: m, region: g, days: d };
    }
  }

  // Comeback: days between the last training day before today and today.
  const prevDay = [...before].reverse().find((r) => r.day < today)?.day || null;
  const daysSincePrev = prevDay ? Math.round((Date.parse(`${today}T12:00:00`) - Date.parse(`${prevDay}T12:00:00`)) / DAY) : null;
  const power = powerAt(rows, now - 1);

  // Load: the last 7 days against the usual week (the 4 weeks before them).
  const w7 = since(7);
  const trainedDays7 = new Set(w7.map((r) => r.day)).size;
  const minutes7 = w7.reduce((n, r) => n + (r.minutes || 0), 0);
  const baseRows = all.filter((r) => r.at <= now - 7 * DAY && r.at > now - 35 * DAY && r.minutes);
  // Weeks the base really covers (an athlete of 3 weeks is not averaged over 4).
  const baseWeeks = baseRows.length ? Math.min(4, (now - 7 * DAY - baseRows[0].at) / (7 * DAY)) : 0;
  const weeklyBase = baseRows.length >= 3 && baseWeeks >= 2 ? Math.round(baseRows.reduce((n, r) => n + r.minutes, 0) / baseWeeks) : null;
  let hardRun = 0;
  for (let d = today; ; d = addDaysIso(d, -1)) {
    if (!all.some((r) => r.day === d && r.hard)) break;
    hardRun += 1;
  }

  // The usual session: its length (median of the last 10 that know it) and hour.
  const last10 = before.slice(-10);
  const mins = last10.map((r) => r.minutes).filter((m) => m > 0);
  const usualMinutes = mins.length >= 3 ? Math.round(median(mins)) : (gamePlan?.setup && Number(gamePlan.sessionMinutes) > 0 ? Number(gamePlan.sessionMinutes) : null);
  const usualFrom = mins.length >= 3 ? 'history' : usualMinutes ? 'plan' : null;
  const usualHour = last10.length >= 3 ? median(last10.map((r) => hourOf(r.at))) : null;

  // Favourite kind of the month.
  const kinds = {};
  for (const r of since(MONTH_DAYS)) kinds[r.kind] = (kinds[r.kind] || 0) + 1;
  const favourite = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  const week = computeWeekStreak([...(Array.isArray(rows) ? rows : []), ...(cur ? [sessionRow(session, now)] : [])], weekSettings, now);
  const tomorrowIso = addDaysIso(today, 1);
  const restDays = Array.isArray(gamePlan?.restDays) ? gamePlan.restDays : [];
  const restTomorrow = restDays.includes(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'][weekdayIndex(tomorrowIso)]);

  return {
    now, today, rowsBanked: before.length, learning: before.length < LEARN_ROWS,
    history: before.map((r) => ({ kind: r.kind, groups: r.groups, focus: r.focus, at: r.at })),
    days14, bodyKnown, regions, weakestMuscle,
    daysSincePrev, power,
    trainedDays7, minutes7, weeklyBase, hardRun,
    usualMinutes, usualFrom, usualHour,
    favourite, week, restTomorrow,
    goal: profile?.goal || null, discipline: profile?.discipline || null, experience: profile?.experience || null,
    equipment: new Set(lc(equipment).map((x) => x.toUpperCase())), level,
  };
}

// The region this athlete has trained least of the last 14 days (their goal's
// regions, the session's own left out), when it is a real gap.
export function gapOf(f, exclude = new Set()) {
  let best = null;
  for (const g of f.regions) {
    if (exclude.has(g)) continue;
    if (!f.bodyKnown && (g === 'upper' || g === 'lower' || g === 'core')) continue;
    const d = f.days14[g] ?? 0;
    if (d > GAP_MAX_DAYS) continue;
    if (!best || d < best.days) best = { region: g, days: d };
  }
  return best;
}

export function loadReason(f) {
  if (f.trainedDays7 >= BUSY_DAYS) return { why: 'busy', because: `${f.trainedDays7} training days of the last 7.`, tag: `${f.trainedDays7} of 7 days trained` };
  if (f.weeklyBase && f.minutes7 >= LOAD_FLOOR_MIN && f.minutes7 >= LOAD_RATIO * f.weeklyBase) return { why: 'load', because: `${f.minutes7} minutes this week. Your usual week is ${f.weeklyBase}.`, tag: `${f.minutes7} min vs ${f.weeklyBase} usual` };
  if (f.hardRun >= HARD_RUN) return { why: 'hard-run', because: `${f.hardRun} hard days in a row.`, tag: `${f.hardRun} hard days in a row` };
  return null;
}

// A cardio circuit sized to `min` minutes: 1 warm-up, 40/20 rounds, 1 cool-down.
export function sizedCircuitCfg(min) {
  const m = clamp(Math.round(min), FINISHER_MIN, FINISHER_MAX);
  return { warmupMin: 1, workSec: 40, restSec: 20, rounds: m - 2, cooldownMin: 1 };
}

// With no discipline stored the title claims none (App starts the rounds in the
// discipline already open).
const DISC_TITLE = (d) => (d ? `${String(d).toUpperCase()} ROUNDS` : 'ROUNDS');

// The pick that fills a gap, sized to `min` minutes, in the athlete's own gear
// and discipline.
function gapItem(f, gap, min, { easy = false } = {}) {
  const g = gap.region;
  const base = { region: g, rule: 'pro-gap', needsNewRoutine: false, standIn: null, pro: false };
  const because = `${REGION_NAME[g]}: ${gap.days} of the last ${GAP_DAYS} days.`;
  const tag = `${REGION_NAME[g]}: ${gap.days} of ${GAP_DAYS} days`;
  if (g === 'cardio') {
    // Easy (a comeback): 30 seconds on, 30 off.
    const c = easy ? { ...sizedCircuitCfg(min), workSec: 30, restSec: 30 } : sizedCircuitCfg(min);
    const m = circuitMinutes(c);
    return { ...base, id: 'pro-cardio', title: REGION_TITLE.cardio, minutes: m, because, tag, why: `${c.rounds} rounds: ${c.workSec} seconds on, ${c.restSec} off.`,
      target: { ...TARGETS.circuit(m), with: { entry: { setup: { categoryId: 'rounds', roundFormat: 'custom', style: 'intervals', intervalMode: 'target', cfgByStyle: { intervals: c } } } }, label: `Cardio Mode · Rounds · ${m} min` },
      say: [SAY_PRO.pick.cardio, SAY.minutes(m)] };
  }
  if (g === 'fight') {
    const rounds = clamp(Math.floor(min / 4), 1, 5);
    const bag = f.equipment.has('HEAVY_BAG');
    const m = rounds * 4;
    return { ...base, id: 'pro-fight', title: DISC_TITLE(f.discipline), minutes: m, because, tag, why: `${plural(rounds, 'round')} of 3 minutes${bag ? ' on the bag' : ''}.`,
      target: { action: 'goJustTrain', screen: 'just_train', with: { discipline: f.discipline || null, rounds, roundSec: 180, restSec: 60, preset: bag ? 'Bag' : null }, label: `Just Train · ${rounds} × 3:00` },
      say: [SAY_PRO.pick.fight, SAY.minutes(m)] };
  }
  const weights = f.equipment.has('LIGHT_WEIGHTS');
  const m = clamp(Math.round(min), FINISHER_MIN, FINISHER_MAX);
  const wm = f.weakestMuscle && f.weakestMuscle.region === g ? f.weakestMuscle : null;
  return { ...base, id: `pro-${g}`, title: REGION_TITLE[g], minutes: m,
    because: wm ? `${because} ${cap(wm.muscle)}: ${wm.days} of ${MONTH_DAYS}.` : because, tag,
    why: `A ${m}-minute ${REGION_NAME[g].toLowerCase()} mission at your level.`,
    target: { action: 'goQuickMissionActive', screen: 'qm_active', with: { quickMissionConfig: { duration: m, focus: QM_FOCUS[g], workoutType: weights ? 'Hybrid' : 'Bodyweight', ...(easy ? { difficulty: 'EASY' } : {}) } }, label: `Quick Mission · ${cap(QM_FOCUS[g].toLowerCase())} · ${m} min${weights ? ' · Hybrid' : ''}${easy ? ' · Easy' : ''}` },
    say: [SAY_PRO.pick[g], SAY.minutes(m)] };
}

// Tomorrow, in one line: rest, the streak, or the next gap at the usual length.
export function tomorrowPlan(f, mode, exclude = new Set()) {
  const t = f.week?.thisWeek;
  const need = t ? Math.max(0, t.target - t.done) : 0;
  const left = t ? 6 - t.todayIndex : 0;
  const tight = need > 0 && need >= left && left > 0;
  const streakWhy = f.week?.streak > 0
    ? `${plural(need, 'more day')} this week keeps your ${f.week.streak}-week streak.`
    : `${plural(need, 'more day')} this week starts a streak.`;
  const usual = f.usualMinutes || 20;
  if (mode === 'recover') {
    return tight ? { kind: 'easy', title: 'EASY · 20 MIN', why: `${streakWhy} Keep it easy.`, streak: true }
      : { kind: 'rest', title: 'REST DAY', why: 'Your body builds on the days off.', streak: false };
  }
  if (f.restTomorrow && !tight) return { kind: 'rest', title: 'REST DAY', why: 'Your plan says rest.', streak: false };
  if (mode === 'comeback') return { kind: 'train', title: `${Math.min(usual, 20)} MIN · ANY SESSION`, why: 'Two days in a row turns a comeback into a habit.', streak: tight };
  const gap = gapOf(f, exclude);
  if (gap) return { kind: 'train', region: gap.region, title: `${REGION_TITLE[gap.region] === 'CARDIO CIRCUIT' ? 'CARDIO' : REGION_TITLE[gap.region]} · ${usual} MIN`, why: tight ? streakWhy : `${REGION_NAME[gap.region]}: ${gap.days} of the last ${GAP_DAYS} days.`, streak: tight };
  // No gap: the month's weakest muscle, else the least trained of the goal's regions.
  const wm = f.weakestMuscle && !exclude.has(f.weakestMuscle.region) ? f.weakestMuscle : null;
  const least = wm ? { region: wm.region } : f.regions.filter((g) => !exclude.has(g) && (f.bodyKnown || !QM_FOCUS[g])).map((g) => ({ region: g, days: f.days14[g] ?? 0 })).sort((a, b) => a.days - b.days)[0];
  if (least) {
    const why = wm ? `${cap(wm.muscle)}: ${wm.days} of the last ${MONTH_DAYS} days.` : `${REGION_NAME[least.region]}: ${least.days} of the last ${GAP_DAYS} days.`;
    return { kind: 'train', region: least.region, title: `${least.region === 'cardio' ? 'CARDIO' : REGION_TITLE[least.region]} · ${usual} MIN`, why: tight ? streakWhy : why, streak: tight };
  }
  return { kind: 'train', title: `${usual} MIN · YOUR CALL`, why: tight ? streakWhy : 'Nothing missing this fortnight. Pick what you enjoy.', streak: tight };
}

// What Pro's coach says on top of the free lines (list only: nothing recorded).
export const SAY_PRO = {
  welcome: 'Welcome back.',
  bigWeek: 'Big week.',
  late: 'Late one tonight.',
  recover: 'Rest and stretch.',
  pick: { core: "Coach's pick: core.", lower: "Coach's pick: legs.", upper: "Coach's pick: upper body.", cardio: "Coach's pick: cardio circuit.", fight: "Coach's pick: rounds." },
  finisher: "Coach's pick: finisher.",
  tomorrowRest: 'Tomorrow: rest.',
  tomorrowTrain: 'Tomorrow: train.',
  streak: 'Keep the streak alive.',
};

export function suggestPro(session, facts, { sessionsToday = 0, now = facts?.now ?? Date.now(), limit = PRO_LIMIT, proWorkouts = true } = {}) {
  const gate = gateFor(session);
  if (gate) return { show: false, gate, pro: true, mode: null, intro: null, items: [], say: [], chips: [], tomorrow: null };
  const f = facts || athleteFacts({ session, now });
  const base = suggestNext(session, { history: f.history, pro: true, proWorkouts, sessionsToday, now, limit: 9 });
  const keepBase = (it) => ({ ...it, because: it.why, tag: null });
  const chips = proChips(f);

  if (f.learning) {
    const have = f.rowsBanked;
    return { ...base, items: base.items.slice(0, LIMIT).map(keepBase), pro: true, mode: 'learning', chips: [],
      learning: { have, need: LEARN_ROWS - have, line: `Pro learns from your sessions: ${plural(LEARN_ROWS - have, 'more session')} to go.` }, tomorrow: null };
  }

  const load = base.restOnly ? null : loadReason(f);
  const comeback = isComeback(f.daysSincePrev);
  const late = isLate(hourOf(now), f.usualHour);
  const mode = base.restOnly || load ? 'recover' : comeback ? 'comeback' : late ? 'late' : 'build';
  const today = regionsOf(session);
  if (STRIKING_KINDS.includes(session.kind)) today.add('fight');
  if (session.kind === 'cardio' || session.kind === 'conditioning' || session.cardioDone) today.add('cardio');
  // Whole minutes: a real session's length is fractional (a TABATA is 3.8).
  const minutes = Math.round(Number(session.minutes) || 0);
  const leftOfUsual = f.usualMinutes ? f.usualMinutes - minutes : 0;

  const pick = (it, score) => ({ it, score });
  const c = [];
  const byId = (id) => base.items.find((x) => x.id === id);
  const recov = (id, because, tag) => { const b = byId(id) || (id === 'stretch' ? stretchItem(session) : cooldownItem(session)); return { ...b, because, tag }; };

  let say = [];
  if (mode === 'recover') {
    const r = load || { because: base.restOnly ? 'You did enough for today.' : '', tag: 'enough for today' };
    c.push(pick(recov('stretch', r.because, r.tag), 100));
    c.push(pick(recov('cooldown', 'Bring your heart rate down slowly.', null), 90));
    say = [SAY.intro, load ? SAY_PRO.bigWeek : null, SAY_PRO.recover, SAY.out];
  } else if (mode === 'comeback') {
    // Stretch first, then a short workout (10 minutes or under, easy level) on
    // the athlete's gap, or core when nothing is missing.
    const because = `First session in ${f.daysSincePrev} days. Loosen up first.`;
    c.push(pick(recov('stretch', because, `first in ${f.daysSincePrev} days`), 100));
    const gap = gapOf(f, today) || (today.has('core') ? { region: 'upper', days: f.days14.upper } : { region: 'core', days: f.days14.core });
    const w = gapItem(f, gap, COMEBACK_WORK_MAX, { easy: true });
    c.push(pick({ ...w, because: `Then a short one: ${w.minutes} minutes, easy.`, tag: `short and easy` }, 90));
    say = [SAY_PRO.welcome, SAY.stretch, SAY.minutes(5), SAY_PRO.tomorrowTrain];
  } else {
    const gap = gapOf(f, today);
    const size = mode === 'late' ? Math.min(10, Math.max(FINISHER_MIN, leftOfUsual || 10)) : leftOfUsual >= FINISHER_MIN ? leftOfUsual : 10;
    if (gap && !(gap.region === 'cardio' && (base.restOnly || session.cardioDone))) {
      const it = gapItem(f, gap, size);
      if (leftOfUsual >= FINISHER_MIN && f.usualFrom) it.because = `${it.because} ${leftOfUsual} minutes left of your usual ${f.usualMinutes}.`;
      c.push(pick(it, mode === 'late' ? 70 : 100));
      // A second gap ranks next, at 10 minutes (not at night).
      const gap2 = mode === 'late' ? null : gapOf(f, new Set([...today, gap.region]));
      if (gap2 && !(gap2.region === 'cardio' && session.cardioDone)) c.push(pick(gapItem(f, gap2, 10), 85));
    } else if (leftOfUsual >= FINISHER_MIN && mode !== 'late') {
      // No gap: a finisher sized to the minutes the athlete usually has left.
      const g = !today.has('cardio') && !session.cardioDone ? 'cardio' : !today.has('core') ? 'core' : 'upper';
      const it = gapItem(f, { region: g, days: f.days14[g] }, leftOfUsual);
      c.push(pick({ ...it, id: 'pro-finisher', rule: 'pro-finisher', because: `You usually train ${f.usualMinutes} minutes. ${leftOfUsual} left.`, tag: `${leftOfUsual} min left of usual`, say: [SAY_PRO.finisher, SAY.minutes(it.minutes)] }, 95));
    }
    const picked = new Set(c.map((x) => x.it.region));
    for (const [k, it] of base.items.entries()) {
      if (it.id === 'abs' && picked.has('core')) continue;
      if (it.id === 'circuit' && (picked.has('cardio') || mode === 'late')) continue;
      const s = 80 - k * 5 - (mode === 'late' && it.minutes > 10 ? 30 : 0);
      const t = it.id === 'abs' ? { tag: `Core: ${f.days14.core} of ${GAP_DAYS} days` } : it.id === 'stretch' && mode === 'late' ? { tag: 'wind down before bed' } : { tag: null };
      c.push(pick({ ...keepBase(it), ...t }, mode === 'late' && (it.id === 'stretch' || it.id === 'cooldown') ? 110 : s));
    }
    if (mode === 'late') {
      const st = c.find((x) => x.it.id === 'stretch');
      if (st) st.it = { ...st.it, because: `${hhmm(hourOf(now))}, later than your usual ${f.usualHour === null ? 'session' : hhmm(f.usualHour)}. Wind down.` };
      else c.push(pick({ ...stretchItem(session), because: `${hhmm(hourOf(now))}. Wind down before bed.`, tag: 'wind down before bed' }, 110));
    }
  }

  const items = c
    .map((x, i) => ({ ...x, i }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map((x) => x.it)
    .filter((it, i, a) => a.findIndex((y) => y.id === it.id) === i)
    .slice(0, Math.max(1, limit));
  const top = items[0];
  // Tomorrow leaves out what today trained and what today's picks offer.
  const tomorrow = tomorrowPlan(f, mode, new Set([...today, ...items.map((x) => x.region).filter(Boolean)]));
  if (mode === 'build' || mode === 'late') say = [SAY.intro, ...(top?.say || []), SAY.out];
  if (mode === 'late') say = [SAY.intro, SAY_PRO.late, ...(top?.say || []), SAY.out];
  if (tomorrow?.streak) say = [...say.filter((l) => l !== SAY.out), SAY_PRO.streak];
  return {
    show: items.length > 0, gate: null, pro: true, mode, intro: SAY.intro, items, restOnly: mode === 'recover',
    chips, tomorrow, learning: null, say: say.filter(Boolean),
  };
}

function stretchItem(session) { return { ...stretchBase(session) }; }
function cooldownItem(session) { return { ...cooldownBase(session) }; }

// Up to three facts the card shows as chips, shortest first to fit 360 px.
export function proChips(f) {
  const out = [];
  if (f.learning) return out;
  const w = f.week;
  if (w?.streak > 0) out.push(`${w.streak}-WK STREAK`);
  else if (w?.thisWeek) out.push(`${w.thisWeek.done}/${w.thisWeek.target} DAYS`);
  if (isComeback(f.daysSincePrev)) out.push('POWER 100%');
  const load = loadReason(f);
  if (load) out.push(load.why === 'busy' ? `${f.trainedDays7}/7 DAYS` : load.why === 'load' ? `${f.minutes7} MIN / WK` : `${f.hardRun} HARD DAYS`);
  const gap = gapOf(f);
  if (gap && out.length < 3) out.push(`${gap.region === 'cardio' ? 'CARDIO' : REGION_TITLE[gap.region]} ${gap.days}/${GAP_DAYS}D`);
  if (out.length < 3 && f.usualMinutes && f.usualFrom === 'history') out.push(`USUAL ${f.usualMinutes} MIN`);
  return out.slice(0, 3);
}

// Does this athlete train often? In each of the last 2 rolling weeks (the
// 7 days up to now, and the 7 before) on 4 days or more, and 12 sessions or
// more in the 14 days. `rows` are the banked rows, this session's included.
export function frequentTrainer(rows, now = Date.now()) {
  const fr = (Array.isArray(rows) ? rows : []).map(rowFacts).filter((r) => r && r.at <= now && r.at > now - FREQUENT_WEEKS * 7 * DAY);
  const weeks = Array.from({ length: FREQUENT_WEEKS }, (_, w) => new Set(fr.filter((r) => r.at <= now - w * 7 * DAY && r.at > now - (w + 1) * 7 * DAY).map((r) => r.day)).size);
  return { frequent: weeks.every((d) => d >= FREQUENT_DAYS_A_WEEK) && fr.length >= FREQUENT_SESSIONS, sessions: fr.length, daysByWeek: weeks };
}

// May a free athlete's card carry the quiet note of what Pro adds? Only for an
// athlete who trains often (frequentTrainer), never for a Pro athlete, never on
// a recovery-only card, and then at most once every 30 days (`lastShownAt`, a
// new small store).
export function proHintDue({ pro = false, result = null, rows = [], lastShownAt = null, now = Date.now() } = {}) {
  if (pro || !result?.show || result.restOnly) return false;
  if (!frequentTrainer(rows, now).frequent) return false;
  return !(Number(lastShownAt) > 0) || now - Number(lastShownAt) >= PRO_HINT_REPEAT_DAYS * DAY;
}

// Every line Pro's card could add, for the voice report.
export function allProSpokenLines() {
  const mins = new Set();
  for (let m = FINISHER_MIN; m <= FINISHER_MAX; m++) mins.add(m);
  return [SAY_PRO.welcome, SAY_PRO.bigWeek, SAY_PRO.late, SAY_PRO.recover, ...Object.values(SAY_PRO.pick), SAY_PRO.finisher, SAY_PRO.tomorrowRest, SAY_PRO.tomorrowTrain, SAY_PRO.streak, ...[...mins].map(SAY.minutes)];
}
