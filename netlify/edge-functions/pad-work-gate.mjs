// Pad Work is held (owner, 2026-12-21: "keep Pad Work off the public site until it ships"). Its page and every file
// under /pad-work/ (HTML, scripts, sprites, strips, clips, the pose models) answer 404 to everyone, Google's reviewers
// included, unless the request carries the owner preview cookie `tm_owner_preview=1`. The app sets that cookie on the
// owner's phone whenever the owner preview is on (components/training-mode/data/ownerCookie.js), so the Practice Mode
// frame still loads there. Local dev and the CI static servers have no Netlify edge, so there this file does nothing.
//
// TESTERS (owner, 2026-12-26: "build the secret tester link on the preview site"). On a pull request's deploy preview
// ONLY (never on the live site, whose host name does not match), a link that carries the tester key opens a small
// page at /pad-work/testers with Pad Work and Night Shift in a frame, exactly as the app shows them: no account, no XP,
// none of the app's other held features. The key itself is not in this repository (it is public): only its SHA-256 is,
// and a 128-bit random key cannot be worked back from that. The link is /pad-work/testers?key=<key>; the gate swaps the
// key for a cookie scoped to /pad-work, and the page takes the key out of the address bar. To end testing,
// change TESTER_KEY_SHA256 to '' (every tester link stops working at the next deploy).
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

