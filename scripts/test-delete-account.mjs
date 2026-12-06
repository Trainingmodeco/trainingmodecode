// Delete my account: the server function (netlify/functions/delete-account.js) and the app's call to it
// (data/accountDeletion.js), proved against a fake Supabase and a fake network. Nothing here touches a real
// account or database. Run with `npm run -s test:account`.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const fn = require('../netlify/functions/delete-account.js');
const { deleteMyAccount, DELETE_MESSAGES } = await import('../components/training-mode/data/accountDeletion.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name} ${extra}`); } };

const UID = '0b9c1f6e-3d2a-4c7b-9f10-aa11bb22cc33';
const OTHER = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
process.env.SUPABASE_URL = 'https://example.supabase.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';

// A fake Supabase: who the token belongs to, the entitlements row, and the admin delete. Records every call.
function fakeSupabase({ who = { status: 200, json: { id: UID } }, ent = { status: 200, json: [] }, del = { status: 200, json: {} } } = {}) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {} });
    const u = String(url);
    const r = u.includes('/auth/v1/user') ? who : u.includes('/rest/v1/entitlements') ? ent : u.includes('/auth/v1/admin/users/') ? del : { status: 404, json: {} };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.json, text: async () => JSON.stringify(r.json) };
  };
  return calls;
}
const post = (extra = {}) => ({ httpMethod: 'POST', headers: { authorization: 'Bearer user-token', origin: 'https://apptrainingmode.com', ...extra.headers }, body: extra.body || '' });
const code = (res) => { try { return JSON.parse(res.body).code; } catch { return undefined; } };
const deletes = (calls) => calls.filter((c) => c.method === 'DELETE');

// ── the server ──────────────────────────────────────────────────────────────
let calls = fakeSupabase();
let res = await fn.handler({ httpMethod: 'OPTIONS', headers: { origin: 'https://apptrainingmode.com' } });
check('a preflight from the app is answered with its origin', res.statusCode === 204 && res.headers['Access-Control-Allow-Origin'] === 'https://apptrainingmode.com');
res = await fn.handler({ httpMethod: 'OPTIONS', headers: { origin: 'https://evil.example' } });
check('a preflight from another site gets no CORS permission', res.statusCode === 204 && !res.headers['Access-Control-Allow-Origin']);
res = await fn.handler({ httpMethod: 'OPTIONS', headers: { origin: 'capacitor://localhost' } });
check('the iOS store app origin is allowed', res.headers['Access-Control-Allow-Origin'] === 'capacitor://localhost');
res = await fn.handler({ httpMethod: 'GET', headers: {} });
check('GET is refused', res.statusCode === 405);

const keep = { ...process.env };
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
res = await fn.handler(post());
check('missing server configuration is a 500 and deletes nothing', res.statusCode === 500 && code(res) === 'not_configured' && calls.length === 0);
process.env.SUPABASE_SERVICE_ROLE_KEY = keep.SUPABASE_SERVICE_ROLE_KEY;

calls = fakeSupabase();
res = await fn.handler({ httpMethod: 'POST', headers: { origin: 'https://apptrainingmode.com' }, body: '' });
check('no token is 401 and makes no call', res.statusCode === 401 && code(res) === 'signed_out' && calls.length === 0);

calls = fakeSupabase({ who: { status: 401, json: {} } });
res = await fn.handler(post());
check('a token Supabase rejects is 401 and deletes nothing', res.statusCode === 401 && deletes(calls).length === 0);

calls = fakeSupabase({ who: { status: 200, json: { id: "x'; drop table users;--" } } });
res = await fn.handler(post());
check('an id that is not a uuid is refused', res.statusCode === 401 && deletes(calls).length === 0);

for (const [name, row] of [
  ['an active monthly plan', { plan: 'monthly', is_pro: true, status: 'active', cancel_at_period_end: false }],
  ['an active annual plan', { plan: 'annual', is_pro: true, status: 'active' }],
  ['a past-due annual plan (Stripe is still retrying the card)', { plan: 'annual', is_pro: true, status: 'past_due', cancel_at_period_end: false }],
  ['a trial', { plan: 'monthly', is_pro: true, status: 'trialing' }],
]) {
  calls = fakeSupabase({ ent: { status: 200, json: [row] } });
  res = await fn.handler(post());
  check(`${name} must be cancelled first: 409 and nothing deleted`, res.statusCode === 409 && code(res) === 'active_subscription' && deletes(calls).length === 0);
}

