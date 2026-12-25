import {adaptiveWindow,signalLabel} from '../motion.mjs?v=17'
import {coverage,sampleRate} from '../tracking.mjs?v=15'
import {cues,verdict,portrait,palette} from './coach.mjs?v=2'
import {fitnessCamera} from './capture.mjs?v=17'
import {cameraHelp,explain,startup} from '../camera.mjs?v=15'
import {inspectFrame,createRange} from './range.mjs?v=15'
import {PHASES,COLORS,LEVELS,tempoFor,phaseAt,compareTempo} from './tempo.mjs?v=17'
const $=s=>document.querySelector(s),ui=Object.fromEntries([...document.querySelectorAll('[id]')].map(e=>[e.id,e])),{person,coach,move,level,target,cue,clock,stats,start,demo,end,voice,note,review,fx,sound}=ui,c=$('canvas').getContext('2d'),video=$('video')
let storm=!matchMedia('(prefers-reduced-motion: reduce)').matches,audio,talk=false,mode='',cam,epoch=0,i=0,hits=0,elapsed=0,phase=-1,read,token=0,bolt=-10,next=4,color='#ffc552',valid=false
import {games,status,rotate,free} from './games.mjs'
let game='tempo',firstMove,remainingMs=30000,timerMark=0,ending='',preview=[]
let director=null,interrupted=false
const tolerance=()=>Number((LEVELS[level.selectedIndex].tolerance*(director?.factor??1)).toFixed(2))
const goal=()=>games[game][1]
const tempo=()=>tempoFor(free(game)?0:level.selectedIndex,i)
const tiles=[...document.querySelectorAll('.phaseTile')]
function updatePhaseUI(k=-1,progress=0,done=false){
 tiles.forEach((tile,j)=>{
  tile.classList.toggle('active',j===k&&!done)
  tile.querySelector('.phaseFill').style.width=(done||j<k?100:j===k?100*progress:0)+'%'
 })
}
function plan(){
 const p=tempo(),l=LEVELS[level.selectedIndex]
 ui.tempoType.textContent=l.description+' · ±'+tolerance()+'s each phase'+(director?' · '+director.label:'')
 target.textContent='Rep '+Math.min(i+1,goal())+' / '+goal()+' · '+p.reduce((a,b)=>a+b,0)+'s total · Lower / Hold / Lift'
 tiles.forEach((tile,j)=>{
  tile.querySelector('strong').textContent=p[j]+'s'
  tile.classList.toggle('skipped',p[j]===0)
  tile.querySelector('small').textContent=['Eccentric',p[1]?'Isometric':'No pause','Concentric'][j]
 })
 ui.roundPattern.innerHTML=Array.from({length:goal()},(_,j)=>'<div class="'+(j<i?'past':j===i?'current':'')+'" title="Rep '+(j+1)+'">'+tempoFor(level.selectedIndex,j).join('–')+'</div>').join('')
 updatePhaseUI()
}
level.onchange=()=>{director=null;i=0;plan();ui.phaseFeedback.hidden=true};plan()
coach.onchange=()=>{
 lastPose='';blinkState='';ui.idle.hidden=true
 person.hidden=!coach.value
 if(coach.value)person.src=coach.value+'.webp'
 else closeStudio()
 ui.studio.hidden=!coach.value
 if(studio)previewScene()
}
function weather(){fx.textContent=storm?'Storm on':'Storm off'}weather();fx.onclick=()=>{storm=!storm;lastPaint=-1;lastColor='';weather()}
voice.onclick=()=>{talk=!talk;voice.textContent=talk?'Voice on':'Voice off';if(!talk)window.speechSynthesis?.cancel()}
function say(s){if(talk&&window.speechSynthesis){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(s))}}
function rumble(){if(!audio)return;let a=audio,b=a.createBuffer(1,a.sampleRate*3,a.sampleRate),d=b.getChannelData(0);for(let j=0;j<d.length;j++)d[j]=(Math.random()-.5)*Math.sin(Math.min(1,j/3000)*1.57)*Math.exp(-j/a.sampleRate*1.6);let n=a.createBufferSource(),f=a.createBiquadFilter();n.buffer=b;f.frequency.value=145;n.connect(f).connect(a.destination);n.start(a.currentTime+.55)}
sound.onclick=()=>{if(audio){audio.close();audio=null}else{audio=new AudioContext();audio.resume();rumble()}sound.textContent=audio?'Audio on':'Audio off'}
let lastPaint=-1,lastColor='',previousTick=0,slowFrames=0,lowRate=false
function draw(t){
 if(lastColor===color&&(!storm||t-lastPaint<1/24))return
 lastPaint=t;lastColor=color
 const canvas=c.canvas
 const width=Math.min(1100,Math.max(360,Math.round(canvas.clientWidth*1.1)))
 if(canvas.width!==width){canvas.width=width;canvas.height=Math.round(width*941/1671)}
 c.setTransform(width/1671,0,0,canvas.height/941,0,0)
 c.clearRect(0,0,1671,941);c.save();c.beginPath()
 for(let [x,w] of [[0,183],[200,147],[366,89],[475,30],[570,55]]){c.rect(x,Math.max(0,x*.31-28),w,307-Math.max(0,x*.31-28));if(x>=200)c.rect(x,382,w,141)}
 c.clip();let glow=c.createRadialGradient(340,165,6,340,165,175);glow.addColorStop(0,'rgba(255,63,91,'+(.29+(storm?.13*Math.sin(t*1.4):0))+')');glow.addColorStop(1,'transparent');c.fillStyle=glow;c.fillRect(0,0,600,400)
 c.save();c.translate(storm?(t*18)%850-105:115,190+12*Math.sin(storm?t*.45:0));let g=c.createLinearGradient(0,-19,0,20);['#a08ecb','#392a66','#090923','#66437f'].forEach((s,k)=>g.addColorStop(k/3,s));c.fillStyle=g;c.beginPath();c.ellipse(0,0,68,18,0,0,7);c.fill();c.fillRect(-22,14,36,10);c.fillRect(-62,-23,10,44);c.fillStyle='#e198ff';for(let j=-42;j<40;j+=9)c.fillRect(j,5,5,2);c.fillStyle='#ff5668';c.fillRect(62,0,5,4);c.restore()
 if(storm){if(t>=next){bolt=t;next=t+13+Math.random()*10;rumble()}c.fillStyle='rgba(200,202,255,'+.34*Math.exp(-(t-bolt)*4)+')';c.fillRect(0,0,630,540);c.strokeStyle='#c3bdff55';c.beginPath();for(let j=0;j<240;j++){let y=(j*83+t*(210+j%7*49))%560,x=(j*137)%650-y*.06;c.moveTo(x,y);c.lineTo(x-1,y+8+j%16)}c.stroke()}c.restore()
 c.save();c.shadowColor=c.strokeStyle=color;c.shadowBlur=(storm?22+9*Math.sin(t*3):12)*width/1671;c.lineWidth=11;for(let w of [457,380]){c.beginPath();c.ellipse(665,769,w,w*.159,0,0,7);c.stroke()}c.restore()
}
const help=cameraHelp(ui.cameraHelp,()=>'/pad-work/night/?'+new URLSearchParams({game,move:move.value,coach:coach.value,level:String(level.selectedIndex)}))
function finish(msg){
 if(director){director=null;plan()}
 end.textContent='End round';ui.liveCamera.hidden=true
 if(msg==='COMPLETE'||msg==='PREVIEW COMPLETE')react(ending==='TRY AGAIN'||ending==='SESSION ENDED'||free(game)?'breathe':'win',3200)
 else silence()
 document.body.classList.remove('tracking')
 ui.feed.hidden=ui.sensor.hidden=true
document.body.classList.remove('training');updatePhaseUI(-1,0,msg==='COMPLETE'||msg==='PREVIEW COMPLETE');ui.sample.hidden=false;if(msg==='COMPLETE'){showResult(round,false);try{window.TMNightHost&&window.TMNightHost.result({game,move:firstMove||move.value,level:level.selectedIndex,mode,reps:round.slice(),partials,ending})}catch{}}ui.match.hidden=true;if(game==='circuit'&&firstMove){move.value=firstMove;positionHelp()}timerMark=0;token++;mode='';cam?.stop();cam=null;video.hidden=true;start.disabled=demo.disabled=level.disabled=move.disabled=false;end.hidden=true;cue.textContent=msg;clock.textContent='';color='#ffc552';$('progress').value=0;window.speechSynthesis?.cancel();note.textContent=''}
end.onclick=()=>{
 if(cam?.waiting){finish('CAMERA SETUP');help.show('permission');return}
 if(mode==='camera'&&round.length){ending='SESSION ENDED';finish('COMPLETE')}else finish('STOPPED')
}
function score(v){let p=tempo(),feedback=compareTempo(v,p,level.selectedIndex,tolerance()),ok=feedback.every(f=>f.ok);
ui.phaseFeedback.hidden=false
ui.phaseFeedback.innerHTML=feedback.map((f,k)=>'<div class="'+(f.ok?'match':'miss')+'"><b>'+PHASES[k]+' · '+(f.ok?'ON TEMPO':f.delta<0?'FAST':'SLOW')+'</b>'+f.value.toFixed(1)+'s / '+f.target+'s</div>').join('')
const timed=!free(game)
 if(!timed)ui.phaseFeedback.hidden=true
 director?.record(interrupted?null:ok)
 interrupted=false
 round.push(timed&&ok)
 i++;const r=status(game,round);hud()
 if(ok&&timed)hits++
 if(timed){
  const action=verdict(feedback,r.streak,i===goal()-1?5:0)
  const error=feedback.map((v,j)=>({...v,j})).filter(v=>!v.ok).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0]
  react(action,1350,error?PHASES[error.j]+' · '+error.value.toFixed(1)+'s vs '+error.target+'s':action==='streak'?r.streak+' in a row!':null)
 }else react('perfect',950,i+' complete · '+v.reduce((a,b)=>a+b,0).toFixed(1)+'s')
 if(ok||!timed)reward=performance.now()+500
 review.textContent=move.selectedOptions[0].text+' '+i+' · '+v.map(x=>x.toFixed(1)).join(' / ')+' s'+(timed?(ok?' · On tempo':' · Target '+p.join(' / ')+' s'):' · Lower / hold / lift')+'\n'+review.textContent
 stats.textContent=i+(goal()?' / '+goal():'')+' reps'+(timed?' · '+hits+' on tempo':'')
 if(r.done){ending=r.failed?'TRY AGAIN':game==='boss'?'BOSS DOWN':'ROUND CLEAR';finish('COMPLETE');return}
 if(game==='circuit'&&i%3===0)switchMovement()
 else {epoch=performance.now();elapsed=0;phase=-1}
 plan();matchUI()
}
function switchMovement(){
 move.value=rotate(firstMove,i);positionHelp()
 if(mode==='camera'){
  cam.engine.selectExercise(move.value);resetRange();react('practice',3200,'Next up · '+move.selectedOptions[0].text)
 }else {epoch=performance.now()+2400;react('ready',2300,'Next up · '+move.selectedOptions[0].text)}
}
async function begin(m){
 if(start.disabled)return
 help.hide()
 director=m==='camera'&&!free(game)&&ui.autoPace.checked?adaptiveWindow():null
 interrupted=false
 firstMove=move.value;try{window.TMNightHost&&window.TMNightHost.started(m)}catch{};remainingMs=30000;timerMark=0;ending='';preview=[];ui.match.hidden=false;closeStudio();silence();document.body.classList.add('training');window.scrollTo(0,0);ui.phaseFeedback.hidden=true;round=[];hud();ui.sample.hidden=true;let id=++token;reward=0;start.disabled=demo.disabled=level.disabled=move.disabled=true;end.hidden=false;review.textContent='';i=hits=elapsed=0;phase=-1;valid=false;partials=0;plan();matchUI();stats.textContent=m==='demo'?'Preview · 1 / '+(goal()||6):'0 reps';note.textContent='';cue.textContent='GET READY'
if(m==='camera'){
 document.body.classList.add('tracking')
 ui.feed.hidden=ui.sensor.hidden=video.hidden=false
 ui.resetRange.disabled=true
 showJoints([])
 ui.depthBar.classList.remove('goal')
 ui.depthFill.style.width='0%'
 ui.depthLabel.textContent=''
 ui.trackState.textContent='CAMERA SETUP'
 ui.guide.textContent='Opening camera…';clock.textContent=''
 cue.textContent='CAMERA SETUP'
 end.textContent='Cancel'
 ui.liveCamera.hidden=true
 slowFrames=0;previousTick=performance.now()
 ui.bones.getContext('2d').clearRect(0,0,ui.bones.width,ui.bones.height)
 const failed=code=>{
   if(id!==token)return
   finish(explain(code)[0].toUpperCase())
   help.show(code)
 }
 try{
   const session=cam=fitnessCamera({video,canvas:ui.bones,
     onPhase:phase=>{
       if(id!==token)return
       const [label,text]=startup[phase]
       end.textContent=phase==='waiting'?'Camera help':'Cancel'
       ui.trackState.textContent=label
       ui.guide.textContent=text
       ui.liveCamera.hidden=phase!=='tracker'&&phase!=='fallback'
     },
     onFailure:failed,onFrame:(f,label)=>{if(id===token&&mode==='camera')trackFrame(f,label)}
   })
   await session.start()
   if(id!==token){session.stop();return}
   alignOverlay()
   session.engine.selectExercise(move.value)
   mode=m;end.textContent='End round'
   ui.resetRange.disabled=false
   resetRange()
   return
 }catch(e){failed(e.kind||'camera');return}
}
mode=m;matchUI();epoch=performance.now()+1800;react('ready',1750)}

