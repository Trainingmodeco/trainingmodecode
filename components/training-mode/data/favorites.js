// Home's three shortcut tiles follow what the athlete trains most (retention
// switch `favorites`, data/retentionFlags). Like a TV's "most used apps" row:
// once a week (the app's week, Monday 00:00 local, as data/userStats), the
// row becomes the three places the athlete trained from most in the LAST FULL
// week. It never changes mid-week. Pure: the caller passes the sessions, the
// stored pick and the clock; Home stores what comes back.
//
// Counted from tm_user_stats rows only. A cardio run lands there as a 'Cardio'
// row (data/cardioSessions logCardioSession), so tm_cardio_sessions is not
// read too: that would count each run twice (an arcade run there has no stats
// row and is counted as its arcade stage instead).

export const FAVORITES_KEY = 'tm_home_favorites_v1';

// Every place a session can start from, in a fixed order (the last tie-break).
// `go` names the Home prop that starts it (the same handler the app's own entry
// uses); `disc` passes the athlete's discipline, as Home's other buttons do.
export const CANDIDATES = [
  { id: 'quickMission', label: 'QUICK MISSION', go: 'onQuickMission' },
  { id: 'justTrain', label: 'JUST TRAIN', go: 'onJustTrain', disc: true },
  { id: 'combatConditioning', label: 'COMBAT CONDITIONING', go: 'onCombatConditioning' },
  { id: 'cardio', label: 'CARDIO', go: 'onCardioMode' },
  { id: 'fightFocus', label: 'FIGHT FOCUS', go: 'onFightFocus', disc: true },
  { id: 'comboCoach', label: 'COMBO COACH', go: 'onComboCoach', disc: true },
  { id: 'practice', label: 'PRACTICE', go: 'onPractice', disc: true },
  { id: 'programs', label: 'PROGRAMS', go: 'onPrograms' },
  { id: 'buildWorkout', label: 'BUILD WORKOUT', go: 'onFitSetup' },
  { id: 'trainingCamp', label: 'TRAINING CAMP', go: 'onTrainingCamp', disc: true },
  { id: 'arcade', label: 'ARCADE', go: 'onTrainingArcade' },
];
const BY_ID = Object.fromEntries(CANDIDATES.map((c) => [c.id, c]));
export const candidate = (id) => BY_ID[id] || null;

// The row as it always was: also the row of a brand-new athlete.
export const DEFAULT_FAVORITES = ['quickMission', 'justTrain', 'combatConditioning'];

// A 'Fight Focus' or 'Fit Mode' row names where it started (`from`, or the
// earlier justTrain / program / arcade tags). One with neither was written
// before the tags existed: it could be Just Train, a program day or an arcade
// block as well, so its start is UNKNOWN.
export const UNKNOWN = 'unknown';
const TAGGED = { 'Fight Focus': ['fightFocus', 'justTrain', 'arcade'], 'Fit Mode': ['buildWorkout', 'programs', 'arcade'] };

/**
 * Which shortcut a recorded session counts for: an id, UNKNOWN (an untagged
 * Fight Focus or Fit Mode row from before the tags), or null (a bonus row, a
 * Start Here lesson, a tape, or a type this does not know).
 * A row of tm_cardio_sessions (no `type`, a cardioType or methodLabel) is cardio.
 */
export function favoriteFor(row) {
  if (!row || typeof row !== 'object') return null;
  switch (row.type) {
    case 'Quick Mission': return 'quickMission';
    case 'Fight Focus':
    case 'Fit Mode':
      if (row.from === 'nightShift') return null; // the camera rep game has no shortcut of its own
      if (TAGGED[row.type].includes(row.from)) return row.from;
      if (row.arcade) return 'arcade';
      if (row.justTrain && row.type === 'Fight Focus') return 'justTrain';
      if (row.program && row.type === 'Fit Mode') return 'programs';
      return UNKNOWN;
    case 'Combo Coach': return 'comboCoach';
    case 'Combat Conditioning': return 'combatConditioning';
    case 'Practice': return 'practice';
    case 'Cardio': return 'cardio';
    // A camp level carries its `camp` slot; an arcade stage banks here without it.
    case 'Training Camp': return row.camp ? 'trainingCamp' : 'arcade';
    case undefined:
      return (row.cardioType || row.methodLabel) ? 'cardio' : null;
    default: return null;
  }
}

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Monday 00:00 local of the week holding `now` (data/userStats startOfWeek). */
export function weekStart(now = Date.now()) {
  const d = new Date(now);
  const day = d.getDay();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d;
}
/** The week's key: its Monday, YYYY-MM-DD local. */
export const weekKey = (now = Date.now()) => isoDay(weekStart(now));

