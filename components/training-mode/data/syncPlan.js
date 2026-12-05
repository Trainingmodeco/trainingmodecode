// Cloud sync decisions, kept pure (no storage, no network) so every case is
// tested without a browser (scripts/test-sync-accounts.mjs). data/cloudSync.js
// gathers the facts, asks here what to do, and does it.
//
// Progress belongs to an ACCOUNT, not to the phone. tm_sync_meta.ownerId is the
// Supabase user id the phone's synced progress belongs to:
//   • no ownerId: guest progress (never signed in, or the account was deleted).
//     The first sign-in adopts it, exactly as before accounts were tracked.
//   • ownerId = the signed-in user: the normal case, last-writer-wins against
//     that account's cloud row.
//   • ownerId = someone else: a different account signed in on this phone. The
//     old account's progress goes to a stash on the phone, and the new account
//     starts from its own stash (if it has one) or from a clean first run. Its
//     cloud row then decides, as for any phone.
//
// Two steps, because the first needs no network:
//   planAccount: whose progress is on the phone, and what to do about it.
//   planCloud:   with the account settled, local vs that account's cloud row.

export const CLOCK_MARGIN_MS = 2000;

// Cheap, ORDER-INDEPENDENT content fingerprint of a snapshot ({ key: string }).
// Key order must not matter: the cloud copy comes back in whatever order the
// server serialised it.
export function hashSnapshot(snap) {
  const s = Object.keys(snap || {}).sort().map((k) => `${k}\u0000${snap[k]}`).join('\u0001');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}:${h}`;
}

// Synced keys a screen DERIVES from the rest and may write on its own, with no
// training (Home's favourites pick, written on the first Home of a week). A
// change to one alone must not move the device's change clock: a stale phone
// that writes one before its first sync would look newest and push its old
// progress over the account's newer row. They still sync with the snapshot.
export const CLOCK_EXEMPT_KEYS = Object.freeze(['tm_home_favorites_v1']);

// The fingerprint the change clock follows: the snapshot without those keys.
export function clockHash(snap) {
  const out = {};
  for (const k of Object.keys(snap || {})) if (!CLOCK_EXEMPT_KEYS.includes(k)) out[k] = snap[k];
  return hashSnapshot(out);
}

// Real training on it: some XP or at least one session.
export function hasRealProgress(snap) {
  if (!snap || !snap.tm_user_stats) return false;
  try {
    const s = JSON.parse(snap.tm_user_stats);
    return (s.xp || 0) > 0 || (Array.isArray(s.sessions) ? s.sessions.length : 0) > 0;
  } catch { return false; }
}

/**
 * Whose progress is on the phone.
 * @param {{ ownerId?: string|null, userId?: string|null, stash?: { hasProgress: boolean }|null }} f
 * @returns {'none'|'tag'|'stash_and_restore_stash'|'stash_and_reset'}
 *   none: nothing to do (signed out, or the phone already belongs to this user).
 *   tag: no owner yet (guest progress, or an install signed in before owners
 *        were tracked): it becomes this user's. Nothing moves.
 *   stash_and_restore_stash: keep the old owner's progress in its stash, then
 *        bring back this user's own stash from an earlier visit.
 *   stash_and_reset: keep the old owner's progress in its stash, then a clean
 *        first run for this user (its cloud row, if any, comes next).
 */
export function planAccount({ ownerId, userId, stash } = {}) {
  if (!userId) return 'none';
  if (!ownerId) return 'tag';
  if (ownerId === userId) return 'none';
  return stash && stash.hasProgress ? 'stash_and_restore_stash' : 'stash_and_reset';
}

/**
 * The phone's progress against the signed-in account's own cloud row.
 * @param {{ local: { hash: string, changedAt: number, hasProgress: boolean },
 *           cloud: { hash: string, changedAt: number, hasProgress: boolean }|null }} f
 * @returns {'push'|'adopt_cloud'|'noop'}
 *   push: the phone is newer (or the account has no row yet): upload it.
 *   adopt_cloud: the row is newer, or this phone has no training and the row
 *        does: take the row (after stashing the phone's copy).
 *   noop: the row already holds exactly this.
 */
export function planCloud({ local, cloud }) {
  if (!cloud) return 'push';
  if (cloud.hash === local.hash) return 'noop';
  const cloudNewer = cloud.changedAt > local.changedAt + CLOCK_MARGIN_MS;
  const freshPhone = !local.hasProgress && cloud.hasProgress;
  if (cloudNewer || freshPhone) return 'adopt_cloud';
  return 'push';
}

// What the phone looks like after a reset to a clean first run.
export const EMPTY_LOCAL = Object.freeze({ hash: hashSnapshot({}), changedAt: 0, hasProgress: false });

/**
 * Both steps at once, for tests and logs. `stash` is this user's own stash on
 * the phone ({ hash, changedAt, hasProgress }) or null; `cloud` is the row, null
 * when the account has none, or undefined when the network could not say.
 * @returns {{ account: string, cloud: string, action: string }} action is one of
 *   push, adopt_cloud, noop, stash_and_adopt_cloud, stash_and_reset,
 *   stash_and_restore_stash, offline (with `account` done, nothing uploaded).
 */
export function planSync({ ownerId, userId, local, stash = null, cloud }) {
  const account = planAccount({ ownerId, userId, stash });
  if (!userId) return { account, cloud: 'none', action: 'noop' };
  const switching = account === 'stash_and_restore_stash' || account === 'stash_and_reset';
  const after = account === 'stash_and_restore_stash' ? stash : account === 'stash_and_reset' ? EMPTY_LOCAL : local;
  if (cloud === undefined) return { account, cloud: 'offline', action: switching ? account : 'offline' };
  const step = planCloud({ local: after, cloud });
  let action = step;
  if (switching) action = step === 'adopt_cloud' ? 'stash_and_adopt_cloud' : account;
  return { account, cloud: step, action };
}
