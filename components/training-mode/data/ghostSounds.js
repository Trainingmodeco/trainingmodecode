// The ghost challenge's sounds (approved by the owner, 2026-12-06): what plays
// for each of the four moments, as pure logic the tests can run without a
// browser. The player is data/ghostSoundPlayer.js.
//
// ghostSounds.json is the approved table, unchanged: for each event its parts
// (file, vol 0..1, delayMs from the moment the event fires, and for a voiced
// part `ghost: 'f' | 'm'`, played only for a ghost of that sex) and the master
// chain every part goes through. The files sit in public/audio/ghost and are
// already mastered: never re-encode or normalise them.
//
// Not shipped on purpose: the curse countdown and the "curse runs out" sounds
// (the curse is not built). Decline is the slash and the cackle only.
import TABLE from './ghostSounds.json';

export const GHOST_SOUND_DIR = '/audio/ghost/';
export const GHOST_EVENTS = ['appear', 'accept', 'decline', 'defeat'];
export const GHOST_SOUND_TABLE = TABLE;

// Each part -> its own GainNode(vol) -> one shared GainNode(0.9) ->
// DynamicsCompressor(threshold -3, knee 0, ratio 20, default attack and
// release) -> destination.
export const GHOST_MASTER = { busGain: 0.9, threshold: -3, knee: 0, ratio: 20 };

// While a coach line is playing the whole ghost set stays, but quietly in the
// background (the owner's call, 2026-12-07): the shared gain is multiplied by
// this, about -12 dB.
export const GHOST_DUCK = 0.25;

// 'female' | 'f' -> 'f'; anything else -> 'm' (the ghost art's own default).
export function ghostSexKey(sex) {
  const s = String(sex || '').toLowerCase();
  return s === 'f' || s === 'female' ? 'f' : 'm';
}

// The ghost's look on the challenge pop-up (App.jsx): the avatar the athlete
// picked, else the profile's sex, else male.
export function ghostSexFromProfile(profile) {
  const p = profile || {};
  const pref = String(p.avatarPreference || '').toLowerCase();
  if (pref === 'female' || pref === 'male') return pref;
  return String(p.sex || '').toLowerCase() === 'female' ? 'female' : 'male';
}

// The athlete's level for sound effects: master volume times the effects
// level (data/audioEngine settings), 0..1. Nothing set means full.
export function effectsLevel(settings) {
  const s = settings || {};
  if (s.buttonSounds === false) return 0; // Settings: BUTTON SOUNDS off quiets the pop-ups too
  const num = (v) => {
    const n = typeof v === 'string' ? Number(v) : v;
    return typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
  };
  return num(s.masterVolume) * num(s.sfxVolume);
}

// What one event plays, or null for nothing.
//   sex            the ghost's sex ('female' | 'male' | 'f' | 'm')
//   enabled        the `ghostSounds` switch (data/retentionFlags)
//   level          effectsLevel(); 0 = sound off, nothing plays
//   voiceMuted     the coach's VOICE fader is at zero: the voiced parts go
//   coachSpeaking  a coach line is playing: everything still plays, quietly in the background (GHOST_DUCK)
// Returns { event, busGain, parts: [{ file, url, vol, delayMs, voiced }] },
// parts in start order. busGain is the shared 0.9 times the athlete's level
// (and GHOST_DUCK while the coach is speaking).
export function planGhostSound(event, opts = {}) {
  const { sex, enabled = false, level = 1, voiceMuted = false, coachSpeaking = false } = opts;
  if (!enabled) return null;
  const ev = TABLE.events && TABLE.events[event];
  if (!ev || !Array.isArray(ev.parts)) return null;
  const lvl = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  if (!(lvl > 0)) return null;
  const key = ghostSexKey(sex);
  const dropVoice = !!voiceMuted;
  const parts = ev.parts
    .filter((p) => !p.ghost || p.ghost === key)
    .filter((p) => !(p.ghost && dropVoice))
    .map((p) => ({ file: p.file, url: GHOST_SOUND_DIR + p.file, vol: Number(p.vol), delayMs: Number(p.delayMs) || 0, voiced: !!p.ghost }))
    .sort((a, b) => a.delayMs - b.delayMs);
  if (!parts.length) return null;
  return { event, busGain: GHOST_MASTER.busGain * lvl * (coachSpeaking ? GHOST_DUCK : 1), ducked: !!coachSpeaking, parts };
}

// Every file a ghost of this sex can play for these events (for prefetch).
export function ghostSoundUrls(sex, events = GHOST_EVENTS) {
  const key = ghostSexKey(sex);
  const out = [];
  for (const e of events) {
    const ev = TABLE.events && TABLE.events[e];
    for (const p of (ev && ev.parts) || []) {
      if (p.ghost && p.ghost !== key) continue;
      const url = GHOST_SOUND_DIR + p.file;
      if (!out.includes(url)) out.push(url);
    }
  }
  return out;
}
