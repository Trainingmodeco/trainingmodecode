// Plays the ghost challenge's sounds (data/ghostSounds.js says what) through
// the app's one shared AudioContext (data/audioEngine.js), which already
// resumes itself on the next tap after a call or a background trip.
//
// - The switch `ghostSounds` off, or sound effects at zero: nothing plays and
//   nothing is fetched.
// - The page has never been tapped: the browser would not start audio, so the
//   event is skipped and no context is created (no autoplay warning).
// - A coach line is playing: the whole set still plays, but quietly in the
//   background (the shared gain times GHOST_DUCK), so the coach stays clear.
// - One set at a time: a new event stops the one before (15 ms fade).
// - Each part is scheduled on the context clock at its delay from the moment
//   the event fired. Files that arrive late shift the whole set together; a
//   set more than 1.5 s late is dropped.
// - Any failure (no Web Audio, a file that will not load or decode, a context
//   that will not start) is silent: no throw, no console output.
import { getAudioContext, getAudioSettings, isVoiceMuted } from './audioEngine';
import { isSpeechBusy } from '../voiceCoach';
import { retentionOn } from './retentionFlags';
import { planGhostSound, effectsLevel, ghostSoundUrls, GHOST_MASTER } from './ghostSounds';

const LATE_LIMIT_MS = 1500;
const RESUME_WAIT_MS = 300;
const LEAD_S = 0.02;
const STOP_RAMP_S = 0.015;

const raw = new Map();      // url -> Promise<ArrayBuffer | null>
let decoded = new Map();    // url -> Promise<AudioBuffer | null>, for decodedCtx
let decodedCtx = null;
let chain = null;           // { ctx, bus, comp }
let current = null;         // { nodes: [{ src, gain }] }
let token = 0;

const now = () => { try { return performance.now(); } catch { return Date.now(); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function soundsOn() {
  try { return retentionOn('ghostSounds') && effectsLevel(getAudioSettings()) > 0; } catch { return false; }
}

function userHasTapped() {
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userActivation : null;
    return !ua || !!ua.hasBeenActive;
  } catch { return true; }
}

function fetchRaw(url) {
  if (raw.has(url)) return raw.get(url);
  const p = (typeof fetch === 'function' ? fetch(url) : Promise.reject(new Error('no fetch')))
    .then((r) => {
      const type = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
      if (!r.ok || /text|html|json/i.test(type)) throw new Error('not a sound');
      return r.arrayBuffer();
    })
    .catch(() => { raw.delete(url); return null; });
  raw.set(url, p);
  return p;
}

function decodeFor(ctx, url) {
  if (decodedCtx !== ctx) { decoded = new Map(); decodedCtx = ctx; }
  if (decoded.has(url)) return decoded.get(url);
  const p = fetchRaw(url).then((buf) => {
    if (!buf) return null;
    // decodeAudioData detaches what it is given: keep the fetched copy whole.
    return new Promise((resolve) => {
      try {
        const out = ctx.decodeAudioData(buf.slice(0), resolve, () => resolve(null));
        if (out && typeof out.then === 'function') out.then(resolve, () => resolve(null));
      } catch { resolve(null); }
    });
  }).then((b) => { if (!b) decoded.delete(url); return b || null; });
  decoded.set(url, p);
  return p;
}

function masterChain(ctx) {
  if (chain && chain.ctx === ctx) return chain;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = GHOST_MASTER.threshold;
  comp.knee.value = GHOST_MASTER.knee;
  comp.ratio.value = GHOST_MASTER.ratio;
  comp.connect(ctx.destination);
  const bus = ctx.createGain();
  bus.gain.value = GHOST_MASTER.busGain;
  bus.connect(comp);
  chain = { ctx, bus, comp };
  return chain;
}

// Fetch (not decode) the files a ghost of this sex can play, so the pop-up's
// sounds are on hand when it opens. Never creates an AudioContext; the
// service worker keeps what it fetched for offline.
export function prefetchGhostSounds(sex, events) {
  try {
    if (!soundsOn()) return;
    for (const url of ghostSoundUrls(sex, events)) fetchRaw(url);
  } catch { /* best-effort */ }
}

export function stopGhostSound() {
  token += 1;
  const set = current;
  current = null;
  if (!set) return;
  for (const { src, gain } of set.nodes) {
    try {
      const t = gain.context.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + STOP_RAMP_S);
      src.stop(t + STOP_RAMP_S + 0.005);
    } catch { try { src.stop(); } catch { /* already ended */ } }
  }
}

// event: 'appear' | 'accept' | 'decline' | 'defeat'; sex: the ghost's.
// Returns true when a set was planned (it may still be skipped later).
export function playGhostSound(event, sex) {
  try {
    stopGhostSound();
    const my = token;
    let settings = null;
    try { settings = getAudioSettings(); } catch { settings = null; }
    let voiceMuted = false, coachSpeaking = false;
    try { voiceMuted = isVoiceMuted(); } catch { voiceMuted = false; }
    try { coachSpeaking = isSpeechBusy(); } catch { coachSpeaking = false; }
    const plan = planGhostSound(event, {
      sex,
      enabled: retentionOn('ghostSounds'),
      level: effectsLevel(settings),
      voiceMuted,
      coachSpeaking,
    });
    if (!plan || typeof window === 'undefined' || !userHasTapped()) return false;
    const ctx = getAudioContext();
    if (!ctx) return false;
    const fired = now();
    (async () => {
      if (ctx.state !== 'running') {
        try { await Promise.race([Promise.resolve().then(() => ctx.resume()).catch(() => {}), wait(RESUME_WAIT_MS)]); } catch { /* skipped below */ }
        if (ctx.state !== 'running') return;
      }
      const bufs = await Promise.all(plan.parts.map((p) => decodeFor(ctx, p.url)));
      if (my !== token || ctx.state !== 'running') return;
      const lateMs = now() - fired;
      if (lateMs > LATE_LIMIT_MS) return;
      const { bus } = masterChain(ctx);
      bus.gain.value = plan.busGain;
      const t = ctx.currentTime;
      const firedAt = t - lateMs / 1000;
      const first = plan.parts[0].delayMs / 1000;
      const shift = Math.max(0, (t + LEAD_S) - (firedAt + first));
      const set = { nodes: [] };
      plan.parts.forEach((p, i) => {
        const buf = bufs[i];
        if (!buf) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const gain = ctx.createGain();
        gain.gain.value = p.vol;
        src.connect(gain);
        gain.connect(bus);
        const node = { src, gain };
        src.onended = () => {
          try { gain.disconnect(); } catch { /* gone */ }
          if (current === set) set.nodes = set.nodes.filter((n) => n !== node);
        };
        src.start(firedAt + p.delayMs / 1000 + shift);
        set.nodes.push(node);
      });
      if (set.nodes.length) current = set;
    })().catch(() => { /* silent */ });
    return true;
  } catch {
    return false;
  }
}
