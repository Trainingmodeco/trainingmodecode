// Cloud progress follows the ACCOUNT, not the phone (2026-12-05).
// The pure planner (data/syncPlan.js) case by case, then data/cloudSync.js
// end to end against fake phones (localStorage, sessionStorage, window) and a
// fake Supabase REST endpoint for progress_snapshots. Nothing here touches a
// real account or database. Run with `npm run -s test:sync`.

// ── fake phones ──────────────────────────────────────────────────────────────
function makeStorage({ quota = Infinity } = {}) {
  const m = new Map();
  const size = () => { let n = 0; for (const [k, v] of m) n += k.length + v.length; return n; };
  return {
    map: m,
    quota,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      const s = String(v);
      const before = m.has(k) ? k.length + m.get(k).length : 0;
      if (size() - before + k.length + s.length > this.quota) throw new Error('QuotaExceededError');
      m.set(k, s);
    },
    removeItem: (k) => { m.delete(k); },
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}
let reloads = 0;
function makePhone(opts) { return { ls: makeStorage(opts), ss: makeStorage() }; }
function onPhone(phone) {
  globalThis.localStorage = phone.ls;
  globalThis.sessionStorage = phone.ss;
  globalThis.window.localStorage = phone.ls;
  globalThis.window.sessionStorage = phone.ss;
}
globalThis.window = {
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  location: { reload() { reloads++; } },
};
globalThis.Event = globalThis.Event || class { constructor(t) { this.type = t; } };
globalThis.CustomEvent = globalThis.CustomEvent || class extends globalThis.Event { constructor(t, o) { super(t); this.detail = o?.detail; } };
onPhone(makePhone());

// A controllable clock.
let clock = Date.parse('2026-12-01T12:00:00Z');
const realNow = Date.now;
Date.now = () => clock;
const tick = (ms = 60_000) => { clock += ms; };

// ── fake Supabase: auth + progress_snapshots (RLS: a token reads/writes only its own row) ──
const cloud = new Map();     // userId -> { data, client_changed_at, updated_at }
const posts = [];            // every upload: { userId, data }
let net = 'ok';              // ok | down | slow
globalThis.fetch = async (url, init = {}) => {
  if (net === 'down') throw new Error('network down');
  if (net === 'slow') await new Promise((r) => setTimeout(r, 2000));
  const u = String(url);
  if (!u.includes('/rest/v1/progress_snapshots')) return { ok: false, status: 404, json: async () => ({}) };
  const auth = (init.headers && init.headers.Authorization) || '';
  const who = auth.startsWith('Bearer tok_') ? auth.slice('Bearer tok_'.length) : null;
  if (!who) return { ok: false, status: 401, json: async () => ({}) };
  if ((init.method || 'GET') === 'GET') {
    const row = cloud.get(who);
    return { ok: true, status: 200, json: async () => (row ? [JSON.parse(JSON.stringify(row))] : []) };
  }
  const body = JSON.parse(init.body);
  if (body.user_id !== who) return { ok: false, status: 403, json: async () => ({}) };
  cloud.set(who, { data: body.data, client_changed_at: body.client_changed_at, updated_at: new Date(clock).toISOString() });
  posts.push({ userId: who, data: body.data });
  return { ok: true, status: 201, json: async () => ({}) };
};

const P = await import('../components/training-mode/data/syncPlan.js');
const S = await import('../components/training-mode/data/cloudSync.js');
let user = null;   // the signed-in account id, or null
S.__setCloudSyncDeps({
  getCurrentUser: async () => (user ? { id: user } : null),
  getAccessToken: async () => (user ? `tok_${user}` : null),
  onAuthChange: () => () => {},
});

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const section = (t) => console.log(`\n${t}`);

