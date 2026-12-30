// The app's button and pop-up sounds: one listener for the whole app, nothing in the screens.
// One tap makes one sound. A pop-up that opens right after a Start or a yes waits for that sound
// (0.45 s at most) instead of talking over it; any other new sound fades the old one out.
// Plays through the shared audio engine, so it mixes with the athlete's own music, follows the
// app's volume, and drops under the coach's voice.
import { buttonSoundsOn, getAudioContext, getCueOut, getAudioSettings, isCoachSpeaking } from '../data/audioEngine';
import FILES from './appSoundFiles.json';
import { clean, dialogKind, pageKind, soundFor } from './appSoundRules';

const url = (file) => `/sounds/app/${file}`;
const UNDER_COACH = 0.3;
const LATE_MS = 400; // a sound that took longer than this to load is dropped, not played late

const bytes = new Map(); // file -> Promise<ArrayBuffer>
const buffers = new Map(); // file -> Promise<AudioBuffer>
let current = null; // { source, gain, name, at, length, chosen }
let ticket = 0;

const trace = (entry) => { if (Array.isArray(window.__tmSoundLog)) window.__tmSoundLog.push(entry); }; // the browser test reads this

function fetchBytes(file) {
  if (!bytes.has(file)) {
    bytes.set(file, fetch(url(file))
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
      .catch((e) => { bytes.delete(file); throw e; }));
  }
  return bytes.get(file);
}

function buffer(ctx, file) {
  if (!buffers.has(file)) {
    buffers.set(file, fetchBytes(file).then((b) => ctx.decodeAudioData(b.slice(0)))
      .then((b) => { bytes.delete(file); return b; })
      .catch((e) => { buffers.delete(file); throw e; }));
  }
  return buffers.get(file);
}

const prefetch = (names) => Promise.allSettled([...new Set(names.map((n) => FILES[n]).filter(Boolean))].filter((f) => !buffers.has(f)).map(fetchBytes));

function level() {
  if (!buttonSoundsOn()) return 0;
  const s = getAudioSettings();
  const v = Number(s.masterVolume) * Number(s.sfxVolume);
  return (Number.isFinite(v) ? v : 1) * (isCoachSpeaking() ? UNDER_COACH : 1);
}

function fade(p, ctx) {
  if (!p) return;
  try {
    const t = ctx.currentTime;
    p.gain.gain.setValueAtTime(p.gain.gain.value, t);
    p.gain.gain.linearRampToValueAtTime(0, t + 0.06);
    p.source.stop(t + 0.08);
  } catch { /* already ended */ }
}

