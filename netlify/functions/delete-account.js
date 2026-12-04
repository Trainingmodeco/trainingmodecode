// Delete the signed-in athlete's account (Apple App Store guideline 5.1.1(v) and
// Google Play's account-deletion policy both ask for this inside the app).
//
// Runs as a Netlify Function so it can use the Supabase service_role key, which
// the app must never hold. Zero npm deps, plain REST calls like the Stripe webhook.
//
// How it works
//   1. The app sends POST with the athlete's own access token (Authorization: Bearer <jwt>).
//   2. We ask Supabase who that token belongs to. The id comes from Supabase, never from the request body,
//      so nobody can delete someone else's account.
//   3. A paying monthly or annual subscriber whose plan still renews is refused (409 active_subscription):
//      deleting the account would not stop Stripe from charging the card. They cancel in the billing portal first.
//      A Founder (lifetime) member can delete: the app warns them that the access ends with the account.
//   4. We delete the auth user. Every table that holds athlete data (progress_snapshots, entitlements, ghost_haunts,
//      ghost_pool, board_players and the board rows under it) references auth.users with ON DELETE CASCADE,
//      so the cloud backup, the Pro record, shared ghosts and score board entries go with it.
//
// Required Netlify environment variables (the same two the Stripe webhook already uses):
//   SUPABASE_URL                — https://adtxjmqshckhmyziehpv.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY   — Supabase service_role key (SECRET: dashboard only)
// Optional: ALLOWED_ORIGINS — comma-separated extra origins that may call this (the store apps' WebViews).

const DEFAULT_ORIGINS = [
  'https://apptrainingmode.com',
  'https://www.apptrainingmode.com',
  'capacitor://localhost', // iOS WebView wrapper
  'https://localhost', // Android WebView wrapper
  'http://localhost:8081', // local dev
];

function allowedOrigins() {
  const extra = String(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return [...DEFAULT_ORIGINS, ...extra];
}

function corsHeaders(origin) {
  const h = { Vary: 'Origin' };
  if (origin && allowedOrigins().includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Headers'] = 'authorization, content-type';
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Max-Age'] = '600';
  }
  return h;
}

function reply(statusCode, body, origin) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(origin) },
    body: JSON.stringify(body),
  };
}

// A subscription that will charge the card again. Founder (lifetime) and cancelled plans do not.
function renewsAndCharges(row) {
  if (!row || !row.is_pro) return false;
  if (row.plan !== 'monthly' && row.plan !== 'annual') return false;
  if (row.cancel_at_period_end) return false;
  const status = String(row.status || 'active');
  return status === 'active' || status === 'trialing' || status === 'past_due';
}

exports.renewsAndCharges = renewsAndCharges;

exports.handler = async (event) => {
  const headers = event.headers || {};
  const origin = headers.origin || headers.Origin || '';
  const method = String(event.httpMethod || '').toUpperCase();
  if (method === 'OPTIONS') return { statusCode: 204, headers: corsHeaders(origin), body: '' };
  if (method !== 'POST') return reply(405, { ok: false, code: 'method_not_allowed' }, origin);

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return reply(500, { ok: false, code: 'not_configured' }, origin);

  const auth = headers.authorization || headers.Authorization || '';
  const m = /^Bearer\s+(.+)$/i.exec(auth);
  if (!m) return reply(401, { ok: false, code: 'signed_out' }, origin);
  const token = m[1].trim();

  try {
    // 1. Who is this? Supabase answers from the token itself.
    const whoRes = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } });
    if (!whoRes.ok) return reply(401, { ok: false, code: 'signed_out' }, origin);
    const who = await whoRes.json();
    const id = who && typeof who.id === 'string' ? who.id : '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) return reply(401, { ok: false, code: 'signed_out' }, origin);

    // 2. A renewing subscription must be cancelled first, or Stripe keeps charging a deleted account.
    const entRes = await fetch(
      `${url}/rest/v1/entitlements?select=plan,is_pro,status,cancel_at_period_end&user_id=eq.${encodeURIComponent(id)}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!entRes.ok) return reply(502, { ok: false, code: 'lookup_failed' }, origin);
    const rows = await entRes.json();
    if (renewsAndCharges(Array.isArray(rows) ? rows[0] : null)) {
      return reply(409, { ok: false, code: 'active_subscription' }, origin);
    }

    // 3. Delete the auth user; the database cascades the rest.
    const delRes = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!delRes.ok) {
      console.error(`delete-account: admin delete failed ${delRes.status}`);
      return reply(502, { ok: false, code: 'delete_failed' }, origin);
    }
    console.log(`delete-account: deleted ${id}`);
    return reply(200, { ok: true }, origin);
  } catch (err) {
    console.error('delete-account:', err && err.message);
    return reply(502, { ok: false, code: 'delete_failed' }, origin);
  }
};
