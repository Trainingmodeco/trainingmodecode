import { getEffectiveVoiceVolume, duckAppAudio, releaseExternalAudio, playBeep, setCoachSpeaking } from './data/audioEngine';
import { normalizeSpeech } from './data/voicePhrases';
import { loadVoiceBank, getLoadedBank, bankStatus, planClips, planLine, planMs, prefetchBank, playPlan, clipGain, BUFFER_WAIT_DEAD_MS } from './data/voiceClips';
import { requestPersistentStorage } from './data/persistentStorage';
import { noteVoiceMiss, getVoiceMisses, clearVoiceMisses as clearMissList } from './data/voiceMisses';
import { peekCheers } from './data/coachCheer';

export { normalizeSpeech };

// The spoken coach, on top of the browser's speechSynthesis.
//
// What the 2026-11 voice audit found and this file now guards against
// (scripts/voice-probe.mjs replays every screen against four engine models;
// scripts/test-voice-coach.mjs checks the rules below on a fake engine):
//
// 1. Android Chrome hands speech to the phone's TTS engine, and a speak()
//    issued within a few tens of milliseconds after cancel() is dropped with
//    no start, end or error event. Every path here used to do exactly that
//    (the primer, the count-in after cancelSpeech(), the pre-empt path, and
//    the fallback timer's own cancel()), so one dropped line silenced the
//    next: the whole 3-2-1 went quiet. Now cancel() is only called when the
//    engine really has something playing or queued, and every speak() waits
//    until CANCEL_GAP_MS have passed since the last cancel().
// 2. An engine that fires no events (no voice installed, a stuck engine) used
//    to cost the full estimated length of every line, so a session started
//    10 s late and MAX OUT sat on PREPARING for half a minute. Now two
//    consecutive lines with no 'start' event put the engine in silent mode:
//    lines are still issued (the engine may wake up), but the session waits
//    SILENT_RESOLVE_MS for them, not seconds. Any 'start' event leaves it.
// 3. The primer (a silent utterance on the START tap, which gives the page
//    the user activation Chrome wants and warms the engine) used to block for
//    2 s when it got no events. It now resolves as soon as it has been
//    issued and had PRIMER_WAIT_MS to start.
// 4. A voice object cached from an old getVoices() list can be stale after
//    'voiceschanged', and a voice whose data is not installed fails with
//    'synthesis-failed'. The cache is cleared on 'voiceschanged', and a line
//    that errors before it starts is retried once with the device's default
//    voice.
// 5. Failures used to be invisible. getSpeechHealth() reports what happened
//    (attempted, spoken, dropped, errors, silent mode, muted) for the VOICE
//    CHECK in Profile and the speaker icon in the session corner.
// 6. The owner's phone's engine refuses every utterance (synthesis-failed on
//    every voice, the default included). The app now carries recorded clips
//    of the coach's phrases (data/voiceClips.js, public/voice/<voice>/). A
//    line plays them through Web Audio and never touches speechSynthesis.
//    health.lastEngine says which path the last line took.
// 7. A line with a phrase the bank lacks plays the phrases that have clips.
//    Every line not said fully from clips is kept on the device
//    (data/voiceMisses.js) for the VOICE CHECK, and health.unheard counts the
//    lines the phone said in part or not at all.
// 8. One voice per session (2026-12-08). Once the engine worked again, a line
//    whose clips were late (not preloaded, slow data) or missing went to the
//    phone's engine: the owner heard the recorded coach and a phone voice
//    take turns. Now, while the recorded voice can be used, no coach line
//    reaches the engine: a late line waits for its clips (lineWaitMs) and is
//    dropped as a miss if they never come; players preload what a session
//    can say at START (preloadCoachLines). The session's recorded voice is the
//    one saved when it starts, read from storage here and held until it ends.
//    The engine speaks only when the recorded voice cannot load at all, and
//    for READ ALOUD (opts.engine) and the VOICE CHECK's own test.

export const CANCEL_GAP_MS = 250;       // gap from synth.cancel() to the next speak()
const PRIMER_WAIT_MS = 600;             // how long the primer may take to start before we move on
const SILENT_AFTER = 2;                 // consecutive lines with no 'start' → silent mode
const SILENT_RESOLVE_MS = 350;          // in silent mode a line resolves this long after speak()
// How long ensureVoicesReady() waits for a first getVoices()/'voiceschanged'
// before giving up on an engine that reports none (no TTS voice installed).
// Recorded clips are the real voice; this is only how long a DRILL IT/START
// COMBOS/hub tap stalls behind a synth that will never answer. It used to be
// 2500, which is most of the 2.5-3.7 s a promo recording measured on such an
// engine; 800 still gives a slow-but-real engine time to report voices.
const VOICES_READY_WAIT_MS = 800;
const RETRY_ERRORS = /voice-unavailable|synthesis-failed|language-unavailable|invalid-argument|synthesis-unavailable|audio-hardware/;

// (declared before engineSilent below, which reads it at load)
const DEAD_KEY = 'tm_engine_dead';
const PROFILE_KEY = 'tm_user_profile'; // the saved profile (data/userProfile.js), for its voiceCoach
export const DEAD_TTL_MS = 6 * 60 * 60 * 1000;
let voicesReady = false;
let voicesPromise = null;
let voicePrimed = false;
let primeInFlight = null;
let currentVersion = 0;   // bumps on every utterance and every cancel: stale handlers see it and stand down
let cancelGen = 0;        // bumps only on cancelSpeech(): queued waiters abandon their line
let resumeInterval = null;
let selectedGender = savedVoice() || 'female';
// The recorded voice a session speaks in, held from its first line until
// stopVoiceSession() or the next primeSpeech(): while it is held, a
// setVoiceGender() from a screen (a stale profile prop, a resume path) cannot
// switch the session to the other recorded voice.
let heldVoice = null;
let lastCancelAt = -Infinity;
let noStartStreak = 0;
let engineSilent = rememberedDead();
let voicesListenerOn = false;

// ── An engine that is known to be dead ──────────────────────────────────
// On the owner's Android phone every phone-voice line fails with
// 'synthesis-failed' before a word. Two lines like that put the coach in
// silent mode; that is now remembered on the phone for DEAD_TTL_MS, so the
// next session starts knowing it: it waits longer for recorded clips (the
// engine is no safety net) and never holds a line for the engine. The first
// line the engine really starts clears it.
function rememberedDead() {
  try { return Number(localStorage.getItem(DEAD_KEY)) > Date.now(); } catch { return false; }
}
function rememberDead() { try { localStorage.setItem(DEAD_KEY, String(Date.now() + DEAD_TTL_MS)); } catch { /* no storage */ } }
function forgetDead() { try { localStorage.removeItem(DEAD_KEY); } catch { /* no storage */ } }
let activeClipHandle = null; // the recorded-clip line that is playing, if any

