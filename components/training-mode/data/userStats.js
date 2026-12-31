import { noteWriteFailure } from './storageHealth';
import { generatedMissionXp } from './quickMissionXp';

const STORAGE_KEY = 'tm_user_stats';

export const WEEKLY_GOAL = 5;

// Exported so the guided player's per-exercise DONE toast shows the same
// number the summary will actually bank — never a made-up figure.
export const XP_PER_FIT_EXERCISE = 15;
const XP_FIT_FULL_BONUS = 30;
const XP_PER_FIGHT_ROUND = 20;
const XP_PER_COMBO_ROUND = 20;
const XP_SESSION_BONUS = 50;
const XP_PER_LEVEL = 500;

function getDefaultStats() {
  return {
    xp: 0,
    sessions: [],
  };
}

// Cache the parsed stats so repeated loadStats() calls (many per render across
// screens) don't re-read + JSON.parse localStorage every time. The cache is
// invalidated on save and on cross-tab storage events, so the next load returns
// a fresh object — keeping event-driven React refreshes reactive.
let _statsCache = null;

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (!e.key || e.key === STORAGE_KEY) _statsCache = null; });
}

export function loadStats() {
  if (_statsCache) return _statsCache;
  try {
    if (typeof localStorage === 'undefined') return getDefaultStats();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { _statsCache = getDefaultStats(); return _statsCache; }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.sessions)) { _statsCache = getDefaultStats(); return _statsCache; }
    _statsCache = parsed;
    return _statsCache;
  } catch {
    return getDefaultStats();
  }
}

function saveStats(stats) {
  _statsCache = null; // invalidate → next loadStats re-parses a fresh object
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {
    // Storage full or blocked. This used to throw out of the end-of-session handler and leave the
    // athlete frozen on the finished screen with nothing banked. Keep the stats for this visit,
    // say so (data/storageHealth shows a banner), and carry on to the summary.
    _statsCache = stats;
    noteWriteFailure(STORAGE_KEY, e);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('training-mode-stats-updated'));
  }
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Just Train is a plain bell-and-clock timer — no coached focuses — so it
// pays half of Fight Focus. It still logs as a 'Fight Focus' session.
const XP_PER_JUST_TRAIN_ROUND = 10;
const XP_JUST_TRAIN_BONUS = 25;

// XP for a Fight Focus-timer session: what gets banked and what the summary
// shows come from here, so the two can't disagree on the rate.
export function fightTimerXp(roundsCompleted, totalRounds, { justTrain = false } = {}) {
  const perRound = justTrain ? XP_PER_JUST_TRAIN_ROUND : XP_PER_FIGHT_ROUND;
  const bonus = justTrain ? XP_JUST_TRAIN_BONUS : XP_SESSION_BONUS;
  return roundsCompleted * perRound + (roundsCompleted === totalRounds ? bonus : 0);
}

// `xp` is the settled amount from data/fightSessionXp (outcome engine
// applied); without it the flat rate is banked.
// `justTrain` and `arcade` mark the row with where it started, and `from`
// names it on every row (Home's favourites, data/favorites: a row with none
// was written before the stamp and its start is unknown). Neither changes the XP.
export function addFightFocusSession(roundsCompleted, totalRounds, { justTrain = false, xp, unverified = false, arcade = false } = {}) {
  const stats = loadStats();
  const xpEarned = typeof xp === 'number' ? xp : fightTimerXp(roundsCompleted, totalRounds, { justTrain });
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Fight Focus',
    completedAt: new Date().toISOString(),
    completedCount: roundsCompleted,
    totalCount: totalRounds,
    xpEarned,
    ...(unverified ? { unverified: true } : {}),
    ...(justTrain ? { justTrain: true } : {}),
    ...(arcade ? { arcade: true } : {}),
    from: arcade ? 'arcade' : justTrain ? 'justTrain' : 'fightFocus',
  });
  saveStats(stats);
  return xpEarned;
}