for (const [name, rows] of [
  ['no entitlement row (a free athlete)', []],
  ['a free plan', [{ plan: 'free', is_pro: false, status: null }]],
  ['a Founder (lifetime) member', [{ plan: 'founder', is_pro: true, status: null }]],
  ['a monthly plan already set to end', [{ plan: 'monthly', is_pro: true, status: 'active', cancel_at_period_end: true }]],
  ['a cancelled subscription', [{ plan: 'annual', is_pro: false, status: 'canceled' }]],
]) {
  calls = fakeSupabase({ ent: { status: 200, json: rows } });
  res = await fn.handler(post());
  const d = deletes(calls);
  check(`${name} can delete: 200 and one admin delete`, res.statusCode === 200 && JSON.parse(res.body).ok === true && d.length === 1);
}

calls = fakeSupabase();
await fn.handler(post({ body: JSON.stringify({ id: OTHER, user_id: OTHER }) }));
const d1 = deletes(calls)[0];
check('the account deleted is the token holder, never an id sent in the body', d1 && d1.url.endsWith(`/auth/v1/admin/users/${UID}`) && !d1.url.includes(OTHER));
check('the admin delete uses the service key, the who-am-I call uses the athlete token', d1.headers.Authorization === 'Bearer service-key' && calls[0].headers.Authorization === 'Bearer user-token');

calls = fakeSupabase({ ent: { status: 500, json: {} } });
res = await fn.handler(post());
check('an entitlement lookup that fails stops before any delete (502)', res.statusCode === 502 && code(res) === 'lookup_failed' && deletes(calls).length === 0);

calls = fakeSupabase({ del: { status: 500, json: {} } });
res = await fn.handler(post());
check('a delete Supabase refuses is a 502 delete_failed', res.statusCode === 502 && code(res) === 'delete_failed');

globalThis.fetch = async () => { throw new Error('network down'); };
res = await fn.handler(post());
check('a network error on the server side is a 502, not a crash', res.statusCode === 502);

// ── the app's call ──────────────────────────────────────────────────────────
const answer = (status, json) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => json });
let sent = [];
const spy = (f) => async (url, init) => { sent.push({ url, init }); return f(url, init); };

sent = [];
let r = await deleteMyAccount({ getToken: async () => null, fetchImpl: spy(answer(200, { ok: true })) });
check('signed out: nothing is sent', !r.ok && r.code === 'signed_out' && sent.length === 0 && r.message === DELETE_MESSAGES.signed_out);

sent = [];
r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: spy(answer(200, { ok: true })), url: '/.netlify/functions/delete-account' });
check('a 200 is a success and sends only the token', r.ok === true && sent.length === 1 && sent[0].init.method === 'POST' && sent[0].init.headers.Authorization === 'Bearer tok' && sent[0].init.body === undefined);

r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: answer(409, { ok: false, code: 'active_subscription' }) });
check('a renewing subscription says to cancel billing first', !r.ok && r.code === 'active_subscription' && /billing portal/.test(r.message));

r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: answer(401, { ok: false }) });
check('a 401 reads as signed out', !r.ok && r.code === 'signed_out');

r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: async () => { throw new Error('offline'); } });
check('offline reads as a network problem', !r.ok && r.code === 'network');

r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: answer(502, { ok: false, code: 'delete_failed' }) });
check('a server failure says nothing was removed', !r.ok && r.code === 'failed' && /Nothing was removed/.test(r.message));

r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: answer(502, { ok: false, code: 'delete_failed' }) });
check('the failure carries what the server said, for the small line under the message', !r.ok && r.detail === 'delete_failed');
r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: answer(500, { ok: false, code: 'not_configured' }) });
check('a server that is not configured says so', !r.ok && r.detail === 'not_configured');
r = await deleteMyAccount({ getToken: async () => 'tok', fetchImpl: async () => ({ ok: false, status: 404, json: async () => { throw new Error('html'); } }) });
check('a function that is not deployed (an HTML 404) reads as http_404', !r.ok && r.detail === 'http_404');

r = await deleteMyAccount({ getToken: async () => { throw new Error('boom'); }, fetchImpl: answer(200, { ok: true }) });
check('a token lookup that throws is treated as signed out', !r.ok && r.code === 'signed_out');

// ── what the athlete is told (2026-12-06: deleting erases this phone's copy too) ──
const fsm = await import('node:fs');
const src = (f) => fsm.readFileSync(new URL(f, import.meta.url), 'utf8');
const sheetSrc = src('../components/training-mode/DeleteAccountSheet.jsx');
const libSrc = src('../components/training-mode/data/accountDeletion.js');
check('the confirm sheet says the history on this phone is erased too', /training history on this phone is erased too/.test(sheetSrc));
check('the done sheet says the phone is reset', /erased from this phone too/.test(sheetSrc) && /starts fresh/.test(sheetSrc));
check('nothing still says the phone keeps it', !/stays here|until you clear it/i.test(sheetSrc + libSrc));

console.log(`\naccount deletion: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
