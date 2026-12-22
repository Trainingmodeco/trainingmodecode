// ─── Held back until launch (owner, 2026-12-22) ─────────────────────────────
// GAME LINK shows only to the owner (owner preview) until the game demo is
// released.
import { isOwnerPreview } from './concepts';

export const SHOW_GAME_LINK = false; // set true when the game demo is released

export function gameLinkShown() {
  return SHOW_GAME_LINK || isOwnerPreview();
}

export function withoutGameLink(steps) {
  return !steps || gameLinkShown() ? steps : steps.filter((s) => s.target !== 'pr-gamelink');
}
