// UI sounds (concept, owner preview only; docs/sound/SOUND-BOARD.md). Short mono WAVs in
// public/sounds/ui, played through one Web Audio context. The hidden /sound-board screen picks
// which clip each action uses and saves the picks (tm_sound_picks_v1); playUi(kind) plays the
// saved pick. The real app calls it through uiSoundsWire.js (owner preview only; uiSoundsGate.js).

export const PICKS_KEY = 'tm_sound_picks_v1';

// Actions a sound can be picked for. `tick` actions get a 40 ms debounce and +/-1.5% pitch jitter.
export const KINDS = {
  tab: { label: 'Tab tick', tick: true },
  key: { label: 'Letter / number', tick: true },
  space: { label: 'Space bar', tick: true },
  del: { label: 'Delete', tick: true },
  select: { label: 'Select', debounce: 150 },
  open: { label: 'Open pop-up' },
  close: { label: 'Close (X)' },
  back: { label: 'Back arrow' },
  combo: { label: 'Open + close' },
};

export const DEFAULT_PICKS = {
  tab: 'tick-key-3',
  key: 'tick-key-1',
  space: 'tick-space-1',
  del: 'tick-del-1',
  select: 'select-clean-2',
  open: 'combo-combo2-3',
  close: 'combo-combo-3',
  back: 'back-clean-2',
  combo: 'combo-combo-3',
  volume: 0.11,
};

const n3 = (p) => [1, 2, 3].map((i) => `${p}-${i}`);
const VOICES = (kind) => [['Arcade', n3(`${kind}-arcade`)], ['Punch', n3(`${kind}-punch`)], ['Clean', n3(`${kind}-clean`)]];
const KEYBOARD = [['Keyboard: letter', n3('tick-key')], ['Keyboard: space', n3('tick-space')], ['Keyboard: delete', n3('tick-del')]];
const COMBOS = [['Combo A (open + arcade close)', n3('combo-combo')], ['Combo B (select + arcade open)', n3('combo-combo2')]];
const TICKS = [['Clean low', n3('tick-clean-low')], ...VOICES('tick')];

// Dropdown options per action: [group label, [clip names]].
export const OPTIONS = {
  tab: [...TICKS, ...KEYBOARD],
  key: [...KEYBOARD, ...TICKS],
  space: [...KEYBOARD, ...TICKS],
  del: [...KEYBOARD, ...TICKS],
  select: VOICES('select'),
  open: [...VOICES('open'), ...COMBOS],
  close: [['None', ['none']], ...VOICES('back'), ...COMBOS],
  back: VOICES('back'),
  combo: COMBOS,
};

export const ALL_CLIPS = [...new Set(Object.values(OPTIONS).flatMap((g) => g.flatMap(([, c]) => c)))].filter((c) => c !== 'none');

export function clipLabel(name) {
  if (name === 'none') return 'No sound';
  const m = /^(?:tick|select|open|back|combo)-(.+)-(\d)$/.exec(name);
  if (!m) return name;
  const v = { 'clean-low': 'Clean low', key: 'Letter', space: 'Space', del: 'Delete', combo: 'Combo A', combo2: 'Combo B' }[m[1]] || m[1][0].toUpperCase() + m[1].slice(1);
  return `${v} ${m[2]}`;
}

export function loadPicks() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PICKS_KEY) : null;
    const saved = raw ? JSON.parse(raw) : {};
    const out = { ...DEFAULT_PICKS };
    for (const k of Object.keys(KINDS)) if (typeof saved[k] === 'string' && (saved[k] === 'none' || ALL_CLIPS.includes(saved[k]))) out[k] = saved[k];
    if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1) out.volume = saved.volume;
    return out;
  } catch {
    return { ...DEFAULT_PICKS };
  }
}

export function savePicks(picks) {
  try { localStorage.setItem(PICKS_KEY, JSON.stringify(picks)); } catch { /* private mode: picks last this visit */ }
}

export function picksText(picks) {
  const lines = Object.keys(KINDS).map((k) => `${KINDS[k].label}: ${picks[k]}`);
  return `Training Mode sound picks\n${lines.join('\n')}\nVolume: ${Math.round(picks.volume * 100)}%`;
}

// ---- Web Audio: one context, raw bytes fetched early, decoded once the context exists ----
let ctx = null;
let master = null;
const bytes = new Map(); // name -> Promise<ArrayBuffer>
const buffers = new Map(); // name -> Promise<AudioBuffer>
const playing = new Map(); // kind -> AudioBufferSourceNode (monophonic per kind)
const lastAt = new Map(); // kind -> ms
export const status = { decoded: 0, errors: [] };

const url = (name) => `/sounds/ui/${name}.wav`;

export function prefetch(names = ALL_CLIPS) {
  for (const n of names) {
    if (bytes.has(n)) continue;
    const p = fetch(url(n)).then((r) => { if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`); return r.arrayBuffer(); });
    p.catch(() => {}); // reported when it is decoded (status.errors); never an unhandled rejection
    bytes.set(n, p);
  }
}

function context() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = loadPicks().volume;
  master.connect(ctx.destination);
  return ctx;
}

// Call from a user gesture (pointer-down): creates or resumes the context.
export function unlock() {
  const c = context();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  return c;
}

export function setVolume(v) {
  if (master) master.gain.value = v;
}

function buffer(name) {
  if (!buffers.has(name)) {
    prefetch([name]);
    const p = bytes.get(name)
      .then((ab) => ctx.decodeAudioData(ab.slice(0)))
      .then((b) => { status.decoded += 1; return b; })
      .catch((e) => { status.errors.push(String(e && e.message ? e.message : e)); buffers.delete(name); throw e; });
    buffers.set(name, p);
  }
  return buffers.get(name);
}

export function decodeAll(names = ALL_CLIPS) {
  if (!unlock()) return Promise.resolve();
  return Promise.allSettled(names.map(buffer));
}

// Play one clip for an action kind. Monophonic per kind; ticks are debounced and jittered.
export function playClip(name, kind = 'select') {
  if (!name || name === 'none') return;
  const c = unlock();
  if (!c) return;
  const spec = KINDS[kind] || {};
  const now = performance.now();
  const gap = spec.tick ? 40 : spec.debounce || 0;
  if (gap && now - (lastAt.get(kind) || -1e9) < gap) return;
  lastAt.set(kind, now);
  buffer(name).then((b) => {
    const prev = playing.get(kind);
    if (prev) { try { prev.stop(); } catch { /* already ended */ } }
    const src = c.createBufferSource();
    src.buffer = b;
    if (spec.tick) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.015;
    src.connect(master);
    src.onended = () => { if (playing.get(kind) === src) playing.delete(kind); };
    playing.set(kind, src);
    src.start();
  }).catch(() => {});
}

// Play the owner's saved pick for an action. The real app reaches it only through uiSoundsWire.js,
// which keeps it quiet over the coach and during a session (docs/sound/SOUND-BOARD.md).
export function playUi(kind) {
  const picks = loadPicks();
  if (master) master.gain.value = picks.volume;
  playClip(picks[kind], kind);
}
