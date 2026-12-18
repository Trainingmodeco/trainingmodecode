// UI sounds in the real app: the gate (docs/sound/SOUND-BOARD.md, "Wired into the app").
// This file is all a regular user's bundle carries: the player (uiSounds.js), the wiring
// (uiSoundsWire.js) and the WAVs are fetched only when the gate is on.
import { isOwnerPreview, setOwnerPreview } from '../data/concepts';

// false: owner preview only. Set true to give the sounds to everyone.
export const UI_SOUNDS = false;
export const UI_SOUNDS_OFF_KEY = 'tm_ui_sounds_off'; // '1' = the owner's own mute on this device

function read(key) {
  try { return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null; } catch { return null; }
}

// `?owner=1` turns the owner preview on, on a deploy preview or a local build only (never on
// the live site), so a preview link can be opened straight into it.
export function consumeOwnerParam(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc || !/[?&]owner=1(?:&|$)/.test(loc.search || '')) return false;
  const host = loc.hostname || '';
  if (!/^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(host) && !/^(localhost|127\.0\.0\.1)$/.test(host)) return false;
  setOwnerPreview(true);
  return true;
}

export function uiSoundsEnabled() {
  if (read(UI_SOUNDS_OFF_KEY) === '1') return false;
  return UI_SOUNDS || isOwnerPreview();
}

let installing = null;
// Called once from App on mount. Gate off: nothing is imported or fetched.
// `load` is for tests.
export function installUiSounds(load = () => import('./uiSoundsWire')) {
  if (installing) return installing;
  if (typeof document === 'undefined' || !uiSoundsEnabled()) return Promise.resolve(null);
  installing = load().then((m) => m.install(document)).catch(() => { installing = null; return null; });
  return installing;
}
