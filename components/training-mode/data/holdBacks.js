// ─── Held back until launch (owner, 2026-12-22) ─────────────────────────────
// PRO workouts (`pro: true` in data/workoutLibrary) show only to the owner
// (owner preview), to someone who has bought Pro, or once Pro is shown again
// (data/proSwitch). Every list and pick asks here; lookups by id stay whole, so
// saved history and a plan day in progress still resolve.
// GAME LINK shows only to the owner until the game demo is released.
import { hasProEntitlement, proShown } from './entitlements';
import { isOwnerPreview } from './concepts';
import { planById, PLAN_PROGRAMS } from './workoutLibrary';
import { namedWorkoutById } from './namedWorkouts';

export const SHOW_GAME_LINK = false; // set true when the game demo is released

export function proWorkoutsVisible() {
  return proShown() || hasProEntitlement() || isOwnerPreview();
}

// A list of plans, classics or shelf rows without the ones this viewer may not see.
export function visibleWorkouts(list) {
  return proWorkoutsVisible() ? list : list.filter((w) => !w.pro);
}

export const visiblePlans = () => visibleWorkouts(PLAN_PROGRAMS);

// A stored mission (the last session, a held pick) of a hidden workout: never
// offered again.
export function isHiddenMission(m) {
  if (!m || proWorkoutsVisible()) return false;
  return !!(m.planId ? planById(m.planId)?.pro : m.named && namedWorkoutById(m.named)?.pro);
}

export function gameLinkShown() {
  return SHOW_GAME_LINK || isOwnerPreview();
}

export function withoutGameLink(steps) {
  return !steps || gameLinkShown() ? steps : steps.filter((s) => s.target !== 'pr-gamelink');
}