// ── helpers ──────────────────────────────────────────────────────────────────
const A = '11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = '22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const C = '33333333-cccc-4ccc-8ccc-cccccccccccc';
const D = '44444444-dddd-4ddd-8ddd-dddddddddddd';
const E = '55555555-eeee-4eee-8eee-eeeeeeeeeeee';
const stats = () => { try { return JSON.parse(localStorage.getItem('tm_user_stats') || 'null'); } catch { return null; } };
const sessions = () => (stats()?.sessions || []).length;
const meta = () => JSON.parse(localStorage.getItem('tm_sync_meta') || '{}');
function train(n = 1, tag = 'x') {
  const s = stats() || { xp: 0, sessions: [] };
  for (let i = 0; i < n; i++) { s.sessions.push({ id: `${tag}${s.sessions.length}`, at: clock }); s.xp += 100; }
  localStorage.setItem('tm_user_stats', JSON.stringify(s));
  tick();
}
function onboard(name) {
  localStorage.setItem('trainingModeOnboardingComplete', 'true');
  localStorage.setItem('tm_user_profile', JSON.stringify({ name }));
}
const cloudSessions = (id) => { try { return (JSON.parse(cloud.get(id)?.data?.tm_user_stats || '{}').sessions || []).length; } catch { return -1; } };
// Any of A's sessions (ids a0, a1 ...) or A's profile in an upload.
const hasA = (data) => {
  try { if ((JSON.parse(data.tm_user_stats || '{}').sessions || []).some((x) => String(x.id).startsWith('a'))) return true; } catch { /* noop */ }
  return String(data.tm_user_profile || '').includes('Owner');
};
const uploadsOf = (id) => posts.filter((p) => p.userId === id);
const sync = async () => { tick(5000); return S.syncNow({ reason: 'test' }); };
async function signOut() { await S.syncBeforeSignOut({ timeoutMs: 500 }); user = null; tick(); }
function reset() { cloud.clear(); posts.length = 0; net = 'ok'; user = null; onPhone(makePhone()); }

// ── 1. the planner, case by case ─────────────────────────────────────────────
section('planner: whose progress is on the phone');
check('signed out: nothing', P.planAccount({ ownerId: A, userId: null }) === 'none');
check('guest progress: tagged to the first account', P.planAccount({ ownerId: undefined, userId: A }) === 'tag');
check('same account: nothing moves', P.planAccount({ ownerId: A, userId: A }) === 'none');
check('another account with no stash: stash and reset', P.planAccount({ ownerId: A, userId: B, stash: null }) === 'stash_and_reset');
check('another account whose stash is empty: stash and reset', P.planAccount({ ownerId: A, userId: B, stash: { hasProgress: false } }) === 'stash_and_reset');
check('another account with its own stash: stash and restore it', P.planAccount({ ownerId: A, userId: B, stash: { hasProgress: true } }) === 'stash_and_restore_stash');

section('planner: phone against the account\'s row');
const L = (changedAt, hasProgress = true, hash = 'L') => ({ hash, changedAt, hasProgress });
check('no row: push', P.planCloud({ local: L(10), cloud: null }) === 'push');
check('same content: noop', P.planCloud({ local: L(10), cloud: L(99999, true, 'L') }) === 'noop');
check('row newer by more than the margin: adopt', P.planCloud({ local: L(10_000), cloud: L(12_001, true, 'C') }) === 'adopt_cloud');
check('row newer within the margin: push (clock skew)', P.planCloud({ local: L(10_000), cloud: L(11_999, true, 'C') }) === 'push');
check('phone newer: push', P.planCloud({ local: L(20_000), cloud: L(10_000, true, 'C') }) === 'push');
check('fresh phone, row with training: adopt even when the phone clock is newer', P.planCloud({ local: L(20_000, false), cloud: L(10_000, true, 'C') }) === 'adopt_cloud');
check('both without training, phone newer: push', P.planCloud({ local: L(20_000, false), cloud: L(10_000, false, 'C') }) === 'push');

