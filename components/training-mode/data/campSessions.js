// Phase 2 · 2.4b — per-level session state for split camp levels (L4–11).
// A split level has two missions — S1 · AM (SKILL / combat, done fresh) and
// S2 · PM (CONDITIONING / physical) — with independent completion. The level
// clears only when both are ✓✓. Single-session levels never touch this.
//
// Per discipline (2026-12-18): the state lives in each discipline's camp
// (data/campProgress, tm_camp_v2), so S1 done in Boxing is not S1 done in MMA.
// Every function takes the discipline; left out, it is the stored profile
// discipline (data/campProgress). The old tm_camp_sessions key is only read,
// by the migration.
import { campOf, updateCamp } from './campProgress';

export function loadCampSessions(disc) {
  return campOf(disc).sessions;
}

export function campSessionState(level, disc) {
  return loadCampSessions(disc)[level] || {};
}

// Mark one mission done; returns the level's updated {s1, s2} state.
export function markCampSessionDone(level, slot, disc) {
  const e = updateCamp(disc, (cur) => ({
    ...cur, sessions: { ...cur.sessions, [level]: { ...(cur.sessions[level] || {}), [slot]: true } },
  }));
  return e.sessions[level] || {};
}

export function resetCampSessions(disc) {
  updateCamp(disc, (cur) => ({ ...cur, sessions: {} }));
}
