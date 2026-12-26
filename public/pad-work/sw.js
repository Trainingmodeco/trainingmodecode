// Offline play is automatic. A partial pack never takes over. Only ever
// answer a listed, same-origin GET. Never cache camera frames or requests.
const prefix='tm-games-',receipt='/__tm_pack_ready__'
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
async function installed(){
 for(const key of (await caches.keys()).reverse()){
  if(!key.startsWith(prefix))continue
  const cache=await caches.open(key)
  if(await cache.match(receipt))return cache
 }
}
const routes=new Set(['/pad-work/padwork/','/pad-work/night/'])
function clean(p){
 if(p.endsWith('/index.html'))p=p.slice(0,-10)
 return p==='/pad-work/padwork'||p==='/pad-work/night'?p+'/':p
}
async function respond(req,path,nav){
 const pack=await installed().catch(()=>null)
 if(!pack)return fetch(req)
 const cached=await Promise.resolve(pack.match(path)).catch(()=>null)
 if(!cached)return fetch(req)
 // Large pinned models, WASM, art and fonts do not require revalidation.
 // Refresh code and HTML online, preserving the last complete offline copy.
 if(self.navigator?.onLine===false)return cached
 if(!nav&&!/\.(?:m?js|css|json)$/.test(path))return cached
 const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),nav?3600:2600)
 try{
  const r=await fetch(req,{signal:ctl.signal})
  return r.status>=500?cached:r
 }catch{return cached}
 finally{clearTimeout(stop)}
}
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url),p=clean(u.pathname),nav=r.mode==='navigate'
 if(u.origin!==self.location.origin||r.method!=='GET'||r.headers.has('range')||u.searchParams.has('tm_download'))return
 if(nav?!routes.has(p):!/^\/pad-work\/(?:vendor\/|models\/|brand\/|night\/|moves\/|padwork\/|(?:camera|tracking|motion|offline)\.)/.test(p))return
 e.respondWith(respond(r,p,nav))
})