section('planner: both steps (every combination)');
const owners = [undefined, A, B];
const stashes = [null, { hash: 'S', changedAt: 50_000, hasProgress: true }, { hash: 'S0', changedAt: 50_000, hasProgress: false }];
const clouds = [undefined, null, L(40_000, true, 'C'), L(60_000, true, 'C'), L(60_000, false, 'C')];
const locals = [L(30_000, true, 'L'), L(30_000, false, 'L0')];
let combos = 0, bad = [];
for (const ownerId of owners) for (const stash of stashes) for (const cl of clouds) for (const local of locals) {
  combos++;
  const r = P.planSync({ ownerId, userId: B, local, stash, cloud: cl });
  const other = ownerId && ownerId !== B;
  // A different owner's progress is never pushed or kept: every plan for it
  // stashes first.
  if (other && !r.action.startsWith('stash_')) bad.push(['other-owner not stashed', ownerId, stash, cl, local, r]);
  // Same owner or guest never stashes-and-resets.
  if (!other && r.action.startsWith('stash_')) bad.push(['own progress stashed', ownerId, stash, cl, local, r]);
  // An account with no row is always pushed to (once online).
  if (cl === null && r.cloud !== 'push') bad.push(['no row not pushed', r]);
  if (cl === undefined && !['offline', 'stash_and_reset', 'stash_and_restore_stash'].includes(r.action)) bad.push(['offline action', r]);
}
check(`all ${combos} combinations keep the rules`, bad.length === 0, JSON.stringify(bad.slice(0, 2)));
check('switch back, own stash newer than the row: restore the stash (then push)',
  P.planSync({ ownerId: B, userId: A, local: L(1), stash: { hash: 'S', changedAt: 50_000, hasProgress: true }, cloud: L(40_000, true, 'C') }).action === 'stash_and_restore_stash');
check('switch back, row newer than the stash: adopt the row',
  P.planSync({ ownerId: B, userId: A, local: L(1), stash: { hash: 'S', changedAt: 50_000, hasProgress: true }, cloud: L(60_000, true, 'C') }).action === 'stash_and_adopt_cloud');
check('new account with a row: stash and adopt the row',
  P.planSync({ ownerId: A, userId: B, local: L(1), stash: null, cloud: L(10_000, false, 'C') }).action === 'stash_and_adopt_cloud');
check('new account, no row: stash and reset',
  P.planSync({ ownerId: A, userId: B, local: L(1), stash: null, cloud: null }).action === 'stash_and_reset');
check('hash is order independent', P.hashSnapshot({ a: '1', b: '2' }) === P.hashSnapshot({ b: '2', a: '1' }));

// ── 2. end to end ────────────────────────────────────────────────────────────
section('same account: round trip');
reset();
train(3, 'g');
user = A;
await sync();
check('first sync tags the phone to the account', meta().ownerId === A);
check('guest progress is adopted and uploaded', cloudSessions(A) === 3);
train(1, 'a');
await sync();
check('new training is uploaded', cloudSessions(A) === 4);
const pushesBefore = posts.length;
await sync();
check('nothing changed: no upload', posts.length === pushesBefore);

section('the owner\'s story (2026-12-05): a throw-away account on the same phone');
reset();
const phone1 = makePhone();
onPhone(phone1);
user = A;
onboard('Owner');
train(82, 'a');
await sync();
check('A: 82 sessions backed up', cloudSessions(A) === 82);
train(1, 'a');                                // trained, not yet backed up
await signOut();
check('sign-out backs up the last session first', cloudSessions(A) === 83);
check('sign-out leaves A\'s progress on the phone', sessions() === 83);
train(2, 'a');                                // trains signed out
user = B;                                     // the throw-away Google account
await sync();
check('B does not see A\'s sessions', sessions() === 0 && stats() === null);
check('B is onboarded as a new athlete (no profile, no onboarding flag)', localStorage.getItem('tm_user_profile') === null && localStorage.getItem('trainingModeOnboardingComplete') === null);
check('B\'s cloud row holds none of A\'s data', uploadsOf(B).every((p) => !p.data.tm_user_stats && !p.data.tm_user_profile));
check('the phone now belongs to B', meta().ownerId === B);
check('A\'s progress (including the 2 signed-out sessions) is kept in a stash', S.readStash(A) && JSON.parse(S.readStash(A).snap.tm_user_stats).sessions.length === 85);
check('A\'s cloud row is untouched by B', cloudSessions(A) === 83);
onboard('Throwaway');
train(1, 'b');
await sync();
check('B\'s own training is backed up to B', cloudSessions(B) === 1);
check('B\'s row still has nothing of A', uploadsOf(B).every((p) => !hasA(p.data)));
await signOut();
user = A;
await sync();
check('back on A: A\'s latest is restored, with the sessions made while signed out', sessions() === 85);
check('back on A: the profile and onboarding come back', JSON.parse(localStorage.getItem('tm_user_profile')).name === 'Owner' && localStorage.getItem('trainingModeOnboardingComplete') === 'true');
check('back on A: the newer phone copy is uploaded to A', cloudSessions(A) === 85);
check('B\'s progress is kept in its stash', JSON.parse(S.readStash(B).snap.tm_user_stats).sessions.length === 1);
check('B\'s row never received A\'s data', cloudSessions(B) === 1 && uploadsOf(B).every((p) => !hasA(p.data)));