const health = {
  supported: null,
  voicesCount: 0,
  voiceName: null,
  primed: false,
  primedReason: null,
  attempted: 0,
  spoken: 0,
  dropped: 0,
  errors: 0,
  lastError: null,
  lastSpeakAt: 0,
  lastStartAt: 0,
  lastText: '',
  lastEngine: null,   // 'clips' | 'tts': the path the last line took
  clipsSpoken: 0,     // lines that started from recorded clips (also counted in spoken)
  unheard: 0,         // lines the phone said only in part or not at all
};
const healthListeners = new Set();

// What happened to each line, for scripts/voice-one-voice-probe.mjs. Only when
// the page has put an array at window.__tmVoiceTrace (the app never does), so
// it costs nothing on a phone.
function trace(type, text, extra) {
  try {
    const t = typeof window !== 'undefined' ? window.__tmVoiceTrace : null;
    if (Array.isArray(t)) t.push({ at: Date.now(), type, text: String(text || ''), voice: selectedGender, ...(extra || {}) });
  } catch { /* no window */ }
}

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

function getSynth() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const synth = window.speechSynthesis;
  if (!voicesListenerOn) {
    voicesListenerOn = true;
    // A new voice list invalidates the cached voice object (platform fact: the
    // objects can be replaced), and may make the engine usable again.
    try { synth.addEventListener('voiceschanged', () => { cachedVoice = null; cachedGenderKey = ''; notifyHealth(); }); } catch { /* old engines: no addEventListener */ }
  }
  return synth;
}

function notifyHealth() {
  if (!healthListeners.size) return;
  const snap = getSpeechHealth();
  for (const fn of healthListeners) { try { fn(snap); } catch { /* a listener's problem */ } }
}

export function getSpeechHealth() {
  const synth = getSynth();
  let voicesCount = 0;
  try { voicesCount = synth ? synth.getVoices().length : 0; } catch { voicesCount = 0; }
  let effective = 1;
  try { effective = getEffectiveVoiceVolume(); } catch { effective = 1; }
  const bank = getLoadedBank(selectedGender);
  return {
    ...health,
    supported: !!synth,
    voicesCount,
    silent: engineSilent,
    muted: effective <= 0,
    primed: voicePrimed && health.primed,
    clips: { voice: selectedGender, ready: !!bank, count: bank ? bank.count : 0, status: bankStatus(selectedGender) },
    misses: getVoiceMisses(),
  };
}

// A line the phone said in part or not at all, kept for the VOICE CHECK.
function noteLost(text, reason) {
  trace('lost', text, { reason: reason || 'engine' });
  health.unheard += 1;
  if (reason) noteVoiceMiss(text, reason);
  if (reason !== 'partial') signalUnsaid(text);
  notifyHealth();
}

// A line that could not be said at all (no clip in time, no working engine):
// the coach never goes silent without a sign. A short beep marks the moment
// and the words go to the screen ('tm-coach-caption', shown by App.jsx).
let lastUnsaidAt = -Infinity;
export const UNSAID_BEEP_GAP_MS = 1200;
function signalUnsaid(text) {
  const t = now();
  const line = String(text || '').trim();
  if (!line) return;
  health.lastUnsaid = { text: line, at: Date.now() };
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tm-coach-caption', { detail: { text: line } }));
    }
  } catch { /* no window */ }
  trace('caption', line);
  if (t - lastUnsaidAt < UNSAID_BEEP_GAP_MS) return;
  lastUnsaidAt = t;
  trace('beep', line);
  health.beeps = (health.beeps || 0) + 1;
  let vol = 1;
  try { vol = getEffectiveVoiceVolume(); } catch { vol = 1; }
  if (vol <= 0) return;
  try { playBeep({ force: true }); } catch { /* no audio */ }
}

// Forget the kept lines (the CLEAR button of the VOICE CHECK).
export function clearVoiceMisses() {
  clearMissList();
  notifyHealth();
}

// The recorded voice bank for the selected coach, when it has loaded.
function readyBank() {
  return getLoadedBank(selectedGender);
}

// Load (and after the first prime, decode) the selected coach's clips. Cached
// per voice; cheap to call again. Never throws; resolves to the bank or null.
function loadClips(prefetch) {
  try {
    return loadVoiceBank(selectedGender).then((bank) => {
      notifyHealth();
      if (bank && prefetch) schedulePrefetch(bank);
      return bank;
    }).catch(() => null);
  } catch { return Promise.resolve(null); }
}

// The count-in and round calls are decoded at once. The rest of the bank is
// never decoded ahead of time: unpacked it is over a gigabyte a voice, which
// closes the page on a phone. A line decodes its own clips when it is said.
// What the background pass does for the rest is only download it, once per
// bank version, so the service worker holds every clip for a session with no
// signal. It waits until the screen has settled and goes one clip at a time.
const PREFETCH_HOT_CONCURRENCY = 4;
const PREFETCH_SETTLE_MS = 2500;
const PREFETCH_GAP_MS = 25;
const prefetched = new WeakSet();
const hotPromises = new WeakMap(); // bank -> promise of the hot keys decoded
const hotDone = new WeakSet();
function schedulePrefetch(bank) {
  if (prefetched.has(bank)) return;
  prefetched.add(bank);
  try {
    const p = prefetchBank(bank, { concurrency: PREFETCH_HOT_CONCURRENCY, first: undefined, gapMs: 0, onlyFirst: true });
    hotPromises.set(bank, p);
    p.then(() => { hotDone.add(bank); notifyHealth(); });
  } catch { hotDone.add(bank); }
  // The whole bank is tens of MB. Download it only where something will keep
  // it (a service worker in control of the page) and never on a connection the
  // phone reports as metered. What the service worker already holds is not
  // fetched again (prefetchBank reads its cache), so a new deploy costs only
  // the clips that are new or changed: there is no "warmed" flag to go stale.
  // The small core pack (counts, round calls) is the service worker's own job
  // at install and needs no leave from the connection.
  if (onMeteredNetwork() || !hasServiceWorker()) return;
  setTimeout(() => {
    try {
      prefetchBank(bank, { concurrency: 1, gapMs: PREFETCH_GAP_MS }).then(() => {
        // Asked again now the voice is on the phone: it is the biggest thing the app keeps.
        requestPersistentStorage('voice');
      });
    } catch { /* ignore */ }
  }, PREFETCH_SETTLE_MS);
}

