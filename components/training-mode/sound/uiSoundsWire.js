// UI sounds wired into the real app (docs/sound/SOUND-BOARD.md, "Wired into the app"). Loaded
// only through uiSoundsGate.js when the gate is on. One set of capture-phase listeners on the
// document, not a hook in each component: the app's controls are plain DOM buttons that already
// carry their meaning in ARIA (role=tab, role=radio, aria-pressed, aria-label="Close" / "Back",
// role=dialog aria-modal), so one reader covers every screen, including the many that do not use
// the shared components, and nothing can fire twice for one tap.
import { playUi, prefetch, unlock, loadPicks } from './uiSounds';
import { sessionActive } from './sessionFlag';
import { UI_SOUNDS_OFF_KEY } from './uiSoundsGate';
import { isCoachSpeaking, getAudioSettings } from '../data/audioEngine';
import { isSpeechBusy } from '../voiceCoach';

const OPEN_AFTER_TAP_MS = 800; // a dialog that appears this soon after a tap was opened by it

const attr = (el, k) => (el && el.getAttribute ? el.getAttribute(k) : null);
const cls = (el) => String((el && (el.className && el.className.baseVal != null ? el.className.baseVal : el.className)) || '');

// Silent when: the owner's mute, a session player is on screen, the coach is speaking (or about
// to: a line in flight), the app's master or effects volume is at zero, or the page is hidden.
export function quiet() {
  try { if (localStorage.getItem(UI_SOUNDS_OFF_KEY) === '1') return true; } catch { /* storage */ }
  if (sessionActive()) return true;
  if (isCoachSpeaking() || isSpeechBusy()) return true;
  const s = getAudioSettings();
  if (!(s.masterVolume > 0) || !(s.sfxVolume > 0)) return true;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return true;
  return false;
}

// Which sound a pointer-down on `target` makes, or null. Order matters: an explicit
// data-ui-sound wins, then close / back by label, then tabs, then choosers.
export function classify(target) {
  const el = target && target.closest ? target : target && target.parentElement;
  if (!el || !el.closest) return null;
  const tagged = el.closest('[data-ui-sound]');
  if (tagged) { const k = attr(tagged, 'data-ui-sound'); return k === 'off' ? null : k; }
  const b = el.closest('button, a, [role="tab"], [role="radio"], [role="switch"], [role="checkbox"], [aria-pressed]');
  if (!b) return null;
  if (b.disabled || attr(b, 'aria-disabled') === 'true') return null;
  const label = (attr(b, 'aria-label') || '').trim();
  if (/^(close|dismiss)\b/i.test(label)) return 'close';
  if (/^back\b/i.test(label)) return 'back';
  if (b.closest('[aria-modal="true"]') && /^(done|close)$/i.test((b.textContent || '').trim())) return 'close';
  const role = attr(b, 'role');
  const tabby = role === 'tab' || /\b(mt|ftb|dt)-tab\b/.test(cls(b)) || !!b.closest('[data-guide="nav-tabs"], nav.mt');
  const already = attr(b, 'aria-selected') === 'true' || attr(b, 'aria-current') === 'page'
    || (role === 'radio' && attr(b, 'aria-checked') === 'true');
  if (tabby) return already ? null : 'tab';
  if (role === 'radio') return already ? null : 'select';
  if (role === 'switch' || role === 'checkbox' || attr(b, 'aria-pressed') != null) return 'select';
  return null; // every other button (START included) keeps its own feel: no UI sound
}

// Which sound a beforeinput event makes in a text field, or null.
export function keyKind(e) {
  const t = e && e.target;
  if (!t) return null;
  const tag = String(t.tagName || '').toLowerCase();
  const typ = String(attr(t, 'type') || 'text').toLowerCase();
  const field = tag === 'textarea' || t.isContentEditable
    || (tag === 'input' && ['text', 'search', 'email', 'url', 'tel', 'number', 'password'].includes(typ));
  if (!field || (t.closest && t.closest('[data-ui-sound="off"]'))) return null;
  const it = e.inputType || '';
  if (it === 'insertText') return e.data === ' ' ? 'space' : e.data && e.data.length === 1 ? 'key' : null;
  if (it.startsWith('delete')) return 'del';
  return null;
}

const isDialog = (n) => n && n.nodeType === 1 && attr(n, 'role') === 'dialog' && attr(n, 'aria-modal') === 'true';
function addedDialog(muts) {
  for (const m of muts) for (const n of m.addedNodes || []) {
    if (isDialog(n) || (n.querySelector && n.querySelector('[role="dialog"][aria-modal="true"]'))) return true;
  }
  return false;
}

let installed = null;
// `play` is for tests.
export function install(doc, play = playUi) {
  if (installed) return installed;
  let lastTap = -1e9;
  const fire = (kind) => { if (kind && !quiet()) play(kind); };
  const onDown = (e) => {
    if (e.button > 0) return; // right / middle click
    lastTap = Date.now();
    fire(classify(e.target));
  };
  // Phones allow audio to start on pointer-up / touch-end, not pointer-down: wake the context
  // there so the next pointer-down plays at once.
  const onUp = () => { unlock(); };
  const onInput = (e) => fire(keyKind(e));
  doc.addEventListener('pointerdown', onDown, true);
  doc.addEventListener('pointerup', onUp, true);
  doc.addEventListener('keydown', onUp, true);
  doc.addEventListener('beforeinput', onInput, true);
  let mo = null;
  if (typeof MutationObserver !== 'undefined' && doc.body) {
    mo = new MutationObserver((muts) => { if (Date.now() - lastTap < OPEN_AFTER_TAP_MS && addedDialog(muts)) { lastTap = -1e9; fire('open'); } });
    mo.observe(doc.body, { childList: true, subtree: true });
  }
  // Fetch only the picked clips (not the board's 54), when the page is idle.
  const picks = loadPicks();
  const names = ['tab', 'key', 'space', 'del', 'select', 'open', 'close', 'back'].map((k) => picks[k]).filter((n) => n && n !== 'none');
  const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback : (f) => setTimeout(f, 1500);
  idle(() => prefetch([...new Set(names)]));
  installed = {
    uninstall() {
      doc.removeEventListener('pointerdown', onDown, true);
      doc.removeEventListener('pointerup', onUp, true);
      doc.removeEventListener('keydown', onUp, true);
      doc.removeEventListener('beforeinput', onInput, true);
      if (mo) mo.disconnect();
      installed = null;
    },
  };
  return installed;
}
