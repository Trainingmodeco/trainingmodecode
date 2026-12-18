// Training Mode service worker — offline app shell + runtime asset caching.
//
// Update model (safe): the cache name carries a build id stamped at build
// time by scripts/copy-public-assets.mjs, so every deploy ships a byte-new
// sw.js and the browser installs it. The new worker does NOT call
// skipWaiting — it stays waiting until the app is fully closed, so a running
// session is never disturbed; the update activates cleanly on next launch
// and old caches are deleted then.
const BUILD_ID = '__TM_BUILD_ID__'; // literal in dev; replaced per build
const CACHE = 'tm-cache-' + (BUILD_ID.indexOf('__') === 0 ? 'dev' : BUILD_ID);
const SHELL = ['/', '/index.html', '/manifest.json'];
// The recorded coach voice (/voice/*, about 55 MB a voice) has its own cache
// that a new build does NOT delete. Clearing it with the build cache cost
// every phone the whole download again after each deploy, and left the first
// session after an update with no coach when there was no signal.
// v2: clip files carry a content hash in their name (scripts/voice-takes/
// hash-bank.mjs), so a clip URL never changes meaning: clips are cache-first
// and the app downloads only the new or changed ones. v1 (unhashed names,
// stale-while-revalidate) is deleted at activate.
const VOICE_CACHE = 'tm-voice-v2';
// The ghost challenge's sounds (/audio/ghost/*, about 450 KB) keep in that
// same cache, so a deploy does not cost the next ghost pop-up its sounds.
const KEEP = (path) => path.startsWith('/voice/') || path.startsWith('/audio/ghost/');

// A worker's scope is the whole ORIGIN, so one registered from a local
// production preview goes on intercepting the Metro dev server afterwards —
// serving precached bundles over live ones. The app then boots old code and
// no amount of reloading or restarting Metro fixes it, because the dev
// server was never the thing answering. On localhost the worker refuses the
// job: it drops every cache, unregisters itself and reloads the open tabs,
// so an already-installed one cleans up the next time you open the dev URL.
const IS_LOCAL = self.location.hostname === 'localhost'
  || self.location.hostname === '127.0.0.1'
  || self.location.hostname === '[::1]'
  || self.location.hostname === '::1';
// Every JS/CSS chunk of THIS build, stamped in at build time. Precached
// atomically at install so a running session can always lazy-load its own
// chunks from its own cache — even after a newer deploy replaced the files
// on the server. This is what prevents mixed-build "Requiring unknown
// module N" crashes. (Placeholder is a literal in dev; filtered out.)
const PRECACHE = ['__TM_PRECACHE__'].filter((p) => p.indexOf('__') === -1 && p.indexOf('/_') === 0);

// The core pack: the counts 0-120 and the round calls (about 1 MB a voice),
// stamped in at build time from the manifests (scripts/copy-public-assets.mjs,
// keys in data/voiceCoreKeys.json). Cached at install, so a first session with
// a late or missing connection still counts and calls rounds in both voices.
const VOICE_CORE = ['__TM_VOICE_CORE__'].filter((p) => p.indexOf('__') === -1 && p.indexOf('/voice/') === 0);

if (IS_LOCAL) {
  // Take over immediately — the point is to get out of the way fast.
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.matchAll({ type: 'window' }))
        .then((clients) => clients.forEach((c) => c.navigate(c.url)))
        .catch(() => {}),
    );
  });
  // No fetch listener at all: every request goes straight to the dev server.
} else {

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([
    caches.open(CACHE).then((c) => c.addAll(SHELL.concat(PRECACHE))),
    // Best effort: the core pack never fails the install.
    caches.open(VOICE_CACHE).then((c) => Promise.all(VOICE_CORE.map((u) =>
      c.match(u).then((hit) => hit || fetch(u).then((res) => { if (res && res.ok) return c.put(u, res); }))
        .catch(() => {})))).catch(() => {}),
  ]));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== VOICE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// After a fresh manifest: forget the clips of this voice it no longer lists
// (changed or removed since the last release), so the cache does not grow
// with every re-recording.
function dropOldClips(cache, manifestPath, manifest) {
  const dir = manifestPath.replace(/manifest\.json$/, '');
  const keep = new Set(Object.keys((manifest && manifest.clips) || {}).map((k) => dir + manifest.clips[k].file));
  if (!keep.size) return Promise.resolve();
  return cache.keys().then((reqs) => Promise.all(reqs.map((r) => {
    const p = new URL(r.url).pathname;
    return p.startsWith(dir) && p !== manifestPath && !keep.has(p) ? cache.delete(r) : null;
  })));
}