function hasServiceWorker() {
  try { return typeof navigator !== 'undefined' && !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch { return false; }
}

function onMeteredNetwork() {
  try {
    const c = typeof navigator !== 'undefined' ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection) : null;
    if (!c) return false;
    return c.saveData === true || c.type === 'cellular' || /(^|-)2g$/.test(String(c.effectiveType || ''));
  } catch { return false; }
}

// The longest primeSpeech() waits for the manifest: on a first visit the
// count-in should have the bank when it arrives quickly, and never stall
// behind a slow network (the clips then take over from the first line that
// plans after the manifest lands).
const BANK_PRIME_WAIT_MS = 3000;

// The clip keys a list of lines plays from, in order, without repeats.
function keysOfLines(bank, lines, max) {
  const keys = [];
  const seen = new Set();
  for (const line of lines || []) {
    const lined = planLine(bank, normalizeSpeech(String(line || '')));
    for (const p of (lined && lined.plan) || []) if (p.key && !seen.has(p.key)) { seen.add(p.key); keys.push(p.key); }
    if (keys.length >= max) break;
  }
  return keys.slice(0, max);
}

// A setup screen names the lines it is about to ask for (the strikes of the
// athlete's arsenal): their clips are decoded now, so the first call of round 1
// does not wait for a download and a decode. Bounded (maxClips) and kept inside
// the decoded-clip cap. Never throws; resolves when done.
export async function warmCoachLines(lines, maxClips = 48) {
  try {
    syncVoice();
    const bank = readyBank() || await loadClips(true);
    if (!bank) return 0;
    const first = keysOfLines(bank, lines, maxClips);
    await prefetchBank(bank, { concurrency: PREFETCH_HOT_CONCURRENCY, first, onlyFirst: true });
    return first.length;
  } catch { return 0; }
}

// Everything a session can say, named at START by the player (a pool of cues,
// every round's intro, the rest and finish lines): the first `decode` clips are
// decoded, the rest only downloaded, so a line drawn from a pool later finds
// its clips on the phone (the browser and the service worker keep them) and
// plays on time instead of being dropped. Light on a phone: it starts after
// the count-in's own clips (the hot keys), fetches two at a time, decodes
// little, and one preload runs after the other. Never throws; resolves to the
// number of clips it covered. Fire and forget: START never waits for it.
export const PRELOAD_MAX_CLIPS = 400;
const PRELOAD_CONCURRENCY = 2;
let preloadChain = Promise.resolve();
export function preloadCoachLines(lines, opts = {}) {
  const decode = Math.max(0, Number.isFinite(opts.decode) ? opts.decode : 16);
  const job = async () => {
    try {
      syncVoice();
      const bank = readyBank() || await loadClips(true);
      if (!bank) return 0;
      const keys = keysOfLines(bank, lines, PRELOAD_MAX_CLIPS);
      const hot = hotPromises.get(bank);
      if (hot) await Promise.race([hot, delay(BANK_PRIME_WAIT_MS)]);
      await prefetchBank(bank, { concurrency: PRELOAD_CONCURRENCY, first: keys.slice(0, decode), warm: keys.slice(decode), priority: 'low' });
      notifyHealth();
      return keys.length;
    } catch { return 0; }
  };
  const p = preloadChain.then(job, job);
  preloadChain = p.then(() => undefined, () => undefined);
  return p;
}

// What is loaded, for the owner's voice chip (shared/VoiceStateChip.jsx).
export function getCoachDebug() {
  const bank = readyBank();
  const h = getSpeechHealth();
  let engineDead = false;
  try { engineDead = Number(localStorage.getItem(DEAD_KEY)) > Date.now(); } catch { engineDead = false; }
  return {
    voice: selectedGender,
    status: bankStatus(selectedGender),
    count: bank ? bank.count : 0,
    hotReady: !!bank && hotDone.has(bank),
    decoded: bank ? bank.buffers.size : 0,
    downloaded: bank && bank.warmed ? bank.warmed.size : 0,
    engineSilent: h.silent,
    engineDead,
    engineFound: h.supported,
    unheard: h.unheard,
    version: bank ? bank.version : 0,
  };
}

// START waits for the manifest and the hot clips (count-in, round calls), up to
// maxMs, so the first 3-2-1 plays from clips instead of the engine. When it has
// to wait, a 'tm-coach-loading' event lets the screen show "loading coach".
// Never throws; resolves when ready or when the time is up.
export function isCoachReady() {
  const bank = readyBank();
  return !!bank && hotDone.has(bank);
}
export async function awaitCoachReady(maxMs = BANK_PRIME_WAIT_MS) {
  try {
    if (isCoachReady()) return true;
    const emit = (on) => { try { if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('tm-coach-loading', { detail: { on } })); } catch { /* ignore */ } };
    emit(true);
    try {
      await Promise.race([
        loadClips(true).then((bank) => (bank ? (hotPromises.get(bank) || Promise.resolve()) : null)),
        delay(maxMs),
      ]);
    } finally { emit(false); }
    return isCoachReady();
  } catch { return false; }
}

function stopActiveClips() {
  const h = activeClipHandle;
  activeClipHandle = null;
  if (h) { try { h.stop(); } catch { /* ignore */ } }
}

// Subscribe to health changes (the session speaker icon). Returns the unsubscribe.
export function onSpeechHealth(fn) {
  healthListeners.add(fn);
  return () => healthListeners.delete(fn);
}

export function resetSpeechHealth() {
  noStartStreak = 0;
  engineSilent = false;
  forgetDead();
  Object.assign(health, { attempted: 0, spoken: 0, dropped: 0, errors: 0, lastError: null, lastText: '', lastEngine: null, clipsSpoken: 0, unheard: 0 });
  notifyHealth();
}

