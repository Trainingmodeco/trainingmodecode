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
// Events reach listeners (userStats drops its cache on 'storage'); `events`
// records every type dispatched.
const listenersOf = new Map();
const events = [];
globalThis.window = {
  addEventListener(t, fn) { if (!listenersOf.has(t)) listenersOf.set(t, new Set()); listenersOf.get(t).add(fn); },
  removeEventListener(t, fn) { listenersOf.get(t)?.delete(fn); },
  dispatchEvent(e) { events.push(e.type); for (const fn of listenersOf.get(e.type) || []) fn(e); return true; },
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
  if (net === 'slowfail') { await new Promise((r) => setTimeout(r, 600)); throw new Error('network dropped'); }   // in flight, then fails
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
const U = await import('../components/training-mode/data/userStats.js');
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
check('guest progress, but the user has its own stash here: stash the guest copy, restore its own',
  P.planAccount({ ownerId: undefined, userId: A, stash: { hasProgress: true, hash: 'S' }, localHash: 'G' }) === 'stash_guest_and_restore_stash');
check('guest progress that IS the user\'s stash: just tag it',
  P.planAccount({ ownerId: undefined, userId: A, stash: { hasProgress: true, hash: 'S' }, localHash: 'S' }) === 'tag');
check('guest progress, the user\'s stash has no training: tag',
  P.planAccount({ ownerId: undefined, userId: A, stash: { hasProgress: false, hash: 'S' }, localHash: 'G' }) === 'tag');

section('planner: phone against the account\'s row');
const L = (changedAt, hasProgress = true, hash = 'L') => ({ hash, changedAt, hasProgress });
check('no row: push', P.planCloud({ local: L(10), cloud: null }) === 'push');
check('same content: noop', P.planCloud({ local: L(10), cloud: L(99999, true, 'L') }) === 'noop');
check('row newer by more than the margin: adopt', P.planCloud({ local: L(10_000), cloud: L(12_001, true, 'C') }) === 'adopt_cloud');
check('row newer within the margin: push (clock skew)', P.planCloud({ local: L(10_000), cloud: L(11_999, true, 'C') }) === 'push');
check('phone newer: push', P.planCloud({ local: L(20_000), cloud: L(10_000, true, 'C') }) === 'push');
check('fresh phone, row with training: adopt even when the phone clock is newer', P.planCloud({ local: L(20_000, false), cloud: L(10_000, true, 'C') }) === 'adopt_cloud');
check('both without training, phone newer: push', P.planCloud({ local: L(20_000, false), cloud: L(10_000, false, 'C') }) === 'push');
check('already uploaded this copy, row changed elsewhere (older clock): noop', P.planCloud({ local: L(20_000), cloud: L(10_000, true, 'C'), lastPushedHash: 'L' }) === 'noop');
check('a new copy since the last upload: push', P.planCloud({ local: L(20_000), cloud: L(10_000, true, 'C'), lastPushedHash: 'old' }) === 'push');
const R = (changedAt, sessions, hash) => ({ hash, changedAt, hasProgress: sessions > 0, sessions, xp: sessions * 100 });
check('first look: a newer phone with less training adopts the row', P.planCloud({ local: R(90_000, 1, 'L'), cloud: R(10_000, 82, 'C'), needsPull: true }) === 'adopt_cloud');
check('first look: a phone with more training pushes', P.planCloud({ local: R(9_000, 85, 'L'), cloud: R(10_000, 83, 'C'), needsPull: true }) === 'push');
check('first look: the same training, the row wins', P.planCloud({ local: R(90_000, 5, 'L'), cloud: R(10_000, 5, 'C'), needsPull: true }) === 'adopt_cloud');
check('first look, the row has no training: clocks as usual', P.planCloud({ local: R(90_000, 1, 'L'), cloud: R(10_000, 0, 'C'), needsPull: true }) === 'push');
check('first look ignores an earlier upload', P.planCloud({ local: R(90_000, 1, 'L'), cloud: R(10_000, 82, 'C'), needsPull: true, lastPushedHash: 'L' }) === 'adopt_cloud');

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
  // Same owner never stashes. Guest progress is stashed only when the user
  // has its own copy with training here, and then that copy comes back.
  const guestWithOwn = !ownerId && stash && stash.hasProgress && stash.hash !== local.hash;
  if (!other && !guestWithOwn && r.action.startsWith('stash_')) bad.push(['own progress stashed', ownerId, stash, cl, local, r]);
  if (guestWithOwn && r.account !== 'stash_guest_and_restore_stash') bad.push(['guest not stashed', stash, local, r]);
  // An account with no row is always pushed to (once online).
  if (cl === null && r.cloud !== 'push') bad.push(['no row not pushed', r]);
  if (cl === undefined && !['offline', 'stash_and_reset', 'stash_and_restore_stash', 'stash_guest_and_restore_stash'].includes(r.action)) bad.push(['offline action', r]);
  // A first look never pushes over a row with more (or the same) training.
  if (cl && cl.hasProgress && r.cloud === 'push' && r.account !== 'none') bad.push(['pushed over a row on a first look', r]);
}
check(`all ${combos} combinations keep the rules`, bad.length === 0, JSON.stringify(bad.slice(0, 2)));
check('switch back, own stash with more training than the row: restore the stash (then push)',
  P.planSync({ ownerId: B, userId: A, local: L(1), stash: R(50_000, 85, 'S'), cloud: R(40_000, 83, 'C') }).action === 'stash_and_restore_stash');