// Expo writes content-hashed bundle files — immutable, safe to cache forever.
function isImmutable(url) {
  return url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Video streams in byte ranges (Safari plays video only from 206 partial
  // responses) and the Cache API refuses partial responses, so the Practice
  // tutorials (/static/practice/*.mp4) go straight to the network. So does the
  // shadowboxing clip list (a stale copy would hide a new delivery), which the
  // app reads on opening Practice and treats a failed read as "no clips".
  if (/\.(mp4|webm)$/i.test(url.pathname) || url.pathname === '/static/practice/shadow/index.json') return;
  // Pad Work (public/pad-work, shown in a frame by PracticePadWork.jsx) is a page of its own with a 34 MB pose
  // model: it goes straight to the network and the browser's own cache (netlify.toml sets the headers). Its
  // folder address must never reach the navigation branch below, which stores the answer as the app shell.
  if (url.pathname.startsWith('/pad-work/')) return;

  // Standalone documents (privacy.html, 404.html…) are NOT the SPA. Two bugs
  // lived here (beta ND-03): a failed fetch fell back to the cached app shell,
  // so /privacy.html showed the SPA with no matching route — a blank page —
  // and worse, EVERY successful navigation cached its response AS
  // '/index.html', so visiting privacy.html could poison the shell cache.
  // Documents now cache under their own URL and fall back to themselves.
  const isDocument = url.pathname.endsWith('.html') && url.pathname !== '/index.html';

  // Navigations: network-first, fall back to the cached shell when offline.
  if (req.mode === 'navigate') {
    if (isDocument) {
      event.respondWith(
        fetch(req)
          .then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
          .catch(() => caches.match(req)),
      );
      return;
    }
    event.respondWith(
      fetch(req)
        .then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/index.html', copy)); } return res; })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // Hashed bundle assets: cache-first (immutable). Never cache an HTML
  // response under a bundle URL — that's the SPA fallback for a missing
  // chunk from an older deploy, and storing it would poison the cache.
  if (isImmutable(url)) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const type = (res && res.headers.get('content-type')) || '';
        if (res && res.ok && res.type === 'basic' && type.indexOf('text/html') === -1) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached)),
    );
    return;
  }

  // The recorded voice. A clip's file name carries its content hash, so a
  // cached clip is never stale: cache-first, stored on the first fetch. The
  // manifest is cache-first too (the coach never waits on the network) and is
  // refreshed behind the answer, so the next launch has the new list; once it
  // is fresh, clips it no longer names are deleted from the cache.
  if (url.pathname.startsWith('/voice/')) {
    const isManifest = url.pathname.endsWith('/manifest.json');
    event.respondWith(
      caches.open(VOICE_CACHE).then((c) => c.match(req).then((cached) => {
        // A cached clip is final (its name is its content): no network at all.
        if (cached && !isManifest) return cached;
        const network = fetch(req).then((res) => {
          const type = (res && res.headers.get('content-type')) || '';
          if (res && res.ok && res.type === 'basic' && type.indexOf('text/html') === -1) {
            c.put(req, res.clone());
            if (isManifest) res.clone().json().then((m) => dropOldClips(c, url.pathname, m)).catch(() => {});
          }
          return res;
        });
        if (cached) {
          if (isManifest) event.waitUntil(network.catch(() => {}));
          return cached;
        }
        return network;
      })),
    );
    return;
  }

  // Everything else (art at stable paths like /static/…): stale-while-
  // revalidate — serve the cached copy instantly, refresh it in the
  // background so same-path image swaps propagate without a version bump
  // or manual cache clear.
  // A file that is missing on the server comes back as the app's HTML page
  // (the SPA fallback). Storing that under a clip or image URL would keep
  // serving it, so an HTML answer for a file path is never cached.
  const isFile = /\.[a-z0-9]{2,5}$/i.test(url.pathname) && !/\.html?$/i.test(url.pathname);
  event.respondWith(
    caches.open(KEEP(url.pathname) ? VOICE_CACHE : CACHE).then((c) =>
      c.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            const type = (res && res.headers.get('content-type')) || '';
            const fallbackPage = isFile && type.indexOf('text/html') !== -1;
            if (res && res.ok && res.type === 'basic' && !fallbackPage) c.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    ),
  );
});

}   // end !IS_LOCAL
