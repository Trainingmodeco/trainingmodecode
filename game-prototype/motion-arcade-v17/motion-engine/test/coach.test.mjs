import test from 'node:test'
import assert from 'node:assert/strict'
import {cues,verdict} from '../../dist/night/coach.mjs'
import {rank} from '../../dist/night/rank.mjs'
test('All six-rep patterns yield valid feedback and isolate streaks',()=>{
 for(let mask=0;mask<64;mask++){
  const reps=[]
  for(let n=1;n<=6;n++){
   const hit=!!(mask&(1<<(n-1)))
   reps.push(hit)
   const {streak}=rank(reps)
   const key=verdict([{ok:hit,delta:-1}],streak,n)
   assert.ok(cues[key])
   assert.equal(key,!hit?'fast':n===5?'last':streak>=3?'streak':'perfect')
  }
 }
})
test('Coach prioritizes largest timing miss and all cue frames exist',()=>{
 assert.equal(verdict([{ok:false,delta:-1},{ok:false,delta:2}],0,3),'slow')
 assert.equal(Object.keys(cues).length,15)
 for(const [title,line,art,body] of Object.values(cues))assert.ok(title&&line&&art>=0&&art<=3&&body>=-1&&body<=5)
})
