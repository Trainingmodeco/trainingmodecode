// One-screen session players (owner, 2026-12-09: a player never scrolls).
//
// A player sits in a locked WithNav (ScreenRouter), which adds no padding of
// its own, so the player keeps its own lane above the tab bar and the BETA
// pill (BETA_ROW_TOP, or the resume pill's top while a session is paused).
// The old players padded their foot by 128-150 px or 20-22 % of the screen
// on top of that, which is what pushed their last buttons off a short phone.
export const PLAYER_LANE = 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';

// The ring gives way on a short phone. Its box keeps the ring's usual size
// (set inline: min(62vw, 250px) and the like) and is the one piece of the
// column that may shrink, never under --pf-min; the ring is the largest square
// that fits the box, and the numbers inside scale with it (cqmin).
// A tall phone keeps today's look: the box only shrinks when the column runs
// out of room.
export const PLAYER_FIT_CSS = `
.pf-ring-box { flex: 0 1 auto; width: 100%; min-height: var(--pf-min, 140px); container-type: size; display: flex; justify-content: center; }
.pf-ring { position: relative; width: min(100cqw, 100cqh); height: min(100cqw, 100cqh); flex-shrink: 0; }
`;
