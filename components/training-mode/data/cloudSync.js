import { SUPABASE_URL, SUPABASE_ANON_KEY, getAccessToken, getCurrentUser, onAuthChange } from './authClient';
import { migrateArcadeIds } from './arcadeIdMigration';
import { CLOCK_EXEMPT_KEYS, clockHash, hashSnapshot, hasRealProgress, planAccount, planCloud } from './syncPlan';

// ── Cloud progress sync ──────────────────────────────────────────────────────
// The app is local-first and stays that way: every screen reads localStorage and
// works offline, signed out, forever. This layer mirrors that local state into
// the athlete's own Supabase row (RLS: they can only ever touch their own), so a
// new phone, a cleared browser or a reinstall can restore it.
//
// Design notes:
//  • ONE row per user holding a snapshot of whitelisted keys. Simple, atomic,
//    and impossible to half-apply.
//  • Change detection is a cheap hash of the snapshot, not an event bus, so keys
//    written by any screen (routines, camp, arcade, weight log) are all covered
//    without every module having to remember to announce itself.
//  • Conflict resolution is last-writer-wins on the device's own "progress last
//    changed" clock — the device you trained on most recently wins, which is what
//    an athlete expects. Before ever adopting the cloud copy we stash the local
//    one in tm_sync_backup so nothing is unrecoverable.
//  • Never syncs: entitlements (server-authoritative), the paused-session
//    snapshot (device-specific), device permissions and transient nudge state.
//  • Progress belongs to an ACCOUNT (2026-12-05). tm_sync_meta.ownerId is the
//    user id the phone's progress belongs to. Another account signing in on
//    this phone does not inherit it and never uploads it: the old account's
//    copy goes to a stash on the phone (tm_sync_stash_<id>, at most 3), and the
//    new account starts from its own stash or a clean first run, then its own
//    cloud row. The decisions live in data/syncPlan.js (pure, tested).
//  • Some of an athlete's progress never leaves the phone (ACCOUNT_LOCAL_KEYS:
//    the run log with its GPS routes, a paused workout, Home's Continue). It
//    still belongs to the account: it goes into the stash and off the screen
//    on a switch like the synced keys, and comes back with the stash.
//  • Until the phone has read an account's row once after taking it on
//    (meta.needsPull), the copy with more training wins, never the newer
//    clock, and a row with training is never pushed over without a stash of it.
//  • After a switch the screens must reload (modules cache what they read).
//    meta.pendingReload records that a reload is owed until it happens.
//  • DELETE ACCOUNT erases the account's progress from the phone too
//    (resetLocalProgressAfterDelete, 2026-12-06): the phone becomes a clean
//    first run, signed out. Other accounts' stashes stay. Plain SIGN OUT
//    erases nothing: the progress stays on the phone, tagged to its account.
//  • Onboarding: the first-run flags are synced keys, so a brand-new account
//    on this phone starts clean and is onboarded (its profile is empty too); a
//    returning athlete gets the flags back from their stash or cloud row and is
//    not onboarded again.

const ENDPOINT = `${SUPABASE_URL}/rest/v1/progress_snapshots`;
const META_KEY = 'tm_sync_meta';
const BACKUP_KEY = 'tm_sync_backup';
const RESTORE_FLAG = 'tm_sync_restored';   // sessionStorage, stops reload loops
const STASH_INDEX_KEY = 'tm_sync_stashes'; // [{ owner, at, hasProgress }]
const STASH_PREFIX = 'tm_sync_stash_';
// tm_sync_meta.lastHash is clockHash (the snapshot without CLOCK_EXEMPT_KEYS).
const HASH_KIND = 'progress';
export const MAX_STASHES = 3;