const placements={
 SQUAT:'Stand at an angle with shoulders, hips and both knees in view. Include feet if possible.',
 LUNGE:'Use an angled view with both knees visible. Leave room to step forward or back.',
 PUSHUP:'Use a low side view with shoulders, elbows, wrists and hips in frame.'
}
let rate=sampleRate(),kneeView=false,framing='',jointKey='',frameAt=0
function showJoints(joints){
 if(!joints.length)ui.coverage.textContent=''
 const key=joints.map(j=>j.name+j.seen).join()
 if(key===jointKey)return
 jointKey=key
 ui.joints.replaceChildren(...joints.map(({name,seen})=>{
  const item=document.createElement('span')
  item.className=seen?'seen':''
  item.textContent=(seen?'✓ ':'– ')+name
  return item
 }))
}
let partials=0,signal,notice='',noticeUntil=0,started=0
function positionHelp(){ui.placement.textContent=placements[move.value]}
positionHelp()
function resetRange(){
 cam?.resetLevel(move.value!=='PUSHUP')
 interrupted=false;director?.record(null)
 timerMark=0;kneeView=false;rate=sampleRate();
 framing='';frameAt=0;showJoints([])
 signalLost=false;read=createRange(move.value);valid=false;phase=-1;epoch=Infinity
 signal={stage:'setup',event:'position',fraction:0}
 started=performance.now();notice='';noticeUntil=0
 ui.phaseFeedback.hidden=true
 ui.bones.getContext('2d').clearRect(0,0,ui.bones.width,ui.bones.height)
 updatePhaseUI()
}
ui.resetRange.onclick=resetRange
function alignOverlay(){
 const w=video.clientWidth,h=video.clientHeight,ratio=video.videoWidth/video.videoHeight
 if(!w||!h||!ratio)return
 const width=Math.min(w,h*ratio),height=width/ratio
 Object.assign(ui.bones.style,{width:width+'px',height:height+'px',left:(w-width)/2+'px',top:(h-height)/2+'px'})
}
new ResizeObserver(alignOverlay).observe(video)
video.addEventListener('resize',alignOverlay)
function trackFrame(f,label){
 if(game==='rush'&&advanceClock(f.t))return
 if(valid&&f.t>=epoch)read.hold(false)
 let check=inspectFrame(f,move.value,kneeView)
 if(check.sample?.kneeView&&!kneeView){
  // A temporary loss of ankles during a rep must not change the reference.
  if(read.stage==='setup'||read.stage==='recover'){
   kneeView=true;read=createRange(move.value);valid=false
  }else{check.sample=null;check.hint='Hold at the top to switch to knee view.'}
 }
 const points=f.raw??f.lm
 const health=signalLabel(points,move.value==='PUSHUP'?'PUSHUP':kneeView?'knees':'standing')
 const summary=health+' · '+(label?label+' · ':'')+coverage(points?.map(([x,y,z,v])=>v>=.45&&x>=0&&x<=1&&y>=0&&y<=1)||[])+(kneeView?' · Knee view':'')+rate(f.t)
 if(ui.coverage.textContent!==summary)ui.coverage.textContent=summary
 frameAt=f.t;framing=check.hint;showJoints(check.joints)
 const r=read.step(f.t,check.sample)
 if(r.event==='baseline')cam.lockLevel()
 if(r.event==='moved')cam.resetLevel(move.value!=='PUSHUP')
 if(r.event==='gap'&&valid)interrupted=true
 if(['moved','lost','timeout','partial'].includes(r.event)){interrupted=false;director?.record(null)}
 if(r.event==='moved'){
  notice='Framing changed. Hold still to reset your range. Score saved.'
  noticeUntil=f.t+2000;timerMark=0;ui.phaseFeedback.hidden=true
 }
 if(r.event==='gap')return
 if(r.event==='lost')noticeUntil=0
 signal=r
 valid=r.stage==='ready'
 if(r.event==='baseline'){noticeUntil=0;react('practice',2700);say('One practice rep')}
 if(r.event==='lost'&&signalLost===false){signalLost=true;react('lost',2000)}
 if(r.event==='calibrated'||r.event==='restored'){
  signalLost=false;react(r.event==='restored'?'recover':'ready',1900);read.hold(true);epoch=f.t+2000;phase=-1;notice=''
  say('Get ready')
 }
 if(r.event==='partial'||r.event==='timeout'){
  react('partial',2000);if(r.calibrated)partials++
  notice=r.event==='timeout'?'Rep timed out. Return to the top.':
   r.reason==='depth'?(r.calibrated?'Short of the depth mark. Recalibrate if needed.':'Use a comfortable full range for your practice rep.'):
   r.reason==='joints'?(move.value==='PUSHUP'?'Keep your elbow and wrist visible throughout.':'Keep both knees in view throughout.'):
   r.reason==='speed'?'Move slower so the camera can follow.':'Return to the top before starting another rep.'
  noticeUntil=f.t+2200
  if(valid&&!free(game)){read.hold(true);epoch=f.t+1600;phase=-1}
 }
 if(r.event==='rep'){noticeUntil=0;score(r.timing)}
}
function cameraUI(now){
 if(now-Math.max(read.last,started)>360&&signal.event!=='lost'){
  signal=read.lost();valid=false;noticeUntil=0;signalLost=true;react("lost",2100)
 }
 if(frameAt&&now-frameAt>500){framing='Waiting for camera frames…';showJoints([])}
 const r=signal,missing=r.event==='lost',practice=r.stage==='practice',recover=r.stage==='recover'
 const label=missing?'FIND POSITION':practice?'PRACTICE REP':recover?'RESET AT TOP':'HOLD AT TOP'
 const top=move.value==='PUSHUP'?'Hold the top of your push-up.':'Stand tall and hold still.'
 const text=missing&&slowFrames>=3?'Camera too slow. Close other apps or try a faster device.':missing?(framing||placements[move.value]):practice?(r.practiceDrop>.14?'Movement detected. Finish the rep and return to the top.':'Do one comfortable full rep to set your range.'):recover?top+' Your score is saved.':top+' Keep the camera still.'
 const status=valid?(now<epoch?'RANGE SET':'TRACKING'):missing?'PAUSED':practice?'2 / 2 · RANGE':recover?'RESUME':'1 / 2 · POSITION'
 ui.trackState.textContent=status
 const pct=Math.round(100*(valid?r.depth:practice?r.practiceDrop:r.fraction||0))
 ui.depthBar.classList.toggle('hit',valid&&r.depth>=.76)
 ui.depthBar.classList.toggle('goal',valid)
 ui.depthLabel.textContent=valid?Math.min(150,pct)+'% depth':practice?'Unscored':missing?'':pct+'% steady'
 ui.depthFill.style.width=Math.min(100,practice?pct*2:pct)+'%'
 const guide=missing?text:now<noticeUntil?notice:valid?(now<epoch?'Wait for the countdown.':free(game)?'Reach the white mark and return to the top.':'Match the cue. The white mark shows minimum depth.'):text
 if(ui.guide.textContent!==guide)ui.guide.textContent=guide
 if(!valid){
  phase=-1;cue.textContent=label;clock.textContent='';note.textContent=''
  color=missing?'#ad9bc0':practice?'#ffc552':'#47ecff'
  $('progress').value=0;updatePhaseUI()
 }
}
start.onclick=()=>begin('camera');demo.onclick=()=>begin('demo')
function tick(now){
 if(mode==='camera'){
  now=performance.now()
  slowFrames=now-previousTick>150?slowFrames+1:Math.max(0,slowFrames-1)
  if(slowFrames>=3&&!lowRate){
   lowRate=true;storm=false;lastColor='';weather()
  }
 }
 previousTick=now
if(mode==='demo'&&game==='rush'&&now>=epoch){remainingMs=Math.max(0,30000-i*4000-(now-epoch));matchUI()}
if(mode==='camera'){cameraUI(now);if(game==='rush')advanceClock(now)}
if(mode==='camera'&&!valid){ /* Camera instructions take priority. */ }
else if(mode&&now<epoch){cue.textContent='GET READY';note.textContent=mode==='demo'?'Start at the top':'';clock.textContent=Math.ceil((epoch-now)/1000)}
else if(mode==='camera'&&free(game)){
 cue.textContent=signal.depth>=.76?'RETURN TO TOP':game==='rush'?'REP RUSH':'YOUR PACE'
 color=signal.depth>=.76?'#62efff':'#ffd561'
 clock.textContent='';$('progress').value=Math.min(1,signal.depth)
}
else if(mode){note.textContent=mode==='demo'?'Preview only · follow the ring':'';elapsed=Math.max(0,(now-epoch)/1000);let p=tempo(),{k,remaining,progress,done}=phaseAt(p,elapsed)
if(k!==phase){phase=k;cue.textContent=PHASES[k];color=COLORS[k];say(cue.textContent);if(mode==='demo'||now>=until)react(['lower','hold','lift'][k],Math.min(1500,remaining*1000))}
clock.textContent=remaining.toFixed(1)+'s';$('progress').value=progress;updatePhaseUI(k,progress,done)
if(done){if(mode==='demo'){reward=now+460;preview.push(i%4!==2);i++;if(i===(goal()||6)||status(game,preview).done)finish('PREVIEW COMPLETE');else{stats.textContent='Preview · '+(i+1)+' / '+(goal()||6);plan();epoch=performance.now();elapsed=0;phase=-1;if(game==='circuit'&&i%3===0)switchMovement();matchUI()}}else{cue.textContent='RETURN TO TOP';clock.textContent='';color='#ffcc54'}}}
updateReaction(now);animateCoach(now);cue.style.color=color;draw(now/1000);requestAnimationFrame(tick)}
requestAnimationFrame(tick);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode||cam?.streaming)finish('STOPPED');audio?.suspend()}else audio?.resume()})