check('switch back, own stash newer but with less training than the row: adopt the row',
  P.planSync({ ownerId: B, userId: A, local: L(1), stash: R(50_000, 3, 'S'), cloud: R(40_000, 83, 'C') }).action === 'stash_and_adopt_cloud');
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

section('delete account erases this phone\'s copy too (2026-12-06)');
reset();
user = A; train(6, 'a'); await sync();
S.resetLocalProgressAfterDelete(A);
check('the phone\'s training is erased', sessions() === 0 && localStorage.getItem('tm_user_stats') === null);
check('it is no longer tagged to the deleted account', meta().ownerId === undefined && meta().deletedOwner === A);
const uploadsBeforeLate = posts.length;
await sync();                 // a sync that starts before sign-out lands
check('a late sync does not tag it to the deleted account again', meta().ownerId === undefined);
check('nor upload, nor bring anything back', posts.length === uploadsBeforeLate && sessions() === 0);
user = null;
user = C;
cloud.delete(A);
await sync();
check('the next sign-in starts clean: nothing of the deleted account is adopted', meta().ownerId === C && sessions() === 0 && cloudSessions(C) <= 0);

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
st.snap.tm_user_stats = JSON.stringify({ xp: 200, sessions: [{ id: 'a0' }, { id: 'a1' }] });   // and more training than the row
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

// ── 3. the review of 2026-12-05 ─────────────────────────────────────────────
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

section('delete account, then an account with history signs back in');
reset();
user = A; onboard('Owner'); train(82, 'a'); await sync(); await signOut();
user = B; await sync(); train(1, 'b'); await sync();
const aUploads = uploadsOf(A).length;
S.resetLocalProgressAfterDelete(B); cloud.delete(B);   // B deletes the account
user = null; tick();
check('A\'s stash survives the delete', S.readStash(A) && JSON.parse(S.readStash(A).snap.tm_user_stats).sessions.length === 82);
check('B\'s own stash and copy are gone', !S.readStash(B) && sessions() === 0);
user = A; await sync();
check('A gets its own 82 sessions back, not the deleted account\'s 1', sessions() === 82, `sessions=${sessions()}`);
check('A\'s cloud row is untouched (82) and nothing is pushed over it', cloudSessions(A) === 82 && uploadsOf(A).length === aUploads, `cloud=${cloudSessions(A)} uploads=${uploadsOf(A).length - aUploads}`);
check('nothing of B was uploaded to A', uploadsOf(A).every((p) => !String(p.data.tm_user_stats || '').includes('"b0"')));
check('no guest stash is made from the clean phone', !S.readStash('guest'));
check('A is onboarded already (its flags came back)', localStorage.getItem('trainingModeOnboardingComplete') === 'true');
train(1, 'a'); await sync();
check('and A carries on from 82', cloudSessions(A) === 83);