// Everything that represents the athlete's actual progress or their settings.
export const SYNC_KEYS = [
  // identity + progression
  'tm_user_stats', 'tm_user_profile', 'tm_achievements', 'tm_fight_stats',
  // arcade
  'tm_arcade_progress', 'tm_arcade_v2', 'tm_active_arcade_challenge', 'tm_arcade_intro_seen',
  // training camp: tm_camp_v2 holds each discipline's camp (data/campProgress);
  // the old single-camp keys stay listed, read once by its migration
  'tm_camp_v2',
  'tm_camp_progress', 'tm_camp_sessions', 'tm_camp_complete', 'tm_camp_archetype', 'tm_camp_parq',
  // fit / fight content the athlete created or earned
  'tm_benchmarks', 'tm_saved_routines', 'tm_custom_combos', 'tm_arsenal',
  'tm_practice_library_drilled', 'tm_practice_learned_v1', 'tm_practice_invite_v1',
  'tm_ghost_challenge_v1', 'tm_comeback_v1',
  'tm_fit_builder_history', 'tm_cardio_sessions', 'tm_weight_log',
  'tm_prog_bro', 'tm_prog_ppl', 'tm_prog_ul',
  // plan + preferences
  'tm_game_plan_v1', 'tm_equipment', 'tm_combo_v1', 'tm_ghosts_v1',
  // retention: the daily mission of the day and the week streak's shown-moment markers;
  // the near-miss retry's tries per stage or session today; POWER's shown-moment markers
  'tm_daily_mission_v2', 'tm_week_moments_v1', 'tm_retry_log_v1', 'tm_power_moments_v1',
  // the Fit workout card (switch fitCard): saved workouts, recent card runs, CHECK-OFF
  'tm_fit_card_v1',
  // Home's shortcut row (switch favorites): this week's picks, so they follow the account
  'tm_home_favorites_v1',
  // concept drops: campaign progress, claimed rewards, the started state that opens the Vault
  'tm_concepts_v1',
  'tm_audio_settings', 'tm_reminder_settings', 'tm_notification_prefs',
  // first-run milestones (so a restored device doesn't re-onboard)
  'tm_starthere_completed', 'trainingModeOnboardingComplete', 'trainingModeTourComplete',
  'trainingModeStartHereFirstLessonComplete',
];

// The athlete's own, but kept on the phone only (too large, or device-bound):
// never uploaded, yet stashed and cleared with the account on a switch so the
// next account never sees them.
export const ACCOUNT_LOCAL_KEYS = [
  'tm_run_log_v1', 'tm_run_ghosts_v1', 'tm_run_week_goal_v1',   // outdoor runs (GPS routes)
  'tm_current_program', 'tm_last_session_v1', 'tm_bout_arm_v1',
  'trainingModePausedSession',                                  // a paused workout to RESUME
];

// Per-athlete keys that stay on the phone and are neither synced nor stashed: caches of what the
// athlete did last (the last builder workout, saved Just Train presets, the last ghost battle, the
// Strike Lab log, an unsent score-board post, an unfinished GPS run, recent picks, plan days, the
// integrity log). A plain sign-out or an account switch leaves them alone, but DELETE ACCOUNT erases
// them, so the next athlete on this phone sees nothing of the old one. A new per-athlete key must be
// listed here, in SYNC_KEYS or in ACCOUNT_LOCAL_KEYS (scripts/test-sync-accounts.mjs checks the code).
export const WIPE_ON_DELETE_KEYS = [
  'tm_last_builder_workout', 'tm_just_train_presets', 'tm_just_train_last',
  'tm_ghost_last_recorded', 'tm_ghost_last_battle', 'tm_strike_lab_log_v1',
  'tm_score_board_queue_v1', 'tm_live_run', 'tm_ff_recent', 'tm_cc_recent', 'tm_integrity_log',
];
export const WIPE_ON_DELETE_PREFIXES = ['tm_plan_day_'];

const isBrowser = typeof window !== 'undefined' && typeof localStorage !== 'undefined';

// Auth calls go through here so the tests can stand in for Supabase auth.
let deps = { getCurrentUser, getAccessToken, onAuthChange };
export function __setCloudSyncDeps(patch) { deps = { ...deps, ...patch }; }