const atlas={},sprite=ui.pose,pen=sprite.getContext('2d',{willReadFrequently:true})
let lastPose='',reward=0
for(const id of ['m','f']){
 const img=new Image()
 img.onload=()=>{atlas[id]=img}
 img.src=id+'-poses.webp'
}
function animateCoach(now){
 const id=coach.value,exercise=move.value,push=exercise==='PUSHUP',low=push?0:exercise==='LUNGE'?3:2
 const label=cue.textContent
 let frame=-1
 if(studio&&current)frame=bodyPose(current,push,low)
 else if(now<until&&current&&['partial','recover','practice','lost','win','perfect','streak','last','breathe'].includes(current))frame=bodyPose(current,push,low)
 else if(label==='COMPLETE'||label==='PREVIEW COMPLETE')frame=5
 else if(mode&&label!=='FIND POSITION'){
 if(now<reward)frame=push?1:5
 else if(label==='LIFT'||label==='RETURN TO TOP')frame=push?1:4
 else if(label==='GET READY')frame=push?2:-1
 else if(label==='LOWER'&&$('progress').value<.16)frame=push?2:-1
 else frame=low
 }
 if(!atlas[id])frame=-1
 const key=id+frame
 if(frame===-1&&id)blink(now,id)
 else ui.idle.hidden=true
 if(lastPose===key)return
 lastPose=key
 person.hidden=!id||frame!==-1||!ui.idle.hidden;sprite.hidden=frame===-1
 if(frame===-1)return
 pen.clearRect(0,0,512,512)
 pen.drawImage(atlas[id],frame%3*512,frame>=3?512:0,512,512,0,0,512,512)
 const data=pen.getImageData(0,0,512,512)
 for(let n=3;n<data.data.length;n+=4)data.data[n]=(data.data[n]-185)*5
 palette(data.data,id);pen.putImageData(data,0,0)
 sprite.style.height=[62,64,79,73,95,91][frame]+'%'
 sprite.style.left=frame===3?'76%':'79%'
 sprite.style.bottom=frame<3?'2%':'4%'
 const mirror=frame===3&&id==='f'?-1:1
 sprite.style.transform='translateX(-50%) scaleX('+mirror+')'
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 sprite.getAnimations().forEach(a=>a.cancel())
 sprite.animate([{translate:'0 '+([0,2,3].includes(frame)?'-5%':'3%'),filter:'drop-shadow(0 0 14px #ce73ff)'},{translate:'0 0',filter:'drop-shadow(0 0 6px #b541ff)'}],{duration:210,easing:'ease-out'})
 }
}
move.onchange=()=>{positionHelp();if(studio)previewScene();if(!mode){cue.textContent='READY';i=0;plan();ui.phaseFeedback.hidden=true}}

