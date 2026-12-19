// The coach's cheer on a finished workout's end screen (owner, 2026-12-18): a
// short recorded line, a different one each time. Audio only; nothing on the
// screen changes. shared/useEndScreenCheer.js plays it; this file only decides
// which line comes next.
//
// Every line is a whole sentence with its own recording in both voices
// (public/voice/<voice>/manifest.json keys: the line in lower case, no full
// stop). scripts/sweeps/coach-cheer.mjs holds them to the bank.
//
// The order: a shuffled walk through the whole pool, kept on the phone
// (localStorage), so every line is heard before one repeats, and a new walk
// never starts with the line that ended the last one.
export const CHEER_LINES = [
  'Good job.',
  'Job well done.',
  'Good work.',
  'Great work.',
  'Nice work.',
  'Well done.',
  'Great job.',
  'Outstanding.',
  'Strong finish.',
  'Solid session.',
];

export const CHEER_KEY = 'tm_cheer_v1';

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();

function read(storage) {
  try {
    const v = JSON.parse(storage?.getItem(CHEER_KEY) || 'null');
    if (v && Array.isArray(v.order) && Number.isInteger(v.pos)) return v;
  } catch { /* fall through */ }
  return null;
}

function write(storage, state) {
  try { storage?.setItem(CHEER_KEY, JSON.stringify(state)); } catch { /* private mode: the walk restarts */ }
}

// A valid walk is a permutation of the pool's indices (a pool that changed
// size in an update starts a new walk).
function validOrder(order) {
  if (!Array.isArray(order) || order.length !== CHEER_LINES.length) return false;
  const seen = new Set(order);
  return seen.size === CHEER_LINES.length && order.every((i) => Number.isInteger(i) && i >= 0 && i < CHEER_LINES.length);
}

// A new shuffled walk whose first line is none of `avoid` (indices).
function shuffled(rng, avoid) {
  const order = CHEER_LINES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const k = order.findIndex((i) => !avoid.includes(i));
  if (k > 0) [order[0], order[k]] = [order[k], order[0]];
  return order;
}

// Indices of the pool lines a coach line already says ("Session complete.
// Good work." avoids "Good work."), so the cheer does not echo it.
function echoed(lastSaid) {
  const said = norm(lastSaid);
  if (!said) return [];
  const padded = ` ${said} `;
  return CHEER_LINES.map((l, i) => (padded.includes(` ${norm(l)} `) ? i : -1)).filter((i) => i >= 0);
}

// The next line of the walk, without moving the walk (what to preload).
export function peekCheers(storage = globalThis.localStorage, n = 2) {
  const st = read(storage);
  if (!st || !validOrder(st.order)) return CHEER_LINES.slice(0, n);
  const out = [];
  for (let k = st.pos; k < st.order.length && out.length < n; k++) out.push(CHEER_LINES[st.order[k]]);
  return out.length ? out : CHEER_LINES.slice(0, n);
}

// Take the next line and move the walk on. `lastSaid`: the coach's last line,
// so the cheer never repeats a cheer that line just said.
export function nextCheer({ storage = globalThis.localStorage, rng = Math.random, lastSaid = '' } = {}) {
  let st = read(storage);
  const avoid = echoed(lastSaid);
  if (!st || !validOrder(st.order)) st = { order: null, pos: 0, last: -1 };
  const fresh = () => { st = { order: shuffled(rng, [st.last, ...avoid].filter((i) => i >= 0)), pos: 0, last: st.last }; };
  if (!st.order || st.pos >= st.order.length) fresh();
  // The next line echoes the coach's last line: take a later line of this
  // walk in its place; at the walk's last line, start the next walk.
  if (avoid.includes(st.order[st.pos])) {
    const k = st.order.findIndex((i, at) => at > st.pos && !avoid.includes(i));
    if (k > 0) [st.order[st.pos], st.order[k]] = [st.order[k], st.order[st.pos]];
    else fresh();
  }
  const idx = st.order[st.pos];
  write(storage, { order: st.order, pos: st.pos + 1, last: idx });
  return CHEER_LINES[idx];
}