// Phase 2 · 2.4 — a Training Camp session, recorded with its camp level so
// Progress can show camp history. 2.8: XP is now computed by the engine's
// campSessionXp (active-minutes × difficulty × completion + bonuses) and passed
// in as `xpAward`. Falls back to the old round-based economy if omitted.
// `meta` (optional): extra fields for the row. A Training Camp session (not an
// arcade v2 stage, which banks here too) passes `{ camp: { slot, verified,
// cut, startedAt } }`, what the camp's stars read (data/campStars). It never
// changes the XP.
export function addCampSession(level, roundsCompleted, totalRounds, xpAward, meta) {
  const stats = loadStats();
  const xpEarned = typeof xpAward === 'number'
    ? Math.max(0, Math.round(xpAward))
    : (roundsCompleted * XP_PER_FIGHT_ROUND) + (roundsCompleted === totalRounds ? XP_SESSION_BONUS : 0);
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Training Camp',
    completedAt: new Date().toISOString(),
    completedCount: roundsCompleted,
    totalCount: totalRounds,
    xpEarned,
    campLevel: level,
    ...(meta && typeof meta === 'object' ? meta : {}),
  });
  saveStats(stats);
  return xpEarned;
}

export function comboCoachXp(roundsCompleted, totalRounds) {
  return (roundsCompleted * XP_PER_COMBO_ROUND) + (roundsCompleted === totalRounds ? XP_SESSION_BONUS : 0);
}

export function addComboCoachSession(roundsCompleted, totalRounds, { xp, unverified = false } = {}) {
  const stats = loadStats();
  const xpEarned = typeof xp === 'number' ? xp : comboCoachXp(roundsCompleted, totalRounds);
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Combo Coach',
    completedAt: new Date().toISOString(),
    completedCount: roundsCompleted,
    totalCount: totalRounds,
    xpEarned,
    ...(unverified ? { unverified: true } : {}),
  });
  saveStats(stats);
  return xpEarned;
}

// `meta` (optional): { program: true } for a program day, { arcade: true }
// for an arcade block, where it started; `from` names it on every row (Home's
// favourites, data/favorites).
export function addFitModeSession(exercisesCompleted, totalExercises, difficulty, meta) {
  const stats = loadStats();
  const full = exercisesCompleted === totalExercises && totalExercises > 0;
  const xpEarned = (exercisesCompleted * XP_PER_FIT_EXERCISE) +
    (full ? XP_FIT_FULL_BONUS : 0);
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Fit Mode',
    completedAt: new Date().toISOString(),
    difficulty: difficulty || null,
    completedCount: exercisesCompleted,
    totalCount: totalExercises,
    xpEarned,
    ...(meta?.program ? { program: true } : {}),
    ...(meta?.arcade ? { arcade: true } : {}),
    from: meta?.arcade ? 'arcade' : meta?.program ? 'programs' : 'buildWorkout',
  });
  saveStats(stats);
  return xpEarned;
}

// Fit Mode > Night Shift (the camera rep game, FitNightShift.jsx): one round is one Fit Mode row. The XP is worked out
// by the app (data/nightShiftResult.js), never taken from the game page.
export function addNightShiftSession(xpAward, { level, game, move, reps } = {}) {
  const stats = loadStats();
  stats.xp += xpAward;
  stats.sessions.push({
    id: makeId(),
    type: 'Fit Mode',
    completedAt: new Date().toISOString(),
    difficulty: level || null,
    completedCount: 1,
    totalCount: 1,
    xpEarned: xpAward,
    from: 'nightShift',
    nightShift: { game: game || null, move: move || null, reps: reps | 0 },
  });
  saveStats(stats);
  return xpAward;
}

// A guided Quick Mission's XP: 15 per exercise done, plus the finish bonus
// only when nothing was skipped. A run that reached the end by skipping a
// move still pays its exercises, but not the bonus. The complete screen
// shows this same figure.
// `mission` (optional): today's generated mission pays by its minutes and level
// instead (data/quickMissionXp), the sets splitting it, so the same minutes
// never pay less at a harder level. Without it, or for a library mission or a
// classic, it is 15 a set.
export function quickMissionXp(exercisesCompleted, totalExercises, completed, mission) {
  const full = completed && exercisesCompleted >= totalExercises;
  const bonus = full ? XP_FIT_FULL_BONUS : 0;
  const work = generatedMissionXp(mission);
  if (work !== null && totalExercises > 0) return Math.round(work * Math.min(1, Math.max(0, exercisesCompleted) / totalExercises)) + bonus;
  return (exercisesCompleted * XP_PER_FIT_EXERCISE) + bonus;
}