export function ensureVoicesReady() {
  if (voicesReady) return Promise.resolve();
  if (voicesPromise) return voicesPromise;

  voicesPromise = new Promise((resolve) => {
    const synth = getSynth();
    if (!synth) {
      voicesReady = true;
      resolve();
      return;
    }

    const voices = synth.getVoices();
    if (voices.length > 0) {
      voicesReady = true;
      resolve();
      return;
    }

    const onVoicesChanged = () => {
      const v = synth.getVoices();
      if (v.length > 0) {
        voicesReady = true;
        synth.removeEventListener('voiceschanged', onVoicesChanged);
        clearTimeout(timer);
        resolve();
      }
    };
    synth.addEventListener('voiceschanged', onVoicesChanged);

    const timer = setTimeout(() => {
      voicesReady = true;
      synth.removeEventListener('voiceschanged', onVoicesChanged);
      resolve();
    }, VOICES_READY_WAIT_MS);
  });

  return voicesPromise;
}

// The coach voice saved on this phone (Profile > Settings), read from storage
// itself so that no screen's copy of the profile can be out of date. Null when
// none is saved.
function savedVoice() {
  try {
    const v = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    const g = v && typeof v.voiceCoach === 'string' ? v.voiceCoach.toLowerCase() : '';
    return g === 'female' || g === 'male' ? g : null;
  } catch { return null; }
}

function applyVoice(next) {
  const changed = next !== selectedGender;
  selectedGender = next;
  cachedVoice = null;
  cachedGenderKey = '';
  if (changed || bankStatus(selectedGender) === 'none') loadClips(true);
}

// The saved voice, unless a session holds one.
function syncVoice() {
  if (heldVoice) return;
  const v = savedVoice();
  if (v) applyVoice(v);
}

// Screens call this with the profile's voice. The saved voice wins over the
// argument (the argument can be a stale copy), and while a session holds its
// voice nothing changes: one session, one recorded voice.
export function setVoiceGender(gender) {
  if (heldVoice) return;
  applyVoice(savedVoice() || String(gender || 'female').toLowerCase());
}

let cachedVoice = null;
let cachedGenderKey = '';

// ── Voices that do not work on this phone ───────────────────────────────
// A phone lists many voices (92 on the owner's Samsung) and the first English
// one can be a network voice whose data is not installed: it fails with
// 'synthesis-failed' before a word is said, and the coach is silent. A voice
// that fails that way is remembered as bad for BAD_TTL_MS and skipped; the one
// that last spoke is remembered as good and tried first.
const BAD_KEY = 'tm_voice_bad';
const GOOD_KEY = 'tm_voice_good';
const BAD_TTL_MS = 12 * 60 * 60 * 1000;
let badVoices = null; // { voiceKey: failedAtMs }

const voiceKey = (v) => String((v && (v.voiceURI || v.name)) || '');

function loadBad() {
  if (badVoices) return badVoices;
  badVoices = {};
  try {
    const raw = JSON.parse(localStorage.getItem(BAD_KEY) || '{}');
    const t = Date.now();
    for (const k of Object.keys(raw || {})) if (t - Number(raw[k]) < BAD_TTL_MS) badVoices[k] = Number(raw[k]);
  } catch { /* no storage: in-memory only */ }
  return badVoices;
}
function isBad(v) { return Object.prototype.hasOwnProperty.call(loadBad(), voiceKey(v)); }
function markBad(v) {
  if (!v) return;
  const k = voiceKey(v);
  loadBad()[k] = Date.now();
  try { localStorage.setItem(BAD_KEY, JSON.stringify(badVoices)); } catch { /* ignore */ }
  try { if (localStorage.getItem(GOOD_KEY) === k) localStorage.removeItem(GOOD_KEY); } catch { /* ignore */ }
  cachedVoice = null;
  cachedGenderKey = '';
}
function markGood(v) {
  if (!v) return;
  try { localStorage.setItem(GOOD_KEY, voiceKey(v)); } catch { /* ignore */ }
}
// For VOICE CHECK's "try again from scratch".
export function resetVoiceChoice() {
  badVoices = {};
  try { localStorage.removeItem(BAD_KEY); localStorage.removeItem(GOOD_KEY); } catch { /* ignore */ }
  cachedVoice = null;
  cachedGenderKey = '';
}

function selectVoice(list) {
  let chosen = null;
  if (selectedGender === 'female') {
    const priorityNames = [
      'google uk english female',
      'sonia online',
      'microsoft sonia',
      'hazel desktop',
      'microsoft hazel',
    ];
    for (const pName of priorityNames) {
      const v = list.find(v => v.name.toLowerCase().includes(pName));
      if (v) { chosen = v; break; }
    }
    if (!chosen) {
      chosen = list.find(v => /en[-_]gb/i.test(v.lang) && /female|woman/i.test(v.name));
    }
    if (!chosen) {
      chosen = list.find(v => /en[-_]gb/i.test(v.lang));
    }
    if (!chosen) {
      const femaleNames = /samantha|victoria|karen|tessa|susan|zira|female|fiona|moira/i;
      chosen = list.find(v => femaleNames.test(v.name) && /en[-_]/i.test(v.lang));
    }
  } else {
    const maleNames = /daniel|alex|fred|david|mark|george|male/i;
    chosen = list.find(v => maleNames.test(v.name) && /en[-_]/i.test(v.lang));
  }
  if (!chosen) {
    chosen = list.find(v => /en[-_]/i.test(v.lang));
  }
  return chosen || null;
}

function pickVoice() {
  const synth = getSynth();
  if (!synth) return null;
  let voices = [];
  try { voices = synth.getVoices() || []; } catch { voices = []; }
  if (voices.length === 0) return null;

  const bad = loadBad();
  const cacheKey = `${selectedGender}_${voices.length}_${Object.keys(bad).length}`;
  if (cachedVoice && cachedGenderKey === cacheKey && voices.includes(cachedVoice)) return cachedVoice;

  const usable = voices.filter((v) => !isBad(v));
  let chosen = null;
  // The voice that last spoke on this phone, as long as it still fits the pick.
  let good = null;
  try { good = localStorage.getItem(GOOD_KEY); } catch { good = null; }
  if (good) {
    const g = usable.find((v) => voiceKey(v) === good);
    if (g && /en[-_]/i.test(g.lang)) chosen = g;
  }
  // Voices stored on the phone (localService) work offline and are the ones
  // least likely to fail on data; take the best of those, then of all.
  if (!chosen) chosen = selectVoice(usable.filter((v) => v.localService));
  if (!chosen) chosen = selectVoice(usable);

  cachedVoice = chosen;
  cachedGenderKey = cacheKey;
  return cachedVoice;
}

