// Pad Work is held (owner, 2026-12-21: "keep Pad Work off the public site until it ships"). Its page and every file
// under /pad-work/ (HTML, scripts, sprites, strips, clips, the pose models) answer 404 to everyone, Google's reviewers
// included, unless the request carries the owner preview cookie `tm_owner_preview=1`. The app sets that cookie on the
// owner's phone whenever the owner preview is on (components/training-mode/data/ownerCookie.js), so the Practice Mode
// frame still loads there. Local dev and the CI static servers have no Netlify edge, so there this file does nothing.
//
// SHIP DAY: delete this file (and its test in scripts/test-pad-work.mjs) in the update that flips PAD_WORK to true.
// docs/pad-work/README.md says the same.
//
// Netlify runs an edge function before its CDN cache (the config sets no `cache`), so every request to these paths is
// checked; the responses it lets through are marked private so no shared cache can keep a copy for someone else.

export const OWNER_COOKIE = 'tm_owner_preview';
// Every spelling of the folder that could reach it: any letter case, an encoded hyphen, a doubled leading slash.
export const PAD_WORK_PATTERN = '^/+[pP][aA][dD](?:-|%2[dD])[wW][oO][rR][kK](?:/.*)?$';

export function hasOwnerCookie(cookieHeader) {
  return String(cookieHeader || '').split(';').some((part) => {
    const i = part.indexOf('=');
    return i > 0 && part.slice(0, i).trim() === OWNER_COOKIE && part.slice(i + 1).trim() === '1';
  });
}

const NOINDEX = 'noindex, nofollow';

export function notFound() {
  return new Response('Not found', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': NOINDEX },
  });
}

// A response let through stays cacheable by the owner's own browser only.
export function privateCacheControl(value) {
  const v = String(value || '').trim();
  if (!v) return 'private, no-cache';
  const parts = v.split(',').map((s) => s.trim()).filter((s) => s && !/^(public|s-maxage=.*)$/i.test(s));
  if (!parts.some((s) => /^(private|no-store)$/i.test(s))) parts.unshift('private');
  return parts.join(', ');
}

export default async function padWorkGate(request, context) {
  if (!hasOwnerCookie(request.headers.get('cookie'))) return notFound();
  const res = await context.next();
  const out = new Response(res.body, res);
  out.headers.set('cache-control', privateCacheControl(res.headers.get('cache-control')));
  out.headers.set('x-robots-tag', NOINDEX);
  out.headers.append('vary', 'Cookie');
  return out;
}

// No `cache` key: the function runs on every request, before the CDN cache. `onError: 'fail'`: if the function
// itself breaks, the request fails instead of serving the files.
export const config = { pattern: PAD_WORK_PATTERN, onError: 'fail' };