// `meta` (optional): extra fields for the row, e.g. a v2 guided run's
// { mode, missionId, level, scaled, swaps }. It never changes the XP.
// `xpSettled` (optional): a v2 run's XP, settled before it gets here
// (data/missionSolo settleGuidedXp), banked as given. Without it the XP is
// quickMissionXp, as before (generated missions and the classics).
export function addQuickMissionSession(exercisesCompleted, totalExercises, completed, meta, xpSettled) {
  const stats = loadStats();
  const xpEarned = Number.isFinite(xpSettled) ? Math.max(0, Math.round(xpSettled)) : quickMissionXp(exercisesCompleted, totalExercises, completed);
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Quick Mission',
    completedAt: new Date().toISOString(),
    completedCount: exercisesCompleted,
    totalCount: totalExercises,
    xpEarned,
    ...(meta && typeof meta === 'object' ? meta : {}),
  });
  saveStats(stats);
  return xpEarned;
}

// Quick Mission SOLO: one clock, the athlete's own score. The XP is settled
// before it gets here (data/missionSolo settleSoloXp), so this banks what it
// is given. `type` stays 'Quick Mission' so every tally that counts Quick
// Missions (tiers, Progress, nudges) counts SOLO runs too.
export function addQuickMissionSoloSession(m) {
  const stats = loadStats();
  const xpEarned = Math.max(0, Math.round(m?.xpEarned) || 0);
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Quick Mission',
    mode: 'solo',
    completedAt: new Date().toISOString(),
    completedCount: m.completedCount,
    totalCount: m.totalCount,
    xpEarned,
    missionId: m.missionId,
    format: m.format,
    score: m.score ?? null,
    elapsedSec: m.elapsedSec,
    pausedSec: m.pausedSec,
    hiddenSec: m.hiddenSec,
    level: m.level,
    scaled: !!m.scaled,
    swaps: m.swaps || [],
    completed: !!m.completed,
    // The round timer's splits ({ n, atSec, lapSec, block }), when the
    // mission has one (data/missionSolo roundSplits).
    ...(Array.isArray(m.splits) ? { splits: m.splits.map(r => ({ n: r.n, atSec: r.atSec, lapSec: r.lapSec, block: r.block })) } : {}),
    // A workout card run (switch fitCard): its title, rounds and reps, all
    // scalars (data/fitCard cardRowFields), for YOUR WORKOUTS.
    ...(m.cardFields && typeof m.cardFields === 'object' ? m.cardFields : {}),
  });
  saveStats(stats);
  return xpEarned;
}

// `meta` (optional): { unverified: true } for a session the integrity check
// refused (week streak switch; App), so it fills no training day.
export function addCombatConditioningSession(drillsCompleted, totalDrills, roundsCompleted, totalRounds, completed, meta) {
  const stats = loadStats();
  const xpEarned = (drillsCompleted * XP_PER_FIT_EXERCISE) +
    (completed ? XP_FIT_FULL_BONUS : 0);
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Combat Conditioning',
    completedAt: new Date().toISOString(),
    completedCount: drillsCompleted,
    totalCount: totalDrills,
    roundsCompleted,
    totalRounds,
    xpEarned,
    ...(meta?.unverified ? { unverified: true } : {}),
  });
  saveStats(stats);
  return xpEarned;
}

// The after-workout card's stamp (data/suggestCard rowStamp): a few optional
// fields ({ kind, groups?, focus?, minutes?, cardioDone? }) merged into the row
// a session has just banked, the newest row of `type` written in the last
// minute that has no stamp yet. Nothing else changes (XP, counts, ids). A row
// banked before the stamp existed simply has none.
export function stampLastSession(type, stamp, now = Date.now()) {
  if (!stamp || typeof stamp !== 'object') return false;
  const stats = loadStats();
  const rows = stats.sessions;
  for (let i = rows.length - 1; i >= 0 && i >= rows.length - 4; i--) {
    const r = rows[i];
    if (!r || r.type !== type) continue;
    const age = now - Date.parse(r.completedAt);
    if (!(age >= -5000 && age <= 60000) || r.kind) return false;
    rows[i] = { ...r, ...stamp };
    saveStats(stats);
    return true;
  }
  return false;
}

const XP_START_HERE_LESSON = 20;
export const XP_DAILY_MISSION_BONUS = 25;