// Chrome suspends speechSynthesis after ~15s of inactivity.
// This keeps it alive during active sessions.
function startResumeKeepAlive() {
  stopResumeKeepAlive();
  resumeInterval = setInterval(() => {
    const synth = getSynth();
    if (synth && synth.speaking) {
      try { synth.resume(); } catch { /* ignore */ }
    }
  }, 5000);
}

function stopResumeKeepAlive() {
  if (resumeInterval) {
    clearInterval(resumeInterval);
    resumeInterval = null;
  }
}

// cancel() only when the engine has something to cancel. On Android every
// cancel() opens a window in which the next speak() is dropped, so an idle
// engine is left alone; when a cancel is needed, every speak() afterwards
// waits out CANCEL_GAP_MS (awaitCancelGap).
function hardCancel(synth) {
  if (!synth) return;
  let busy = false;
  try { busy = !!(synth.speaking || synth.pending); } catch { busy = true; }
  if (!busy) return;
  lastCancelAt = now();
  try { synth.cancel(); } catch { /* ignore */ }
}

async function awaitCancelGap() {
  const wait = lastCancelAt + CANCEL_GAP_MS - now();
  if (wait > 0) await delay(wait);
}

// A line has started. From the speech engine it also ends silent mode; from
// recorded clips it says nothing about the engine, so silent mode is left as
// it was (a long line that still goes to the engine must not wait seconds for
// an engine that is known to be dead).
function noteStart(utterText, engine = 'tts') {
  noStartStreak = 0;
  if (engine === 'clips') health.clipsSpoken += 1;
  else if (engineSilent) { engineSilent = false; forgetDead(); }
  health.spoken += 1;
  health.lastStartAt = now();
  if (utterText !== undefined) health.lastText = utterText;
  notifyHealth();
}

function noteNoStart() {
  noStartStreak += 1;
  health.dropped += 1;
  health.unheard += 1;
  if (noStartStreak >= SILENT_AFTER) { if (!engineSilent) engineSilent = true; rememberDead(); }
  notifyHealth();
}

export async function primeSpeech() {
  // A session starts here: it takes the voice saved now (a change made in
  // Settings while an earlier session held its voice applies from here on).
  heldVoice = null;
  syncVoice();
  // The end screen's cheer (shared/useEndScreenCheer.js) is said after the
  // session: its next lines are downloaded now, while the session runs.
  preloadCoachLines(peekCheers(), { decode: 0 });
  // The recorded voice: load the manifest (waited for briefly, so the first
  // lines of the session can use it) and decode the clips in the background.
  await awaitCoachReady(BANK_PRIME_WAIT_MS);
  const synth = getSynth();
  if (!synth) {
    voicePrimed = true;
    health.supported = false;
    return { ready: false, reason: 'no_synth' };
  }
  health.supported = true;
  if (primeInFlight) return primeInFlight;

  primeInFlight = (async () => {
    try {
      try { synth.resume(); } catch { /* ignore */ }
      await ensureVoicesReady();
      await awaitCancelGap();

      return await new Promise((resolve) => {
        let settled = false;
        let timer = null;
        const finish = (ready, reason) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          voicePrimed = true;
          health.primed = ready;
          health.primedReason = reason;
          if (ready) startResumeKeepAlive();
          notifyHealth();
          resolve({ ready, reason });
        };

        // Silent primer — warms up the speech engine on the user gesture without
        // speaking an audible word.
        const primer = new SpeechSynthesisUtterance(' ');
        primer.lang = 'en-GB';
        primer.volume = 0;
        primer.rate = 1.8;
        primer.pitch = 1.0;
        const v = pickVoice();
        if (v) primer.voice = v;

        primer.onstart = () => { noteStart(); finish(true, 'ok'); };
        primer.onend = () => finish(true, 'ok');
        primer.onerror = (e) => {
          const err = (e && e.error) || 'error';
          if (err === 'not-allowed' || err === 'audio-busy') {
            health.errors += 1;
            health.lastError = { error: err, text: '(primer)', at: Date.now() };
            finish(false, err);
          } else {
            finish(true, err);
          }
        };

        // The primer is a warm-up, not a gate: whatever the engine does with
        // it, the session goes on after PRIMER_WAIT_MS.
        timer = setTimeout(() => finish(true, 'no_events'), PRIMER_WAIT_MS);

        health.attempted += 1;
        health.lastSpeakAt = now();
        try { synth.speak(primer); } catch (_err) { finish(false, 'error'); }
      });
    } catch (_e) {
      voicePrimed = true;
      return { ready: false, reason: 'error' };
    } finally {
      primeInFlight = null;
    }
  })();
  return primeInFlight;
}

export function cancelSpeech() {
  const synth = getSynth();
  currentVersion++;
  cancelGen++;
  currentSpeechPromise = null;
  currentSpeechPriority = -1;
  currentSpeechText = '';
  setCoachSpeaking(false);
  stopActiveClips();
  if (synth) hardCancel(synth);
}

// End of a session's voice. Default: cut whatever is playing (PAUSE, END,
// leaving the screen). { graceful: true }: let the line that is playing finish
// (a closing line such as "Session complete. Good work."), drop what is
// queued, and hand the athlete's music back once it has ended.
export function stopVoiceSession(opts = {}) {
  stopResumeKeepAlive();
  heldVoice = null;
  if (opts && opts.graceful === true && currentSpeechPromise) {
    cancelGen++;
    const p = currentSpeechPromise;
    p.then(() => releaseExternalAudio(), () => releaseExternalAudio());
    return;
  }
  cancelSpeech();
  // Session over — un-duck the athlete's music right away.
  releaseExternalAudio();
}

// ── Priority-aware scheduler ────────────────────────────────────────────
//
// A single lock tracks who owns the mic. Callers pick from three modes.
//
//   opts.preempt   — cancel whatever is playing, take the mic (critical
//                    events: Rush activation, round-end horn, session
//                    complete).
//   opts.dropIfBusy — if someone else is talking, drop THIS message
//                    silently. For time-sensitive lines whose window
//                    passes if delayed (a combo call arrives on the
//                    cadence beat; a queued combo delivered three
//                    seconds late is wrong).
//   default        — queue: wait for the current speaker to finish,
//                    then talk. For motivational quotes and coach flow
//                    lines that stay relevant even a few seconds later.
//
// opts.priority (0..3) lets a higher-priority queued line pre-empt a
// lower-priority speaker mid-sentence even without opts.preempt. Rush
// countdowns are priority 3; combos are 2; quotes and cadence counts
// are 1; the default is 1.

let currentSpeechPromise = null;
let currentSpeechPriority = -1;
let currentSpeechText = '';