import {rank} from './rank.mjs'
let round=[]
function hud(){
 const r=status(game,round)
 if(free(game)){ui.live.textContent=game==='practice'?'UNRANKED · YOUR PACE':r.points+' PTS';return}
 ui.live.textContent=r.points+' PTS · '+r.streak+' STREAK'
}
function showResult(reps,sample){
 const {points,hits,best,grade,hp,failed,lives}=status(game,reps)
 const n=reps.length,untimed=free(game)
 const outcome=sample?(failed?'TRY AGAIN':game==='boss'?'BOSS DOWN':'ROUND CLEAR'):ending
 ui.clearTitle.textContent=outcome
 ui.legend.hidden=ui.dots.hidden=ui.explainer.hidden=untimed
 document.getElementById('rankTitle').textContent=untimed?'✦ REP COUNT ✦':'✦ TEMPO RANK ✦'
 ui.grade.style.fontSize=untimed?'30px':''

 champStart=performance.now();ui.champ.hidden=!coach.value
 const title=games[game][0]+' · '+(game==='circuit'?'All movements':move.selectedOptions[0].text)+(untimed?'':' · '+level.value)
 ui.banner.textContent=sample?'SAMPLE • NIGHT SHIFT':'FIT MODE • NIGHT SHIFT'
 ui.grade.textContent=untimed?n+' reps':grade
 ui.roundInfo.textContent=(sample?'Sample round':partials+' attempts excluded')+(game==='boss'?' · '+hp+' HP left':game==='survival'?' · '+lives+' lives left':'')
 ui.details.textContent=title
 ui.tiles.innerHTML=(untimed?[[n,'REPS'],game==='rush'?[points,'SCORE']:[sample?1:partials,'EXCLUDED']]:[[points,'SCORE'],[n+'/'+goal(),'REPS'],[hits+'/'+n,'ON TEMPO'],[best,'BEST STREAK']]).map(([n,t])=>'<div><b>'+n+'</b>'+t+'</div>').join('')
 ui.dots.innerHTML=reps.map(hit=>hit?'<i class=good></i>':'<i></i>').join('')
 const msg=(sample?'Sample • ':'')+'Fit Mode | Night Shift • '+title+' • '+outcome+' • '+n+' reps'+(game==='practice'?'':' • '+points+' pts')+(untimed?'':' • Rank '+grade+' • '+hits+'/'+n+' on tempo')
 ui.copyWin.textContent='Copy result'
 ui.copyWin.onclick=async()=>{try{await navigator.clipboard.writeText(msg);ui.copyWin.textContent='Copied!'}catch{window.prompt('Copy result',msg)}}
 ui.result.showModal()
}
ui.sample.onclick=()=>showResult(Array.from({length:game==='boss'?7:goal()||6},(_,j)=>j!==2),true)
ui.back.onclick=()=>ui.result.close()
ui.result.onclose=()=>{if(!studio&&cue.textContent==='COMPLETE')react('breathe',3000)}

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const faceDraw=portrait(ui.face),champDraw=portrait(ui.champ)
let studio=false,playing=false,current='',since=0,until=0,blinkState='',champStart=0,signalLost=false
const actions=Object.keys(cues)
for(const key of actions)ui.scene.add(new Option(cues[key][0],key))
function bodyPose(key,push,low){
 if(['lower','hold','practice','partial'].includes(key))return low
 if(push&&['ready','perfect','lift','last','streak'].includes(key))return key==='ready'?2:1
 return cues[key][3]
}
function blink(now,id){
 if(!person.complete||!person.naturalWidth)return
 const shut=!reduced.matches&&now%3750<135
 const key=id+shut
 if(key===blinkState&&!ui.idle.hidden)return
 blinkState=key
 const ctx=ui.idle.getContext('2d')
 ctx.clearRect(0,0,1182,1330);ctx.drawImage(person,0,0)
 const pixels=ctx.getImageData(0,0,1182,1330);palette(pixels.data,id);ctx.putImageData(pixels,0,0)
 if(shut){
  for(const [x,y,tilt] of (id==='m'?[[601,133,.31],[644,141,-.22]]:[[575,164,.29],[619,170,-.26]])){
   ctx.save();ctx.translate(x,y);ctx.rotate(tilt)
   ctx.fillStyle=id==='m'?'#a95030':'#bd6d49';ctx.beginPath();ctx.ellipse(0,0,11,4.8,0,0,Math.PI*2);ctx.fill()
   ctx.strokeStyle='#240f1a';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(-10,0);ctx.quadraticCurveTo(0,5,10,0);ctx.stroke();ctx.restore()
  }
 }
 ui.idle.hidden=false;person.hidden=true
}
function silence(){
 current='';until=0;ui.callout.hidden=true
}
function react(key,ms,line){
 if(!coach.value)return
 current=key;since=performance.now();until=since+ms
 ui.callTitle.textContent=cues[key][0]
 ui.callLine.textContent=line||cues[key][1]
 ui.callout.style.setProperty('--accent',({lower:COLORS[0],hold:COLORS[1],lift:COLORS[2],partial:'#ff9d8a',fast:'#ff9d8a',slow:'#ff9d8a',perfect:'#76ffce',recover:'#9aefff'})[key]||'#ffda59')
 ui.callout.hidden=false
 faceDraw(coach.value,key,0,reduced.matches)
 if(!reduced.matches){
  ui.callout.getAnimations().forEach(a=>a.cancel())
  ui.callout.animate([{opacity:0,translate:'-12px 0'},{opacity:1,translate:'3px 0'},{translate:'0 0'}],{duration:190,easing:'ease-out'})
  if(['lift','streak','win','perfect'].includes(key)){
   ui.face.getAnimations().forEach(a=>a.cancel())
   ui.face.animate([{translate:'0 5%'},{translate:'0 -5%',offset:.36},{translate:'0 0'}],{duration:330,iterations:2})
  }
 }
}
function previewScene(){
 const key=ui.scene.value
 react(key,playing?2000:Infinity)
 if(!reduced.matches&&['lift','streak','win','perfect'].includes(key))lastPose=''
}
function closeStudio(){
 studio=playing=false
 ui.scene.hidden=ui.cycle.hidden=ui.closeCoach.hidden=true
 ui.showCoach.hidden=false;ui.cycle.textContent='Play all';silence()
}
ui.showCoach.onclick=()=>{
 studio=true;playing=true;ui.scene.selectedIndex=0
 ui.showCoach.hidden=true;ui.scene.hidden=ui.cycle.hidden=ui.closeCoach.hidden=false
 ui.cycle.textContent='Pause';previewScene()
 $('figure').scrollIntoView({block:'start'})
}
ui.closeCoach.onclick=closeStudio
ui.scene.onchange=()=>{playing=false;ui.cycle.textContent='Play all';previewScene()}
ui.cycle.onclick=()=>{playing=!playing;ui.cycle.textContent=playing?'Pause':'Play all';previewScene()}
function updateReaction(now){
 if(ui.result.open&&coach.value)champDraw(coach.value,'win',now-champStart,reduced.matches)
 if(!current)return
 if(now>=until){
  if(studio&&playing){
   ui.scene.selectedIndex=(ui.scene.selectedIndex+1)%actions.length
   previewScene()
  }else {silence();return}
 }
 faceDraw(coach.value,current,studio&&!reduced.matches?(now-since)%2200:now-since,reduced.matches)
}

