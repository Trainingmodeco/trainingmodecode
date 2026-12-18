// Is a workout or timer player on screen? Every session player holds the screen awake with
// useWakeLock, which marks it here; UI sounds stay silent while any is (uiSoundsWire.js).
let live = 0;
export function markSession(on) { live = Math.max(0, live + (on ? 1 : -1)); }
export function sessionActive() { return live > 0; }