export function isSpeechBusy() { return currentSpeechPromise !== null; }

// The last line a screen asked the coach for, and when. A screen whose
// session ran with the voice off asked for none (the end screen's cheer reads
// this: shared/useEndScreenCheer.js).
let lastAsk = { at: 0, text: '' };
export function lastCoachLine() { return { ...lastAsk }; }
export function currentSpeechLevel() { return currentSpeechPriority; }

function estimateMs(text, rate) {
  const wordCount = text.split(/\s+/).length;
  return Math.max(1500, Math.max(wordCount * 600, text.length * 85) / rate + 800);
}

// How long a line takes to say in the selected voice: its clips' own length
// when the bank is loaded, else the engine's estimate (an upper bound). A
// player uses it to start a line only where it fits before its next call.
export function lineMs(rawText, rate = 1) {
  const text = normalizeSpeech(rawText);
  if (!text) return 0;
  const r = rate > 0 ? rate : 1;
  const bank = readyBank();
  const lined = bank ? planLine(bank, text) : null;
  if (lined && lined.plan.length && !lined.missing.length) return Math.round(planMs(lined.plan, r));
  return Math.round(estimateMs(text, r));
}

// One utterance on the engine. Resolves when it ends, errors, is cancelled,
// or its fallback decides it never will. `attempt` (0-3) walks down the voices: one that fails before a word
// is said is marked bad and the next best is used, then the device's own default.
function issueUtterance(synth, text, opts, speakVersion, resolve, attempt) {
  let resolved = false;
  let started = false;
  let graces = 0;
  let fallback = null;
  let silentTimer = null;
  const done = () => {
    if (resolved) return;
    resolved = true;
    clearTimeout(fallback);
    clearTimeout(silentTimer);
    resolve();
  };

  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = opts.rate || 1.0;
  utter.pitch = opts.pitch || 1.05;
  utter.lang = 'en-GB';
  const effectiveVol = opts.volume !== undefined ? opts.volume : getEffectiveVoiceVolume();
  utter.volume = Math.max(0, Math.min(1, Number.isFinite(effectiveVol) ? effectiveVol : 1));

  // Attempts 0-2 use the best voice not yet known to fail; attempt 3 the
  // device's own default (no voice set).
  const voice = attempt >= 3 ? null : pickVoice();
  if (voice) { utter.voice = voice; if (voice.lang) utter.lang = voice.lang; }
  health.voiceName = voice ? voice.name : null;

  const rate = opts.rate || 1.0;
  const estimatedMs = estimateMs(text, rate);
  duckAppAudio(engineSilent ? SILENT_RESOLVE_MS : estimatedMs);

  utter.onstart = () => {
    if (speakVersion !== currentVersion) return;
    started = true;
    markGood(voice);
    noteStart(text);
  };
  utter.onend = () => {
    if (!started && speakVersion === currentVersion) { started = true; noteStart(text); }
    done();
  };
  utter.onerror = (e) => {
    const err = (e && e.error) || 'error';
    if (err === 'canceled' || err === 'interrupted' || speakVersion !== currentVersion) { done(); return; }
    health.errors += 1;
    health.lastError = { error: err, text, at: Date.now() };
    notifyHealth();
    // The chosen voice failed before a word was said (a network voice with no
    // data, a stale voice object): remember it as bad and say the line with the
    // next best voice, and after three of those with the device's own default.
    if (!started && voice && attempt < 3 && RETRY_ERRORS.test(err)) {
      clearTimeout(fallback);
      clearTimeout(silentTimer);
      markBad(voice);
      setTimeout(() => {
        if (resolved) return;
        if (speakVersion !== currentVersion) { done(); return; }
        issueUtterance(synth, text, opts, speakVersion, resolve, attempt + 1);
      }, 60);
      return;
    }
    // An error before 'start' is a line the engine never said: it counts as a
    // no-start (it used to be only the timeout that did, which an engine that
    // fails fast never reached), so two of them put the coach in silent mode.
    if (!started) { noteNoStart(); signalUnsaid(text); }
    done();
  };

  // The fallback exists for engines that never fire onend. Estimate by
  // characters as well as words, allow start-up time, and if the engine is
  // still speaking when the timer fires, give it grace before cutting. A
  // line that never started gets no cancel() — there is nothing to cancel,
  // and on Android the cancel itself would drop the next line.
  const onFallback = () => {
    if (speakVersion !== currentVersion) { done(); return; }
    let speaking = false;
    try { speaking = !!synth.speaking; } catch { speaking = false; }
    // Grace only while the engine is really talking; a line that sits
    // "pending" for its whole estimate is not coming.
    if (graces < 2 && speaking) {
      graces += 1;
      fallback = setTimeout(onFallback, Math.round(estimatedMs * 0.6));
      return;
    }
    if (!started) { noteNoStart(); signalUnsaid(text); }
    hardCancel(synth);   // only acts when something is playing or queued
    done();
  };
  fallback = setTimeout(onFallback, estimatedMs);

  // Silent mode: the engine has not started a line for a while. Issue the
  // line anyway (it may wake up), but do not hold the session for it.
  if (engineSilent) {
    silentTimer = setTimeout(() => { if (!started) { noteLost(text); done(); } }, SILENT_RESOLVE_MS);
  }

  health.attempted += 1;
  health.lastSpeakAt = now();
  health.lastEngine = 'tts';
  trace('engine', text, { attempt });
  try {
    synth.speak(utter);
  } catch (_err) {
    health.errors += 1;
    health.lastError = { error: 'speak-threw', text, at: Date.now() };
    notifyHealth();
    done();
  }
}

// The line from recorded clips. Resolves true when it played (or was
// cancelled while playing), false when it could not (a clip failed to load):
// the caller then says it through the speech engine. A line that "played" on
// a context whose clock never ran (a call holding the audio) resolves true
// with handle.started false; `out.handle` lets the caller see that.
async function speakClips(bank, plan, text, opts, speakVersion, out = {}, waitMs = BUFFER_WAIT_DEAD_MS) {
  const rate = opts.rate || 1.0;
  let handle;
  try {
    handle = playPlan(plan, {
      bank,
      rate,
      bufferWaitMs: waitMs,
      isCancelled: () => speakVersion !== currentVersion,
      onStart: () => { if (speakVersion === currentVersion) { noteStart(text, 'clips'); trace('clips', text, { bank: bank && bank.voice, keys: plan.map((p) => p.key) }); } },
    });
  } catch { return false; }
  out.handle = handle;
  activeClipHandle = handle;
  health.attempted += 1;
  health.lastSpeakAt = now();
  health.lastEngine = 'clips';
  duckAppAudio(planMs(plan, rate) + 200);
  try {
    await handle.done;
    return true;
  } catch (err) {
    health.attempted -= 1; // the engine's attempt is counted instead
    health.errors += 1;
    health.lastError = { error: 'clip-' + String((err && err.message) || 'failed').slice(0, 40), text, at: Date.now() };
    notifyHealth();
    return false;
  } finally {
    if (activeClipHandle === handle) activeClipHandle = null;
  }
}