section('delete account: a clean phone that wrote a few defaults, then A signs back in');
reset();
user = A; train(5, 'a'); await sync(); await signOut();
user = D; await sync(); train(1, 'd'); await sync();
S.resetLocalProgressAfterDelete(D); cloud.delete(D);
user = null; tick();
localStorage.setItem('tm_audio_settings', JSON.stringify({ volume: 1 }));   // the clean first run writes a default
const aUp2 = uploadsOf(A).length;
user = A; await sync();
check('A\'s own 5 come back', sessions() === 5 && cloudSessions(A) === 5 && uploadsOf(A).length === aUp2);
check('the defaults alone make no guest stash', !S.readStash('guest'));

section('delete account: A has no stash here, only its cloud row');
reset();
user = A; train(7, 'a'); await sync(); await signOut();
onPhone(makePhone());
user = E; train(2, 'e'); await sync();
S.resetLocalProgressAfterDelete(E); cloud.delete(E);
user = null; tick();
const aUp3 = uploadsOf(A).length;
user = A; await sync();
check('the clean phone adopts A\'s row, never pushes over it', sessions() === 7 && cloudSessions(A) === 7 && uploadsOf(A).length === aUp3);
check('no empty stash is kept for A', !S.readStash(A) && !S.readStash('guest'));

section('delete account keeps a guest stash from before');
reset();
train(3, 'g'); user = A;                         // trained signed out, then A signs in
S.writeStash(A, { tm_user_stats: JSON.stringify({ xp: 400, sessions: [{ id: 'a0' }, { id: 'a1' }, { id: 'a2' }, { id: 'a3' }] }) }, clock - 1000);
await sync();                                    // the guest 3 go to the guest stash, A's 4 come back
check('setup: a guest stash with 3 sessions', JSON.parse(S.readStash('guest').snap.tm_user_stats).sessions.length === 3);
S.resetLocalProgressAfterDelete(A);
check('the guest stash survives the delete', JSON.parse(S.readStash('guest').snap.tm_user_stats).sessions.length === 3);
check('the deleted account\'s stash does not', !S.readStash(A));

section('a fresh phone with one guest session, then an account with history');
reset();
user = A; train(82, 'a'); await sync(); await signOut();
onPhone(makePhone());
train(1, 'g');
user = A; await sync();
check('the row\'s 82 come back, not the guest session pushed over them', sessions() === 82 && cloudSessions(A) === 82, `phone=${sessions()} cloud=${cloudSessions(A)}`);
check('the guest session is kept in a stash on the phone', JSON.parse(S.readStash(A).snap.tm_user_stats).sessions.length === 1);

section('a first look with more training on the phone keeps the row it replaces');
reset();
user = A; train(3, 'a'); await sync(); await signOut();
onPhone(makePhone());
train(5, 'g');
user = A; await sync();
check('the phone\'s 5 go up', cloudSessions(A) === 5);
check('the row\'s 3 are kept on the phone', JSON.parse(S.readStash(A).snap.tm_user_stats).sessions.length === 3);

section('switch with the network down, train, then the network comes back');
reset();
user = A; train(3, 'a'); await sync(); await signOut();
cloud.set(B, { data: { tm_user_stats: JSON.stringify({ xp: 5000, sessions: Array.from({ length: 50 }, (_, i) => ({ id: `b${i}` })) }) }, client_changed_at: new Date(clock - 86_400_000).toISOString() });
user = B; net = 'down';
await sync();
check('offline switch: a clean phone, the pull still owed', sessions() === 0 && meta().needsPull === B);
train(2, 'n');
await sync();
check('still offline: nothing uploaded', uploadsOf(B).length === 0);
net = 'ok';
await sync();
check('back online: B\'s 50 sessions are restored, not overwritten', sessions() === 50 && cloudSessions(B) === 50, `phone=${sessions()} cloud=${cloudSessions(B)}`);
check('the 2 trained offline are kept on the phone', JSON.parse(S.readStash(B).snap.tm_user_stats).sessions.length === 2);
check('the pull is no longer owed', meta().needsPull === undefined);
train(1, 'b'); await sync();
check('then B trains and backs up as usual', cloudSessions(B) === 51);

