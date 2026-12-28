import { SUPABASE_URL, SUPABASE_ANON_KEY, getAccessToken, getCurrentUser } from './authClient';
import { loadProfile, saveProfile } from './userProfile';
import { loadStats, getLevel } from './userStats';

// The server side of ghost sharing (supabase/migrations/…_create_ghost_sharing):
//
// - Short haunt codes. A signed-in player's ghost becomes a 6-character code
//   (HX7K2Q) that opens that exact session for 7 days. Signed out, Haunt a
//   Friend falls back to the long link that carries the whole ghost.
// - The strangers' pool. After a verified Fight Focus session, a signed-in
//   player's ghost is offered to the pool — anonymised on the server, at most
//   2 a week (the server says no to the rest). OFF until the player turns on
//   "Let others race my ghosts" (owner, 2026-12-27); off also takes theirs
//   back out. Anyone can be challenged by a stranger's ghost.
//
// Every call here is best-effort: offline, signed out or server trouble just
// means the app carries on without the cloud part.

async function rpc(name, args, { needAuth = false } = {}) {
  try {
    const token = await getAccessToken();
    if (needAuth && !token) return null;
    const headers = { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args || {}) });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export const HAUNT_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const cleanHauntCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// Shown as HX7·K2Q so it reads in two halves.
export const prettyHauntCode = (c) => (c && c.length === 6 ? `${c.slice(0, 3)}·${c.slice(3)}` : c);

// A short code for this ghost, or null (signed out, offline, or limit hit).
export async function createHauntCode(ghost) {
  const code = await rpc('create_haunt', { p_ghost: ghost }, { needAuth: true });
  return typeof code === 'string' && HAUNT_CODE_RE.test(code) ? code : null;
}

// The ghost behind a code, or null if it doesn't exist or has expired.
export async function fetchHaunt(code) {
  const g = await rpc('get_haunt', { p_code: cleanHauntCode(code) });
  return g && typeof g === 'object' ? g : null;
}

// Consent is `ghostOptIn: true`, written only when the player answers. The older `shareGhosts` field is
// ignored: every profile save wrote its default "on", so a stored `true` there was never a choice.
export const sharesGhosts = (profile = loadProfile()) => profile?.ghostOptIn === true;

// Offer a just-recorded verified Fight Focus ghost to the strangers' pool.
export function shareToPool(ghost, discipline) {
  if (!ghost || !sharesGhosts()) return;
  const level = getLevel(loadStats().xp);
  rpc('add_pool_ghost', { p_ghost: ghost, p_discipline: discipline, p_level: level }, { needAuth: true });
}

// The user id whose pooled ghosts are known to be out (this device only).
const CLEARED_KEY = 'tm_ghost_pool_cleared';
const store = () => (typeof localStorage === 'undefined' ? null : localStorage);
function forgetCleared() { try { store()?.removeItem(CLEARED_KEY); } catch { /* blocked */ } }

// Takes this player's ghosts back out of the pool; remembered only once the server has answered.
export async function removeMyPoolGhosts() {
  forgetCleared();
  const user = await getCurrentUser();
  if (!user?.id) return null;
  const n = await rpc('remove_my_pool_ghosts', {}, { needAuth: true });
  if (n !== null) { try { store()?.setItem(CLEARED_KEY, user.id); } catch { /* quota */ } }
  return n;
}

// Saves the player's answer.
export function setGhostOptIn(on) {
  saveProfile({ ...loadProfile(), ghostOptIn: !!on });
  if (on) forgetCleared(); else removeMyPoolGhosts();
}

// On app open, signed in and not opted in: take out whatever the old default shared. Once per account;
// tried again next time if it failed. Reads storage directly, as a cloud restore bypasses the profile cache.
export async function clearUnconsentedPoolGhosts() {
  const user = await getCurrentUser();
  if (!user?.id) return;
  let saved = null;
  try { saved = JSON.parse(store()?.getItem('tm_user_profile') || 'null'); } catch { /* unreadable: not opted in */ }
  let cleared = null;
  try { cleared = store()?.getItem(CLEARED_KEY); } catch { /* blocked */ }
  if (sharesGhosts(saved || {}) || cleared === user.id) return;
  await removeMyPoolGhosts();
}

// A stranger's ghost for a discipline, shaped like a local ghost and named
// the way the design names strangers. null if the pool has none.
export async function fetchStrangerGhost(discipline) {
  const row = await rpc('random_pool_ghost', { p_discipline: discipline });
  if (!row || typeof row !== 'object' || !row.ghost) return null;
  return {
    level: row.level,
    ghost: { ...row.ghost, ghostId: `pool-${row.id}`, ownerId: 'stranger', ownerName: 'A WARRIOR' },
  };
}
