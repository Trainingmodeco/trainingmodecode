// Pace beat for Rush Mode: a repeating tone that sets the pace while the coach
// calls a strike or combo to throw non-stop. Tones only: no clips, no speech.
// This module is pure (no audio, no timers); hooks/usePaceBeat.js plays it.
//
// One slot = one strike. Tempo is the slot rate, so beats per minute is the
// strikes per minute asked for. The rhythm differs by level so it is audible:
//   easy      120  'pairs'   beep beep (rest) beep beep (rest): a gap every pair
//   normal    160  'steady'  beep beep beep beep
//   hard      200  'steady'  the same, faster
//   advanced  240  'steady'  fastest, a higher tone on the first beat of each
//                            combo-length group (accentEvery = combo length)
// Numbers are the owner's starting set (2026-12-15): slightly elevated, aggressive,
// very fast, elite. Nothing here is tuned yet; they are only these constants.

export const DEFAULT_COMBO_LEN = 3;
export const BEAT_FREQ = 880;      // Hz, plain beat
export const ACCENT_FREQ = 1175;   // Hz, accent beat (about a fourth higher)
export const BEAT_SEC = 0.06;      // length of one blip
export const PEAK_GAIN = 0.25;     // hard cap: peak gain, fraction of full scale (ear safety)

export const LEVELS = {
  easy:     { bpm: 120, pattern: 'pairs',  accentEvery: 0 },
  normal:   { bpm: 160, pattern: 'steady', accentEvery: 0 },
  hard:     { bpm: 200, pattern: 'steady', accentEvery: 0 },
  advanced: { bpm: 240, pattern: 'steady', accentEvery: DEFAULT_COMBO_LEN },
};

// level name (any case; unknown -> normal) + the called combo's strike count
// (if known) -> { level, bpm, pattern, accentEvery, slotSec }.
export function beatSpec(level, comboLen) {
  const key = String(level || '').toLowerCase();
  const lv = LEVELS[key] ? key : 'normal';
  const base = LEVELS[lv];
  const n = Number.isFinite(comboLen) && comboLen >= 2 ? Math.min(8, Math.floor(comboLen)) : DEFAULT_COMBO_LEN;
  return { level: lv, bpm: base.bpm, pattern: base.pattern, accentEvery: base.accentEvery ? n : 0, slotSec: 60 / base.bpm };
}

// Should the runner's ONE beat sound now? Fight Rounds' own PACE BEAT row
// (cfg.paceBeat: the whole of each working round, Rush or not) or Rush's beat
// (cfg.rushBeat: during a surge only). Both on is still one beat: the runner
// has one usePaceBeat, active when either asks, so two never overlap.
export function beatOn(cfg, rushing) {
  return !!cfg?.paceBeat || (!!cfg?.rushBeat && !!cfg?.rushMode && !!rushing);
}

// Is slot k a sound? 'pairs' rests on every third slot; 'steady' never rests.
export function slotSounds(spec, k) {
  return spec.pattern === 'pairs' ? k % 3 !== 2 : true;
}

// How many sounding beats come before slot k (so the accent counts beats, not rests).
export function beatsBefore(spec, k) {
  return spec.pattern === 'pairs' ? k - Math.floor(k / 3) : k;
}

// The beats to schedule now. Slot k sounds at startT + k * slotSec (computed
// from the start each time, so nothing accumulates: no drift). Returns the
// beats with startT-relative slot k in [fromSlot, ...) whose time is before
// horizonT and not already past (a slot more than lateSec behind nowT is
// skipped, e.g. after the audio clock stalled), and the next slot to look at.
export function planBeats(spec, startT, fromSlot, nowT, horizonT, lateSec = 0.03) {
  const beats = [];
  let k = fromSlot;
  for (;;) {
    const t = startT + k * spec.slotSec;
    if (t >= horizonT) break;
    if (t >= nowT - lateSec && slotSounds(spec, k)) {
      const accent = spec.accentEvery > 0 && beatsBefore(spec, k) % spec.accentEvery === 0;
      beats.push({ slot: k, t, accent });
    }
    k += 1;
  }
  return { beats, nextSlot: k };
}
