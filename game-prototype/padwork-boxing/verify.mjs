import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const js=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
let now=0,cameraCalls=0;
const voiceCalls=[];const elements={}, mk=()=>({style:{},dataset:{},setAttribute(){},classList:{toggle(){}},children:[],focus(){},pause(){},showModal(){this.open=true},close(){this.open=false},replaceChildren(...kids){this.children=kids},append(){},textContent:'',clientWidth:390,clientHeight:540,getContext:()=>({setTransform(){}})});
const context={document:{querySelectorAll:()=>[],getElementById:id=>elements[id]??=mk(),addEventListener(){},createElement:mk},
 window:{speechSynthesis:true},speechSynthesis:{cancel(){},getVoices:()=>[],speak:u=>voiceCalls.push(u.text)},SpeechSynthesisUtterance:class{constructor(text){this.text=text}},voiceCalls,performance:{now:()=>now},isSecureContext:true,navigator:{mediaDevices:{getUserMedia(){cameraCalls++;return Promise.reject({name:'NotAllowedError'})}}},
 matchMedia:()=>({matches:true}),requestAnimationFrame(){},addEventListener(){},ResizeObserver:class{observe(){}},Image:class{},devicePixelRatio:1,
 assert,getCameraCalls:()=>cameraCalls,setClock:v=>now=v};