export function addStartHereLesson(lessonTitle) {
  const stats = loadStats();
  stats.xp += XP_START_HERE_LESSON;
  stats.sessions.push({
    id: makeId(),
    type: 'Start Here',
    completedAt: new Date().toISOString(),
    completedCount: 1,
    totalCount: 1,
    xpEarned: XP_START_HERE_LESSON,
    lessonTitle,
  });
  saveStats(stats);
  return XP_START_HERE_LESSON;
}

// `tag` (optional): Today's Bout (week streak switch) marks its row with the
// day it paid for ({ bout: 'YYYY-MM-DD' }), so a synced copy reads as paid.
export function addDailyMissionBonus(tag) {
  const stats = loadStats();
  stats.xp += XP_DAILY_MISSION_BONUS;
  stats.sessions.push({
    id: makeId(),
    type: 'Mission of the Day',
    completedAt: new Date().toISOString(),
    completedCount: 1,
    totalCount: 1,
    xpEarned: XP_DAILY_MISSION_BONUS,
    ...(tag && typeof tag.bout === 'string' ? { bout: tag.bout } : {}),
  });
  saveStats(stats);
  return XP_DAILY_MISSION_BONUS;
}

// Spec 23 — combo-milestone bonus XP (reminders/streak). XP only: no session
// row is pushed, so weekly counts and history stay honest.
export function addComboBonus(xpAward) {
  const stats = loadStats();
  stats.xp += xpAward;
  saveStats(stats);
  return xpAward;
}

// Cardio run bonus — chases on an INTERVALS run (data/chase.js: escapes pay,
// forfeits cost a little less; net may be negative). Total XP never drops
// below zero. Originally: chases escaped (15 XP
// each). XP only, no session row: the run's own session row already counts
// once, and a bonus must never inflate the weekly session tally.
export function addRunBonus(xpAward) {
  return addBonusXp(xpAward);
}

// Any live-verdict XP (chases, rushes, clean rounds, negative splits, camp
// stage stakes): a signed delta on the total, no session row, never below
// zero. Returns the delta actually applied.
export function addBonusXp(delta) {
  const xp = Math.round(Number(delta) || 0);
  if (!xp) return 0;
  const stats = loadStats();
  const before = stats.xp || 0;
  stats.xp = Math.max(0, before + xp);
  saveStats(stats);
  return stats.xp - before;
}

// Practice Round (Simplify revamp) — the drill after a lesson. Logged as
// 'Practice', which the tier and Progress splits already count as Fight.
// The XP is decided by the round's level (data/practiceRound xpFor).
export function addPracticeSession(focus, roundsCompleted, totalRounds, xpAward) {
  const stats = loadStats();
  stats.xp += xpAward;
  stats.sessions.push({
    id: makeId(),
    type: 'Practice',
    completedAt: new Date().toISOString(),
    completedCount: roundsCompleted,
    totalCount: totalRounds,
    xpEarned: xpAward,
    lessonTitle: focus,
  });
  saveStats(stats);
  return xpAward;
}

// The weekly practice reminder's lesson bonus. XP only, like addComboBonus:
// the lesson itself already logged its own row.
export function addPracticeWeeklyBonus(xpAward) {
  const stats = loadStats();
  stats.xp += xpAward;
  saveStats(stats);
  return xpAward;
}

const XP_CARDIO_BASE = 20;
const XP_CARDIO_PER_MINUTE = 5;
// Minutes are self-reported on the log screen, so only the first four hours of
// a session pay: a typo or a made-up 99999 must not set the level.
export const XP_CARDIO_MAX_MINUTES = 240;

export function addCardioSession(session) {
  const stats = loadStats();
  const minutes = session?.completedTimeSeconds
    ? Math.round(session.completedTimeSeconds / 60)
    : 0;
  const xpEarned = XP_CARDIO_BASE + Math.min(minutes, XP_CARDIO_MAX_MINUTES) * XP_CARDIO_PER_MINUTE;
  stats.xp += xpEarned;
  stats.sessions.push({
    id: makeId(),
    type: 'Cardio',
    completedAt: session?.completedAt || new Date().toISOString(),
    completedCount: 1,
    totalCount: 1,
    xpEarned,
    method: session?.methodLabel || 'Cardio',
    cardioType: session?.cardioType || null,
    completedTimeSeconds: session?.completedTimeSeconds || 0,
    completedDistance: session?.completedDistance || null,
    // The after-workout card's stamp (data/suggestCard): what the rules read.
    kind: 'cardio',
    ...(minutes > 0 ? { minutes } : {}),
  });
  saveStats(stats);
  return xpEarned;
}