export const TESTER_COOKIE = 'tm_tester';
export const TESTER_KEY_SHA256 = '557e0d821982381d0755e2dc8199ebd22d4311ae87655b21d7868418ef4a1192';
export const TESTER_PATH = '/pad-work/testers';
const PREVIEW_HOST = /^deploy-preview-\d+--lovely-hummingbird-5282da\.netlify\.app$/;
export const isPreviewHost = (host) => PREVIEW_HOST.test(String(host || ''));
export function cookieValue(cookieHeader, name) {
  for (const part of String(cookieHeader || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}
export async function isTesterKey(key) {
  if (!/^[0-9a-f]{64}$/.test(TESTER_KEY_SHA256) || !/^[A-Za-z0-9_-]{20,64}$/.test(String(key || ''))) return false;
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('') === TESTER_KEY_SHA256;
}

const NOINDEX = 'noindex, nofollow';
const PRIVATE = { 'cache-control': 'private, no-store', 'x-robots-tag': NOINDEX, 'referrer-policy': 'no-referrer' };

// The testers' page: the two games in a frame of the same origin, opened with the addresses the app itself uses
// (data/padworkResult.js padWorkSrc, data/nightShiftResult.js nightSrc), so testers see the app's cut of each.
export function testerPage() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>Training Mode tester build</title><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;background:#0b0614;color:#f3ecff;font:16px/1.4 system-ui,sans-serif}
main{max-width:520px;margin:0 auto;padding:20px 16px 40px}h1{font-size:22px;margin:0 0 4px}p{margin:6px 0;color:#c9bbe6;font-size:14px}
h2{font-size:13px;letter-spacing:.08em;color:#9d8bc4;margin:20px 0 8px}.row{display:flex;gap:8px;flex-wrap:wrap}
button{flex:1 1 0;min-height:48px;padding:10px 12px;border-radius:10px;border:1px solid #5a3d8f;background:#1a0f2e;color:#f3ecff;font:700 15px system-ui,sans-serif}
button[aria-pressed=true]{background:#7a3cff;border-color:#b79bff}.play button{flex:1 1 100%;min-height:60px;font-size:18px;background:#2a1650;border-color:#9d6bff}
#stage{position:fixed;inset:0;display:none;flex-direction:column;background:#0b0614}#stage.on{display:flex}
#bar{display:flex;align-items:center;gap:10px;padding:6px 10px;padding-top:max(6px,env(safe-area-inset-top))}#bar button{flex:0 0 auto;min-height:36px;padding:4px 12px;font-size:13px}
#bar b{font-size:13px;color:#c9bbe6}iframe{flex:1;width:100%;border:0}</style></head><body>
<main><h1>Training Mode · tester build</h1><p id="warn" hidden style="padding:10px 12px;border:1px solid #ff6b6b;border-radius:10px;color:#ffd0d0">This browser is not keeping this page's cookie, so the games cannot load here. Open the link in Chrome or Safari itself (not inside another app), with cookies allowed.</p><p>Two motion games, played with your phone's camera or by touch. No account is needed.</p>
<p>The camera picture stays on your phone: it is read on the device to count your movement, and it is never recorded or sent anywhere.</p>
<h2>COACH</h2><div class="row" id="coach"><button data-v="female" aria-pressed="true">Female coach</button><button data-v="male" aria-pressed="false">Male coach</button></div>
<h2>LEVEL</h2><div class="row" id="level"><button data-v="0" aria-pressed="true">Foundation</button><button data-v="1" aria-pressed="false">Intermediate</button><button data-v="2" aria-pressed="false">Advanced</button></div>
<h2>PLAY</h2><div class="row play"><button data-game="night">NIGHT SHIFT · squats, lunges, push-ups to a tempo</button><button data-game="boxing">PAD WORK · boxing</button><button data-game="kickboxing">PAD WORK · kickboxing</button><button data-game="muay-thai">PAD WORK · Muay Thai</button></div>
<p style="margin-top:22px">Stand the phone up about two metres away so your whole body is in the picture. Please send what felt wrong, slow or confusing to the person who gave you this link.</p></main>
<div id="stage"><div id="bar"><button id="back" type="button">‹ BACK</button><b id="name"></b></div></div>
<script>
if(location.search)history.replaceState(null,'',location.pathname);
fetch('/pad-work/PACKAGE.json',{method:'HEAD',cache:'no-store'}).then(r=>{if(!r.ok)document.getElementById('warn').hidden=false}).catch(()=>{});
const pick={coach:'female',level:'0'};
for(const id of ['coach','level'])document.getElementById(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;pick[id]=b.dataset.v;for(const x of b.parentNode.children)x.setAttribute('aria-pressed',x===b)};
const stage=document.getElementById('stage');let frame=null;
function close(){if(frame){frame.remove();frame=null}stage.classList.remove('on')}
document.getElementById('back').onclick=close;
document.querySelector('.play').onclick=e=>{const b=e.target.closest('button');if(!b)return;const g=b.dataset.game,f=pick.coach==='female';
 const src=g==='night'?'/pad-work/night/index.html?embed=app&coach='+(f?'f':'m')+'&bottom=16&level='+pick.level
  :'/pad-work/padwork/index.html?discipline='+g+'&'+(f?'trainer=female&':'')+'bottom=16&difficulty='+['easy','normal','hard'][pick.level]+'&voice='+pick.coach;
 close();frame=document.createElement('iframe');frame.allow='camera; screen-wake-lock';frame.title=b.textContent;frame.src=src;stage.append(frame);
 document.getElementById('name').textContent=g==='night'?'NIGHT SHIFT':'PAD WORK';stage.classList.add('on')};
</script></body></html>`;
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', ...PRIVATE } });
}


export function notFound() {
  return new Response('Not found', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...PRIVATE },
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
  const cookie = request.headers.get('cookie');
  const owner = hasOwnerCookie(cookie);
  const url = new URL(request.url);
  const preview = isPreviewHost(url.hostname);
  if (preview && url.searchParams.has('key')) {
    // A tester link: the right key becomes a cookie for this folder.
    const key = url.searchParams.get('key');
    if (!(await isTesterKey(key))) return notFound();
    // The page comes back at once with the cookie (no redirect: some in-app browsers drop a cookie set on one), and
    // the page takes the key out of the address bar itself.
    const page = testerPage();
    page.headers.set('set-cookie', `${TESTER_COOKIE}=${key}; Path=/pad-work; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`);
    return page;
  }
  const tester = !owner && preview && (await isTesterKey(cookieValue(cookie, TESTER_COOKIE)));
  if (!owner && !tester) return notFound();
  if (preview && url.pathname.replace(/\/+$/, '') === TESTER_PATH) return testerPage();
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
