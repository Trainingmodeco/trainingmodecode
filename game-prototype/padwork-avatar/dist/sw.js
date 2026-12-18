/* Pad Work cache: the MediaPipe build and pose models never change at a given path, so serve them cache-first.
   Nothing else is cached, so page updates are never stale. Bump CACHE when the pinned version changes. */
const CACHE='tm-mediapipe-0.10.22-rc.20250304';
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('tm-mediapipe-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!(u.pathname.startsWith('/vendor/mediapipe/')||u.pathname.startsWith('/models/')))return;
  e.respondWith((async()=>{const c=await caches.open(CACHE),hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r;})());
});
