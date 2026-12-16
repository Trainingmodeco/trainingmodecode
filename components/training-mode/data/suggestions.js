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
    with: { entry: { setup: { categoryId: 'rounds', roundFormat: 'custom', style: 'intervals', cfgByStyle: { intervals: circuitCfg(min) } } } },
    label: `Cardio Mode · Rounds · ${min} min`,
  }),
  burpeeHell: { action: 'goQuickMissionActive', screen: 'qm_active', with: { classic: 'burpee_hell' }, label: 'Quick Mission classic · BURPEE HELL', pro: true },
  // Stand-ins, until the filmed routines exist.
  walkOff: { action: 'goCardioMode', screen: 'cardio_mode', with: { entry: { setup: { categoryId: 'running', effortMode: 'jog', effortTier: 'easy', goalTimeSeconds: 300 } } }, label: 'Cardio Mode · easy jog · 5 min', short: 'For now: an easy 5-minute jog' },
  mobility: { action: 'goMobility', screen: 'mobility', with: {}, label: 'Mobility block · 6 moves · 90 s (shared/MobilityBlock, needs its own route)', short: 'For now: the 90-second mobility block' },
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

function cooldown(s) {
  return {
    id: 'cooldown', title: 'COOL-DOWN', minutes: 5, rule: 'striking',
    why: isStriking(s) ? `Bring your heart rate down after ${where(s)}.` : 'Bring your heart rate down slowly.',
    target: 'needs-new-routine', needsNewRoutine: true, standIn: TARGETS.walkOff, pro: false, say: [SAY.cooldown, SAY.minutes(5)],
  };
}
function stretch(s) {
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

export function suggestNext(session, { history = [], pro = false, sessionsToday = 0, now = Date.now(), limit = LIMIT } = {}) {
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
    c.push([cooldown(s), recoveryScore]);
  } else if (s.kind === 'cardio') {
    c.push([cooldown(s), 60]);
    c.push([stretch(s), 50]);
  } else {
    // Fit (and an unknown kind): a stretch, and cardio unless it was done.
    c.push([stretch(s), recoveryScore]);
    if (!cardioDone && !restOnly) c.push([circuit(s), 45 + (min < CIRCUIT_LONG ? 20 : 0)]);
  }
  if (needAbs && !restOnly) c.push([abs(), 40 + (min < LONG_MINUTES ? 25 : 0) + (isFit(s) && !isFullBody(s) ? 10 : 0)]);
  if (short && !restOnly && pro) c.push([burpeeHell(), 30]);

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
