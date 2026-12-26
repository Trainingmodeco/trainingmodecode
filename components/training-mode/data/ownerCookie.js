// The owner preview as a cookie (2026-12-21). The site gates /pad-work/ at Netlify's edge
// (netlify/edge-functions/pad-work-gate.mjs): it answers 404 unless the request carries `tm_owner_preview=1`. The flag
// itself lives in localStorage (data/concepts), which a server never sees, so the app mirrors it into this cookie:
// whenever the owner preview is turned on or off, and once on every app load (a phone that had the preview on before
// this cookie existed gets it on its next open; Safari's 7-day limit on script-set cookies is renewed the same way).
export const OWNER_COOKIE = 'tm_owner_preview';
const YEAR = 365 * 24 * 3600;

export function ownerCookieString(on, secure = false) {
  const tail = `; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
  return on ? `${OWNER_COOKIE}=1; Max-Age=${YEAR}${tail}` : `${OWNER_COOKIE}=; Max-Age=0${tail}`;
}

// No document (native, tests without one): nothing to do.
export function syncOwnerCookie(on, doc = typeof document === 'undefined' ? null : document) {
  try {
    if (!doc) return;
    const secure = typeof location !== 'undefined' && location.protocol === 'https:';
    doc.cookie = ownerCookieString(!!on, secure);
  } catch { /* cookies blocked */ }
}