function matchUI(){
 const sim=mode==='demo',r=status(game,sim?preview:round)
 const name=move.selectedOptions[0].text
 ui.match.dataset.game=game
 ui.gameName.textContent=(sim?'Preview · ':'')+games[game][0]
 let value=r.n/(goal()||6),desc=r.n+' / '+goal()+' reps'
 if(game==='boss'){value=r.hp/600;desc=r.hp+' HP · '+(8-r.n)+' reps left'}
 if(game==='survival'){value=r.lives/3;desc='♥ '+r.lives+' / 3 · '+r.n+' / 12 reps'}
 if(game==='circuit')desc=name+' · Station '+(1+Math.floor(i/3))+' / 3'
 if(game==='rush'){value=remainingMs/30000;desc=Math.ceil(remainingMs/1000)+'s · '+r.n+' reps'}
 if(game==='practice')desc=name+' · Your pace'
 ui.objective.textContent=desc
 ui.track.hidden=game==='practice'
 ui.meter.style.width=Math.min(100,value*100)+'%'
}
function advanceClock(now){
 if(mode!=='camera'||!valid||now<epoch||now-read.last>360){timerMark=0;return false}
 if(timerMark&&now>timerMark)remainingMs=Math.max(0,remainingMs-(now-timerMark))
 timerMark=Math.max(timerMark,now)
 matchUI()
 if(remainingMs>0)return false
 ending="TIME'S UP";finish('COMPLETE');return true
}
function selectGame(id){
 game=id;director=null;ui.autoOption.style.display=free(game)?'none':'flex';round=[];i=hits=partials=0;ending=''
 closeStudio();cue.textContent='READY';stats.textContent=goal()?'0 / '+goal()+' reps':'0 reps'
 document.body.classList.toggle('untimed',free(game))
 level.parentElement.hidden=free(game)
 ui.rules.textContent=games[id][2]
 demo.textContent=free(game)?'Preview movement':'Preview tempo'
 ui.phaseFeedback.hidden=true;review.textContent=note.textContent=''
 for(const b of ui.games.children)b.setAttribute('aria-pressed',String(b.dataset.id===id))
 hud();plan()
}
for(const [id,[name]] of Object.entries(games)){
 const btn=document.createElement('button')
 btn.textContent=name;btn.dataset.id=id;btn.onclick=()=>selectGame(id);ui.games.append(btn)
}
const direct=new URLSearchParams(location.search)
if(['SQUAT','PUSHUP','LUNGE'].includes(direct.get('move'))){move.value=direct.get('move');positionHelp()}
if(['m','f',''].includes(direct.get('coach'))){coach.value=direct.get('coach');coach.onchange()}
if(['0','1','2'].includes(direct.get('level')))level.selectedIndex=Number(direct.get('level'))
selectGame(Object.hasOwn(games,direct.get('game'))?direct.get('game'):'tempo')
addEventListener('pagehide',()=>{if(cam)finish('STOPPED')})
