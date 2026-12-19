// Phase 2 · 2.4 — Training Camp progress, PER DISCIPLINE (owner, 2026-12-18:
// "It shouldn't have the same level for each discipline. It should have the
// specific level that they're at per discipline."). Each of the four
// disciplines (Boxing, Kickboxing, Muay Thai, MMA, the names the tabs use) has
// its own camp: its level (1..12), its title-fight flag and time, and its
// split levels' S1/S2 state (data/campSessions reads and writes that part).
//
// Every public function takes the discipline. Left out, it is the athlete's
// stored profile discipline (the shared pick the Fight hub and the camp map
// tabs save), never a silent Boxing, so a caller that forgets still reads the
// discipline on screen. A caller that belongs to a session passes the
// session's own discipline.
//
// Storage: one JSON key, tm_camp_v2 (synced, data/cloudSync SYNC_KEYS):
//   { v: 2, legacyDisc, legacySig, discs: { [name]: { level, done, doneAt, sessions } } }
// The old single-camp keys (tm_camp_progress, tm_camp_complete(+_at),
// tm_camp_sessions) are read to migrate and never written or deleted.
//
// MIGRATION (runs on the first read, once; the store's presence is the mark):
// the one old camp goes to ONE discipline, the discipline of the athlete's
// latest camp session where anything records it (a stats row's discipline,
// else Home's last session when it was a camp session), else the stored profile
// discipline, else Boxing. The other three start at level 1. `legacyDisc`
// keeps that owner: camp rows banked before this build carry no discipline,
// and they belong to it (campRowsFor). If the old keys change afterwards (a
// cloud restore written by an older build), they are merged into that same
// discipline by taking the further progress, so nothing is lost either way.
// A store that cannot be read is rebuilt from the old keys the same way.
import { loadProfile } from './userProfile';

export const CAMP_DISCIPLINES = ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'];
export const CAMP_STORE_KEY = 'tm_camp_v2';
export const CAMP_LEVELS = 12;

const LEGACY = { level: 'tm_camp_progress', done: 'tm_camp_complete', at: 'tm_camp_complete_at', sessions: 'tm_camp_sessions' };

const ALIASES = { boxing: 'Boxing', kickboxing: 'Kickboxing', muaythai: 'Muay Thai', mma: 'MMA' };
/** A discipline as the tabs name it ('muay_thai', 'MUAY THAI' → 'Muay Thai'), or null. */
export function campDisc(d) {
  if (typeof d !== 'string') return null;
  return ALIASES[d.toLowerCase().replace(/[^a-z]/g, '')] || null;
}

/** The athlete's current discipline: the stored profile pick, else Boxing. */
export function currentCampDisc() {
  try { return campDisc(loadProfile()?.discipline) || 'Boxing'; } catch { return 'Boxing'; }
}
const pick = (d) => campDisc(d) || currentCampDisc();

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const clampLevel = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(1, Math.min(CAMP_LEVELS, n)) : 1;
};
// { [level]: { s1?, s2? } } with only levels 1..12 and true flags kept.
function cleanSessions(o) {
  const out = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  for (const [k, v] of Object.entries(o)) {
    const lv = Number(k);
    if (!Number.isInteger(lv) || lv < 1 || lv > CAMP_LEVELS || !v || typeof v !== 'object') continue;
    const st = {};
    if (v.s1 === true) st.s1 = true;
    if (v.s2 === true) st.s2 = true;
    if (st.s1 || st.s2) out[lv] = st;
  }
  return out;
}
const fresh = () => ({ level: 1, done: false, doneAt: null, sessions: {} });
function cleanDisc(e) {
  if (!e || typeof e !== 'object') return fresh();
  return {
    level: clampLevel(e.level),
    done: e.done === true,
    doneAt: e.done === true && typeof e.doneAt === 'string' ? e.doneAt : null,
    sessions: cleanSessions(e.sessions),
  };
}

// The old single camp, cleaned, and a signature of its raw values.
function readLegacy() {
  const raw = { level: get(LEGACY.level), done: get(LEGACY.done), at: get(LEGACY.at), sessions: get(LEGACY.sessions) };
  let sessions = {};
  try { sessions = cleanSessions(JSON.parse(raw.sessions || '{}')); } catch { sessions = {}; }
  const done = raw.done === '1';
  return {
    entry: { level: clampLevel(raw.level || '1'), done, doneAt: done ? raw.at || null : null, sessions },
    sig: JSON.stringify([raw.level, raw.done, raw.at, raw.sessions]),
  };
}
const hasProgress = (e) => e.level > 1 || e.done || Object.keys(e.sessions).length > 0;

// Whose camp the old keys were: the latest camp session that records its
// discipline, else the profile's, else Boxing. (Camp rows banked before this
// build record none; Home's last session records the discipline only while the
// latest session of any kind was a camp session.)
export function legacyCampOwner() {
  try {
    const stats = JSON.parse(get('tm_user_stats') || 'null');
    const rows = Array.isArray(stats?.sessions) ? stats.sessions : [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (r?.type !== 'Training Camp' || !r.camp) continue;
      const d = campDisc(r.camp.disc) || campDisc(r.discipline);
      if (d) return d;
    }
  } catch { /* corrupt stats: next source */ }
  try {
    const last = JSON.parse(get('tm_last_session_v1') || 'null');
    const d = last?.kind === 'camp' ? (campDisc(last.disc) || campDisc(last.cfg?.discipline)) : null;
    if (d) return d;
  } catch { /* corrupt: next source */ }
  return currentCampDisc();
}