section('switch back when the row is newer than the stash');
reset();
const ph = makePhone(); onPhone(ph);
user = A; train(5, 'a'); await sync(); await signOut();
user = B; await sync();
// A trains on another phone meanwhile.
const other = makePhone(); onPhone(other);
user = A; await sync();
check('A on a fresh phone gets A\'s row', sessions() === 5);
train(3, 'a'); await sync();
check('A\'s row now has 8', cloudSessions(A) === 8);
await signOut();
onPhone(ph); user = A; await sync();
check('switching back on the first phone takes the newer row over the older stash', sessions() === 8);

section('two phones, one account');
reset();
const p1 = makePhone(), p2 = makePhone();
onPhone(p1); user = A; train(4, 'a'); await sync();
onPhone(p2); user = A; await sync();
check('phone 2 restores the account', sessions() === 4 && meta().ownerId === A);
train(2, 'a'); await sync();
onPhone(p1); await sync();
check('phone 1 picks up phone 2\'s newer training', sessions() === 6);
check('a fresh phone does not stash an empty copy', S.listStashes().every((s) => s.hasProgress));

section('guest progress and installs signed in before owners were tracked');
reset();
user = A; train(2, 'a'); await sync(); await signOut();     // A's row: 2
onPhone(makePhone());
user = A; await sync();
check('a fresh guest phone with no training adopts the row', sessions() === 2 && meta().ownerId === A);
reset();
train(2, 'g');
localStorage.setItem('tm_sync_meta', JSON.stringify({ deviceId: 'd_old', changedAt: clock - 1000, lastHash: 'x', lastPushedHash: 'x' }));
const before = localStorage.getItem('tm_user_stats');
user = A;
await sync();
check('an untagged signed-in install is tagged to the current user', meta().ownerId === A);
check('and nothing moves: the same progress, no stash', localStorage.getItem('tm_user_stats') === before && S.listStashes().length === 0);
check('and its progress is uploaded to that user', cloudSessions(A) === 2);

section('delete account');
reset();
user = A; train(6, 'a'); await sync();
S.forgetAccountOwner(A);
check('the phone\'s training stays', sessions() === 6);
check('it is no longer tagged to the deleted account', meta().ownerId === undefined);
await sync();                 // a sync that starts before sign-out lands
check('a late sync does not tag it to the deleted account again', meta().ownerId === undefined);
user = null;
user = C;
await sync();
check('the next sign-in adopts it as guest progress', meta().ownerId === C && sessions() === 6 && cloudSessions(C) === 6);