const XP_HYBRID_BONUS = 40;

// Awarded once per session when the main workout AND its cardio finisher are
// both completed. Callers gate on their own per-session flag so a refresh or
// reopen cannot double-award.
export function addHybridTrainingBonus() {
  const stats = loadStats();
  stats.xp += XP_HYBRID_BONUS;
  stats.sessions.push({
    id: makeId(),
    type: 'Hybrid Training Bonus',
    completedAt: new Date().toISOString(),
    completedCount: 1,
    totalCount: 1,
    xpEarned: XP_HYBRID_BONUS,
  });
  saveStats(stats);
  return XP_HYBRID_BONUS;
}

// Coach's Tapes — a follow-along video on the coach's channel, settled by the
// athlete on return (honor system; data/tapes caps it). `kind` says which
// shelf it came from so the Fit / Fight split counts it.
export function addTapeSession(tape, verdict, xpEarned, now = Date.now()) {
  const stats = loadStats();
  stats.xp += Math.max(0, Math.round(xpEarned) || 0);
  stats.sessions.push({
    id: makeId(),
    type: "Coach's Tapes",
    kind: tape.kind,
    tapeId: tape.id,
    completedAt: new Date(now).toISOString(),
    completedCount: verdict === 'cleared' ? 1 : 0,
    totalCount: 1,
    xpEarned: Math.max(0, Math.round(xpEarned) || 0),
  });
  saveStats(stats);
  return xpEarned;
}

export function getLevel(xp) {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

// The least XP that still shows this level: level N starts at (N - 1) × 500.
// Anything that takes XP away (a declined ghost challenge) stops here, so a
// level never drops.
export function levelFloorXp(xp) {
  return (getLevel(Math.max(0, Number(xp) || 0)) - 1) * XP_PER_LEVEL;
}

export function getLevelProgress(xp) {
  const currentLevelXp = xp % XP_PER_LEVEL;
  return { current: currentLevelXp, needed: XP_PER_LEVEL };
}

function startOfWeek() {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - diff);
  return monday;
}

export function getWeeklySessions(stats) {
  const weekStart = startOfWeek();
  return stats.sessions.filter(s => new Date(s.completedAt) >= weekStart);
}

export function getStreak(stats) {
  if (stats.sessions.length === 0) return 0;

  const daySet = new Set();
  for (const s of stats.sessions) {
    const d = new Date(s.completedAt);
    daySet.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;

  let streak = 0;
  const check = new Date(today);

  if (!daySet.has(todayKey)) {
    check.setDate(check.getDate() - 1);
    const yKey = `${check.getFullYear()}-${check.getMonth()}-${check.getDate()}`;
    if (!daySet.has(yKey)) return 0;
  }

  while (true) {
    const key = `${check.getFullYear()}-${check.getMonth()}-${check.getDate()}`;
    if (daySet.has(key)) {
      streak++;
      check.setDate(check.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

export function getFavoriteMode(stats) {
  if (stats.sessions.length === 0) return 'None';
  const counts = {};
  for (const s of stats.sessions) {
    counts[s.type] = (counts[s.type] || 0) + 1;
  }
  let max = 0;
  let fav = 'None';
  for (const [type, count] of Object.entries(counts)) {
    if (count > max) { max = count; fav = type; }
  }
  return fav;
}

export function getWeekDayCompletion(stats) {
  const weekStart = startOfWeek();
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const today = new Date();
  const todayIdx = ((today.getDay() + 6) % 7);

  const completedDays = new Set();
  for (const s of stats.sessions) {
    const d = new Date(s.completedAt);
    if (d >= weekStart) {
      const idx = ((d.getDay() + 6) % 7);
      completedDays.add(idx);
    }
  }

  return days.map((day, i) => ({
    day,
    state: i === todayIdx && completedDays.has(i) ? 'today_done'
      : i === todayIdx ? 'pending'
      : completedDays.has(i) ? 'done'
      : 'inactive',
  }));
}
