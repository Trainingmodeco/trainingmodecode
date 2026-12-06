// Cloud sync decisions, kept pure (no storage, no network) so every case is
// tested without a browser (scripts/test-sync-accounts.mjs). data/cloudSync.js
// gathers the facts, asks here what to do, and does it.
//
// Progress belongs to an ACCOUNT, not to the phone. tm_sync_meta.ownerId is the
// Supabase user id the phone's synced progress belongs to:
//   • no ownerId: guest progress (never signed in here), or a clean first run
//     after DELETE ACCOUNT erased the deleted account's progress from the
//     phone (cloudSync.resetLocalProgressAfterDelete, 2026-12-06). The first
//     sign-in adopts it, exactly as before accounts were tracked.
//   • ownerId = the signed-in user: the normal case, last-writer-wins against
//     that account's cloud row.
//   • ownerId = someone else: a different account signed in on this phone. The
//     old account's progress goes to a stash on the phone, and the new account
//     starts from its own stash (if it has one) or from a clean first run. Its
//     cloud row then decides, as for any phone.
//
//   • no ownerId but this user has its own stash here (it signed in on this
//     phone before; the guest copy is, say, what was trained signed out, or
//     the clean phone a deleted account left): the guest copy is stashed as
//     'guest' (not when it holds no training: nothing worth keeping) and the
//     user's own comes back.
//
// Until the phone has read the account's row once (tm_sync_meta.needsPull),
// the copy with more training wins, not the newer clock, so a fresh or reset
// phone that trained a little never overwrites an account's history.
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
 * @param {{ ownerId?: string|null, userId?: string|null,
 *           stash?: { hasProgress: boolean, hash?: string }|null, localHash?: string }} f
 *   stash is the signed-in user's own stash on this phone; localHash the
 *   phone's current snapshot hash.
 * @returns {'none'|'tag'|'stash_guest_and_restore_stash'|'stash_and_restore_stash'|'stash_and_reset'}
 *   none: nothing to do (signed out, or the phone already belongs to this user).
 *   tag: no owner yet (guest progress, or an install signed in before owners
 *        were tracked) and this user has no copy of its own on the phone: the
 *        guest progress becomes this user's. Nothing moves.
 *   stash_guest_and_restore_stash: no owner yet, but this user already has its
 *        own progress stashed here (it signed in on this phone before; the
 *        guest copy is, say, the clean phone a deleted account left). Keep
 *        the guest copy in the 'guest' stash (cloudSync skips one with no
 *        training) and bring back the user's own.
 *   stash_and_restore_stash: keep the old owner's progress in its stash, then
 *        bring back this user's own stash from an earlier visit.
 *   stash_and_reset: keep the old owner's progress in its stash, then a clean
 *        first run for this user (its cloud row, if any, comes next).
 */
export function planAccount({ ownerId, userId, stash, localHash } = {}) {
  if (!userId) return 'none';
  if (!ownerId) {
    const ownCopy = stash && stash.hasProgress && !(stash.hash && localHash && stash.hash === localHash);
    return ownCopy ? 'stash_guest_and_restore_stash' : 'tag';
  }
  if (ownerId === userId) return 'none';
  return stash && stash.hasProgress ? 'stash_and_restore_stash' : 'stash_and_reset';
}

// Which copy holds more training: more sessions, then more XP. 1: a, -1: b, 0: same.
export function richer(a, b) {
  const sa = a.sessions || 0, sb = b.sessions || 0;
  if (sa !== sb) return sa > sb ? 1 : -1;
  const xa = a.xp || 0, xb = b.xp || 0;
  if (xa !== xb) return xa > xb ? 1 : -1;
  return 0;
}

/**
 * The phone's progress against the signed-in account's own cloud row.
 * @param {{ local: { hash: string, changedAt: number, hasProgress: boolean, sessions?: number, xp?: number },
 *           cloud: { hash: string, changedAt: number, hasProgress: boolean, sessions?: number, xp?: number }|null,
 *           lastPushedHash?: string, needsPull?: boolean }} f
 *   lastPushedHash: the copy this phone last uploaded to this account.
 *   needsPull: this phone has not yet read this account's row since it took
 *        the account on (a tag, a switch, a restore). Clocks mean nothing then:
 *        a guest copy or a clean first run that trained once is "newer" than
 *        years of history. The copy with more training wins instead.
 * @returns {'push'|'adopt_cloud'|'noop'}
 *   push: the phone is newer (or the account has no row yet): upload it.
 *   adopt_cloud: the row is newer, or this phone has no training and the row
 *        does: take the row (after stashing the phone's copy).
 *   noop: the row already holds exactly this, or this phone already uploaded
 *        exactly this copy and the row has since changed elsewhere (two phones
 *        must not overwrite each other's row on every sync).
 */
export function planCloud({ local, cloud, lastPushedHash, needsPull = false }) {
  if (!cloud) return 'push';
  if (cloud.hash === local.hash) return 'noop';
  if (needsPull && cloud.hasProgress) {
    // Never push over an account's history on a first look at it unless the
    // phone holds strictly more training.
    return local.hasProgress && richer(local, cloud) > 0 ? 'push' : 'adopt_cloud';
  }
  const cloudNewer = cloud.changedAt > local.changedAt + CLOCK_MARGIN_MS;
  const freshPhone = !local.hasProgress && cloud.hasProgress;
  if (cloudNewer || freshPhone) return 'adopt_cloud';
  if (lastPushedHash && local.hash === lastPushedHash) return 'noop';
  return 'push';
}

// What the phone looks like after a reset to a clean first run.
export const EMPTY_LOCAL = Object.freeze({ hash: hashSnapshot({}), changedAt: 0, hasProgress: false });

/**
 * Both steps at once, for tests and logs. `stash` is this user's own stash on
 * the phone ({ hash, changedAt, hasProgress, sessions, xp }) or null; `cloud`
 * is the row, null when the account has none, or undefined when the network
 * could not say. Any account step but 'none' means a first look at the row.
 * @returns {{ account: string, cloud: string, action: string }} action is one of
 *   push, adopt_cloud, noop, stash_and_adopt_cloud, stash_and_reset,
 *   stash_and_restore_stash, stash_guest_and_restore_stash, offline (with
 *   `account` done, nothing uploaded).
 */
export function planSync({ ownerId, userId, local, stash = null, cloud, lastPushedHash, needsPull = false }) {
  const account = planAccount({ ownerId, userId, stash, localHash: local && local.hash });
  if (!userId) return { account, cloud: 'none', action: 'noop' };
  const switching = account !== 'none' && account !== 'tag';
  const after = account === 'stash_and_reset' ? EMPTY_LOCAL : switching ? stash : local;
  if (cloud === undefined) return { account, cloud: 'offline', action: switching ? account : 'offline' };
  const first = needsPull || account !== 'none';
  const step = planCloud({ local: after, cloud, lastPushedHash: account === 'none' ? lastPushedHash : undefined, needsPull: first });
  let action = step;
  if (switching) action = step === 'adopt_cloud' ? 'stash_and_adopt_cloud' : account;
  return { account, cloud: step, action };
}