// Take the further of two camps (a merge never loses progress).
function further(a, b) {
  const sessions = { ...a.sessions };
  for (const [lv, st] of Object.entries(b.sessions)) sessions[lv] = { ...(sessions[lv] || {}), ...st };
  const done = a.done || b.done;
  return { level: Math.max(a.level, b.level), done, doneAt: done ? a.doneAt || b.doneAt || null : null, sessions };
}

function save(store) {
  try { localStorage.setItem(CAMP_STORE_KEY, JSON.stringify(store)); } catch { /* quota: kept for this read */ }
  return store;
}

/** The whole store, migrated on the first read. Never throws. */
export function readCampStore() {
  let parsed = null;
  try { parsed = JSON.parse(get(CAMP_STORE_KEY) || 'null'); } catch { parsed = null; }
  const legacy = readLegacy();
  if (parsed && typeof parsed === 'object' && parsed.v === 2 && parsed.discs && typeof parsed.discs === 'object') {
    const discs = {};
    for (const d of CAMP_DISCIPLINES) discs[d] = cleanDisc(parsed.discs[d]);
    const store = { v: 2, legacyDisc: campDisc(parsed.legacyDisc), legacySig: typeof parsed.legacySig === 'string' ? parsed.legacySig : null, discs };
    // The old keys were rewritten after the migration (a restore from an
    // older build): fold them into their owner once more.
    if (store.legacySig !== legacy.sig && hasProgress(legacy.entry)) {
      const owner = store.legacyDisc || legacyCampOwner();
      store.discs[owner] = further(store.discs[owner], legacy.entry);
      store.legacyDisc = owner;
      store.legacySig = legacy.sig;
      return save(store);
    }
    return store;
  }
  // First read (or a store that cannot be read): migrate from the old keys,
  // which are never touched, so this is safe to run again.
  const discs = {};
  for (const d of CAMP_DISCIPLINES) discs[d] = fresh();
  const owner = hasProgress(legacy.entry) ? legacyCampOwner() : null;
  if (owner) discs[owner] = legacy.entry;
  return save({ v: 2, legacyDisc: owner, legacySig: legacy.sig, discs });
}

/** One discipline's camp: { level, done, doneAt, sessions }. */
export function campOf(disc) { return readCampStore().discs[pick(disc)]; }

/** Change one discipline's camp; returns its new entry. */
export function updateCamp(disc, fn) {
  const d = pick(disc);
  const store = readCampStore();
  store.discs[d] = cleanDisc(fn({ ...store.discs[d], sessions: { ...store.discs[d].sessions } }));
  save(store);
  return store.discs[d];
}

export function loadCampProgress(disc) { return campOf(disc).level; }

// Mark a level cleared. Advancing only happens when you clear the level you're
// currently on (replaying an earlier level never moves the cursor). Returns the
// discipline's new current level.
export function completeCampLevel(level, disc) {
  const cur = loadCampProgress(disc);
  if (level >= cur && level < CAMP_LEVELS) return updateCamp(disc, (e) => ({ ...e, level: level + 1 })).level;
  return cur;
}

// Item 13b — clearing L12 is the end of the camp, and the cursor alone cannot
// say so: it stops at 12 whether the title fight was won or is still ahead.
// This is the separate flag that makes the whole 12-level camp read as finished.
export function isCampComplete(disc) { return campOf(disc).done; }
export function campCompletedAt(disc) { return campOf(disc).doneAt; }

/** Win the title fight. Idempotent — returns true only on the first win (per discipline). */
export function markCampComplete(disc) {
  if (isCampComplete(disc)) return false;
  updateCamp(disc, (e) => ({ ...e, done: true, doneAt: new Date().toISOString() }));
  return true;
}

/** Start one discipline's camp over (the others keep theirs). */
export function resetCampProgress(disc) { updateCamp(disc, () => fresh()); }

/** The furthest camp of all four, for what belongs to the athlete, not to a tab. */
export function bestCamp() {
  const { discs } = readCampStore();
  return CAMP_DISCIPLINES.map((d) => ({ disc: d, ...discs[d] }))
    .sort((a, b) => (Number(b.done) - Number(a.done)) || (b.level - a.level))[0];
}

/** The discipline a camp row was banked in: its own, or the old camp's owner. */
export function campRowDisc(row, store = readCampStore()) {
  return campDisc(row?.camp?.disc) || campDisc(row?.discipline) || store.legacyDisc || null;
}

// The session rows with only this discipline's camp rows left (what the camp's
// stars read, data/campStars). Rows that are not camp runs pass untouched.
export function campRowsFor(rows, disc) {
  const d = pick(disc);
  const store = readCampStore();
  return (Array.isArray(rows) ? rows : []).filter((r) => !(r && r.type === 'Training Camp' && r.camp && typeof r.camp === 'object')
    || campRowDisc(r, store) === d);
}
