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
 assert.equal(stance,'orthodox'); // founder's default since 2026-12-18: jab = left hand
 // Verify the rendered layers and view switch, without assuming camera hardware.
 const draws=[],fades=[],stack=[];
 Object.assign(ctx,{globalAlpha:1,clearRect(){},fillRect(){},beginPath(){},stroke(){fades.push(this.globalAlpha)},fill(){},arc(){},ellipse(){},moveTo(){},lineTo(){},drawImage(){draws.push(this.globalAlpha)},save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()}});
 imgs.male.complete=true;imgs.male.naturalWidth=256;
 mode='camera';state='round';pauseAt=null;draw(100,geometry());
 assert.equal(arena.dataset.view,'trainer');assert.deepEqual(draws,[1]);assert.equal(fades.at(-1),.15);
 pauseAt=101;draw(102,geometry());assert.equal(arena.dataset.view,'framing');assert.equal(draws.length,1);assert.equal(fades.at(-1),1);
 pauseAt=null;state='count';draw(103,geometry());assert.equal(arena.dataset.view,'framing');assert.equal(draws.length,1);
 mode='touch';state='round';draw(104,geometry());assert.equal(arena.dataset.view,'game');assert.equal(draws.at(-1),1);
 state='setup';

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
 const arm={arm:[0,0,-.30],reach:.30,elbow:99,centerOffset:.27,knee:158,foot:.02,height:.05};
 const base={L:arm,R:arm,yaw:0,hipYaw:0};
 const extension={...arm,arm:[.04,.05,-.74],elbow:160,reach:.75};
 const jab={...base,R:extension};
 assert.ok(matchStrike('JAB','R',base,base,jab,base,47));
 assert.equal(matchStrike('JAB','L',base,base,jab,base,47),false);
 assert.equal(matchStrike('JAB','R',base,base,jab,jab,47),false);
 assert.equal(matchStrike('JAB','R',base,base,jab,base,400),false);
 assert.equal(matchStrike('CROSS','R',base,base,jab,base,47),false);
 assert.ok(matchStrike('CROSS','R',base,base,{...jab,hipYaw:.19},base,47));
 for(const st of ['southpaw','orthodox']){
  assert.equal(padFor('JAB',expected('JAB',st)),'center');
  assert.equal(padFor('CROSS',expected('CROSS',st)),'center');
 }
 assert.equal(padFor('BODY','R'),'low');assert.equal(padFor('HOOK','L'),'left');
 assert.equal(padFor('REAR HOOK','R'),'right');
 const sideShot={...jab,hipYaw:.19,R:{...extension,centerOffset:.90}};
 assert.equal(matchStrike('JAB','R',base,base,sideShot,base,47),false);
 assert.equal(matchStrike('CROSS','R',base,base,sideShot,base,47),false);
 for(const [w,h] of [[360,430],[900,600]]){
  rect={w,h};
  for(const [a,fraction] of [['male',.14],['female',.165]]){
   avatar=a;
   const g=geometry(), center=g.points.center;assert.equal(center.x,w/2);
   assert.ok(Math.abs(center.y-(g.y+g.h*fraction))<.01);
   assert.ok(center.y<g.points.left.y&&center.y<g.points.right.y);
  }
 }
 rect={w:390,h:540};avatar='male';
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
 assert.ok(active);assert.equal(pauseAt,null);
 const sameCue=active;current=cropped;step(t+=80);assert.equal(active,sameCue);assert.equal(pauseAt,null);
 current=cropped.map((p,i)=>i===15?{...p,visibility:.10}:p);
 for(let i=0;i<4;i++)step(t+=80);
 assert.equal(active,null);assert.equal(out.skipped,1);assert.equal(out.miss,0);assert.equal(pauseAt,t);
 current=cropped;for(let n=0;n<32;n++)step(t+=80);
 assert.equal(pauseAt,null);assert.ok(end>before);

 // Camera path fixtures: actual hit region, motion history, and both stances.
 const point=(x,y,now,screenReach=.4,elbow=85,extra={})=>({x,y,now,scale:100,screenReach,elbow,...extra});
 const ring={x:150,y:142,r:26}, a0=point(102,180,0), a1=point(116,162,34,.51,94), a2=point(148,141,67,.62,103);
 for(const name of ['JAB','CROSS','HOOK','REAR UPPERCUT','BODY']){
  assert.equal(cameraPunchContact(name,a0,a1,a2,ring).contact,true);
 }
 assert.equal(cameraPunchContact('JAB',a0,a1,{...a2,y:194},ring).contact,false);
 assert.equal(cameraPunchContact('JAB',a0,a2,{...a2,now:100},ring).contact,false);
 assert.equal(cameraPunchContact('JAB',a0,a1,{...a2,now:250},ring).contact,false);
 const thru=point(184,142,70,.65,108), near=point(109,142,34,.50,93);
 assert.equal(cameraPunchContact('JAB',a0,near,thru,ring).contact,true);
 assert.equal(cameraPunchContact('JAB',point(150,142,0),point(150,142,33),point(150,142,66),ring).contact,false);
 // Fist edge can clip the ring; estimates never act as scoring endpoints.
 const edge=point(148,172,67,.63,104,{radius:9});
 assert.equal(cameraPunchContact('JAB',a0,a1,edge,ring).contact,true);
 assert.equal(cameraPunchContact('JAB',a0,a1,{...edge,radius:0},ring).contact,false);
 assert.equal(cameraPunchContact('JAB',a0,a1,{...edge,assisted:true},ring).contact,false);
 assert.equal(cameraPunchContact('JAB',a0,{...a1,assisted:true},edge,ring).contact,false);
 const patch=(x,kind)=>{
  const f={w:80,h:60,ox:0,oy:0,k:1,key:'80/60',gray:new Uint8Array(4800),rgb:new Uint8Array(19200)};
  for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
   const idx=(30+j)*80+x+i;
   if(kind==='motion')f.gray[idx]=(i*83+j*17+800)%256;
   if(kind==='red'||kind==='blue')f.rgb[4*idx+(kind==='red'?0:2)]=220;
  }
  return f;
 };
 const hand={...point(24,30,0),scale:60};
 for(const [kind,side,source] of [['motion','L','Flow'],['red','L','Band'],['blue','R','Band']]){
  const memory={};assistFrame(patch(24,kind),{[side]:hand},memory,0,true);
  const got=assistFrame(patch(35,kind),{},memory,60,true)[side];
  assert.equal(got?.x,35);assert.equal(got?.assisted,true);assert.equal(got?.source,source);
  assert.equal(assistFrame(patch(35,'blank'),{},memory,60,true)[side],undefined);
  assert.equal(assistFrame(patch(35,kind),{},memory,180,true)[side],undefined);
  assert.equal(assistFrame(patch(35,kind),{[side==='L'?'R':'L']:{...hand,x:36}},memory,60,true)[side],undefined);
 }
 assert.equal(findBand(patch(24,'red'),'R',24,30,12),null);
 assert.equal(findBand(patch(24,'blue'),'L',24,30,12),null);
 const face0=point(150,142,0,.4,85,{forwardDepth:.28,depthReach:.35});
 const face1=point(151,141,33,.4,85,{forwardDepth:.35,depthReach:.41});
 const face2=point(152,141,66,.4,85,{forwardDepth:.49,depthReach:.51});
 assert.equal(cameraPunchContact('CROSS',face0,face1,face2,ring).contact,true);
 assert.equal(cameraPunchContact('CROSS',face0,face2,{...face1,now:100},ring).contact,false);

 // Exercise the actual detect -> cue -> hit route without a real camera.
 for(const side of ['R','L']){
  mode='camera';state='round';active=null;out=freshRound();pauseAt=null;
  setStance(side==='R'?'southpaw':'orthodox');end=t+5000;
  const g=geometry(), q=padTarget(g,'center'), s=Math.min(rect.w/v.videoWidth,rect.h/v.videoHeight);
  const xy=(x,y)=>pt(.5-(x-rect.w/2)/(s*v.videoWidth),.5+(y-rect.h/2)/(s*v.videoHeight));
  const ids=SIDE[side], finger=HAND_LANDMARKS[side];
  const paint=(x,y)=>cropped.map((p,i)=>i===ids.w?xy(x,y):i===ids.e?xy(q.x-64,q.y+32):i===ids.s?xy(q.x-55,q.y+38):i===SIDE[side==='R'?'L':'R'].s?xy(q.x+30,q.y+38):finger.includes(i)?xy(x+3,y):p);
  current=paint(q.x-64,q.y+54);step(t+=50);newCall(t,'JAB');
  let wrong=current.slice();wrong[SIDE[side==='R'?'L':'R'].w]=xy(q.x,q.y);
  current=wrong;step(t+=33);assert.equal(out.padsHit,0);assert.ok(active);
  current=paint(q.x-41,q.y+20);step(t+=33);assert.equal(out.padsHit,0);assert.ok(active);
  current=paint(q.x-2,q.y);step(t+=33);assert.equal(out.padsHit,1);assert.equal(active,null);
  assert.equal(out.padReview.length,1);assert.equal(out.padReview[0].result,'Hit');
  showPadReview();assert.equal($('padReview').hidden,false);
  assert.ok($('padReviewSummary').textContent.includes('1 hit'));
  newCall(t,'JAB');miss(t+padWindow());assert.equal(out.padReview.at(-1).result,'Not tracked');assert.equal(out.miss,0);
 }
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
 // Kick checks use their own two-sided cues and measured knee samples, not touch pads.
 setDrill('kickcheck');
 assert.deepEqual(defenseControls('check'),['check-left','check-right']);
 const plain={L:.93,R:.95,bendL:177,bendR:177};
 const raisedL={...plain,L:.28,bendL:86};
 const raisedR={...plain,R:.30,bendR:90};
 assert.equal(classifyCheck('L',raisedL,plain),'check');
 assert.equal(classifyCheck('R',raisedR,plain),'check');
 assert.equal(classifyCheck('L',raisedR,plain),null);
 assert.equal(classifyCheck('R',{...raisedR,L:.32},plain),null);
 assert.equal(classifyCheck('L',{...raisedL,bendL:170},plain),null);
 assert.equal(classifyCheck('L',{...raisedL,bendL:NaN},plain),'check');
 assert.equal(framingAdvice(cropped,cropped.map(inFrame),true).prompt,'Show both knees');
 // Kickboxing needs knees AND feet in frame (founder, 2026-12-18); boxing drills still treat them as optional.
 assert.equal(framingAdvice(kneeOnly,kneeOnly.map(inFrame),true).prompt,'Show your feet');
 assert.equal(framingAdvice(images,images.map(inFrame),true).aligned,true);
 for(const [st,lead,rear] of [['southpaw','R','L'],['orthodox','L','R']]){
  setStance(st);setPace(2);setClock(117000);begin('touch');runRound(117000);
  frame(117500);assert.equal(active.kick,'lead');assert.equal(active.checkLeg,lead);
  const i=active.at+active.contacts[0];
  touchDefense('check-'+handName(lead).toLowerCase(),i-90);advanceDefense(i);
  assert.equal(out.defense.check,1);
  const nextAt=active.until;advanceDefense(nextAt);frame(nextAt+651);
  assert.equal(active.kick,'rear');assert.equal(active.checkLeg,rear);
  const j=active.at+active.contacts[0];
  touchDefense('check-'+handName(lead).toLowerCase(),j-100);
  touchDefense('check-'+handName(rear).toLowerCase(),j+1);
  advanceDefense(j);assert.equal(out.defense.check,1);assert.equal(out.miss,1);
 }
 const kneePose=(l,r)=>({L:{kneePos:[0,l,0],knee:94},R:{kneePos:[0,r,0],knee:94}});
 mode='camera';state='round';setStance('southpaw');track=true;warming=false;out=freshRound();
 pose=kneePose(.92,.95);defenseCue(117700,KICK_DEF[0]);pose=kneePose(.91,.26);
 sampleDefense(118750);advanceDefense(118810);assert.equal(out.defense.check,1);
 pose=kneePose(.92,.94);defenseCue(118970,KICK_DEF[1]);pose=null;
 sampleDefense(120230);advanceDefense(120320);assert.equal(out.defense.check,1);assert.equal(out.skipped,1);
 for(const [key,frame] of [['leadKick','k02'],['rearKick','k12'],['leadCheck','am23'],['rearCheck','am33']]){
  const m=moveClips[key];assert.equal(new Set(m.seq).size,key.endsWith('Check')?6:10);
  assert.equal(contactFrame(m,1110,1110),frame);
  if(key==='leadKick'||key==='rearKick'){
   assert.equal(m.ms.slice(0,m.contact).reduce((a,b)=>a+b,0),key==='leadKick'?233:282);
   assert.equal(durationOf(m),key==='leadKick'?552:618);
   assert.equal(contactFrame(m,1050,1110),key==='leadKick'?'t01':'t11');
   assert.equal(contactFrame(m,1180,1110),key==='leadKick'?'t02':'t12');
  }
 }
 setDrill('defense');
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

 assert.ok(Object.keys(moveClips).length>=17);
 for(const m of Object.values(moveClips)){
  assert.equal(m.seq.length,m.ms.length);assert.ok(m.ms.every(n=>n>0));
  assert.ok(m.seq.every(key=>/^[bmkest][0-3][0-3]$/.test(key)||(/^[gp][0-9]{2}$/.test(key)&&strikeTweenCells[key])||alternateTrainerCells[key]));
  if(Number.isInteger(m.contact))assert.equal(contactFrame(m,1170,1170),m.seq[m.contact]);
 }
 const originalStrikes={"jab":{"label":"Jab","seq":["b00","b01","b02","b03","b00"],"ms":[120,75,70,80,125],"contact":2},"cross":{"label":"Cross","seq":["b00","b11","b12","b13","b00"],"ms":[120,90,75,90,125],"contact":2},"hook":{"label":"Lead Hook","seq":["b00","b21","b22","b23","b22","b21","b00"],"ms":[125,80,60,80,65,70,115],"contact":3},"rearHook":{"label":"Rear Hook","seq":["b00","e32","m22","m23","m22","e32","b00"],"ms":[115,75,60,85,65,70,115],"contact":3},"leadUpper":{"label":"Lead Uppercut","seq":["b00","e01","e02","e03","e02","e01","b00"],"ms":[115,85,60,80,60,80,115],"contact":3},"rearUpper":{"label":"Rear Uppercut","seq":["b00","e11","e12","e13","e12","e11","b00"],"ms":[115,90,65,80,65,80,115],"contact":3},"shell":{"label":"Shell Block","seq":["b00","e20","e21","e20","b00"],"ms":[125,90,210,90,125]},"slipLeft":{"label":"Slip Left","seq":["b00","e22","e22","b00"],"ms":[140,90,120,125]},"slipRight":{"label":"Slip Right","seq":["b00","e23","e23","b00"],"ms":[140,90,120,125]},"defLeft":{"label":"Defense Left","seq":["b00","e22","e30","e22","b00"],"ms":[125,85,115,85,125]},"defRight":{"label":"Defense Right","seq":["b00","e23","e31","e23","b00"],"ms":[125,85,115,85,125]},"leadKick":{"label":"Lead Kick","seq":["k00","t00","k01","t01","k02","t02","k03","t03","k00"],"ms":[71,44,63,55,84,36,41,38,120],"contact":4},"rearKick":{"label":"Rear Roundhouse","seq":["k10","t10","k11","t11","k12","t12","k13","t13","k10"],"ms":[106,44,77,55,93,36,54,38,115],"contact":4},"leadCheck":{"label":"Lead Check","seq":["k20","k21","k22","k23","k20"],"ms":[120,130,195,130,120],"contact":2},"rearCheck":{"label":"Rear Check","seq":["k30","k31","k32","k33","k30"],"ms":[120,134,195,134,120],"contact":2},"leadTeep":{"label":"Lead Teep","seq":["k00","s00","s01","s00","k00"],"ms":[120,105,95,90,130],"contact":2},"rearTeep":{"label":"Rear Teep","seq":["k10","s02","s03","s02","k10"],"ms":[125,118,98,98,130],"contact":2},"switchKick":{"label":"Switch Kick","seq":["k00","s30","s31","k03","k00"],"ms":[115,130,98,105,125],"contact":2},"leadKnee":{"label":"Lead Knee","seq":["k00","s10","s11","s10","k00"],"ms":[120,110,115,95,120],"contact":2},"rearKnee":{"label":"Rear Knee","seq":["k10","s12","s13","s12","k10"],"ms":[120,113,118,100,120],"contact":2},"leadElbow":{"label":"Lead Hook Elbow","seq":["k00","s20","s21","s20","k00"],"ms":[118,88,100,80,118],"contact":2},"rearElbow":{"label":"Rear Hook Elbow","seq":["k10","s22","s23","s22","k10"],"ms":[118,95,104,85,118],"contact":2},"fastHands":{"label":"Fast Hands","seq":["k00","s32","k00","s33","k00","s32","s33","k00"],"ms":[105,55,68,57,55,48,49,140]},"flurry":{"label":"Flurry","seq":["b00","b01","b02","b03","b11","b12","b13","b21","b22","b23","b22","b00"],"ms":[110,65,55,55,55,55,55,55,50,70,65,155]}};
 const strikes='jab cross hook rearHook leadUpper rearUpper leadKick rearKick leadTeep rearTeep switchKick leadKnee rearKnee leadElbow rearElbow fastHands flurry'.split(' ');
 for(const key of strikes){
  const base=originalStrikes[key],updated=moveClips[key];
  assert.ok(updated.seq.length>=base.seq.length+2);
  assert.equal(durationOf(updated),durationOf(base));
  if(base.contact!=null){
   assert.equal(updated.ms[updated.contact],base.ms[base.contact]);
   assert.equal(updated.ms.slice(0,updated.contact).reduce((a,b)=>a+b,0),base.ms.slice(0,base.contact).reduce((a,b)=>a+b,0));
  }
 }
 assert.equal(moveClips.leadKick.label,'Lead Roundhouse');
 assert.equal(moveClips.templeLeft.seq[moveClips.templeLeft.contact],'am03');
 assert.equal(moveClips.templeRight.seq[moveClips.templeRight.contact],'am13');
 assert.notEqual(femaleMoveClips.templeLeft.seq[femaleMoveClips.templeLeft.contact],femaleMoveClips.templeRight.seq[femaleMoveClips.templeRight.contact]);
 assert.equal(moveClips.switchKick.seq[moveClips.switchKick.contact],'k02');
 assert.ok(Object.values(moveClips).every(m=>!m.seq.includes('s31')&&!/side kick/i.test(m.label)));
 assert.deepEqual(Object.keys(femaleMoveClips).sort(),Object.keys(moveClips).sort());
 for(const [key,female] of Object.entries(femaleMoveClips)){
  const male=moveClips[key];
  assert.equal(durationOf(female),durationOf(male));
  assert.ok(female.seq.every(k=>alternateTrainerCells[k]?.sheet.startsWith('female-')));
  assert.ok(new Set(female.seq).size>=3);
  if(Number.isInteger(male.contact)){
    assert.equal(female.ms[female.contact],male.ms[male.contact]);
    assert.equal(female.ms.slice(0,female.contact).reduce((a,b)=>a+b,0),male.ms.slice(0,male.contact).reduce((a,b)=>a+b,0));
  }
 }
 const sizeCanvas=geometry();
 assert.ok(Math.abs(fighterScale(sizeCanvas,334)*334-fighterScale(sizeCanvas,278)*278)<.01);
 assert.equal(setAvatar('other'),false);
 assert.equal(setAvatar('female'),true);
 assert.equal(trainerClips().leadCheck,femaleMoveClips.leadCheck);
 setDrill('kickcheck');
 assert.equal($('checkPreview').hidden,false);
 $('checkPreview').onclick();
 assert.equal(techniqueKey,'leadCheck');
 assert.ok($('techniqueLabel').textContent.startsWith('FEMALE'));
 const sampleGeoms=[];
 const oldDraw=ctx.drawImage;
 ctx.drawImage=(image,sx,sy,sw,sh,dx,dy,dw,dh)=>sampleGeoms.push([image,dw,dh]);
 for(const k of ['base','kick','female-box','female-kick','male-checks']){
   artSheets[k].complete=true;artSheets[k].naturalWidth=256;
 }
 assert.ok(drawMoveFrame(sizeCanvas,'b00'));
 assert.ok(drawMoveFrame(sizeCanvas,'k00'));
 assert.ok(drawMoveFrame(sizeCanvas,femaleMoveClips.jab.seq[0]));
 assert.ok(drawMoveFrame(sizeCanvas,femaleMoveClips.leadKick.seq[femaleMoveClips.leadKick.contact]));
 assert.equal(sampleGeoms[2][0],artSheets['female-box']);
 assert.equal(sampleGeoms[3][0],artSheets['female-kick']);
 assert.ok(Math.abs(sampleGeoms[0][2]/448*334-sampleGeoms[1][2]/448*278)<.01);
 assert.equal(sampleGeoms[0][2],sampleGeoms[2][2]);
 assert.equal(sampleGeoms[2][2],sampleGeoms[3][2]);
 ctx.drawImage=oldDraw;
 setAvatar('male');
 showSetup();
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
console.log('PASS — four-step pacing, per-cue touch buttons, both stance mappings, ten distinct shuffled combos, contiguous cue progress, varied defense-to-counter sequence, uppercut classification, cover directions, partial shell occlusion fallback, Defense scoring and late blocks, six-keyframe hook, unscored warm-up, score-preserving Recenter, red/yellow/green mirrored setup, ready speech, avatar countdown, waist-up start, optional knee/foot tracking across a live cue, motion classification fixtures, wrong hand and stationary rejection, loss/pause/recovery without a miss, ROM, camera consent/denial, touch scoring, fist-marker swept target contact, off-target and stationary rejection, both stance camera cues, short tracking-dropout recovery, measured fist edge contacts, rejection of estimated contacts, optional motion and wristband hints, per-cue outcomes, avatar-first camera layering, lead/rear kick cue timing, correct-side touch and camera checks, and knee framing without feet.');
