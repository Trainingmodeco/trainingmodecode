import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {save,complete,automatic} from '../../dist/offline.mjs'
import {files} from '../../dist/offline.assets.mjs'
const root='https://arcade.example',path=k=>new URL('../../dist'+k,import.meta.url)
function storage(){
 const maps=new Map()
 return {has:k=>maps.has(k),keys:()=>[...maps.keys()],delete:k=>maps.delete(k),open(k){
  if(!maps.has(k))maps.set(k,new Map())
  const m=maps.get(k)
  return {match:n=>m.get(n)?.clone(),put:(n,v)=>m.set(n,v),keys:()=>[...m.keys()].map(p=>({url:root+p})),delete:n=>m.delete(n)}
 }}
}
test('interrupted download does not advertise ready, then both games and models load offline',async()=>{
 const store=storage()
 const get=async k=>{
  const name=k.split('?')[0]
  assert.ok(statSync(path(name)).size>0)
  return new Response(/\.(task|wasm)$/.test(name)?new Uint8Array(files[name]):name)
 }
 await assert.rejects(save(store,async p=>p.includes('pose_landmarker')?new Response('bad'):get(p),()=>{}))
 assert.equal(await complete(store),false)
 await save(store,get,()=>{})
 assert.equal(await complete(store),true)
 const events={}
 const self={location:{origin:root},addEventListener:(k,h)=>events[k]=h}
 runInNewContext(readFileSync(path('/sw.js'),'utf8'),{self,URL,caches:store,fetch:async()=>{throw Error('offline')},AbortController,setTimeout,clearTimeout})
 function run(p,mode='',method='GET'){
  let pending
  events.fetch({request:{url:new URL(p,root).href,method,mode,headers:new Headers()},respondWith:r=>pending=r})
  return pending
 }
 for(const p of ['/','/night/?game=rush','/padwork/index.html?discipline=mma']){
  assert.equal((await run(p,'navigate')).status,200)
 }
 for(const p of ['/padwork/impact.mjs?v=15','/tracking.mjs?v=15','/motion.mjs?v=17','/night/range.mjs','/models/pose_landmarker_full.task','/models/pose_landmarker_lite.task','/vendor/tm-motion/3.0.0/models/arm.json']){
  assert.equal((await run(p)).status,200)
 }
 assert.equal(run('https://elsewhere.example/night/'),undefined)
 assert.equal(run('/night/','','POST'),undefined)
 assert.equal(run('/camera.mjs?tm_download=15'),undefined)
})

test('automatic saving defers during rounds, retries a dropped connection and honors pause',async()=>{
 let online=true,playing=true,paused=false,next,tries=0,state
 const run=automatic({
  online:()=>online,active:()=>playing,disabled:()=>paused,
  delay:fn=>{next=fn},cancel:()=>{next=null},
  status:s=>state=s,sync:async check=>{
   if(!online)return false
   check()
   if(++tries===1)throw Error('connection interrupted')
   return true
  }
 })
 await run()
 assert.equal(tries,0)
 playing=false
 await next()
 assert.equal(state,'retry')
 online=false
 await next()
 assert.equal(state,'waiting')
 online=true
 await run()
 assert.equal(state,'ready')
 paused=true
 await run()
 assert.equal(state,'disabled')
 assert.equal(tries,2)
})
test('an interrupted update preserves the old ready version until the new one is verified',async()=>{
 const store=storage(),old=store.open('tm-games-15')
 old.put('/__tm_pack_ready__',new Response('ready'))
 let count=0
 await assert.rejects(save(store,async()=>new Response('asset'),()=>{},()=>{if(++count>3)throw Error('defer')}))
 assert.equal(store.has('tm-games-15'),true)
 assert.equal(await complete(store),false)
})