// ── local meta ───────────────────────────────────────────────────────────────
function readMeta() {
  if (!isBrowser) return {};
  try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch { return {}; }
}
function writeMeta(patch) {
  if (!isBrowser) return {};
  const next = { ...readMeta(), ...patch };
  try { localStorage.setItem(META_KEY, JSON.stringify(next)); } catch { /* quota */ }
  return next;
}
function deviceId() {
  const m = readMeta();
  if (m.deviceId) return m.deviceId;
  const id = `d_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  writeMeta({ deviceId: id });
  return id;
}
function deviceLabel() {
  if (!isBrowser) return 'device';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad/.test(ua)) return 'iPhone/iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  return 'device';
}

// ── snapshot ─────────────────────────────────────────────────────────────────
export function collectSnapshot() {
  if (!isBrowser) return {};
  const out = {};
  for (const k of SYNC_KEYS) {
    const v = localStorage.getItem(k);
    if (v !== null) out[k] = v;
  }
  return out;
}

function collectLocal() {
  if (!isBrowser) return {};
  const out = {};
  for (const k of ACCOUNT_LOCAL_KEYS) {
    const v = localStorage.getItem(k);
    if (v !== null) out[k] = v;
  }
  return out;
}

function xpOf(snap) {
  try { return JSON.parse(snap.tm_user_stats || '{}').xp || 0; } catch { return 0; }
}
function sessionsOf(snap) {
  try { const s = JSON.parse(snap.tm_user_stats || '{}').sessions; return Array.isArray(s) ? s.length : 0; } catch { return 0; }
}
// A clock that may be 0 (a clean first run) but never undefined/NaN.
function clockOf(meta, fallback) {
  return Number.isFinite(meta.changedAt) ? meta.changedAt : fallback;
}

// Same account: write the keys the cloud has, never wipe local-only ones.
function applySnapshot(data) {
  if (!isBrowser || !data) return;
  // Back up what we're about to replace — never leave a restore unrecoverable.
  try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), snap: collectSnapshot() })); } catch { /* quota */ }
  for (const k of SYNC_KEYS) {
    const v = data[k];
    // Only write keys the cloud actually has; a key missing there must not wipe
    // local-only progress made before this device ever synced.
    if (typeof v === 'string') { try { localStorage.setItem(k, v); } catch { /* quota */ } }
    // A derived pick the cloud does not hold was made here from the phone's
    // old progress: drop it, so the screen picks again from what was adopted.
    else if (CLOCK_EXEMPT_KEYS.includes(k)) { try { localStorage.removeItem(k); } catch { /* quota */ } }
  }
  // The snapshot may have been written by a device that has not taken the
  // arcade-id rename yet, so it can carry legacy campaign / series / stage ids.
  // Re-running the migration here is what stops a restore from resurrecting
  // them (and is why that migration is deliberately flag-free and idempotent).
  try { migrateArcadeIds(); } catch { /* never block a restore */ }
}

// Another account's progress: every synced key and every account-local key is
// replaced, so nothing of the previous account is left behind. Device-only
// keys (permissions, the device id) are untouched.
function replaceSnapshot(data, local = null) {
  if (!isBrowser) return;
  const put = (keys, src) => {
    for (const k of keys) {
      const v = src ? src[k] : undefined;
      try {
        if (typeof v === 'string') localStorage.setItem(k, v);
        else localStorage.removeItem(k);
      } catch { /* quota */ }
    }
  };
  put(SYNC_KEYS, data);
  put(ACCOUNT_LOCAL_KEYS, local);
  try { migrateArcadeIds(); } catch { /* never block a restore */ }
}

// Tell every module that caches what it read (userStats and others) that the
// stored progress changed under it.
function announceSwap() {
  try { window.dispatchEvent(new Event('storage')); } catch { /* noop */ }
}

export function restoreLocalBackup() {
  if (!isBrowser) return false;
  try {
    const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null');
    if (!b?.snap) return false;
    for (const [k, v] of Object.entries(b.snap)) if (typeof v === 'string') localStorage.setItem(k, v);
    return true;
  } catch { return false; }
}

// ── per-account stashes on the phone ─────────────────────────────────────────
// Every path that replaces the phone's progress with another copy first keeps
// the replaced copy here, under the account it belonged to ('guest' when none).
// At most MAX_STASHES; when full, or when storage is full, the oldest stash
// without training goes first, then the oldest.
function stashOwner(id) { return String(id || 'guest').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'guest'; }
function readStashIndex() {
  try { const v = JSON.parse(localStorage.getItem(STASH_INDEX_KEY) || '[]'); return Array.isArray(v) ? v.filter((e) => e && e.owner) : []; } catch { return []; }
}
function writeStashIndex(index) {
  try { localStorage.setItem(STASH_INDEX_KEY, JSON.stringify(index)); } catch { /* quota */ }
}
function stashVictim(index) {
  const sorted = [...index].sort((a, b) => (a.hasProgress === b.hasProgress ? (a.at || 0) - (b.at || 0) : a.hasProgress ? 1 : -1));
  return sorted[0];
}

/** The stash kept for an account ({ owner, at, changedAt, snap, local? }), or null. */
export function readStash(owner) {
  if (!isBrowser) return null;
  try {
    const s = JSON.parse(localStorage.getItem(STASH_PREFIX + stashOwner(owner)) || 'null');
    return s && s.snap && typeof s.snap === 'object' ? s : null;
  } catch { return null; }
}

/**
 * Keep a snapshot for an account (and its account-local keys, `local`).
 * Returns true when it is safely stored.
 */
export function writeStash(owner, snap, changedAt, local = null) {
  if (!isBrowser) return false;
  const hasLocal = !!local && Object.keys(local).length > 0;
  if ((!snap || !Object.keys(snap).length) && !hasLocal) return true;   // nothing to keep
  const id = stashOwner(owner);
  const at = Date.now();
  const body = JSON.stringify({ owner: id, at, changedAt: Number.isFinite(changedAt) ? changedAt : at, snap: snap || {}, ...(hasLocal ? { local } : {}) });
  let index = readStashIndex();
  const others = () => index.filter((e) => e.owner !== id);
  const drop = (victim) => {
    try { localStorage.removeItem(STASH_PREFIX + victim.owner); } catch { /* noop */ }
    index = index.filter((e) => e.owner !== victim.owner);
  };
  while (others().length > MAX_STASHES - 1) drop(stashVictim(others()));
  for (;;) {
    try {
      localStorage.setItem(STASH_PREFIX + id, body);
      index = [...others(), { owner: id, at, hasProgress: hasRealProgress(snap) }];
      writeStashIndex(index);
      return true;
    } catch {
      const rest = others();
      if (!rest.length) { writeStashIndex(index); return false; }
      drop(stashVictim(rest));   // storage full: make room and try again
    }
  }
}

function dropStash(owner) {
  const id = stashOwner(owner);
  try { localStorage.removeItem(STASH_PREFIX + id); } catch { /* noop */ }
  writeStashIndex(readStashIndex().filter((e) => e.owner !== id));
}

/** The stashes on this phone, newest first, for a recovery screen or support. */
export function listStashes() {
  if (!isBrowser) return [];
  const owner = readMeta().ownerId || null;
  return readStashIndex()
    .map((e) => {
      const s = readStash(e.owner);
      if (!s) return null;
      return { owner: s.owner, at: s.at, changedAt: s.changedAt, xp: xpOf(s.snap), sessions: sessionsOf(s.snap), hasProgress: hasRealProgress(s.snap), current: s.owner === owner };
    })
    .filter(Boolean)
    .sort((a, b) => (b.at || 0) - (a.at || 0));
}

/**
 * Put a stash back on the phone (recovery). The phone's current progress is
 * stashed first under its own owner. The restored progress belongs to the
 * stash's account ('guest' restores untagged progress); if another account is
 * signed in, the next sync stashes it again and loads that account's own.
 */
export function restoreStash(owner) {
  if (!isBrowser) return false;
  const s = readStash(owner);
  if (!s) return false;
  const meta = readMeta();
  const curOwner = stashOwner(meta.ownerId);
  if (curOwner !== s.owner) {
    const cur = collectSnapshot();
    if (!writeStash(curOwner, cur, clockOf(meta, Date.now()), collectLocal()) && hasRealProgress(cur)) return false;
  }
  replaceSnapshot(s.snap, s.local);
  writeMeta({
    ownerId: s.owner === 'guest' ? undefined : s.owner,
    changedAt: Number.isFinite(s.changedAt) ? s.changedAt : Date.now(),
    lastHash: clockHash(collectSnapshot()), hashKind: HASH_KIND,
    lastPushedHash: undefined,
  });
  announceSwap();
  return true;
}

/**
 * After DELETE ACCOUNT (2026-12-06): the account is gone, so its progress goes
 * from THIS phone too. Called as soon as the server confirms the delete (not on
 * DONE, which a killed app never reaches). The phone becomes a clean first run:
 * every synced key, every account-local key, the restore backup and the deleted
 * account's own stash are erased, and the sync clocks and owner are forgotten.
 * The athlete's last-activity caches (WIPE_ON_DELETE_KEYS and prefixes) go too.
 * Kept: device-only keys (permissions, the device id), the stashes of OTHER
 * accounts (they come back when those accounts sign in here) and a 'guest'
 * stash from before (untagged progress nobody has claimed; it is not this
 * account's). If the phone holds another account's progress (a sign-in whose
 * first sync has not run), that copy is stashed under its owner first; if the
 * stash cannot be written (storage full) that other account's only copy is kept
 * and nothing else is erased.
 * meta.deletedOwner stops a sync that is running or starts before sign-out
 * from tagging the phone to the deleted account, uploading, or writing back.
 * A reload to the clean first run is owed (reloadAfterAccountReset).
 */
export function resetLocalProgressAfterDelete(userId) {
  if (!isBrowser) return;
  const meta = readMeta();
  if (meta.ownerId && userId && meta.ownerId !== userId) {
    const copy = collectSnapshot(); const local = collectLocal();
    const stashed = writeStash(meta.ownerId, copy, clockOf(meta, Date.now()), local);
    if (!stashed && (hasRealProgress(copy) || Object.keys(local).length)) {
      // Storage is full and the phone's live copy is another account's: never erase its only copy.
      if (userId) dropStash(userId);
      writeMeta({ deletedOwner: userId, pendingReload: 'deleted' });
      announceSwap();
      return;
    }
  }
  replaceSnapshot(null, null);
  for (const k of WIPE_ON_DELETE_KEYS) { try { localStorage.removeItem(k); } catch { /* noop */ } }
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && WIPE_ON_DELETE_PREFIXES.some((p) => k.startsWith(p))) localStorage.removeItem(k);
    }
  } catch { /* noop */ }
  try { localStorage.removeItem(BACKUP_KEY); } catch { /* noop */ }
  try { sessionStorage.removeItem(RESTORE_FLAG); } catch { /* noop */ }
  if (userId) dropStash(userId);
  // A fresh meta: the device id stays, the clocks and the owner go. A clean
  // first run is older than anything, so a cloud row always wins over it.
  const next = {
    ...(meta.deviceId ? { deviceId: meta.deviceId } : {}),
    changedAt: 0, lastHash: clockHash(collectSnapshot()), hashKind: HASH_KIND,
    ...(userId ? { deletedOwner: userId } : {}),
    pendingReload: 'deleted',
  };
  try { localStorage.setItem(META_KEY, JSON.stringify(next)); } catch { /* quota */ }
  announceSwap();
}

/**
 * The screens still hold the deleted account's progress in memory: reload to
 * the clean first run (once; the marker is cleared first, so it cannot loop).
 * Called after sign-out on DONE. A killed app starts clean anyway.
 */
export function reloadAfterAccountReset() {
  reloadIfOwed('reset');
}

// ── state broadcast (for the Profile card) ───────────────────────────────────
let state = { status: 'idle', at: null, error: null };   // idle|syncing|synced|error|offline
const listeners = new Set();
function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => { try { fn(state); } catch { /* listener threw */ } });
}
export function getSyncState() { return state; }
export function onSyncState(fn) { listeners.add(fn); fn(state); return () => listeners.delete(fn); }

// ── network ──────────────────────────────────────────────────────────────────
async function authHeaders() {
  const token = await deps.getAccessToken();
  if (!token) return null;
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function pullRow(headers) {
  const res = await fetch(`${ENDPOINT}?select=data,client_changed_at,updated_at,device_label&limit=1`, { headers });
  if (!res.ok) throw new Error(`pull ${res.status}`);
  const rows = await res.json();
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function pushRow(headers, userId, snap, changedAt, keepalive = false) {
  const body = JSON.stringify({
    user_id: userId,
    data: snap,
    client_changed_at: new Date(changedAt).toISOString(),
    device_id: deviceId(),
    device_label: deviceLabel(),
  });
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body,
    // keepalive lets a push survive the tab closing, but the browser caps those
    // bodies at 64KB — a long training history blows past that and the request
    // would throw. Over the cap we fall back to a normal fetch.
    keepalive: keepalive && body.length < 60000,
  });
  if (!res.ok) throw new Error(`push ${res.status}`);
}

// Modules read localStorage at import time, so a one-shot reload is the only
// way to guarantee every screen reflects a restore consistently.
function reloadOnce(flagKey, flagValue, reason) {
  if (reason === 'unload' || reason === 'signout') return;
  try {
    if (sessionStorage.getItem(flagKey) === flagValue) return;
    sessionStorage.setItem(flagKey, flagValue);
  } catch { return; }
  try {
    window.dispatchEvent(new Event('storage'));
    // Marked as a restore: the rows are another device's, not a session
    // just banked here (App's Today's Bout settle reads it).
    window.dispatchEvent(new CustomEvent('training-mode-stats-updated', { detail: { restored: true } }));
  } catch { /* noop */ }
  setTimeout(() => { try { window.location.reload(); } catch { /* noop */ } }, 400);
}

// A reload owed by an account switch (meta.pendingReload). Skipped while the
// page is going away; the next sync or return to the app does it. The marker is
// cleared first, so a reload can never loop; if it cannot be cleared, no reload.
function reloadIfOwed(reason) {
  if (!isBrowser) return;
  const owed = readMeta().pendingReload;
  if (!owed) return;
  if (reason === 'unload' || reason === 'signout') return;
  // After DELETE ACCOUNT the reload belongs to DONE (reloadAfterAccountReset), after sign-out: a sync that
  // ends (or fails) while the "Account deleted" sheet is still up must not reload under it.
  if (owed === 'deleted' && reason !== 'reset') return;
  writeMeta({ pendingReload: undefined });
  if (readMeta().pendingReload) return;
  try {
    announceSwap();
    window.dispatchEvent(new CustomEvent('training-mode-stats-updated', { detail: { restored: true } }));
  } catch { /* noop */ }
  setTimeout(() => { try { window.location.reload(); } catch { /* noop */ } }, 400);
}

// Step 1, no network needed: make sure the phone holds THIS account's progress.
// Returns true when the phone's progress was swapped for another copy.
function settleAccount(userId) {
  const meta = readMeta();
  const own = readStash(userId);
  const cur = collectSnapshot();
  const step = planAccount({
    ownerId: meta.ownerId, userId,
    stash: own ? { hasProgress: hasRealProgress(own.snap), hash: hashSnapshot(own.snap) } : null,
    localHash: hashSnapshot(cur),
  });
  if (step === 'none') return false;
  if (step === 'tag') {
    // Guest progress (or an install signed in before owners were tracked)
    // becomes this account's. Nothing moves. Whatever was "already pushed"
    // was pushed to an unknown account, so forget it; and the account's row
    // has not been read yet, so it must not be pushed over on clocks alone.
    writeMeta({ ownerId: userId, lastPushedHash: undefined, deletedOwner: undefined, needsPull: userId });
    return false;
  }
  // Keep the copy on the phone first: the previous owner's, or the guest's.
  const curOwner = step === 'stash_guest_and_restore_stash' ? 'guest' : meta.ownerId;
  const curLocal = collectLocal();
  // A guest copy with no training and nothing kept only here (a phone reset by
  // a deleted account, then a few defaults written) is not worth a stash, and
  // must not replace a 'guest' stash that holds real progress.
  const worthless = curOwner === 'guest' && !hasRealProgress(cur) && !Object.keys(curLocal).length;
  const kept = worthless || writeStash(curOwner, cur, clockOf(meta, Date.now()), curLocal);
  const cloudHasIt = step !== 'stash_guest_and_restore_stash' && hashSnapshot(cur) === meta.lastPushedHash;
  if (!kept && hasRealProgress(cur) && !cloudHasIt) {
    // No room to keep it and its cloud copy is not current: never lose it.
    throw new Error('switch_blocked');
  }
  const restore = step === 'stash_and_restore_stash' || step === 'stash_guest_and_restore_stash';
  replaceSnapshot(restore ? own.snap : null, restore ? own.local : null);
  writeMeta({
    ownerId: userId,
    // A clean first run is older than anything: the account's row wins.
    changedAt: restore && Number.isFinite(own.changedAt) ? own.changedAt : 0,
    lastHash: clockHash(collectSnapshot()), hashKind: HASH_KIND,
    lastPushedHash: undefined, lastPushedAt: undefined, lastPulledAt: undefined,
    deletedOwner: undefined,
    // Until this account's row has been read once, never push over it.
    needsPull: userId,
    // The screens still show the old copy: a reload is owed until it happens.
    pendingReload: userId,
  });
  // Caches drop the old copy now, before any screen can save over it.
  announceSwap();
  return true;
}

// ── the one entry point ──────────────────────────────────────────────────────
let running = false;
let inflight = null;

// Resolves when a sync that is running now (and any restore in it) has finished.
export function whenSynced() { return inflight || Promise.resolve(); }

export function syncNow(opts = {}) {
  if (!isBrowser || running) return Promise.resolve(state);
  running = true;
  inflight = runSync(opts).finally(() => { running = false; inflight = null; });
  return inflight;
}

async function runSync({ reason = 'manual', keepalive = false } = {}) {
  let user = null;
  try { user = await deps.getCurrentUser(); } catch { user = null; }
  if (!user) { setState({ status: 'idle', error: null }); reloadIfOwed(reason); return state; }
  // Still signed in to an account just deleted (the "Account deleted" sheet is
  // up): do nothing, and no reload under the sheet. DONE signs out, then reloads.
  if (readMeta().deletedOwner === user.id) { setState({ status: 'idle', error: null }); return state; }

  setState({ status: 'syncing', error: null });
  // The account can be deleted while this sync waits on the network: from then
  // on it must not write a thing (resetLocalProgressAfterDelete erased it).
  const gone = () => readMeta().deletedOwner === user.id;
  const stop = () => { setState({ status: 'idle', error: null }); return state; };
  let switched = false;
  try {
    switched = settleAccount(user.id);
    if (switched) setState({ switchedAt: Date.now() });

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setState({ status: 'offline' });
      reloadIfOwed(reason);
      return state;
    }

    const headers = await authHeaders();
    if (!headers) throw new Error('no token');
    if (gone()) return stop();

    const snap = collectSnapshot();
    const hash = hashSnapshot(snap);
    // The change clock follows the progress, not a pick a screen derived from
    // it (syncPlan CLOCK_EXEMPT_KEYS): those still go up with the snapshot.
    const progressHash = clockHash(snap);
    const before = readMeta();
    // A lastHash stored before the clock left those keys out is a full hash:
    // the same progress then must not read as a change (an app update alone
    // would make a stale phone look newest).
    const sameAsBefore = before.lastHash === progressHash
      || (before.hashKind !== HASH_KIND && before.lastHash === hash);
    if (!sameAsBefore) writeMeta({ changedAt: Date.now(), lastHash: progressHash, hashKind: HASH_KIND });
    else if (before.lastHash !== progressHash || before.hashKind !== HASH_KIND) writeMeta({ lastHash: progressHash, hashKind: HASH_KIND });
    const meta = readMeta();
    // First run on this device: treat "now" as the change time so a device that
    // has been training offline doesn't look older than an untouched cloud row.
    const localChangedAt = clockOf(meta, Date.now());

    const row = await pullRow(headers);
    if (gone()) return stop();
    const cloudSnap = row ? (row.data || {}) : null;
    const cloud = row ? {
      hash: hashSnapshot(cloudSnap),
      changedAt: Date.parse(row.client_changed_at || row.updated_at || 0) || 0,
      hasProgress: hasRealProgress(cloudSnap),
      sessions: sessionsOf(cloudSnap), xp: xpOf(cloudSnap),
    } : null;
    const needsPull = meta.needsPull === user.id;
    const step = planCloud({
      local: { hash, changedAt: localChangedAt, hasProgress: hasRealProgress(snap), sessions: sessionsOf(snap), xp: xpOf(snap) },
      cloud, lastPushedHash: meta.lastPushedHash, needsPull,
    });

    if (step === 'adopt_cloud') {
      // Keep the phone's copy first, under the account it belongs to. A first
      // look from a clean phone (no training, nothing kept only here) has
      // nothing worth keeping: no empty stash.
      const local = collectLocal();
      if (!needsPull || hasRealProgress(snap) || Object.keys(local).length) writeStash(user.id, snap, localChangedAt, local);
      // On a first look the phone's copy is not this account's history (a
      // guest copy, a reset phone): take the row whole, nothing mixed in.
      if (needsPull) replaceSnapshot(cloudSnap, local);
      else applySnapshot(cloudSnap);
      const adopted = collectSnapshot();
      const after = hashSnapshot(adopted);
      // Never store a zero/NaN clock — that would make this device look
      // infinitely stale and re-adopt the cloud copy on every future sync.
      writeMeta({ changedAt: cloud.changedAt || Date.now(), lastHash: clockHash(adopted), hashKind: HASH_KIND, lastPushedHash: after === cloud.hash ? after : undefined, lastPulledAt: Date.now(), needsPull: undefined });
      setState({ status: 'synced', at: Date.now(), restoredXp: xpOf(cloudSnap) });
      // After a switch the reload is owed already; otherwise one per session.
      if (readMeta().pendingReload) reloadIfOwed(reason);
      else reloadOnce(RESTORE_FLAG, '1', reason);
      return state;
    }
    if (step === 'push') {
      // A first look that pushes over a row with training keeps the row here.
      if (needsPull && cloud && cloud.hasProgress) writeStash(user.id, cloudSnap, cloud.changedAt);
      await pushRow(headers, user.id, snap, localChangedAt, keepalive);
      if (gone()) return stop();
      writeMeta({ lastPushedHash: hash, lastPushedAt: Date.now(), needsPull: undefined });
    } else {
      // noop: the row holds exactly this, or this phone already uploaded it.
      writeMeta({ ...(cloud && cloud.hash === hash ? { lastPushedHash: hash } : {}), needsPull: undefined });
    }
    setState({ status: 'synced', at: Date.now() });
    reloadIfOwed(reason);
    return state;
  } catch (e) {
    setState({ status: 'error', error: String(e?.message || e) });
    reloadIfOwed(reason);
    return state;
  }
}

/**
 * Before SIGN OUT: one last best-effort backup to the account that is leaving,
 * so its cloud copy is as current as it can be. Waits for a sync already
 * running, then syncs; gives up after `timeoutMs` so sign-out never hangs.
 * Resolves { timedOut }.
 */
export async function syncBeforeSignOut({ timeoutMs = 4000 } = {}) {
  if (!isBrowser) return { timedOut: false };
  const work = (async () => {
    if (inflight) { try { await inflight; } catch { /* noop */ } }
    await syncNow({ reason: 'signout' });
    return { timedOut: false };
  })();
  let timer = 0;
  const limit = new Promise((resolve) => { timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs); });
  try { return await Promise.race([work, limit]); } finally { clearTimeout(timer); }
}

// ── wiring ───────────────────────────────────────────────────────────────────
let started = false;
let debounce = 0;

export function startCloudSync() {
  if (!isBrowser || started) return () => {};
  started = true;
  // A page that has just loaded reads the erased storage already: a reload
  // owed by a delete (the app was closed before DONE) is not needed any more.
  if (readMeta().pendingReload === 'deleted') writeMeta({ pendingReload: undefined });

  const kick = (reason) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => syncNow({ reason }), 4000);
  };

  const onStats = () => kick('stats');
  const onStorage = () => kick('storage');
  const onOnline = () => syncNow({ reason: 'online' });
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') {
      clearTimeout(debounce);
      syncNow({ reason: 'unload', keepalive: true });   // flush before backgrounding
    } else {
      kick('visible');
    }
  };

  window.addEventListener('training-mode-stats-updated', onStats);
  window.addEventListener('storage', onStorage);
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisibility);

  // Sign-in is the moment a restore matters most; sign-out just goes quiet.
  const unsubAuth = deps.onAuthChange((user) => {
    if (user) syncNow({ reason: 'auth' });
    else { try { sessionStorage.removeItem(RESTORE_FLAG); } catch { /* noop */ } setState({ status: 'idle', at: null, error: null }); }
  });

  // Catch-all for long sessions where nothing else fires.
  const interval = setInterval(() => {
    if (document.visibilityState === 'visible') syncNow({ reason: 'interval' });
  }, 5 * 60 * 1000);

  syncNow({ reason: 'start' });

  return () => {
    started = false;
    clearTimeout(debounce);
    clearInterval(interval);
    window.removeEventListener('training-mode-stats-updated', onStats);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('online', onOnline);
    document.removeEventListener('visibilitychange', onVisibility);
    unsubAuth();
  };
}
