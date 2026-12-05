// Delete my account: the app's side of netlify/functions/delete-account.js.
//
// The server checks who is asking from the access token, so the app sends nothing but the token. It never
// holds a key that could delete anyone else. After a success the caller signs the athlete out and clears the
// phone's copies of the account (Pro cache, score board copies). Training history saved on the phone is
// not part of the account and stays until the athlete clears it.

import { getAccessToken } from './authClient';

// '' on the web (same site). The store apps run the site inside a WebView on another origin, so they set
// EXPO_PUBLIC_API_BASE=https://apptrainingmode.com at build time.
const API_BASE = String(process.env.EXPO_PUBLIC_API_BASE || '').replace(/\/+$/, '');
export const DELETE_ACCOUNT_URL = `${API_BASE}/.netlify/functions/delete-account`;

export const DELETE_MESSAGES = {
  signed_out: 'You are signed out. Sign in again, then delete the account.',
  active_subscription: 'Your subscription is still active. Cancel it in the billing portal first, so you are not charged again, then come back here.',
  network: 'We could not reach the server. Check your connection and try again.',
  failed: 'The account could not be deleted. Nothing was removed. Please try again, or email support.',
};

// Returns { ok: true } or { ok: false, code, message, detail }. Never throws. `detail` is what the server said
// ('not_configured', 'delete_failed', 'http_404' ...), shown small under the message so a failed delete can be
// told apart (a missing server key, a function that is not deployed, a database refusal) without a log.
export async function deleteMyAccount({ fetchImpl = globalThis.fetch, getToken = getAccessToken, url = DELETE_ACCOUNT_URL } = {}) {
  const fail = (code, detail = '') => ({ ok: false, code, message: DELETE_MESSAGES[code] || DELETE_MESSAGES.failed, detail });
  let token = null;
  try { token = await getToken(); } catch { token = null; }
  if (!token) return fail('signed_out');
  let res;
  try {
    res = await fetchImpl(url, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  } catch { return fail('network'); }
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  if (res.ok && body && body.ok) return { ok: true };
  if (res.status === 401) return fail('signed_out');
  if (res.status === 409 && body && body.code === 'active_subscription') return fail('active_subscription');
  const said = body && typeof body.code === 'string' ? body.code.slice(0, 40) : `http_${res.status}`;
  return fail('failed', said);
}
