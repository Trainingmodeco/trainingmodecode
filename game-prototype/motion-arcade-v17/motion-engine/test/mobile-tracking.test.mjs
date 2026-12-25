import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createScorer,kneeMotion} from '../../dist/padwork/scoring.mjs'
import {impactAt,lensState} from '../../dist/padwork/impact.mjs'
import {coverage,recoverHands} from '../../dist/tracking.mjs'
import {inspectFrame,createRange} from '../../dist/night/range.mjs'
import {createEngine,judge,mirrorFrame} from '../src/index.js'
import {liveDetector} from '../../dist/camera.mjs'
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)))
const page=readFileSync(new URL('../../dist/padwork/index.html',import.meta.url),'utf8')
const snippet=(a,b)=>page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)+1))
const helpers=runInNewContext(snippet('const clamp=(x,a,b)','function motionRange(')+snippet('function contain(x,y,sw','function resetPose(')+';({features,screenPunch,cameraPunchContact})')
test('a low-confidence wrist uses two independent fingers, never a single finger',()=>{
 const p=(x=.6,y=.3,visibility=1)=>({x,y,z:.1,visibility})
 const l=Array.from({length:33},()=>p())
 l[11]=p(.3);l[15]=l[16]=l[18]=l[20]=p(.18,.85,.12)
 const result=recoverHands({landmarks:[l]})
 assert.ok(result.landmarks[0][15].estimated)
 assert.equal(l[16].visibility,.12)
 assert.equal(coverage(l.map(p=>p.visibility>=.4)),'Hands L 4/4  R 1/4 · Knees 2/2 · Feet 2/2')
})
test('full CPU is preferred for live rounds and lite can still start on model failure',async()=>{
 const order=[]
 const detector=await liveDetector(new AbortController().signal,()=>{},async(_,size,device)=>{
  order.push([size,device]);if(size==='full')throw Error()
  return {detectForVideo(){return {landmarks:[]}},close(){}}
 })
 assert.deepEqual(order,[['full','CPU'],['lite','CPU']])
 detector.close()
})
test('off-side wrist occlusion does not stop an active strike but proper setup still needs the guard',()=>{
 const frame=json('./data/121716.json').frames.find(f=>f.wl)
 const world=frame.wl.map(([x,y,z])=>({x,y,z}))
 const ok=world.map(()=>true);ok[15]=false
 assert.equal(helpers.features(world,ok),null)
 const p=helpers.features(world,ok,true)
 assert.equal(p.L.armSeen,false);assert.equal(p.R.armSeen,true)
 ok[23]=false;assert.equal(helpers.features(world,ok,true),null)
})
test('a fast fist crossing between frames counts, a hover or assist does not',()=>{
 const a={x:0,y:45,scale:100,screenReach:.2,elbow:90,now:10}
 const b={...a,x:99,screenReach:.7,elbow:150,now:98}
 const target={x:50,y:45,r:10}
 for(const [hand,hit] of [[b,true],[{...b,assisted:true},false],[{...a,now:98},false]])
  assert.equal(helpers.cameraPunchContact('JAB',a,a,hand,target).contact,hit)
})
const cue=(name,side,at=100,comboStep=1)=>({name,side,pad:'center',trackedFrames:0,at,until:at+1100,comboStep})
test('one impact cannot be spent twice, but opposite-side combos allow confirmation lag',()=>{
 const match=createScorer()
 const a={cue:cue('JAB','R'),now:260,stance:'southpaw',kind:'arm',seen:true,judge}
 assert.equal(match({...a,contact:true}),undefined)
 assert.equal(match({...a,contact:true,form:true}),'pad')
 const event={limb:'arm',type:'STRIKE_JAB',role:'lead',tPeak:296,tStart:205,t:330}
 assert.equal(match({...a,now:330,cue:cue('JAB','R',260,2),events:[event]}),undefined)
 const b={...a,now:330,cue:cue('CROSS','L',270,2)}
 assert.equal(match({...b,events:[event]}),undefined)
 const cross={...event,type:'STRIKE_CROSS',role:'rear',tPeak:247}
 assert.equal(match({...b,events:[cross]}),'technique')
 assert.equal(match({...b,events:[cross]}),undefined)
})
test('crop through ankles only scores the lifting knee once, a two-sided squat never scores',()=>{
 const frame=(t,left,right)=>{
  const lm=Array.from({length:33},(_,i)=>[.5,.25,0,i<27?1:0])
  lm[23][1]=lm[24][1]=.5;lm[25][1]=left;lm[26][1]=right
  return {t,lm}
 }
 const read=kneeMotion()
 const events=[.70,.70,.67,.61,.54,.5,.50,.50].flatMap((h,i)=>read(frame(45*i,.7,h)))
 assert.equal(events.length,1)
 const params={now:300,stance:'orthodox',kind:'leg',foot:false,seen:true,knees:events}
 for(const name of ['REAR BODY KICK','REAR KNEE','REAR TEEP']){
  const score=createScorer()
  assert.equal(score({...params,cue:cue(name,'L')}),undefined)
  assert.equal(score({...params,cue:cue(name,'R')}),'knee drive')
  assert.equal(score({...params,cue:cue(name,'R')}),undefined)
 }
 const squat=kneeMotion()
 for(const [i,h] of [.70,.70,.67,.61,.54,.5,.50,.50].entries())assert.deepEqual(squat(frame(i*45,h,h)),[])
})
test('real squat at knee framing calibrates once and counts the remaining seven',()=>{
 const set=json('./data/115657.json'),range=createRange('SQUAT'),events=[]
 for(const f of set.frames){
  const frame={...f,lm:f.lm?.slice(0,27),aspect:set.size[0]/set.size[1]}
  const {sample}=inspectFrame(frame,'SQUAT',true)
  const {event}=range.step(f.t,sample)
  if(['rep','calibrated'].includes(event))events.push(event)
 }
 assert.deepEqual(events,['calibrated',...Array(7).fill('rep')])
})
for(const stance of ['southpaw','orthodox'])test('replay four recorded one-twos through successive cues in '+stance,()=>{
 const {frames,reps,size}=json('./data/121716.json')
 const models={arm:json('../models/arm.json'),leg:json('../models/leg.json')}
 const engine=createEngine({stance,models,mode:'combat'}),score=createScorer()
 let current,results=[],next=0
 for(let f of frames){
  f={...f,aspect:size[0]/size[1]}
  if(stance==='orthodox')f=mirrorFrame(f)
  const events=engine.push(f).filter(e=>e.limb)
  if(!current&&next<reps.length&&f.t>=reps[next][1]-490){
   const [name]=reps[next]
   current=cue(name,(name==='JAB')===(stance==='southpaw')?'R':'L',f.t,next%2+1)
  }
  if(current&&score({cue:current,stance,kind:'arm',events,judge,seen:true,now:f.t})){
   results.push(current.name);next++;current=null
  }
 }
 assert.deepEqual(results,reps.map(q=>q[0]))
})
test('lens jolts at contact then cracks through the exit, reduced motion skips shake and flash',()=>{
 assert.equal(lensState(impactAt-1).x,0)
 assert.ok(lensState(impactAt).x>0)
 assert.equal(Math.abs(lensState(impactAt+230).x),0)
 assert.equal(lensState(2650).open,1)
 assert.equal(lensState(3650).fade,0)
 const r=lensState(impactAt,true)
 assert.equal(Math.abs(r.x)+Math.abs(r.y)+r.flash,0)
})