section('network trouble');
reset();
train(2, 'g'); user = A; net = 'down';
await sync();
check('first sync with no network: an error, nothing uploaded, nothing lost', S.getSyncState().status === 'error' && posts.length === 0 && sessions() === 2);
net = 'ok'; await sync();
check('then it backs up once the network is back', cloudSessions(A) === 2);
await signOut();
user = B; net = 'down';
await sync();
check('another account offline: A\'s progress still leaves the screen, and is stashed', sessions() === 0 && JSON.parse(S.readStash(A).snap.tm_user_stats).sessions.length === 2);
check('nothing is uploaded to B', uploadsOf(B).length === 0);
net = 'ok';
cloud.set(B, { data: { tm_user_stats: JSON.stringify({ xp: 300, sessions: [{ id: 'b0' }, { id: 'b1' }, { id: 'b2' }] }) }, client_changed_at: new Date(clock - 86_400_000).toISOString() });
await sync();
check('once online, B\'s own row is restored', sessions() === 3);

section('sign-out never hangs');
reset();
user = A; train(1, 'a'); await sync();
train(1, 'a');
net = 'slow';
const t0 = realNow();
const r = await S.syncBeforeSignOut({ timeoutMs: 80 });
check('a slow final backup is given up after the timeout', r.timedOut === true && realNow() - t0 < 1000);
await new Promise((res) => setTimeout(res, 4300));   // let the slow call (pull + push) finish
net = 'down';
const r2 = await S.syncBeforeSignOut({ timeoutMs: 500 });
check('a failing final backup still lets sign-out go ahead', r2.timedOut === false);

section('stashes: the cap, storage full, listing and restoring');
reset();
for (const [id, n] of [[A, 3], [B, 1], [C, 2], [D, 4], [E, 1]]) {
  await signOut();
  user = id; await sync(); train(n, id[0]); await sync();
}
const list = S.listStashes();
check(`at most ${S.MAX_STASHES} stashes are kept`, list.length === S.MAX_STASHES, JSON.stringify(list.map((s) => s.owner)));
check('the oldest is dropped first', !list.some((s) => s.owner === A) && list.some((s) => s.owner === B));
check('the list shows training counts', list.find((s) => s.owner === C).sessions === 2);
check('restoreStash brings back a stash, keeping the current progress', S.restoreStash(C) && sessions() === 2 && meta().ownerId === C && S.readStash(D) && JSON.parse(S.readStash(D).snap.tm_user_stats).sessions.length === 4);
check('restoreStash of an unknown account does nothing', S.restoreStash('nobody') === false && sessions() === 2);

reset();
const small = makePhone(); onPhone(small);
const used = () => [...small.ls.map].reduce((n, [k, v]) => n + k.length + v.length, 0);
user = A; train(20, 'a'); await sync(); await signOut();
user = B; await sync(); train(20, 'b'); await sync(); await signOut();
small.ls.quota = used() + 200;               // room for B's stash only once A's goes
user = C; await sync();
check('storage full: the older stash makes room for the newest', S.readStash(B) && !S.readStash(A) && sessions() === 0 && meta().ownerId === C);

reset();
const tight = makePhone(); onPhone(tight);
user = C; net = 'down'; train(20, 'c'); await sync();   // never backed up
net = 'ok';
tight.ls.quota = [...tight.ls.map].reduce((n, [k, v]) => n + k.length + v.length, 0) + 50;
user = D;
await sync();
check('no room to keep unsynced progress: the switch is refused, nothing is lost', sessions() === 20 && meta().ownerId === C && S.getSyncState().error === 'switch_blocked');
check('and none of it is uploaded to the other account', uploadsOf(D).length === 0);
tight.ls.quota = Infinity;

section('legacy arcade ids still migrate');
reset();
cloud.set(A, { data: {
  tm_user_stats: JSON.stringify({ xp: 100, sessions: [{ id: 'a0' }] }),
  tm_arcade_v2: JSON.stringify({ ARC_BAKI: 3 }),
  tm_arcade_progress: JSON.stringify({ 'baki-grappler': { completedStages: { ARC_BAKI_STG01: { stars: 3 } } } }),
}, client_changed_at: new Date(clock - 1000).toISOString() });
user = A; await sync();
check('a restored row with legacy ids is migrated', JSON.parse(localStorage.getItem('tm_arcade_v2')).ARC_GRAPPLER === 3 && !localStorage.getItem('tm_arcade_v2').includes('ARC_BAKI'));
await signOut(); user = B; await sync(); await signOut();
// A's stash carries legacy ids (from an old build) and is newer than the row.
const st = S.readStash(A);
st.snap.tm_arcade_v2 = JSON.stringify({ ARC_SONIC: 2 }); st.changedAt = clock;
localStorage.setItem(`tm_sync_stash_${A}`, JSON.stringify(st));
user = A; await sync();
check('a restored stash with legacy ids is migrated too', JSON.parse(localStorage.getItem('tm_arcade_v2')).ARC_BLUEBLUR === 2);

