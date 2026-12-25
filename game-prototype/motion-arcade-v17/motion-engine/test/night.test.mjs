import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {measure,createRange} from '../../dist/night/range.mjs'
import {tempoFor,compareTempo} from '../../dist/night/tempo.mjs'

function harness(move,fps=30){
 const tracker=createRange(move),events=[]
 let t=0
 function frame(depth,overrides={}){
  const r=tracker.step(t,depth==null?null:{y:.4+.15*depth,angle:170-depth*80,size:.33,top:depth<.1,split:move==='LUNGE'?depth*.15:0,...overrides})
  if(r.event)events.push(r)
  t+=1000/fps;return r
 }
 function hold(n,d){for(let j=0;j<Math.round(n*fps);j++)frame(d)}
 function cycle([a,b,c],depth=1){
  for(let j=0;j<a*fps;j++)frame(depth*j/(a*fps))
  hold(b,depth)
  for(let j=0;j<c*fps;j++)frame(depth*(1-j/(c*fps)))
  hold(.4,0)
 }
 hold(1,0);cycle([1,0,1])
 assert.equal(events.filter(r=>r.event==='calibrated').length,1)
 assert.equal(events.filter(r=>r.event==='rep').length,0)
 return {cycle,frame,hold,tracker,events}
}
for(const move of ['SQUAT','LUNGE','PUSHUP']){
 for(const fps of [15,30,60]){
  test(move+' timing at '+fps+' fps',()=>{
   for(let l=0;l<3;l++){
    const {cycle,events}=harness(move,fps)
    for(let i=0;i<6;i++){
     const plan=tempoFor(l,i)
     cycle(plan)
     const reps=events.filter(r=>r.event==='rep')
     assert.equal(reps.length,i+1)
     assert.ok(compareTempo(reps.at(-1).timing,plan,l).every(f=>f.ok),JSON.stringify({move,l,plan,actual:reps.at(-1).timing}))
    }
   }
  })
 }
 test(move+' partial, jitter, hold, recovery and full return',()=>{
  const {cycle,frame,hold,tracker,events}=harness(move)
  for(let j=0;j<60;j++)frame(.035*Math.sin(j))
  cycle([1,0,1],.48)
  assert.equal(events.filter(r=>r.event==='partial').length,1)
  hold(.4,.6);hold(.6,null);hold(.7,.8)
  assert.equal(tracker.stage,'recover')
  hold(.9,0)
  assert.equal(tracker.stage,'ready')
  for(let j=0;j<30;j++)frame(j/30)
  hold(.8,1);hold(.2,null);hold(.4,1)
  assert.equal(events.filter(r=>r.event==='rep').length,0)
  for(let j=0;j<30;j++)frame(1-j/30)
  hold(.6,0)
  cycle([2,1,1])
  assert.equal(events.filter(r=>r.event==='rep').length,2)
 })
}
for(const [id,expected] of [['115339',18],['115657',8]]){
 const data=JSON.parse(fs.readFileSync(new URL('./data/'+id+'.json',import.meta.url)))
 test('Recording '+data.movement+' includes one unscored practice rep',()=>{
  const r=createRange(data.movement),events=[]
  for(const frame of data.frames){
   const v=r.step(frame.t,measure({...frame,aspect:data.size[0]/data.size[1]},data.movement))
   if(['calibrated','rep'].includes(v.event))events.push([v.event,frame.t])
  }
  assert.equal(events.length,expected)
  assert.equal(events[0][0],'calibrated')
  events.forEach(([,t],i)=>assert.ok(t>data.reps[i][1]&&t<data.reps[i][1]+850))
 })
}
test('One bad frame cannot complete a squat, and a held bottom counts only on return',()=>{
 const {events,frame,hold}=harness('SQUAT')
 frame(1);hold(1,0)
 assert.equal(events.filter(r=>r.event==='rep').length,0)
 for(let j=0;j<=30;j++)frame(j/30)
 hold(3,1)
 assert.equal(events.filter(r=>r.event==='rep').length,0)
 for(let j=0;j<=30;j++)frame(1-j/30)
 hold(1,0)
 assert.equal(events.filter(r=>r.event==='rep').length,1)
})
test('Reversing early during countdown requires a stable reset',()=>{
 const {tracker,hold,events}=harness('SQUAT')
 tracker.hold(true);hold(.5,.75)
 assert.equal(tracker.stage,'recover')
 hold(1,0)
 assert.equal(tracker.stage,'ready')
 assert.equal(events.filter(r=>r.event==='rep').length,0)
})

import {inspectFrame} from '../../dist/night/range.mjs'
test('Side view works with the far side obscured and flags a missing ankle',()=>{
 const lm=[]
 for(const [i,y] of [[11,.1],[23,.4],[25,.62],[27,.86]])lm[i]=[.5,y,0,.98]
 const good=inspectFrame({lm},'SQUAT')
 assert.ok(good.sample.top)
 assert.equal(good.hint,'')
 lm[27][3]=.1
 const bad=inspectFrame({lm},'SQUAT')
 assert.equal(bad.sample,null)
 assert.match(bad.hint,/ankles/)
 lm[28]=[.5,.85,0,.93]
 assert.match(inspectFrame({lm},'SQUAT').hint,/one entire side/)
})
test('Push-up guidance checks the wrist, not the ankle',()=>{
 const lm=[]
 for(const i of [11,13,23])lm[i]=[.5,.4,0,.9]
 assert.match(inspectFrame({lm},'PUSHUP').hint,/wrists/)
 assert.match(inspectFrame({lm:null},'PUSHUP').hint,/Step into view/)
})
test('One spurious angle cannot turn vertical translation into a rep',()=>{
 const {frame,events}=harness('SQUAT')
 for(let j=0;j<=60;j++)frame(1-Math.abs(30-j)/30,{angle:j===30?80:170})
 assert.equal(events.filter(e=>e.event==='rep').length,0)
 assert.ok(events.some(e=>e.reason==='joints'))
})
test('Sustained framing change resets range and requires another practice rep',()=>{
 const {frame,cycle,events,tracker}=harness('SQUAT')
 cycle([1,0,1])
 for(let j=0;j<20;j++)frame(0,{size:.5})
 assert.equal(tracker.stage,'ready')
 for(let j=0;j<12;j++)frame(0,{size:.5})
 assert.equal(tracker.stage,'setup')
 assert.equal(events.filter(e=>e.event==='moved').length,1)
 assert.equal(events.filter(e=>e.event==='rep').length,1)
})
test('Short gap preserves the rep, prolonged loss cannot count a return',()=>{
 const {frame,hold,events}=harness('PUSHUP')
 for(const gap of [.15,.55]){
  for(let j=0;j<30;j++)frame(j/30)
  hold(.2,1);hold(gap,null);hold(.2,1)
  for(let j=0;j<30;j++)frame(1-j/30)
  hold(1,0)
 }
 assert.equal(events.filter(e=>e.event==='rep').length,1)
 assert.ok(events.some(e=>e.event==='restored'))
})
test('Unstable size cannot set a baseline',()=>{
 const r=createRange('LUNGE')
 for(let i=0;i<45;i++)r.step(i*33,{top:true,y:.5,size:i%2?.3:.5,angle:170,split:0})
 assert.equal(r.stage,'setup')
})