section('two phones, each with a key the other lacks: no tug of war');
reset();
const tw1 = makePhone(), tw2 = makePhone();
onPhone(tw1); user = A; train(2, 'a'); await sync();
onPhone(tw2); await sync();
onPhone(tw1); localStorage.setItem('tm_weight_log', JSON.stringify([{ kg: 80 }])); tick(); await sync();
onPhone(tw2); localStorage.setItem('tm_custom_combos', JSON.stringify([{ name: 'mine' }])); tick(); await sync();
const postsAt = posts.length;
const rows = [];
for (let i = 0; i < 12; i++) {
  onPhone(tw1); await sync(); rows.push(P.hashSnapshot(cloud.get(A).data));
  onPhone(tw2); await sync(); rows.push(P.hashSnapshot(cloud.get(A).data));
}
const idleUploads = posts.length - postsAt;
check('24 idle syncs upload at most twice', idleUploads <= 2, `uploads=${idleUploads}`);
check('the row settles (the last 10 reads the same)', new Set(rows.slice(-10)).size === 1);
check('and it holds both phones\' keys', !!cloud.get(A).data.tm_weight_log && !!cloud.get(A).data.tm_custom_combos);

section('progress kept only on the phone follows the account too');
reset();
user = A; train(4, 'a');
const localKeys = {
  tm_run_log_v1: JSON.stringify([{ id: 'run-a', route: [[51.5, -0.1]] }]),
  tm_run_ghosts_v1: JSON.stringify({ g: 1 }), tm_run_week_goal_v1: '20000',
  tm_current_program: 'ppl', tm_last_session_v1: JSON.stringify({ title: 'A day' }),
  tm_bout_arm_v1: JSON.stringify({ date: '2026-12-01' }),
  trainingModePausedSession: JSON.stringify({ xp: 300 }),
};
for (const [k, v] of Object.entries(localKeys)) localStorage.setItem(k, v);
localStorage.setItem('tm_concepts_v1', JSON.stringify({ shoto: { started: true } }));
await sync();
check('concept progress is backed up now', String(cloud.get(A).data.tm_concepts_v1 || '').includes('started'));
check('the run log is not uploaded', !cloud.get(A).data.tm_run_log_v1);
check('every account-local key is listed', Object.keys(localKeys).every((k) => S.ACCOUNT_LOCAL_KEYS.includes(k)));
await signOut();
user = B; await sync();
check('B sees none of A\'s runs, program, Continue, bout arm or paused workout', Object.keys(localKeys).every((k) => localStorage.getItem(k) === null));
check('B sees none of A\'s concept progress', localStorage.getItem('tm_concepts_v1') === null);
localStorage.setItem('tm_run_log_v1', JSON.stringify([{ id: 'run-b' }]));
train(1, 'b'); await sync(); await signOut();
user = A; await sync();
check('back on A: all of them come back', Object.entries(localKeys).every(([k, v]) => localStorage.getItem(k) === v));
check('back on A: concept progress comes back', String(localStorage.getItem('tm_concepts_v1')).includes('started'));
check('B\'s run stays in B\'s stash', String(S.readStash(B).local?.tm_run_log_v1 || '').includes('run-b'));

