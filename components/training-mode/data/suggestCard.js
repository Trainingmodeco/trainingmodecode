// THE AFTER-WORKOUT SUGGESTION CARD, wired (docs/retention/SUGGESTION-CONCEPT.md,
// stage 1: the FREE card, look A, for everyone once opened; Pro personalisation
// is a later stage). The rules stay in data/suggestions (pure); this module is
// the glue between App, the end screens and those rules:
//
//  - the gate: SUGGEST_CARD (off: nobody) or the owner preview (isOwnerPreview,
//    `?owner=1` on a deploy preview). Off, App notes nothing, the end screens
//    take nothing and no rule runs.
//  - the hand-off: App notes the finished session as it banks it
//    (noteFinishedSession); the end screen that opens next takes it once
//    (takeFinishedSession). A note older than NOTE_TTL_MS, or one left by a
//    session that opened no end screen, is dropped when the next session starts.
//  - the row stamp (rowStamp / stampFields): what the rules need from history,
//    on the session's own row in tm_user_stats. Optional fields, written for
//    everyone (gate on or off), so history builds up before the card opens:
//    { kind, groups?, focus?, minutes, cardioDone? }. A row without them is
//    "unknown" to the rules, never core.
//  - START: App registers what each target's action does (setSuggestStarter);
//    the card calls startSuggestion(item). The card itself banks nothing and
//    says nothing (no spoken lines until the clips are recorded: the doc lists them).

import { isOwnerPreview } from './concepts';
import { suggestNext, rowFacts, LIMIT } from './suggestions';
import { localIso } from './weekStreak';

// The one switch: true opens the free card to everyone.
export const SUGGEST_CARD = false;

export function suggestCardOn() {
  if (SUGGEST_CARD) return true;
  try { return isOwnerPreview(); } catch { return false; }
}

// ── The hand-off from App to the end screen ─────────────────────────────────
export const NOTE_TTL_MS = 10 * 60 * 1000;
let pending = null;

// `session`: { kind, outcome, minutes, groups?, focus?, boss?, maxEffort?, cardioDone? }.
export function noteFinishedSession(session, now = Date.now()) {
  pending = session && typeof session === 'object' ? { session: { ...session }, at: now } : null;
}
export function takeFinishedSession(now = Date.now()) {
  const p = pending;
  pending = null;
  if (!p || now - p.at > NOTE_TTL_MS || now < p.at - 1000) return null;
  return p.session;
}
export function clearFinishedSession() { pending = null; }
export const hasPendingSession = () => !!pending;

// ── START ────────────────────────────────────────────────────────────────────
let starter = null;
export function setSuggestStarter(fn) { starter = typeof fn === 'function' ? fn : null; }
// The workout an item opens: its own target, or its stand-in for a routine
// that is not filmed yet (cool-down, stretch: 2027).
export const launchOf = (item) => (item ? (item.needsNewRoutine ? item.standIn : item.target) || null : null);
export function startSuggestion(item) {
  const t = launchOf(item);
  if (!t || !starter) return false;
  return starter(t, item) !== false;
}

// ── The free card's result for a finished session ───────────────────────────
// History: the banked rows (this session's own row included: it never changes
// a pick, since a core session already skips ABS). Sessions today: training
// rows of today, this one included (retrySafety's cap: the third is enough).
export function freeSuggestion(session, { rows = [], now = Date.now() } = {}) {
  const facts = (Array.isArray(rows) ? rows : []).map(rowFacts).filter((r) => r && r.at <= now + 1000);
  const today = localIso(now);
  const history = facts.map((r) => ({ kind: r.kind, groups: r.groups, focus: r.focus, at: r.at }));
  const sessionsToday = facts.filter((r) => r.day === today).length;
  // Free for everyone (owner, 2026-12-16): never a Pro pick, at most 3.
  return suggestNext(session, { history, pro: false, sessionsToday, now, limit: LIMIT });
}

// ── The row stamp ────────────────────────────────────────────────────────────
const KINDS = new Set(['combo', 'bag', 'rounds', 'conditioning', 'camp', 'arcade-fight', 'quick', 'build', 'program', 'classic', 'arcade-fit', 'cardio', 'practice', 'lesson']);

// Only known, small, scalar fields go on a row (the rows sync as they are).
export function rowStamp(s) {
  if (!s || typeof s !== 'object' || !KINDS.has(s.kind)) return null;
  const out = { kind: s.kind };
  const groups = Array.isArray(s.groups) ? [...new Set(s.groups.map((g) => String(g).toLowerCase().trim()).filter(Boolean))].slice(0, 12) : [];
  if (groups.length) out.groups = groups;
  if (typeof s.focus === 'string' && s.focus.trim()) out.focus = s.focus.trim().slice(0, 24);
  const m = Number(s.minutes);
  if (Number.isFinite(m) && m > 0) out.minutes = Math.min(600, Math.round(m));
  if (s.cardioDone) out.cardioDone = true;
  return out;
}

