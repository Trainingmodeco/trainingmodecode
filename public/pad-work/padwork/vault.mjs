import * as TMMobile from "../motion.mjs?v=17"
window.TMMobile=TMMobile
import * as TMBody from "../tracking.mjs?v=15"
import * as TMScoring from "./scoring.mjs?v=15"
window.TMBody=TMBody;window.TMScoring=TMScoring
import {gymMotion} from './gym.mjs'
import './stage.mjs?v=15'
import {portrait} from '../night/coach.mjs?v=3'
const atlas=new Image()
atlas.src='/pad-work/padwork/vault.webp'
const colors={boxing:'#ff435d',kickboxing:'#419eff','muay-thai':'#ffc34d',mma:'#e5e8ff'}
const preview=document.querySelector('#venuePreview'),stage=document.querySelector('#venueStage')
const picker=document.querySelector('#venueChoice')
let last='',frame=-1
const hall=new Image();hall.src='/pad-work/padwork/merged.webp'
function glow(c,x,y,r,color,intensity){
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=intensity
 const fade=c.createRadialGradient(x,y,0,x,y,r)
 fade.addColorStop(0,color);fade.addColorStop(1,color+'00')
 c.fillStyle=fade;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
}
window.paintVault=(now,setup,visible,avatar,reduced)=>{
 if(setup)window.PadStage.sync()
 const disc=window.padSettings().disc||'boxing',color=colors[disc]
 const cage=picker.value==='auto'?['muay-thai','mma'].includes(disc):picker.value==='cage'
 const cv=setup?preview:stage
 stage.hidden=setup||!visible
 if(!(hall.naturalWidth||atlas.naturalWidth)||(!visible&&!setup))return
 const w=cv.clientWidth,h=cv.clientHeight
 if(!w||!h)return
 const merged=picker.value==='merged'&&hall.naturalWidth>0
 const key=[merged,setup,disc,cage,avatar,w,h,document.querySelector('#poseMenu').open].join()
 if(last===key&&now-frame<(reduced&&!document.querySelector("#poseMenu").open?300:40))return
 last=key;frame=now
 const t=reduced?0:now/1000
 const scale=Math.min(1.6,1100/w,devicePixelRatio||1)
 if(cv.width!==Math.round(w*scale)||cv.height!==Math.round(h*scale)){
  cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)
 }
 const c=cv.getContext('2d')
 c.setTransform(cv.width/887,0,0,cv.height/887,0,0)
 if(merged)c.drawImage(hall,0,0,887,887)
 else if(atlas.naturalWidth)c.drawImage(atlas,cage?887:0,0,887,887,0,0,887,887)
 else return
 gymMotion(c,merged?hall:atlas,w,h,t,merged,cage)
 c.fillStyle='rgba(10,3,26,.22)';c.fillRect(0,0,887,887)
 const beat=.5+.5*Math.sin(t*2.4)
 glow(c,cage?128:360,155,160,cage?'#ff4433':'#fa36e1',.12+.18*beat)
 glow(c,480,454,90,'#86dfff',.12+.15*Math.sin(t*1.4)**2)
 c.strokeStyle='#dcdfff4a';c.lineWidth=1.1;c.beginPath()
 for(let i=0;i<92;i++){
  const x=304+i*131%358,y=268+(i*83+t*(230+i%9*12))%156
  c.moveTo(x,y);c.lineTo(x-3,y+13)
 }
 c.stroke()
 c.save();c.strokeStyle=color;c.shadowBlur=14;c.shadowColor=color;c.lineWidth=4
 c.globalAlpha=.45+beat*.38;c.beginPath();c.ellipse(441,merged?767:696,merged?363:382,merged?33:68,0,0,Math.PI*2);c.stroke()
 c.globalAlpha=.75;c.beginPath();c.ellipse(441,merged?767:696,merged?363:382,merged?33:68,0,t,t+.43);c.stroke();c.restore()
 glow(c,442,615,260,'#9e4ffc',.24)
 if(setup){
  c.setTransform(cv.width/w,0,0,cv.height/h,0,0)
  window.PadStage.preview(c,w,h,avatar,now,reduced)
 }
}

let mood='ready',began=-5000,previous=null
const panel=document.querySelector('#cornerCoach'),face=portrait(panel.querySelector('canvas'))
window.cornerCue=(now,avatar,phase,event,streak,reduced,warm)=>{
 if(phase!=='round'&&phase!=='count'){panel.hidden=true;previous=null;return}
 if(phase==='count'&&previous!=='count'||phase==='round'&&event&&event!==previous){
  previous=phase==='count'?'count':event
  mood=phase==='count'?'ready':event.kind==='miss'?'partial':streak>=3?'streak':'perfect'
  began=now
  panel.querySelector('b').textContent=warm?'WARM UP':event?.kind==='save'?'NICE SAVE':({ready:'GUARD UP',partial:'RESET',perfect:'NICE HIT',streak:'KEEP IT UP'})[mood]
 }
 const age=now-began
 panel.hidden=age>1050
 if(!panel.hidden)face(avatar[0],mood,age,reduced)
}

import * as cameraKit from '../camera.mjs?v=15'
window.cameraKit=cameraKit
const padCameraURL=()=>{const {disc:discipline,avatar:coach,stance,tier}=window.padSettings();return '/pad-work/padwork/?'+new URLSearchParams({discipline,stance,coach,difficulty:tier||'easy'})}
window.padHelp=cameraKit.cameraHelp(document.querySelector('#cameraHelp'),padCameraURL)