/**
 * Sessions per shortcut in [from, to). Rows of an unknown start are counted
 * under UNKNOWN (not a shortcut): resolveFavorites does not pick from a week
 * that has any.
 */
export function countsBetween(sessions, from, to) {
  const counts = {};
  const a = +from, b = +to;
  for (const s of Array.isArray(sessions) ? sessions : []) {
    const id = favoriteFor(s);
    if (!id) continue;
    const t = Date.parse(s.completedAt);
    if (!Number.isFinite(t) || t < a || t >= b) continue;
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

/** Counts of the last full week before the week holding `now`. */
export function lastWeekCounts(sessions, now = Date.now()) {
  const thisMonday = weekStart(now);
  const prevMonday = new Date(thisMonday);
  prevMonday.setDate(prevMonday.getDate() - 7);
  return countsBetween(sessions, prevMonday, thisMonday);
}

const clean = (ids) => (Array.isArray(ids) ? ids.filter((id, i) => BY_ID[id] && ids.indexOf(id) === i) : []);

/**
 * Exactly 3 ids: the most used, ties broken by the previous picks' order, then
 * the default order, then CANDIDATES order. Fewer than 3 used: filled from the
 * defaults. Nothing used: the previous picks (a week off keeps the row), or the
 * defaults when there are none.
 */
export function pickFavorites(counts = {}, defaults = DEFAULT_FAVORITES, previous = null) {
  const prev = clean(previous);
  const defs = clean(defaults);
  const used = CANDIDATES.map((c) => c.id).filter((id) => (counts[id] || 0) > 0);
  if (!used.length) return prev.length === 3 ? prev : fill(prev, defs);
  const rank = (list, id) => { const i = list.indexOf(id); return i < 0 ? Infinity : i; };
  const order = CANDIDATES.map((c) => c.id);
  used.sort((a, b) => (counts[b] - counts[a])
    || (rank(prev, a) - rank(prev, b))
    || (rank(defs, a) - rank(defs, b))
    || (order.indexOf(a) - order.indexOf(b)));
  return fill(used.slice(0, 3), defs);
}
function fill(ids, defs) {
  const out = ids.slice(0, 3);
  for (const id of [...defs, ...CANDIDATES.map((c) => c.id)]) {
    if (out.length >= 3) break;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** The stored pick ({ weekKey, ids }) read leniently; null when unusable. */
export function parseStored(raw) {
  try {
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!v || typeof v.weekKey !== 'string') return null;
    const ids = clean(v.ids);
    return ids.length === 3 ? { weekKey: v.weekKey, ids } : null;
  } catch { return null; }
}

/**
 * This week's row. `stored` is the saved pick (or null). The same week: the
 * saved ids, untouched. A new week: picked from last week's counts. A week
 * holding rows of an unknown start (written before the tags) is not read at
 * all: it keeps the saved row, or the defaults, since a part-known week would
 * hide what was used most. `save` is the record to store, or null when nothing
 * needs writing (the same week, or a brand-new athlete with nothing to
 * remember yet).
 */
export function resolveFavorites({ sessions, stored, now = Date.now(), defaults = DEFAULT_FAVORITES }) {
  const key = weekKey(now);
  const prev = parseStored(stored);
  if (prev && prev.weekKey === key) return { ids: prev.ids, save: null };
  const counts = lastWeekCounts(sessions, now);
  const ids = pickFavorites(counts[UNKNOWN] ? {} : counts, defaults, prev ? prev.ids : null);
  const hasHistory = !!prev || (Array.isArray(sessions) && sessions.some((s) => favoriteFor(s)));
  return { ids, save: hasHistory ? { weekKey: key, ids } : null };
}

// ── The simplified app's YOUR GO-TOS (switch simplify.home) ──────────────────
// Home shows no shortcut row until the athlete has been around a while: both
// numbers must be met. The owner has not chosen two or three weeks yet, so
// they are named here to change in one place.
export const GO_TOS_AFTER_DAYS = 14;
export const GO_TOS_AFTER_SESSIONS = 6;
// Award rows on top of a session (as data/tiers BONUS_TYPES), not sessions.
const AWARD_ROWS = new Set(['Mission of the Day', 'Hybrid Training Bonus', 'Start Here']);

// True once the first session is GO_TOS_AFTER_DAYS old and the athlete has
// finished GO_TOS_AFTER_SESSIONS sessions (award rows not counted).
export function goTosReady(sessions, now = Date.now()) {
  if (!Array.isArray(sessions) || !sessions.length) return false;
  const first = Date.parse(sessions[0]?.completedAt);
  if (!Number.isFinite(first) || now - first < GO_TOS_AFTER_DAYS * 86400000) return false;
  return sessions.filter((s) => s && !AWARD_ROWS.has(s.type)).length >= GO_TOS_AFTER_SESSIONS;
}