section('delete account erases the phone when the server says so, not on DONE');
const fs = await import('node:fs');
const sheet = fs.readFileSync(new URL('../components/training-mode/DeleteAccountSheet.jsx', import.meta.url), 'utf8');
const card = fs.readFileSync(new URL('../components/training-mode/AccountCard.jsx', import.meta.url), 'utf8');
const okAt = sheet.indexOf('if (r.ok)');
check('the sheet calls onDeleted as soon as the delete succeeds, before the done sheet', okAt > 0 && sheet.indexOf('onDeleted', okAt) > okAt && sheet.indexOf('onDeleted', okAt) < sheet.indexOf('setDone(true)', okAt));
check('the card erases in onDeleted, not in onFinished', /onDeleted=\{\(\) => \{ resetLocalProgressAfterDelete\(p\.id\)/.test(card) && !/onFinished=\{[^\n]*resetLocalProgressAfterDelete/.test(card));
check('DONE signs out, then reloads to the clean first run', /onFinished=\{[^\n]*signOut\(\)[^\n]*reloadAfterAccountReset/.test(card));
check('plain sign-out erases nothing', !/handleSignOut[\s\S]{0,400}resetLocalProgressAfterDelete/.test(card));
check('the confirm text says this phone is erased too', /training history on this phone is erased too/.test(sheet));
check('the done text says the phone is reset', /erased from this phone too/.test(sheet) && /starts fresh/.test(sheet));
check('no "stays here until you clear it" left', !/until you clear it/.test(sheet));
reset();
user = A; train(6, 'a'); await sync();
for (const [k, v] of Object.entries({ tm_run_log_v1: '[{"id":"r"}]', trainingModePausedSession: '{"xp":1}', tm_current_program: 'ppl' })) localStorage.setItem(k, v);
localStorage.setItem('tm_sync_backup', JSON.stringify({ at: clock, snap: { tm_user_stats: '{"xp":9}' } }));
localStorage.setItem('tm_device_only_probe', 'kept');     // a key the sync does not own
const dev = meta().deviceId;
S.resetLocalProgressAfterDelete(A);          // the server said ok; the app is then killed before DONE
check('every synced key is erased', S.SYNC_KEYS.every((k) => localStorage.getItem(k) === null));
check('every account-local key is erased', S.ACCOUNT_LOCAL_KEYS.every((k) => localStorage.getItem(k) === null));
check('the restore backup is erased (nothing to restore from)', localStorage.getItem('tm_sync_backup') === null && S.restoreLocalBackup() === false);
check('keys the sync does not own, and the device id, stay', localStorage.getItem('tm_device_only_probe') === 'kept' && (!dev || meta().deviceId === dev));
check('the clocks and the owner are forgotten', meta().ownerId === undefined && !meta().lastPushedHash && meta().changedAt === 0 && !meta().needsPull);
user = C;                                    // the same person, a new user id
await sync();
check('the next sign-in starts clean and uploads none of it', sessions() === 0 && meta().ownerId === C && cloudSessions(C) <= 0);

section('a sync running across the delete cannot undo it');
reset();
user = A; train(4, 'a'); await sync();
train(1, 'a');                               // a change the next sync would push
net = 'slow';
const flying = S.syncNow({ reason: 'test' });
await wait(50);                              // it is waiting on the network now
const upAt = posts.length;
S.resetLocalProgressAfterDelete(A);
await flying;
check('no upload after the delete', posts.length === upAt);
check('nothing written back, not re-tagged', sessions() === 0 && meta().ownerId === undefined && meta().deletedOwner === A);
net = 'ok';
cloud.set(A, { data: { tm_user_stats: JSON.stringify({ xp: 900, sessions: Array.from({ length: 9 }, (_, i) => ({ id: `a${i}` })) }) }, client_changed_at: new Date(clock + 86_400_000).toISOString() });
net = 'slow';
const flying2 = S.syncNow({ reason: 'test' });
await flying2;
check('a sync that starts after it (still signed in) does nothing either', sessions() === 0 && meta().ownerId === undefined);
net = 'ok';

section('a sync that FAILS across the delete does not reload under the sheet');
reset(); await wait(500);
user = A; train(3, 'a'); await sync();
train(1, 'a'); reloads = 0;
net = 'slowfail';
const failing = S.syncNow({ reason: 'test' });
await wait(50);                              // waiting on the network
S.resetLocalProgressAfterDelete(A);
await failing;
await wait(600);
check('no reload while still signed in to the deleted account', reloads === 0 && meta().pendingReload === 'deleted', `reloads=${reloads} pending=${meta().pendingReload}`);
net = 'ok'; user = null; S.reloadAfterAccountReset(); await wait(500);
check('DONE still reloads once', reloads === 1 && !meta().pendingReload);

section('delete also erases the last-activity caches; sign-out keeps them');
reset();
user = A; train(2, 'a'); await sync();
for (const k of S.WIPE_ON_DELETE_KEYS) localStorage.setItem(k, '{"x":1}');
localStorage.setItem('tm_plan_day_2026-12-01', '{"p":1}'); localStorage.setItem('tm_plan_day_2026-12-02', '{"p":2}');
localStorage.setItem('tm_device_only_probe', 'kept');
await signOut();
check('plain sign-out keeps every one of them', S.WIPE_ON_DELETE_KEYS.every((k) => localStorage.getItem(k) !== null) && localStorage.getItem('tm_plan_day_2026-12-01') !== null);
user = A; await sync();
S.resetLocalProgressAfterDelete(A);
check('delete erases every one of them', S.WIPE_ON_DELETE_KEYS.every((k) => localStorage.getItem(k) === null));
check('and the plan days', localStorage.getItem('tm_plan_day_2026-12-01') === null && localStorage.getItem('tm_plan_day_2026-12-02') === null);
check('a key the sync does not own still stays', localStorage.getItem('tm_device_only_probe') === 'kept');
{ // a renamed key must not rot in the list: each wiped key is still named in the app's code
  const { execFileSync } = await import('node:child_process');
  const missing = S.WIPE_ON_DELETE_KEYS.filter((k) => { try { execFileSync('grep', ['-rqF', `'${k}'`, 'components/training-mode', '--include=*.js', '--include=*.jsx'], { cwd: new URL('..', import.meta.url).pathname }); return false; } catch { return true; } });
  check('every key in the delete list is still used by the app', missing.length === 0, missing.join(', '));
}

section('delete when another account\'s copy is live and storage is full: that copy is kept');
reset();
const full = makePhone(); onPhone(full);
user = B; train(8, 'b'); await sync();       // B's progress is live on the phone and tagged to B
const usedFull = [...full.ls.map].reduce((n, [k, v]) => n + k.length + v.length, 0);
full.ls.quota = usedFull + 150;              // no room for a stash
S.resetLocalProgressAfterDelete(A);          // a different account was deleted
check('B\'s only copy is not erased', sessions() === 8 && meta().ownerId === B);
check('the deleted account is still marked gone', meta().deletedOwner === A);
full.ls.quota = Infinity;

section('plain sign-out erases nothing (unchanged)');
reset();
user = A; train(3, 'a');
localStorage.setItem('tm_run_log_v1', '[{"id":"r"}]');
await sync();
await signOut();
check('the progress stays on the phone, tagged to A', sessions() === 3 && meta().ownerId === A && localStorage.getItem('tm_run_log_v1') === '[{"id":"r"}]');
check('no deleted marker, no reload owed', meta().deletedOwner === undefined && !meta().pendingReload);
user = A; await sync();
check('A signs back in to the same progress', sessions() === 3 && cloudSessions(A) === 3);

section('after DONE the app reloads to the clean first run, once');
reset(); await wait(500);
user = A; train(2, 'a'); await sync();
reloads = 0; events.length = 0;
S.resetLocalProgressAfterDelete(A);
check('the erase announces itself, so caches drop the old copy', events.includes('storage') && U.loadStats().sessions.length === 0);
check('a reload is owed', meta().pendingReload === 'deleted');
await S.syncNow({ reason: 'storage' });      // the erase's storage event kicks a sync, still signed in
await wait(500);
check('no reload under the "Account deleted" sheet', reloads === 0 && meta().pendingReload === 'deleted');
user = null;
S.reloadAfterAccountReset();
await wait(500);
check('one reload after sign-out', reloads === 1 && !meta().pendingReload);
S.reloadAfterAccountReset();
await wait(500);
check('never a second', reloads === 1);

section('caches drop the old account at the swap, and a skipped reload is still owed');
reset();
await wait(500);
user = A; train(3, 'a'); await sync();
check('userStats has A cached', U.loadStats().sessions.length === 3);
await signOut();
reloads = 0; events.length = 0;
user = B; await S.syncNow({ reason: 'unload' });   // page hidden during the sign-in
check('the swap announces itself at once', events.includes('storage'));
check('userStats no longer returns A\'s sessions', U.loadStats().sessions.length === 0);
await wait(500);
check('no reload while the page is going away', reloads === 0);
check('the reload is recorded as owed', meta().pendingReload === B);
await S.syncNow({ reason: 'visible' });
await wait(500);
check('it happens on the next sync', reloads === 1 && meta().pendingReload === undefined);
await S.syncNow({ reason: 'visible' });
await wait(500);
check('once only', reloads === 1);
// sessionStorage unavailable: the reload must not depend on it.
reset(); await wait(500);
user = A; train(1, 'a'); await sync(); await signOut();
const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
globalThis.sessionStorage = broken; globalThis.window.sessionStorage = broken;
reloads = 0;
user = B; await S.syncNow({ reason: 'auth' });
await wait(500);
check('with sessionStorage blocked the switch still reloads once', reloads === 1 && meta().pendingReload === undefined);

console.log(`\nsync accounts: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
