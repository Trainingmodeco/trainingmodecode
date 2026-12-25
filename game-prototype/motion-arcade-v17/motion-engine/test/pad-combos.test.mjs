import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import * as combos from '../../dist/padwork/combos.mjs'
import { attack, place, layout } from '../../dist/padwork/choreography.mjs'

const page=readFileSync(new URL('../../dist/padwork/index.html',import.meta.url),'utf8')
function block(first,next){
  const a=page.indexOf(first),b=page.indexOf(next,a+first.length)
  assert.ok(a!==-1&&b>a,first)
  return page.slice(a,b)
}
const disciplines=['boxing','kickboxing','muay-thai','mma']
// Run the live round functions with a deterministic clock and sensor input.
// Only presentation and persistence are stubbed. No browser required.
function session(discipline,tier,stance='southpaw',mode='touch',warming=false){
  const env={TMCombos:combos,discipline,tier,stance,mode,warming,URLSearchParams,location:{search:''},
    document:{querySelectorAll:()=>[]},localStorage:{getItem:()=>null,setItem:()=>{}},
    setCue(){},setHand(){},say(){},tone(){},tally(){},recordPadCue(){},cueSequence(){}}
  return runInNewContext(`
    const state='round',pauseAt=null,defenseGap=()=>2,pose={},punchHands={},pace={pad:1,gap:1},end=60000
    const padWindow=()=>2100,padDiscipline=()=>discipline,CAMERA_FRAME_GRACE=300
    let active=null,reaction=null,next=0,lastLabel='',spoken='',defenseFlash=null,untilDefense=2
    let pendingCounter,drill='combo',comboDeck,defenseDeck,group,previousCombo=-1,openingCombo=-1,rng=()=>.31
    const defensiveCue=()=>!!active?.contacts
    ${block("const calls=['JAB'","function shuffled(")}
    ${block('const labels={JAB:', 'const sub=')}
    ${block('const DEF=[','const checkSide=')}
    const COUNTERS={}
    ${block('const PADS={','let key=KEYS')}
    ${block('function plan(name,st)','const kickPad=')}
    const TMDisc={configs:DISC,strikes:S}
    ${block('function freshRound()','function tally(')}
    const out=freshRound()
    ${block('let deckSets=', 'const screenSide=')}
    ${block('function newCall(now,forced','function finish(early=false)')}
    ${block('const WINDOW={kick:', 'function controls(on)')}
    ${block("Object.assign(labels,{OVERHAND:", "window.padSettings=function")}
    ${block('const ACCEPT=[','/* Defence readings')}
    setComboTier(tier);resetMixed()
    ;({hit,miss,settleCombo,mixedCue,startCombo,newCall,family,out,sets:deckSets,get active(){return active},
       get group(){return group},get next(){return next},get allowed(){return new Set([...calls,...(DISC[discipline].pool||[]),...DISC[discipline].seq.flat(),...(discipline==='boxing'?['OVERHAND','LEAD BODY HOOK']:[])])}})
  `,env)
}
for(const d of disciplines)for(const [tier,max] of Object.entries(combos.limits)){
 test(d+' '+tier+' includes each length and only supported moves, with immediate transitions in either stance',()=>{
  for(const st of ['orthodox','southpaw']){
    const s=session(d,tier,st)
    const lengths=Array.from({length:max-1},(_,i)=>i+2)
    const deck=combos.schedule(s.sets,()=>.7)
    assert.equal(new Set(deck).size,s.sets.length)
    assert.deepEqual([...new Set(s.sets.map(a=>a.length))].sort(),lengths)
    assert.deepEqual(deck.slice(0,max-1).map(id=>s.sets[id].length).sort(),lengths)
    let expectedScore=0
    for(let n=0;n<deck.length;n++){
      assert.ok(s.startCombo(10))
      const moves=s.group.moves
      let now=10
      for(const [i,name] of moves.entries()){
        assert.ok(s.allowed.has(name)&&s.family(name),d+' '+name)
        assert.equal(s.active.at,now)
        assert.equal(s.active.name,name)
        assert.equal(s.active.comboStep,i+1)
        assert.equal(s.active.comboSize,moves.length)
        if(name==='JAB')assert.equal(s.active.side,st==='southpaw'?'R':'L')
        for(const a of ['male','female']){
          const p=place(attack(d,s.active),a,d,layout(340,600))
          assert.ok(p.x>0&&p.x<340&&p.y>65&&p.y<540)
        }
        assert.equal(s.out.score,expectedScore)
        now+=123
        assert.ok(s.hit(now))
      }
      expectedScore+=100*moves.length
      assert.equal(s.active,null)
      assert.equal(s.out.score,expectedScore)
      assert.equal(s.out.combosClean,n+1)
      assert.ok(s.next>now)
    }
  }
 })
}
test('every possible hit/miss pattern on two to six calls awards full, half or zero exactly once',()=>{
 for(let n=2;n<=6;n++)for(let bits=0;bits<2**n;bits++){
   const g=combos.open(0,Array(n).fill('JAB'))
   for(let i=0;i<n;i++)combos.mark(g,bits&(1<<i))
   assert.equal(combos.close(g).points,bits===0?0:bits===2**n-1?n*100:n*50)
   assert.equal(combos.close(g),null)
 }
})
test('timed misses snap straight to the next cue, settle once, and do not change standalone counter scoring',()=>{
 for(const d of disciplines){
   const s=session(d,'hard')
   s.startCombo(500);s.hit(601)
   const t=s.active.until
   s.miss(t)
   assert.equal(s.active.at,t)
   assert.equal(s.active.comboStep,3)
   for(let i=0;i<4;i++)s.hit(t+150*(i+1))
   assert.equal(s.out.combosHalf,1)
   assert.equal(s.out.padsHit,5)
   assert.equal(s.out.score,300)
   s.settleCombo()
   assert.equal(s.out.score,300)
   s.newCall(14000,'JAB',true)
   s.hit(14200)
   assert.equal(s.out.counterHits,1)
   assert.equal(s.out.combosSeen,1)
   assert.equal(s.out.comboPoints,300)
   assert.equal(s.out.score,420)
 }
})
test('tracker dropout retries the current call, and warm-up has no points',()=>{
 for(const warm of [true,false]){
   const s=session('muay-thai','easy','southpaw','camera',warm)
   s.startCombo(0);s.hit(100)
   const call=s.active.name
   s.miss(s.active.until)
   assert.equal(s.out.miss,0)
   s.mixedCue(s.next)
   assert.equal(s.active.name,call)
   assert.equal(s.active.comboStep,2)
   s.hit(s.active.at+190);s.hit(s.active.at+220)
   assert.equal(s.out.score,warm?0:300)
   assert.equal(s.out.combosSeen,warm?0:1)
 }
})
test('insufficient time selects a shorter combo or waits, with no partial double-count on early exit',()=>{
 const s=session('boxing','hard')
 assert.equal(s.startCombo(58000),false)
 assert.ok(s.startCombo(55000))
 assert.equal(s.group.moves.length,2)
 s.hit(55300);s.settleCombo();s.settleCombo()
 assert.equal(s.out.score,100);assert.equal(s.out.combosSeen,1)
})