// How long a line may wait for its clips (the manifest, a download, a decode)
// before it is given up. A line timed to the second (a count, a call on the
// beat, a pre-empting cue) is wrong when late, so it waits little; a cue, a
// round intro or a rest line can arrive a little late and still be worth
// hearing. opts.maxWaitMs sets it for one line.
export const TIMED_WAIT_MS = 1200;
export const FLEX_WAIT_MS = 5000;
const TIMED_TEXT = /^(\d+|go!?|time!?)\.?$/;
export function lineWaitMs(text, opts = {}) {
  if (Number.isFinite(opts.maxWaitMs)) return Math.max(0, opts.maxWaitMs);
  const priority = Number.isFinite(opts.priority) ? opts.priority : 1;
  const timed = opts.preempt === true || priority >= 3 || (opts.dropIfBusy === true && priority >= 2) || TIMED_TEXT.test(String(text || '').trim());
  return timed ? TIMED_WAIT_MS : FLEX_WAIT_MS;
}

// Can the recorded voice of the selected coach be used? Yes while its manifest
// is loaded, or is loading (or not yet asked for) and has not failed. Only a
// failed manifest (a first run with no connection) leaves the phone's engine.
function bankUsable() {
  return bankStatus(selectedGender) !== 'missing';
}

// One line. The rule (owner's, 2026-12-08): while the recorded voice can be
// used, a coach line is NEVER handed to the phone's speech engine, which is a
// different voice. A line whose clips are not ready waits for them (lineWaitMs)
// and then plays; if they still are not there it is dropped and kept as a miss
// for the VOICE CHECK (with the beep and the words on screen). A line with a
// phrase the bank lacks plays the phrases it has. The engine speaks only when
// the recorded voice cannot be used at all, and for a line that asks for it
// (opts.engine: READ ALOUD of long guide text): then it says what the clips
// cannot.
function speakUtterance(rawText, opts) {
  const synth = getSynth();
  const text = normalizeSpeech(rawText);
  if (!text) return Promise.resolve();
  const engineOk = opts.engine === true && !!synth;
  const waitMs = lineWaitMs(text, opts);
  const speakVersion = ++currentVersion;
  const t0 = now();

  return new Promise((resolve) => {
    (async () => {
      let bank = readyBank();
      // The bank is still loading: wait for it (part of this line's wait).
      if (!bank && bankUsable()) {
        await Promise.race([loadClips(false), delay(waitMs)]);
        if (speakVersion !== currentVersion) { resolve(); return; }
        bank = readyBank();
      }
      if (!bank) {
        if (bankUsable()) { noteLost(text, 'late'); resolve(); return; }
        // No recorded voice on this phone at all: the engine keeps the coach
        // talking (never silent), and the miss list says the phone's voice
        // was used.
        if (!synth) { noteLost(text, 'late'); resolve(); return; }
        noteVoiceMiss(text, 'phone');
        return engine();
      }
      const lined = planLine(bank, text);
      const full = lined && !lined.missing.length ? lined.plan : null;
      // A line that may use the engine says there what the clips cannot; with
      // the engine silent, the clips it has play instead (it may wake up on
      // a line with none).
      if (!full && engineOk && (!engineSilent || !(lined && lined.plan.length))) return engine();
      const plan = full || (lined && lined.plan.length ? lined.plan : null);
      if (!plan) { noteLost(text, 'no-clip'); resolve(); return; }
      const out = {};
      const left = Math.max(TIMED_WAIT_MS, waitMs - (now() - t0));
      const played = await speakClips(bank, plan, text, opts, speakVersion, out, left);
      const current = speakVersion === currentVersion;
      if (played) {
        if (current && out.handle && !out.handle.started) noteLost(text, 'late');
        else if (!full && current) noteLost(text, 'partial');
        resolve(); return;
      }
      if (!current) { resolve(); return; }
      // The clips did not come in time. A line that may use the engine says
      // it there; any other is dropped, never said in the phone's voice.
      if (engineOk && full) { noteVoiceMiss(text, 'late'); return engine(); }
      noteLost(text, 'late');
      resolve();
    })();

    async function engine() {
      // Never speak inside the window after a cancel() (platform fact: Android
      // drops it). Nothing waits when there was no recent cancel.
      await awaitCancelGap();
      if (speakVersion !== currentVersion) { resolve(); return; }
      try { synth.resume(); } catch { /* ignore */ }
      issueUtterance(synth, text, opts, speakVersion, resolve, 0);
    }
  });
}

export async function speakAsync(rawText, opts = {}) {
  const synth = getSynth();
  // The session's first line holds the voice it is said in (see heldVoice).
  if (!heldVoice) { syncVoice(); heldVoice = selectedGender; }
  if (!synth && !bankUsable()) {
    // Nothing can say it: no engine, and the recorded voice failed to load.
    const text = normalizeSpeech(rawText);
    if (text) noteLost(text, 'late');
    return;
  }

  lastAsk = { at: Date.now(), text: normalizeSpeech(rawText) };
  trace('ask', normalizeSpeech(rawText), { priority: opts.priority, preempt: !!opts.preempt, dropIfBusy: !!opts.dropIfBusy });
  const gen = cancelGen;
  await ensureVoicesReady();
  if (cancelGen !== gen) return;

  const priority = Number.isFinite(opts.priority) ? opts.priority : 1;
  const preempt = opts.preempt === true;
  const dropIfBusy = opts.dropIfBusy === true;

  // Someone's currently talking. Decide fast.
  if (currentSpeechPromise) {
    const shouldPreempt = preempt || priority > currentSpeechPriority;
    if (shouldPreempt) {
      // Take the mic. The gap after the cancel is waited out in speakUtterance.
      currentVersion++;
      stopActiveClips();
      if (synth) hardCancel(synth);
    } else if (dropIfBusy) {
      trace('busy', normalizeSpeech(rawText));
      return;
    } else {
      // queue behind the current speaker; a cancel while we wait abandons us
      try { await currentSpeechPromise; } catch { /* ignore */ }
      if (cancelGen !== gen) return;
      // Another line queued behind the same speaker woke first and holds the
      // mic: this line takes its place before it is said. Kept on the device
      // as dropped, so the loss shows in the VOICE CHECK.
      if (currentSpeechPromise && currentSpeechText) noteVoiceMiss(currentSpeechText, 'dropped');
    }
  }

  currentSpeechPriority = priority;
  // Countdown beeps drop under the coach from the moment a line is asked for.
  setCoachSpeaking(true);
  const p = speakUtterance(rawText, opts).finally(() => {
    // Only clear the lock if this promise is still the one holding it —
    // a pre-empter may already have replaced it.
    if (currentSpeechPromise === p) {
      currentSpeechPromise = null;
      currentSpeechPriority = -1;
      currentSpeechText = '';
    }
    if (currentSpeechPromise === null) setCoachSpeaking(false);
  });
  currentSpeechPromise = p;
  currentSpeechText = normalizeSpeech(rawText);
  return p;
}

