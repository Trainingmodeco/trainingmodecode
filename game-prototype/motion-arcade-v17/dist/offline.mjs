import {pack,files} from './offline.assets.mjs?v=17'
const receipt='/__tm_pack_ready__'
const runtime=Object.keys(files).find(k=>k.endsWith('vision_bundle.mjs'))
// Use the same feature detection as the camera. Cache one of the two
// mutually exclusive 10 MB runtimes per device, never both.
let paths=Object.keys(files)
async function configure(){
 const {FilesetResolver}=await import(runtime)
 const simd=await FilesetResolver.isSimdSupported()
 paths=Object.keys(files).filter(k=>!k.includes('/wasm/')||k.includes('nosimd')!==simd)
}
export async function complete(store){
 if(!await store.has(pack))return false
 const cache=await store.open(pack)
 if(!await cache.match(receipt))return false
 const saved=new Set((await cache.keys()).map(r=>new URL(r.url).pathname))
 return paths.every(k=>saved.has(k))
}
export async function save(store,request,progress,check=()=>{}){
 const cache=await store.open(pack)
 await cache.delete(receipt)
 for(const r of await cache.keys())if(!paths.includes(new URL(r.url).pathname))await cache.delete(r)
 let count=0,index=0,fail
 const work=async()=>{
  while(!fail&&index<paths.length){
   const path=paths[index++]
   try{
    check()
    if(!await cache.match(path)){
     const res=await request(path+'?tm_download=17',{cache:'no-store',signal:AbortSignal.timeout?.(60000)})
     if(!res.ok||res.status===206||res.redirected)throw Error(path)
     const type=res.headers.get('Content-Type')||''
     if(!path.endsWith('/')&&/text\/html/i.test(type))throw Error(path)
     const bytes=await res.arrayBuffer()
     check()
     if(!bytes.byteLength||(/\.(wasm|task)$/.test(path)&&bytes.byteLength!==files[path]))throw Error(path)
     // Store only the static payload, without transient headers, redirects
     // or Vary rules that can break offline navigation from the home screen.
     for(let retry=0;;retry++){
      try{
       await cache.put(path,new Response(bytes,{headers:{'Content-Type':type}}));break
      }catch(e){
       if(e.name!=='QuotaExceededError'||retry>=2)throw e
       await new Promise(done=>setTimeout(done,400*(retry+1)))
      }
     }
    }
    progress(++count,paths.length)
   }catch(e){fail=e}
  }
 }
 await Promise.all([work(),work()])
 if(fail)throw fail
 check()
 await cache.put(receipt,new Response(pack))
 if(!await complete(store)){await cache.delete(receipt);throw Error('incomplete')}
 for(const k of await store.keys())if(/^tm-games-\d+$/.test(k)&&Number(k.split("-").pop())<Number(pack.split("-").pop()))await store.delete(k)
}
// Keep the last verified release in service while the replacement is built.
// Copy unchanged media locally so returning athletes don't re-download it.
async function migrate(){
 const legacy=await caches.has('tm-games-16')?'tm-games-16':'tm-games-15'
 if(!await caches.has(legacy)||await caches.has(pack))return
 const old=await caches.open(legacy)
 if(!await old.match(receipt))return
 const cache=await caches.open(pack)
 for(const path of paths){
  if(!/\.(?:png|webp|woff2|wasm|task)$/.test(path))continue
  const r=await old.match(path)
  if(r)await cache.put(path,r)
 }
}
const preference='tm-offline-disabled'
const paused=()=>{try{return localStorage.getItem(preference)==='1'}catch{return false}}
export function automatic({sync,status,online,active,disabled,delay=setTimeout,cancel=clearTimeout}){
 let busy=false,pending=false,timer,failures=0
 function schedule(ms){cancel(timer);timer=delay(run,ms)}
 function check(){
  if(disabled()||!online()||active())throw Error('defer')
 }
 async function run(){
  cancel(timer)
  if(busy){pending=true;return}
  if(disabled())return status('disabled')
  if(active()){schedule(2500);return}
  busy=true
  try{
   const ready=await sync(check)
   failures=0
   status(ready?'ready':'waiting')
  }catch(e){
   if(disabled())status('disabled')
   else if(e.name==='QuotaExceededError')status('storage')
   else if(!online())status('waiting')
   else if(active()||e.message==='defer')schedule(2400)
   else{status('retry');schedule(Math.min(90000,3000*2**Math.min(5,failures++)))}
  }finally{
   busy=false
   if(pending){pending=false;schedule(0)}
  }
 }
 return run
}
function setup(root){
 const $=q=>root.querySelector(q)
 const mb=Math.ceil(paths.reduce((sum,k)=>sum+files[k],0)/1e6)
 root.innerHTML=`<summary>Checking offline access…</summary><div class="packBody">
 <strong>Pad Work + Night Shift</strong>
 <p>Both games and camera tracking save automatically on this device (about ${mb} MB). Open the arcade from your home screen to use it there. Allow camera access before training offline.</p>
 <progress hidden value="0" max="1"></progress><p role="status"></p>
 <div class="packActions"><button type="button" hidden class="install">Install app</button><button type="button" class="store">Pause automatic downloads</button><button type="button" hidden class="remove">Remove saved games</button></div></div>`
 const summary=$('summary'),message=$('[role=status]'),meter=$('progress'),btn=$('.store'),remove=$('.remove'),install=$('.install')
 let prompt,disabled=paused(),saved=false,controller
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;install.hidden=false})
 install.onclick=async()=>{install.hidden=true;await prompt.prompt();prompt=null}
 const online=()=>navigator.onLine!==false
 const active=()=>document.body.classList.contains('training')||document.getElementById('setup')?.hidden
 const labels={
  ready:['Offline ready','Both games are saved. You can disconnect now.'],
  waiting:['Waiting for connection','Saving resumes automatically when you reconnect.'],
  retry:['Preparing offline play','Connection interrupted. Retrying automatically.'],
  storage:['Storage full','Free up device space and reopen the arcade.'],
  disabled:['Auto-save paused','You can still train online.'],
  blocked:['Online play only','Open the arcade in a browser with offline storage support.'],
  saving:['Saving for offline play','You can start a round now. Saving resumes after training.']
 }
 function status(key,pct){
  const [label,detail]=labels[key]
  if(key==='ready')saved=true
  const connection=online()?'Online':'Offline'
  summary.textContent=connection+' · '+(key==='ready'&&!online()?'2 games ready':label)+(pct==null?'':' '+pct+'%')
  meter.hidden=pct==null
  if(pct!=null)meter.value=pct/100
  message.textContent=key==='ready'&&!online()?'Playing from this device. Online access resumes automatically.':detail
  btn.textContent=disabled?'Resume automatic downloads':'Pause automatic downloads'
  remove.hidden=!disabled||!saved
 }
 if(!isSecureContext||!('serviceWorker' in navigator)||!('caches' in window)){
  btn.hidden=true;status('blocked');return
 }
 async function sync(check){
  let reg=await navigator.serviceWorker.getRegistration('/')
  if(reg?.active&&await complete(caches))return true
  if(!online())return false
  check()
  status('saving')
  reg=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'})
  if(!reg.active)await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,15000))])
  check()
  await migrate()
  controller=new AbortController()
  try{
   await save(caches,async(url,opts)=>{
    check()
    const signal=AbortSignal.any&&opts.signal?AbortSignal.any([controller.signal,opts.signal]):controller.signal
    return fetch(url,{...opts,signal,priority:'low'})
   },(n,total)=>status('saving',Math.min(99,Math.floor(n*100/total))),check)
  }finally{controller=null}
  return true
 }
 const exclusive=fn=>navigator.locks?.request?navigator.locks.request('tm-pack',fn):fn()
 const run=automatic({online,active,disabled:()=>disabled,status,sync:check=>exclusive(()=>sync(check))})
 function refresh(){
  if(disabled||!online()||active())controller?.abort()
  if(!disabled&&!online())status(saved?'ready':'waiting')
  run()
 }
 btn.onclick=()=>{
  disabled=!disabled
  try{localStorage.setItem(preference,disabled?'1':'0')}catch{}
  if(disabled){status('disabled');caches.has(pack).then(has=>{saved=has;remove.hidden=!disabled||!has})}
  refresh()
 }
 remove.onclick=async()=>{
  remove.disabled=true
  await exclusive(async()=>{if(disabled)for(const k of [pack,'tm-games-16','tm-games-15'])await caches.delete(k)})
  saved=false;remove.disabled=false;status('disabled')
 }
 window.addEventListener('storage',e=>{if(e.key===preference){disabled=paused();refresh()}})
 for(const event of ['online','offline','pageshow'])window.addEventListener(event,refresh)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 const setup=document.getElementById('setup')
 if(setup||location.pathname.startsWith('/night/')){
  new MutationObserver(refresh).observe(setup||document.body,{attributes:true,attributeFilter:[setup?'hidden':'class']})
 }
 if(disabled)caches.has(pack).then(has=>{saved=has;status('disabled')})
 run()
}
if(typeof document!=='undefined'){
 configure().catch(()=>{}).finally(()=>{for(const r of document.querySelectorAll('.offlinePack'))setup(r)})
}
