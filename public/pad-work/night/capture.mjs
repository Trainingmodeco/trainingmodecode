import {createLeveler} from '../motion.mjs?v=17'
import {createCamera} from '../camera.mjs?v=15'
import {createEngine,frameFrom} from '../vendor/tm-motion/3.0.0/src/index.js'

import {drawSkeleton} from '../tracking.mjs?v=15'
function overlay(canvas,f){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const scale=Math.min(2,window.devicePixelRatio||1)
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
  }
  const c=canvas.getContext('2d')
  c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h)
  if(!f.lm)return
  const points=f.lm.map(([x,y,z,v])=>v>=.42&&x>=0&&x<=1&&y>=0&&y<=1?{x:(1-x)*w,y:y*h}:null)
  drawSkeleton(c,points,Math.max(.7,Math.min(1.3,Math.min(w,h)/320)))
}
export function fitnessCamera({video,canvas,onFrame,onPhase,onFailure}){
  const camera=createCamera({video,onPhase,onFailure})
  // Exercise mode consumes joint positions directly. It doesn't need the
  // two combat classifiers to download before the first fitness frame.
  const engine=createEngine({mode:'fitness'})
  let errors=0,leveler=createLeveler(),learning=true
  async function start(){
    const {detector}=await camera.start()
    function tick(now){
      let result
      try{result=detector.detectForVideo(video,now);errors=0}
      catch{if(++errors>=4)camera.fail('inference');return}
      const f=frameFrom(result,now,video.videoWidth/video.videoHeight)
      const aligned=leveler.apply(f,learning)
      engine.push(aligned);overlay(canvas,f);onFrame(aligned,leveler.label)
    }
    camera.observe(tick)
  }
  return {start,engine,resetLevel(standing){leveler=createLeveler();learning=standing},lockLevel(){learning=false},stop(){camera.stop()},get streaming(){return !!camera.stream},get waiting(){return camera.waiting}}
}