export async function speakOrDelay(text, minMs, opts = {}) {
  const voiceEnabled = opts.voice !== false;
  const synth = getSynth();

  if (!voiceEnabled || (!synth && !bankUsable())) {
    await delay(minMs);
    return;
  }

  const speechDone = speakAsync(text, opts).catch(() => {});
  const minWait = delay(minMs);

  await Promise.all([speechDone, minWait]);
}

// A test line for the VOICE CHECK: speaks `text` outside the session lock and
// reports exactly what the engine did with it. A voice that fails before a word
// is said is marked bad and the next one is tried (up to three, then the
// device's default), the same walk a session's lines take, so the check also
// finds a voice that works and remembers it. `tried` lists every attempt.
export async function speakTest(text = 'Voice check. Three, two, one. Go!', opts = {}) {
  const synth = getSynth();
  let voices = 0;
  try { voices = synth ? synth.getVoices().length : 0; } catch { voices = 0; }
  // The recorded voice, when the test line can be assembled from its clips.
  // The bank is awaited (cached once loaded; null on failure) so a first
  // TEST THE VOICE after a cold open does not go to the engine by accident.
  // The voice saved in Settings, even if a session left its own voice held.
  let bank = null;
  try { bank = await loadVoiceBank(savedVoice() || selectedGender); } catch { bank = null; }
  const plan = bank ? planClips(bank, text) : null;
  // What the recorded voice did with the test line, for a truthful report:
  // whether the bank holds it, and why the clips did not play if they did not.
  const clipInfo = { clipLine: !!plan, clipError: plan ? null : bank ? 'no clip for this line' : 'recorded voice not loaded' };
  if (plan) {
    cancelSpeech();
    const t0 = now();
    let started = false;
    const line = normalizeSpeech(text);
    const handle = playPlan(plan, { bank, rate: opts.rate || 1.0, onStart: () => { started = true; noteStart(line, 'clips'); } });
    activeClipHandle = handle;
    health.attempted += 1;
    health.lastSpeakAt = now();
    health.lastEngine = 'clips';
    try {
      await handle.done;
      // Sound really started only when the context clock reached the first
      // clip. A context held by a call never gets there: not a pass.
      return { supported: !!synth, engine: 'clips', voices, voice: `recorded coach (${bank.voice})`, tried: [], volume: clipGain(), ms: Math.round(now() - t0), started, ended: started, error: started ? null : 'no_sound', ...clipInfo };
    } catch (err) {
      health.attempted -= 1;
      health.errors += 1;
      health.lastError = { error: 'clip-' + String((err && err.message) || 'failed').slice(0, 40), text: line, at: Date.now() };
      clipInfo.clipError = String((err && err.message) || 'failed').slice(0, 40);
      notifyHealth();
      // fall through: the speech engine gets the line
    } finally {
      if (activeClipHandle === handle) activeClipHandle = null;
    }
  }
  if (!synth) return { supported: false, engine: 'tts', started: false, ended: false, error: 'no_synth', ms: 0, voice: null, voices: 0, tried: [], ...clipInfo };
  await ensureVoicesReady();
  await awaitCancelGap();
  cancelSpeech();
  await awaitCancelGap();
  const tried = [];
  const once = (voice) => new Promise((resolve) => {
    const t0 = now();
    let started = false, settled = false;
    const utter = new SpeechSynthesisUtterance(normalizeSpeech(text));
    utter.rate = opts.rate || 1.0;
    utter.pitch = opts.pitch || 1.05;
    utter.lang = voice && voice.lang ? voice.lang : 'en-GB';
    utter.volume = Math.max(0, Math.min(1, getEffectiveVoiceVolume()));
    if (voice) utter.voice = voice;
    const finish = (res) => { if (settled) return; settled = true; clearTimeout(t); resolve({ volume: utter.volume, ms: Math.round(now() - t0), ...res }); };
    utter.onstart = () => { started = true; noteStart(utter.text); };
    utter.onend = () => finish({ started, ended: true, error: null });
    utter.onerror = (e) => finish({ started, ended: false, error: (e && e.error) || 'error' });
    const t = setTimeout(() => { if (!started) noteNoStart(); finish({ started, ended: false, error: started ? 'no_end' : 'no_events' }); }, 8000);
    health.attempted += 1;
    health.lastSpeakAt = now();
    try { synth.resume(); synth.speak(utter); } catch (_err) { finish({ started: false, ended: false, error: 'speak-threw' }); }
  });
  let last = null, usedVoice = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const voice = attempt >= 3 ? null : pickVoice();
    last = await once(voice);
    usedVoice = voice;
    tried.push({ voice: voice ? voice.name : 'phone default', error: last.error });
    if (last.started || last.ended) { if (voice) markGood(voice); break; }
    if (voice && RETRY_ERRORS.test(String(last.error))) { markBad(voice); await awaitCancelGap(); continue; }
    if (!voice) break;      // the default voice failed too: nothing else to try
    break;                  // not-allowed, no_events and the like: another voice will not help
  }
  return { supported: true, engine: 'tts', voices, voice: usedVoice ? usedVoice.name : (last && (last.started || last.ended) ? 'phone default' : null), tried, ...last, ...clipInfo };
}

export function isVoicePrimed() {
  return voicePrimed;
}

export function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