vm.createContext(context);
await vm.runInContext(js+`
(async()=>{
 assert.equal(stance,'southpaw');
 assert.equal(pace.label,'Slowest');assert.equal($('paceSlider').value,'0');
 assert.ok(padWindow(true)>4000);assert.ok(defenseDuration(DEF[0])>3000);
 assert.deepEqual(defenseControls('slip'),['left','right']);
 assert.deepEqual(defenseControls('duck'),['duck']);assert.deepEqual(defenseControls('block'),['block']);
 assert.deepEqual(defenseControls('cover'),['cover-left','cover-right']);
 setPace(2);assert.equal(pace.label,'Normal');assert.equal(padWindow(true),RULE.window);

 for(const [st,lead,rear] of [['southpaw','R','L'],['orthodox','L','R']]){
  assert.equal(expected('JAB',st),lead);assert.equal(expected('HOOK',st),lead);
  assert.equal(expected('CROSS',st),rear);assert.equal(expected('BODY',st),rear);
  setStance(st);assert.ok($('stanceRead').textContent.startsWith(handName(lead)[0]+handName(lead).slice(1).toLowerCase()));
 }
 assert.equal(contain(0,0,640,480,360,640).x,360);
 assert.equal(contain(0,0,640,480,360,640).y,185);
 assert.equal(contain(1,1,480,640,640,360).x,185);
 assert.equal(inFrame({x:.5,y:.99,visibility:1},31),false);
 assert.equal(inFrame({x:.5,y:.9,visibility:.20},31),false);
 assert.equal(angle({x:0,y:1,z:0},{x:0,y:0,z:0},{x:1,y:0,z:0}),90);
 const arm={arm:[0,0,-.30],reach:.30,elbow:99,knee:158,foot:.02,height:.05};
 const base={L:arm,R:arm,yaw:0,hipYaw:0};
 const extension={...arm,arm:[.04,.05,-.74],elbow:160,reach:.75};
 const jab={...base,R:extension};
 assert.ok(matchStrike('JAB','R',base,base,jab,base,47));
 assert.equal(matchStrike('JAB','L',base,base,jab,base,47),false);
 assert.equal(matchStrike('JAB','R',base,base,jab,jab,47),false);
 assert.equal(matchStrike('JAB','R',base,base,jab,base,400),false);
 assert.equal(matchStrike('CROSS','R',base,base,jab,base,47),false);
 assert.ok(matchStrike('CROSS','R',base,base,{...jab,hipYaw:.19},base,47));
 assert.ok(matchStrike('HOOK','L',base,base,{...base,yaw:.32,L:{...arm,arm:[.34,.08,-.43]}},base,47));
 const body={...base,R:{...arm,arm:[.20,.38,-.5],height:.38,knee:144}};
 assert.ok(matchStrike('BODY','R',base,base,body,base,47));
 assert.equal(motionRange([1,2,3]),'—');
 assert.equal(motionRange(Array.from({length:101},(_,i)=>i)),'90°');
 $('camera').onclick();assert.ok($('privacy').open);$('cancel').onclick();assert.equal(getCameraCalls(),0);
 $('touch').onclick();assert.equal(state,'count'); draw=()=>{};
 setClock(3001);frame(3001);setClock(3500);frame(3500);target.onclick();assert.equal(out.hit,1);
 setClock(63002);frame(63002);assert.equal(state,'result');$('again').onclick();
 $('camera').onclick();await $('accept').onclick();assert.equal(getCameraCalls(),1);assert.ok(info.textContent.includes('NOT ALLOWED'));
 const pt=(x,y,z=0)=>({x,y,z,visibility:1,presence:1});
 const images=Array.from({length:33},()=>pt(.5,.5));
 const advice=l=>framingAdvice(l,Array.from({length:33},(_,i)=>inFrame(l?.[i],i)),!!l);
 assert.equal(advice(null).level,'red');assert.equal(advice(null).prompt,'Step into view');
 assert.equal(advice(images.map(p=>({...p,x:.8}))).prompt,'Move a little to your right');
 assert.equal(advice(images.map(p=>({...p,x:.2}))).prompt,'Move a little to your left');
 assert.equal(advice(images.map((p,i)=>i===0?{...p,y:.04}:i===24?{...p,y:.94}:p)).prompt,'Back up a little');
 assert.equal(advice(images).level,'yellow');
 const points=Array.from({length:33},()=>pt(.03,0,.1));
 const overrides={0:pt(0,-.75),11:pt(-.2,-.5),12:pt(.2,-.5),13:pt(-.2,-.28),14:pt(.2,-.28),15:pt(-.2,-.50,-.21),16:pt(.2,-.50,-.21),23:pt(-.14,0),24:pt(.14,0),25:pt(-.14,.42),26:pt(.14,.42),27:pt(-.14,.77),28:pt(.14,.77),29:pt(-.14,.80,.05),30:pt(.14,.80,.05),31:pt(-.14,.80,-.11),32:pt(.14,.80,-.11)};
 for(const [i,p] of Object.entries(overrides))points[i]=p;
 const ok=images.map(inFrame);
 assert.ok(features(points,ok));
 const cropped=images.map((p,i)=>i>=25?{...p,y:1.1,visibility:.1}:p);
 const upper=features(points,cropped.map(inFrame));
 assert.ok(upper);assert.ok(Number.isNaN(upper.L.hip));assert.ok(Number.isNaN(upper.R.ankle));assert.equal(upper.L.kneePos,null);
 const kneeOnly=images.map((p,i)=>i>=27?{...p,y:1.1,visibility:.1}:p);
 const withKnees=features(points,kneeOnly.map(inFrame));
 assert.ok(withKnees.L.kneePos);assert.ok(Number.isFinite(withKnees.L.hip));assert.ok(Number.isNaN(withKnees.L.knee));
 const withRightLeg=features(points,images.map((p,i)=>i===27?{...p,visibility:.1}:p).map(inFrame));
 assert.ok(Number.isNaN(withRightLeg.L.knee));assert.ok(Number.isFinite(withRightLeg.R.knee));
 const record={rom:{}};motionRecord(record,upper,upper);assert.equal(record.rom.Rankle,undefined);
 motionRecord(record,features(points,ok),upper);assert.equal(record.rom.Rankle.length,1);assert.equal(record.rom.RfootTurn.length,1);
 ok[15]=false;assert.equal(features(points,ok),null);
 let current=cropped;
 v.readyState=3;v.videoWidth=640;v.videoHeight=480;
 tracker={detectForVideo:()=>({landmarks:[current],worldLandmarks:[points]})};
 state='frame';mode='camera';sound=true;
 const step=t=>{setClock(t);v.currentTime=t/1000;detect(t);};
 step(65000);assert.equal($('frameGuide').dataset.level,'yellow');assert.equal($('guidePrompt').textContent,'Hold your guard');
 for(let t=65080;t<=66040;t+=80)step(t);
 assert.equal($('frameGuide').dataset.level,'green');assert.equal(state,'frame');assert.ok(voiceCalls.includes('Good. Get ready.'));
 for(let t=66120;t<=67800;t+=80)step(t);assert.equal(state,'count');assert.equal(marks.filter(Boolean).length,25);
 setClock(stamp+400);frame(stamp+400);assert.equal($('guidePrompt').textContent,'3');
 setClock(stamp+3001);frame(stamp+3001);assert.equal(state,'round');assert.equal($('frameGuide').hidden,true);
 let t=end-RULE.round+600;step(t);frame(t);assert.ok(active);const before=end;
 current=images;step(t+=80);assert.equal(marks.filter(Boolean).length,33);
 current=kneeOnly;step(t+=80);assert.equal(marks.filter(Boolean).length,27);assert.ok(active);assert.equal(pauseAt,null);
 current=cropped;step(t+=80);assert.ok(active);assert.equal(pauseAt,null);
 current=cropped.map((p,i)=>i===15?{...p,visibility:.10}:p);step(t+=80);
 assert.equal(active,null);assert.equal(out.skipped,1);assert.equal(out.miss,0);assert.equal(pauseAt,t);
 current=cropped;for(let n=0;n<32;n++)step(t+=80);
 assert.equal(pauseAt,null);assert.ok(end>before);
 const neutral={x:.5,y:.4,scale:.3,shell:false}, side=(dx,dy=0,shell=false)=>({...neutral,x:neutral.x+dx,y:neutral.y+dy,shell});
 assert.equal(classifyDefense('slip',-1,side(-.10),neutral),'outside');
 assert.equal(classifyDefense('slip',-1,side(.10),neutral),'inside');
 assert.equal(classifyDefense('slip',1,side(.10),neutral),'outside');
 assert.equal(classifyDefense('slip',1,side(-.10),neutral),'inside');
 assert.equal(classifyDefense('slip',-1,side(-.02),neutral),null);
 assert.equal(classifyDefense('duck',-1,side(0,.10),neutral),'duck');
 assert.equal(classifyDefense('block',-1,side(0,0,true),neutral),'block');
 assert.equal(ATTACK_FRAMES.hook.length,6);
 assert.ok(defenseClip({...DEF[2],at:100},1270).pose[2]>.55);
 assert.ok(defenseClip({...DEF[3],at:100},2130).side>0);
 setDrill('defense');setClock(90000);begin('touch');runRound(93000);
 defIndex=3;defenseCue(94000);
 touchDefense('block',95000);advanceDefense(95170);assert.equal(out.score,75);assert.equal(active.index,1);
 touchDefense('block',96031);advanceDefense(96031);assert.equal(out.score,25);assert.equal(out.defense.late,1);
 setClock(98000);begin('touch');runRound(101000);defIndex=0;defenseCue(102000);touchDefense('right',103100);advanceDefense(103200);assert.equal(out.score,50);
 // Camera samples are taken before contact; dropping guard supersedes a previous good sample.
 mode='camera';state='round';track=true;out=freshRound();viewPose=neutral;
 defIndex=3;defenseCue(110000);viewPose=side(0,0,true);sampleDefense(111040);
 viewPose=neutral;sampleDefense(111125);viewPose=side(0,0,true);sampleDefense(111180);advanceDefense(111180);
 assert.equal(out.score,-50);assert.equal(out.defense.late,1);
 viewPose=side(0,0,true);sampleDefense(111970);advanceDefense(112030);assert.equal(out.score,25);assert.equal(out.defense.block,1);
 // Recenter freezes the clock and preserves score, and resets the camera baseline on resume.
 const prevEnd=end;setClock(112120);$('recenter').onclick();assert.equal(pauseAt,112120);assert.equal(out.score,25);
 current=cropped;for(let t=112200;t<=115000;t+=80)step(t);assert.equal(pauseAt,null);assert.ok(end>prevEnd);assert.equal(out.score,25);
 // Camera warm-up uses the same actions but never adds or deducts points.
 showSetup();$('warmup').checked=true;setClock(120000);begin('camera');runRound(123000);
 assert.ok(warming);assert.equal(end,133000);recordDefense('block',124000);recordDefense('late',124900);assert.equal(out.score,0);assert.equal(out.hit,0);
 frame(133001);assert.equal(state,'count');assert.equal(warming,false);assert.equal(warmDone,true);
 frame(136100);assert.equal(state,'round');assert.equal(end,196100);

 assert.equal(BOX_SEQUENCES.length,10);
 assert.equal(new Set(BOX_SEQUENCES.map(x=>x.join(','))).size,10);
 for(const seq of BOX_SEQUENCES){assert.ok(seq.length>=2&&seq.length<=3);assert.ok(seq.every(n=>calls.includes(n)));}
 const order=variedDeck(10,0,()=>.9999);assert.equal(new Set(order).size,10);assert.notEqual(order[0],0);
 assert.notEqual(variedDeck(10,-1,()=>0).join(','),variedDeck(10,-1,()=>.9999).join(','));
 showSetup();setDrill('combo');setClock(200000);begin('touch');runRound(203000);
 comboDeck=[0,1];defenseDeck=[0,1];untilDefense=1;
 setClock(203500);frame(203500);assert.equal(active.name,'JAB');assert.equal(active.comboStep,1);assert.equal(active.comboSize,2);
 target.onclick();assert.equal(out.padsHit,1);assert.equal(out.saves,0);
 setClock(204050);frame(204050);assert.equal(active.name,'CROSS');assert.equal(active.comboStep,2);
 target.onclick();assert.equal(out.combosClean,1);assert.equal(out.combosSeen,1);
 setClock(204780);frame(204780);assert.ok(defensiveCue());assert.equal(active.side,-1);
 const firstAt=active.at;
 target.onclick();assert.equal(out.padsHit,2);assert.equal(active.at,firstAt);
 touchDefense('left',firstAt+1100);setClock(firstAt+1201);frame(firstAt+1201);
 assert.equal(out.saves,1);assert.equal(out.defense.outside,1);
 setClock(firstAt+1700);frame(firstAt+1700);
 setClock(firstAt+1920);frame(firstAt+1920);assert.equal(active.name,'CROSS');assert.equal(active.counter,true);
 target.onclick();assert.equal(out.counterHits,1);assert.equal(out.counterSeen,1);
 untilDefense=1;setClock(firstAt+2660);frame(firstAt+2660);assert.equal(active.name,'JAB');
 assert.equal(active.comboSize,3);assert.equal(active.comboStep,1);assert.ok(!active.counter);
 assert.equal(expected('LEAD UPPERCUT','southpaw'),'R');assert.equal(expected('REAR HOOK','orthodox'),'R');
 assert.equal(expected('REAR UPPERCUT','southpaw'),'L');assert.equal(expected('LEAD UPPERCUT','orthodox'),'L');
 const lifted={...base,R:{...arm,arm:[.12,-.32,-.45],elbow:105,reach:.43,height:-.15}};
 assert.equal(matchStrike('LEAD UPPERCUT','R',base,base,lifted,base,48),true);
 assert.equal(matchStrike('REAR UPPERCUT','L',base,base,lifted,base,48),false);
 assert.equal(matchStrike('LEAD UPPERCUT','R',base,base,jab,base,48),false);
 assert.equal(classifyDefense('cover',-1,side(-.06,.05,true),neutral),'cover');
 assert.equal(classifyDefense('cover',1,side(-.06,.05,true),neutral),null);
 assert.equal(classifyDefense('cover',-1,side(-.06,.05,false),neutral),null);
 assert.equal(classifyDefense('slip',-1,side(-.02,.05,true),neutral),null);
 assert.equal(DEF.length,6);
 active={...DEF[3]};const hiddenNose=images.map((p,i)=>i===0?{...p,visibility:.02}:p);
 assert.ok(inFrame(boxingHeadFallback(hiddenNose,points)[0][0],0));
 active={...DEF[0]};assert.equal(inFrame(boxingHeadFallback(hiddenNose,points)[0][0],0),false);
 active=null;

 assert.equal(Object.keys(moveClips).length,12);
 for(const m of Object.values(moveClips)){
  assert.equal(m.seq.length,m.ms.length);assert.ok(m.ms.every(n=>n>0));
  assert.ok(m.seq.every(key=>/^[bme][0-3][0-3]$/.test(key)));
  if(Number.isInteger(m.contact))assert.equal(contactFrame(m,1170,1170),m.seq[m.contact]);
 }
 assert.equal(moveFrame(moveClips.shell,270),'e21');
 assert.equal(moveFrame(moveClips.defLeft,280),'e30');
 assert.equal(moveFrame(moveClips.defRight,280),'e31');
 for(const k of ['leadUpper','rearUpper'])assert.ok(moveClips[k].seq.length>=6);

 showSetup();setDrill('combo');setPace(0);setClock(230000);begin('touch');runRound(233000);
 assert.equal(end,293000);defenseCue(234000,DEF[0]);assert.equal(active.contacts[0],2820);
 touchDefense('duck',234020);assert.equal(active.touch,null);
 touchDefense('left',234020);assert.equal(active.touch.result,'outside');
 advanceDefense(235210);assert.equal(out.saves,0);
 advanceDefense(236821);assert.equal(out.saves,1);
 setClock(238000);newCall(238000,'JAB',true);assert.ok(active.until-238000>4000);assert.equal(active.counter,true);
 setPace(3);assert.ok(padWindow(true)<RULE.window);assert.ok(defenseDuration(DEF[0])<DEF[0].length);

})()`,context);
console.log('PASS — four-step pacing, per-cue touch buttons, both stance mappings, ten distinct shuffled combos, contiguous cue progress, varied defense-to-counter sequence, uppercut classification, cover directions, partial shell occlusion fallback, Defense scoring and late blocks, six-keyframe hook, unscored warm-up, score-preserving Recenter, red/yellow/green mirrored setup, ready speech, avatar countdown, waist-up start, optional knee/foot tracking across a live cue, motion classification fixtures, wrong hand and stationary rejection, loss/pause/recovery without a miss, ROM, camera consent/denial, and touch scoring.');
