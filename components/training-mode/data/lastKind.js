// The simplified app's top card (switch `simplify`): Fit and Fight each lead
// with the kind of session the athlete did last, but the card moves only after
// TWO sessions of the same new kind in a row, so one try of something else
// does not shuffle the screen.
//   tm_last_kind_v1 = { fit: { id, run, pend }, fight: { id, run, pend } }
//   id   — the top card now
//   run  — sessions of `pend` finished in a row (0 when nothing is pending)
//   pend — the kind waiting to take the top, or null
// Finishing the top kind clears any pending kind; a different kind becomes
// pending; the pending kind again takes the top; a third kind replaces the
// pending one. Pure apart from load/save; wiring to sessions is a later slice.
export const LAST_KIND_KEY = 'tm_last_kind_v1';

export const KINDS = {
  fight: ['rounds', 'camp', 'cond', 'prac'],
  fit: ['quick', 'build', 'prog', 'cardio'],
};
export const DEFAULT_TOP = { fight: 'rounds', fit: 'quick' };
// Sessions of the same new kind in a row before it takes the top card.
export const SWITCH_AFTER = 2;

const fresh = (side) => ({ id: DEFAULT_TOP[side], run: 0, pend: null });

function cleanSide(side, raw) {
  const ok = KINDS[side];
  if (!raw || typeof raw !== 'object' || !ok.includes(raw.id)) return fresh(side);
  const pend = ok.includes(raw.pend) && raw.pend !== raw.id ? raw.pend : null;
  const run = pend ? Math.max(1, Math.min(SWITCH_AFTER - 1, Number(raw.run) || 1)) : 0;
  return { id: raw.id, run, pend };
}

export function parseLastKind(raw) {
  let v = null;
  try { v = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { v = null; }
  return { fit: cleanSide('fit', v?.fit), fight: cleanSide('fight', v?.fight) };
}

// The next state of one side after finishing a session of kind `id`.
export function nextSide(cur, id) {
  if (cur.id === id) return { id, run: 0, pend: null };
  if (cur.pend === id) {
    const run = cur.run + 1;
    return run >= SWITCH_AFTER ? { id, run: 0, pend: null } : { id: cur.id, run, pend: id };
  }
  return SWITCH_AFTER <= 1 ? { id, run: 0, pend: null } : { id: cur.id, run: 1, pend: id };
}

function load() {
  try { return parseLastKind(localStorage.getItem(LAST_KIND_KEY)); } catch { return parseLastKind(null); }
}

export function recordKind(side, id) {
  if (!KINDS[side] || !KINDS[side].includes(id)) return null;
  const all = load();
  all[side] = nextSide(all[side], id);
  try { localStorage.setItem(LAST_KIND_KEY, JSON.stringify(all)); } catch { /* storage off: the card stays */ }
  return all[side].id;
}

export function topCardFor(side) {
  if (!KINDS[side]) return null;
  return load()[side].id;
}