section('a pick a screen derives (Home favourites) does not move the change clock');
check('the clock fingerprint leaves out the derived keys',
  P.clockHash({ tm_user_stats: 'x', tm_home_favorites_v1: 'p' }) === P.clockHash({ tm_user_stats: 'x' })
  && P.clockHash({ tm_user_stats: 'x' }) !== P.clockHash({ tm_user_stats: 'y' }));
check('and they are synced keys', P.CLOCK_EXEMPT_KEYS.every((k) => S.SYNC_KEYS.includes(k)));
reset();
user = A; train(2, 'a'); await sync();
const clock0 = meta().changedAt;
localStorage.setItem('tm_home_favorites_v1', JSON.stringify({ weekKey: '2026-11-30', ids: ['cardio', 'practice', 'arcade'] }));
await sync();
check('a favourites-only change: changedAt stays', meta().changedAt === clock0, `${meta().changedAt} vs ${clock0}`);
check('and the pick still goes up with the snapshot', String(cloud.get(A)?.data?.tm_home_favorites_v1 || '').includes('cardio'));
check('and the row\'s clock is not moved by it', Date.parse(cloud.get(A).client_changed_at) === clock0);
train(1, 'a'); await sync();
check('real training still moves it', meta().changedAt > clock0);

// The reviewer's case: a stale tablet writes its pick on the first Home of a
// new week, before its first sync. It must take the account's newer row, not
// push its old progress over it.
reset();
const phoneA = makePhone(), tablet = makePhone();
onPhone(phoneA); user = A; train(2, 'a'); await sync();
onPhone(tablet); user = A; await sync();                 // last week: the tablet has the 2
check('the tablet starts level with the account', sessions() === 2);
tick(5 * 86_400_000);
onPhone(phoneA); train(5, 'a'); await sync();            // a week of training on the phone
tick(86_400_000);
onPhone(tablet);
localStorage.setItem('tm_home_favorites_v1', JSON.stringify({ weekKey: '2026-12-07', ids: ['quickMission', 'justTrain', 'combatConditioning'] }));
await sync();
check('the stale tablet adopts the account\'s row', sessions() === 7);
check('the phone\'s week is still in the cloud', cloudSessions(A) === 7);
check('the tablet\'s stale pick is dropped (the cloud held none), to be picked again', localStorage.getItem('tm_home_favorites_v1') === null);

// An app update: lastHash was a full fingerprint before the clock left the
// derived keys out. The same progress must not read as a change.
reset();
user = A; train(2, 'a'); await sync();
const m0 = meta();
localStorage.setItem('tm_sync_meta', JSON.stringify({ ...m0, lastHash: P.hashSnapshot(S.collectSnapshot()), hashKind: undefined }));
await sync();
check('an older meta with the same progress keeps its clock', meta().changedAt === m0.changedAt && meta().hashKind === 'progress');
check('and it now holds the clock fingerprint', meta().lastHash === P.clockHash(S.collectSnapshot()));

section('the screens reload once after an account switch');
reset();
await new Promise((res) => setTimeout(res, 500));   // reloads queued by earlier sections
reloads = 0;
user = A; train(1, 'a'); await sync(); await signOut();
user = B; await S.syncNow({ reason: 'auth' });
await new Promise((res) => setTimeout(res, 500));
check('one reload after the switch', reloads === 1, `reloads=${reloads}`);
await S.syncNow({ reason: 'auth' });
await new Promise((res) => setTimeout(res, 500));
check('no reload loop', reloads === 1);

console.log(`\nsync accounts: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
