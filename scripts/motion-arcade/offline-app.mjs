// The app's offline download for the camera games (packaged as /pad-work/offline.mjs).
// Based on the Motion Arcade V17 offline.mjs, which saves both games in one go. This one saves only what this phone
// needs: the game that is open, the art of the picked discipline, one tracking runtime and one pose model, and it
// asks first on mobile data. A later visit to the other game or another discipline adds only the missing files.
// scripts/package-motion-arcade.mjs writes it over V17's file (and stops if V17's file changes, so it is re-read).
// The list sits next to the packaged copy, not next to this source file.
// eslint-disable-next-line import/no-unresolved
import {pack,files} from './offline.assets.mjs?v=17'

const receipt='/__tm_pack_ready__'
const runtime=Object.keys(files).find(k=>k.endsWith('vision_bundle.mjs'))
const base=runtime?runtime.slice(0,runtime.indexOf('/vendor/')):''
// A short fingerprint of the file list: a saved copy made from another list is not called ready.
const list=Object.entries(files).map(([k,v])=>k+v).join('|')
let h=0;for(let i=0;i<list.length;i++)h=(Math.imul(h,31)+list.charCodeAt(i))|0
export const stamp=pack+':'+(h>>>0).toString(36)

export function groupOf(path){
 const p=path.slice(base.length)
 // Used by both games: Pad Work borrows Night Shift's coach script and its reactions sheet, and the camera's device
 // check draws the pad holder.
 if(p==='/night/coach.mjs'||p==='/night/reactions.webp'||p==='/padwork/holders.webp'||p.startsWith('/moves/fonts/'))return 'core'
 if(p.startsWith('/night/'))return 'night'
 if(/^\/padwork\/poses\/(boxing|spar)\./.test(p))return 'boxing'
 if(/^\/padwork\/poses\/(punch|thai|check)\./.test(p))return 'kicks'
 if(p.startsWith('/padwork/')||p.startsWith('/moves/'))return 'padwork'
 return 'core'
}
export function selectionFrom(pathname,search){
 if(pathname.startsWith(base+'/night'))return {game:'night'}
 const d=new URLSearchParams(search).get('discipline')
 return {game:'padwork',art:!d||d==='boxing'?'boxing':'kicks'}
}
// The files one phone needs: `sel` the game (and discipline art), `simd` which of the two runtimes, `tier` which of the
// two pose models. Anything left undefined is not narrowed.
export function wanted({sel,simd,tier}={}){
 const groups=sel?new Set(['core',sel.game,...(sel.art?[sel.art]:[])]):null
 return Object.keys(files).filter(k=>
  (!groups||groups.has(groupOf(k)))
  &&(simd===undefined||!k.includes('/wasm/')||k.includes('nosimd')!==simd)
  &&(!tier||!k.endsWith('.task')||k.endsWith('_'+tier+'.task')))
}
// camera.mjs remembers 'lite' on a phone where the full model was too slow (30 days).
export function poseTier(store=globalThis.localStorage){
 try{const [t,at]=String(store.getItem('tm-pose-tier')).split(':');return t==='lite'&&Date.now()-at<2592e6?'lite':'full'}catch{return 'full'}
}
// Mobile data, or a phone that cannot say what it is on (iPhone): ask before a large download.
export function metered(nav=globalThis.navigator,coarse=globalThis.matchMedia?.('(pointer: coarse)').matches){
 const c=nav?.connection
 if(c){
  if(c.saveData)return true
  if(c.type)return c.type!=='wifi'&&c.type!=='ethernet'
  if(c.effectiveType&&c.effectiveType!=='4g')return true
 }
 return !!coarse
}
const savedPaths=async cache=>new Set((await cache.keys()).map(r=>new URL(r.url).pathname))
export async function complete(store,paths=Object.keys(files)){
 if(!await store.has(pack))return false
 const cache=await store.open(pack)
 const mark=await cache.match(receipt)
 if(!mark||await mark.text()!==stamp)return false
 const saved=await savedPaths(cache)
 return paths.every(k=>saved.has(k))
}
export async function missingBytes(store,paths){
 const saved=await store.has(pack)?await savedPaths(await store.open(pack)):new Set()
 return paths.reduce((n,k)=>n+(saved.has(k)?0:files[k]),0)
}
export async function save(store,request,progress,check=()=>{},paths=Object.keys(files),tier){
 const cache=await store.open(pack)
 // A finished save stays usable while another game or discipline is added to it. One made from an older list does not.
 const mark=await cache.match(receipt)
 if(mark&&await mark.text()!==stamp)await cache.delete(receipt)
 for(const r of await cache.keys()){
  const p=new URL(r.url).pathname
  if(p!==receipt&&!(p in files))await cache.delete(r)
 }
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
 // The phone keeps one pose model: drop the other once the one it needs is in.
 if(tier)for(const k of Object.keys(files))if(k.endsWith('.task')&&!k.endsWith('_'+tier+'.task'))await cache.delete(k)
 await cache.put(receipt,new Response(stamp))
 if(!await complete(store,paths)){await cache.delete(receipt);throw Error('incomplete')}
 for(const k of await store.keys())if(/^tm-games-\d+$/.test(k)&&Number(k.split('-').pop())<Number(pack.split('-').pop()))await store.delete(k)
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
   // 'ask': the phone is on mobile data and nothing is fetched until the athlete says so.
   status(ready==='ask'?'ask':ready?'ready':'waiting')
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
function setup(root,simd){
 const $=q=>root.querySelector(q)
 const sel=selectionFrom(location.pathname,location.search)
 const paths=()=>wanted({sel,simd,tier:poseTier()})
 const mb=bytes=>Math.max(1,Math.ceil(bytes/1e6))
 const name=sel.game==='night'?'Night Shift':'Pad Work'
 root.innerHTML=`<summary>Checking offline access…</summary><div class="packBody">
 <strong>${name} offline</strong>
 <p>Saves ${name} and camera tracking on this phone (about ${mb(paths().reduce((n,k)=>n+files[k],0))} MB). On mobile data it asks first.</p>
 <progress hidden value="0" max="1"></progress><p role="status"></p>
 <div class="packActions"><button type="button" hidden class="now">Download now</button><button type="button" class="store">Pause automatic downloads</button><button type="button" hidden class="remove">Remove saved games</button></div></div>`
 const summary=$('summary'),message=$('[role=status]'),meter=$('progress'),btn=$('.store'),remove=$('.remove'),now=$('.now')
 let disabled=paused(),saved=false,allowed=false,need=0,controller
 const online=()=>navigator.onLine!==false
 const active=()=>document.body.classList.contains('training')||document.getElementById('setup')?.hidden
 const labels={
  ready:['Offline ready',name+' is saved. You can disconnect now.'],
  ask:['Not saved for offline','You are on mobile data. Download now, or it saves by itself on Wi-Fi.'],
  waiting:['Waiting for connection','Saving resumes automatically when you reconnect.'],
  retry:['Preparing offline play','Connection interrupted. Retrying automatically.'],
  storage:['Storage full','Free up device space and open this screen again.'],
  disabled:['Auto-save paused','You can still train online.'],
  blocked:['Online play only','This browser cannot save the games for offline play.'],
  saving:['Saving for offline play','You can start a round now. Saving resumes after training.']
 }
 function status(key,pct){
  const [label,detail]=labels[key]
  if(key==='ready')saved=true
  summary.textContent=(online()?'Online':'Offline')+' · '+label+(key==='ask'?' ('+mb(need)+' MB)':'')+(pct==null?'':' '+pct+'%')
  meter.hidden=pct==null
  if(pct!=null)meter.value=pct/100
  message.textContent=key==='ready'&&!online()?'Playing from this device. Online access resumes automatically.':detail
  now.hidden=key!=='ask';now.textContent='Download '+mb(need)+' MB now'
  btn.textContent=disabled?'Resume automatic downloads':'Pause automatic downloads'
  remove.hidden=!disabled||!saved
 }
 if(!isSecureContext||!('serviceWorker' in navigator)||!('caches' in window)){
  btn.hidden=true;status('blocked');return
 }
 async function sync(check){
  let reg=await navigator.serviceWorker.getRegistration(base+'/')
  const list=paths()
  if(reg?.active&&await complete(caches,list))return true
  if(!online())return false
  need=await missingBytes(caches,list)
  if(!allowed&&need>1e6&&metered())return 'ask'
  check()
  status('saving')
  reg=await navigator.serviceWorker.register(base+'/sw.js',{scope:base+'/',updateViaCache:'none'})
  if(!reg.active)await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,15000))])
  check()
  controller=new AbortController()
  try{
   await save(caches,async(url,opts)=>{
    check()
    const signal=AbortSignal.any&&opts.signal?AbortSignal.any([controller.signal,opts.signal]):controller.signal
    return fetch(url,{...opts,signal,priority:'low'})
   },(n,total)=>status('saving',Math.min(99,Math.floor(n*100/total))),check,list,poseTier())
  }finally{controller=null}
  return true
 }
 const exclusive=fn=>navigator.locks?.request?navigator.locks.request('tm-pack',fn):fn()
 const run=automatic({online,active,disabled:()=>disabled,status,sync:check=>exclusive(()=>sync(check))})
 function refresh(){
  if(disabled||!online()||active()||(!allowed&&metered()))controller?.abort()
  if(!disabled&&!online())status(saved?'ready':'waiting')
  run()
 }
 now.onclick=()=>{allowed=true;now.hidden=true;run()}
 btn.onclick=()=>{
  disabled=!disabled
  try{localStorage.setItem(preference,disabled?'1':'0')}catch{}
  if(disabled){status('disabled');caches.has(pack).then(has=>{saved=has;remove.hidden=!disabled||!has})}
  refresh()
 }
 remove.onclick=async()=>{
  remove.disabled=true
  await exclusive(async()=>{if(disabled)await caches.delete(pack)})
  saved=false;remove.disabled=false;status('disabled')
 }
 window.addEventListener('storage',e=>{if(e.key===preference){disabled=paused();refresh()}})
 for(const event of ['online','offline','pageshow'])window.addEventListener(event,refresh)
 navigator.connection?.addEventListener?.('change',refresh)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 const arena=document.getElementById('setup')
 if(arena||location.pathname.startsWith(base+'/night/')){
  new MutationObserver(refresh).observe(arena||document.body,{attributes:true,attributeFilter:[arena?'hidden':'class']})
 }
 if(disabled)caches.has(pack).then(has=>{saved=has;status('disabled')})
 run()
}
if(typeof document!=='undefined'){
 // The same feature test the camera uses, so the runtime that is saved is the one that will run.
 import(runtime).then(m=>m.FilesetResolver.isSimdSupported()).catch(()=>undefined)
  .then(simd=>{for(const r of document.querySelectorAll('.offlinePack'))setup(r,simd)})
}