const minOf = (sec) => (Number(sec) > 0 ? Number(sec) / 60 : 0);

// A Fight Focus / Just Train timer session. `cfg` is the timer's cfg.
export function fightSession({ cfg = {}, done = 0, total = 0, pass = false } = {}) {
  const roundMin = Number(cfg.roundMin) || 3;
  const restMin = minOf(cfg.restSec ?? 60);
  const n = Math.max(0, Number(done) || 0);
  const bag = cfg.mode === 'Just Train' && /\bbag\b/i.test(String(cfg.preset || ''));
  return {
    kind: bag ? 'bag' : 'rounds',
    outcome: pass && n >= total && total > 0 ? 'pass' : 'not-finished',
    minutes: n * roundMin + Math.max(0, n - 1) * restMin + (Number(cfg.warmupMin) || 0),
  };
}

// Combo Coach.
export function comboSession({ cfg = {}, done = 0, total = 0, pass = false } = {}) {
  const roundMin = Number(cfg.roundMin) || 3;
  const n = Math.max(0, Number(done) || 0);
  return { kind: 'combo', outcome: pass && n >= total && total > 0 ? 'pass' : 'not-finished', minutes: n * roundMin + Math.max(0, n - 1) };
}

// Workout Builder or a program day.
export function fitSession({ cfg = {}, done = 0, total = 0 } = {}) {
  return {
    kind: cfg.programId ? 'program' : 'build',
    outcome: total > 0 && done >= total ? 'pass' : 'not-finished',
    minutes: Number(cfg.duration) || 0,
    groups: Array.isArray(cfg.muscleGroups) ? cfg.muscleGroups : [],
  };
}

// Quick Mission: a generated mission keeps its focus; a library (v2) mission
// or a classic has none (unknown to the rules).
export function questSession({ cfg = {}, result = {}, pass = false, classic = false } = {}) {
  const sec = [result.workedSec, result.elapsedSec, result.settle?.workedSec].find((x) => Number(x) > 0);
  const focus = !cfg.v2 && !classic && typeof cfg.focus === 'string' ? cfg.focus : null;
  return {
    kind: classic ? 'classic' : 'quick',
    outcome: pass ? 'pass' : 'not-finished',
    minutes: sec ? minOf(sec) : Number(cfg.duration) || 0,
    ...(focus ? { focus } : {}),
  };
}

// Combat Conditioning: on a heavy bag it is bag work.
export function conditioningSession({ mission = {}, result = {}, pass = false } = {}) {
  let bag = false;
  try { bag = /heavy bag/i.test(JSON.stringify(mission.drills || [])) || /heavy bag/i.test(String(mission.equipment || '')); } catch { bag = false; }
  return {
    kind: bag ? 'bag' : 'conditioning',
    outcome: pass && result.completed ? 'pass' : 'not-finished',
    minutes: (Number(mission.estimatedMinutes) || 0) + (Number(mission.warmupMin) || 0),
  };
}

// Cardio Mode, once the athlete logs it.
export function cardioSession({ completedTimeSeconds = 0 } = {}) {
  return { kind: 'cardio', outcome: 'pass', minutes: minOf(completedTimeSeconds) };
}

// Rounds in the athlete's discipline (the target `goJustTrain` hands
// { discipline, rounds, roundSec, restSec, preset }): the same Just Train timer
// cfg as Fight Rounds' Just Train path, every round "Free flow", started at once.
export function justTrainCfg(w = {}) {
  const rounds = Math.max(1, Math.min(12, Math.round(Number(w.rounds) || 3)));
  const roundSec = Math.max(20, Math.round(Number(w.roundSec) || 180));
  return {
    mode: 'Just Train', difficulty: 'Normal',
    rounds, roundMin: roundSec / 60, restSec: Math.max(0, Math.round(Number(w.restSec ?? 60))),
    blockRounds: Array.from({ length: rounds }, () => ({ round_title: 'Free flow', coach_prompt: 'Your round, your pace.', description: '', session_type: 'Just Train' })),
    voiceOn: true, encouragement: 'off', warmupMin: 0,
    ...(w.preset ? { preset: String(w.preset) } : {}),
  };
}

// A Cardio Mode entry that starts at once (CardioMode's entry.setup + autoStart,
// the path Home's Continue takes).
export function cardioEntry(w = {}) {
  const setup = w.entry?.setup;
  return setup && typeof setup === 'object' ? { setup: { ...setup }, autoStart: true } : null;
}