async function play(name, { opening = false, chosen = false } = {}) {
  const file = FILES[name];
  const volume = level();
  if (!file || volume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(() => {});
  const mine = ++ticket;
  const asked = performance.now();
  let b;
  try { b = await buffer(ctx, file); } catch { return; }
  if (mine !== ticket || performance.now() - asked > LATE_MS) return;
  let at = ctx.currentTime;
  if (opening && current && current.chosen) at = Math.max(at, current.at + Math.min(current.length, 0.45));
  else fade(current, ctx);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = b;
  gain.gain.value = volume;
  source.connect(gain);
  gain.connect(getCueOut() || ctx.destination);
  source.start(at);
  current = { source, gain, name, at, length: b.duration, chosen };
  trace({ play: name, at: Math.round(at * 1000), ms: Math.round(b.duration * 1000) });
}

// The sample Settings plays when BUTTON SOUNDS is switched back on.
export const playSample = () => { play('box-startmenu', { chosen: true }); };

// ---- reading the screen ----
const seen = (e) => {
  if (!e) return false;
  const r = e.getBoundingClientRect();
  return r.width > 6 && r.height > 6 && r.bottom > 0 && r.top < window.innerHeight && getComputedStyle(e).visibility !== 'hidden';
};
const label = (e) => clean(e.getAttribute('aria-label') || e.innerText);
const female = () => { try { return /"sex":"female"/i.test(localStorage.getItem('tm_user_profile') || ''); } catch { return false; } };
const says = (re) => re.test(document.body.innerText);

function openPopup() {
  const dialog = [...document.querySelectorAll('[role=dialog],[aria-modal=true]')].filter(seen).pop();
  if (dialog) {
    const id = dialog.getAttribute('aria-labelledby');
    const title = id && document.getElementById(id);
    const kind = dialogKind(clean([dialog.getAttribute('aria-label'), title && title.innerText, dialog.innerText.slice(0, 90)].filter(Boolean).join(' ')));
    if (kind) return kind;
  }
  const labels = [...document.querySelectorAll('button')].filter(seen).map(label);
  const kind = pageKind(labels);
  if (kind === 'result') return says(/GHOST WINS|BEAT YOU|YOU LOSE/i) ? 'lose' : 'win';
  if (kind === 'vs') return female() ? 'vs-f' : 'vs-m';
  if (kind) return kind;
  if (labels.includes('START SESSION') && seen(document.querySelector('[data-guide="tc-ready"]'))) return 'level';
  return seen(document.querySelector('[role=radiogroup][aria-label^="What do you want"]')) ? 'q1' : null;
}

// The Ghost Challenge pop-up and a win over a ghost already play their own sounds.
const hasOwnSound = (p) => p === 'ghost' || (p === 'win' && says(/GHOST/i));

const TAPS = Object.keys(FILES).filter((n) => !n.includes('.'));

export function startAppSounds() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  let popup = openPopup();
  let touched = false; // no sound before the first tap: the browser would block it anyway
  let soon = 0;
  let again = 0;

  const onClick = (ev) => {
    // The first touch anywhere wakes the sound, so a pop-up that greets the athlete is heard.
    if (!touched) { touched = true; const ctx = getAudioContext(); if (ctx && ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(() => {}); }
    const el = ev.target?.closest?.('button,[role=button],[role=tab],[role=radio],[role=switch],a[href]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const guide = el.closest('[data-guide]')?.getAttribute('data-guide') || '';
    const b = { t: label(el), text: clean(el.innerText), guide, role: el.getAttribute('role') || '', pressed: el.hasAttribute('aria-pressed'), card: el.matches('.mc'), nav: !!el.closest('nav') };
    const p = openPopup();
    const name = soundFor(b, p);
    trace({ tap: b.t.slice(0, 34), sound: name, popup: p });
    if (name) play(name, { chosen: name !== 'select' && name !== 'tick' });
  };

  const look = () => {
    const p = openPopup();
    if (p === popup) return;
    const before = popup;
    popup = p;
    if (!touched) return;
    if (p) {
      if (hasOwnSound(p) || (before?.startsWith('vs') && p.startsWith('vs'))) return;
      play(`${p}.open`, { opening: true });
    } else if (current?.name.endsWith('.open')) { // closed early: its opening sound stops with it
      ticket++;
      fade(current, getAudioContext());
      current = null;
    }
  };
  // Elements come and go when a pop-up opens. The second look catches one still sliding in.
  const watcher = new MutationObserver(() => {
    if (!soon) soon = setTimeout(() => { soon = 0; look(); }, 40);
    clearTimeout(again);
    again = setTimeout(look, 320);
  });

  document.addEventListener('click', onClick, true);
  watcher.observe(document.body, { childList: true, subtree: true });
  // Tap sounds first, so the first tap has its sound; the pop-ups' after the screen has settled.
  // Switched off, nothing is downloaded.
  const early = setTimeout(() => { if (buttonSoundsOn()) prefetch(TAPS); }, 600);
  const later = setTimeout(() => { if (buttonSoundsOn()) prefetch(Object.keys(FILES)); }, 5000);

  return () => {
    document.removeEventListener('click', onClick, true);
    watcher.disconnect();
    [soon, again, early, later].forEach(clearTimeout);
  };
}
