import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createLeveler,adaptiveWindow,signalLabel,fastContact,shortHook} from '../../dist/motion.mjs'
import {compareTempo} from '../../dist/night/tempo.mjs'
import {createScorer} from '../../dist/padwork/scoring.mjs'

const mark=(x,y)=>[x,y,0,.9]
function frame(t,angle=0,aspect=.6){
 const lm=Array.from({length:33},()=>mark(.5,.5))
 lm[11]=mark(.62,.36);lm[12]=mark(.38,.36)
 lm[23]=mark(.57,.61);lm[24]=mark(.43,.61)
 lm[25]=mark(.58,.8);lm[26]=mark(.42,.8)
 const s=Math.sin(angle*Math.PI/180),c=Math.cos(angle*Math.PI/180)
 return {t,aspect,lm:lm.map(([u,v])=>{
  const x=aspect*(u-.5),y=v-.5
  return mark(.5+(x*c-y*s)/aspect,.5+x*s+y*c)
 })}
}
test('level portrait and landscape coordinates, preserving overlay and locking in play',()=>{
 for(const a of [.6,1.7])for(const roll of [-8,12]){
  const l=createLeveler()
  for(let i=0;i<10;i++)l.apply(frame(i*40,roll,a),true)
  const original=frame(420,roll,a),out=l.apply(original)
  assert.equal(original.lm,out.raw)
  assert.ok(Math.abs(out.lm[11][1]-.36)<1e-6)
  assert.ok(Math.abs(out.lm[12][0]-.38)<1e-6)
  for(let i=0;i<10;i++)l.apply(frame(480+i*40,0,a),false)
  assert.ok(Math.abs(l.degrees-roll)<1e-6)
 }
})
test('no leveling when hips are hidden, setup is brief, or tilt too steep',()=>{
 for(const angle of [9,19]){
  const l=createLeveler()
  for(let i=0;i<10;i++){
   const f=frame(40*i,angle)
   if(angle===9&&i<6)f.lm[23][3]=.2
   l.apply(f,true)
  }
  assert.equal(l.degrees,0)
  if(angle===19)assert.equal(l.label,'Level phone')
 }
})
test('signal reflects required joints and the visible side of floor exercises',()=>{
 const {lm}=frame(0)
 lm[25][1]=1.1
 assert.equal(signalLabel(lm,'combat'),'Signal weak')
 assert.equal(signalLabel(lm,'boxing'),'Signal strong')
 lm[16][3]=.55
 assert.equal(signalLabel(lm,'boxing'),'Signal fair')
 assert.equal(signalLabel(lm,'PUSHUP'),'Signal strong')
 assert.equal(signalLabel(null,'standing'),'Signal weak')
})
test('pace responds to streaks only, breaks on gaps, caps both ways, can be disabled',()=>{
 const p=adaptiveWindow(),fixed=adaptiveWindow(false)
 for(const n of [true,null,true])p.record(n)
 assert.equal(p.factor,1)
 p.record(true);assert.equal(p.factor,.92)
 for(let i=0;i<8;i++)p.record(true)
 assert.equal(p.factor,.84)
 for(let i=0;i<12;i++){p.record(false);fixed.record(false)}
 assert.equal(p.factor,1.16)
 assert.equal(fixed.factor,1)
 const phase=t=>compareTempo([2.9,0,2],[2,0,2],0,t)[0].ok
 assert.equal(phase(),false)
 assert.equal(phase(.85*p.factor),true)
})
const fist=(x,elbow,now)=>({now,x,y:0,elbow,scale:100,radius:1})
test('fast contact needs extension, on-axis target, short gap, and immediate recoil',()=>{
 const a=fist(0,80,0),b=fist(30,110,67),c=fist(10,90,134)
 function trial(end=c,x=41,y=0,form=true){
  const cue={side:'R'},target={x,y,r:5}
  assert.equal(fastContact(cue,a,b,target,form),false)
  return fastContact(cue,b,end,target,false)
 }
 assert.equal(trial(),true)
 for(const end of [fist(10,110,134),fist(10,90,200),fist(45,95,134),{...c,estimated:true}])assert.equal(trial(end),false)
 assert.equal(trial(c,62),false)
 assert.equal(trial(c,41,11),false)
 assert.equal(trial(c,41,0,false),false)
})
function hookFrames(side,step){
 const j=Number(side==='R'),sign=j?1:-1
 return Array.from({length:5},(_,i)=>{
  const f=frame(i*step,0,1),x=.5+sign*(-.77+i*.10)*.25
  f.lm[15+j]=mark(x,.35)
  f.lm[13+j]=mark(x-sign*(i*.12-.1)*.25,.41-.018*i)
  return f
 })
}
test('short hooks on either side are measured once across frame rates',()=>{
 for(const side of ['L','R'])for(const step of [33,65]){
  const cue={pad:true,side,name:'HOOK',at:0,until:900,trackedFrames:0}
  const score=createScorer(),results=[]
  for(const f of hookFrames(side,step)){
   const form=shortHook(cue,f)&&'drive'
   const hit=score({cue,now:f.t,kind:'arm',stance:'southpaw',form,seen:true})
   if(hit)results.push(hit)
  }
  assert.deepEqual(results,['extension'])
 }
})
test('ignore kick balance, opposite hand, weak wrist, slow reach and lateral steps',()=>{
 for(const action of ['kick','opposite','lost','slow','step']){
  const cue={side:'R',name:'HOOK',at:0}
  const frames=hookFrames(action==='opposite'?'L':'R',action==='slow'?105:40)
  for(const [i,f] of frames.entries()){
   if(action==='kick')f.lm[25][1]=.6
   if(action==='lost')f.lm[16][3]=.2
   if(action==='step')for(const k of [11,12,23,24])f.lm[k][0]+=.025*i
   assert.equal(shortHook(cue,f),false,action)
  }
 }
})
