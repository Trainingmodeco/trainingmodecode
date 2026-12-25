// Measurements use the original image axes. A stationary camera is required.
const median = values => [...values].sort((a,b)=>a-b)[Math.floor(values.length/2)]
const mean = a => a.reduce((s,v)=>s+v,0)/a.length
function angle(a,b,c,aspect){
 const x=(a[0]-b[0])*aspect,y=a[1]-b[1],u=(c[0]-b[0])*aspect,v=c[1]-b[1]
 const len=Math.hypot(x,y)*Math.hypot(u,v)
 return len<.00015?NaN:Math.acos(Math.max(-1,Math.min(1,(x*u+y*v)/len)))*180/Math.PI
}
export function measure({lm:l,wl,aspect=1},move,kneeView=false){
 const push=move==='PUSHUP',k=push?11:23
 const good=(i,min=.45)=>l?.[i]?.[3]>=min&&l[i][0]>=0&&l[i][0]<=1&&l[i][1]>=0&&l[i][1]<=1
 const both=[0,1],core=both.filter(s=>good(11+s)&&good(23+s))
 if(!core.length)return null
 const sides=core.filter(s=>good(k+s+2)&&good(k+s+4))
 const y=j=>mean(core.map(s=>l[j+s][1]))
 // In knee view, use hip descent plus thigh rotation. The proxy is
 // calibrated against this user's own practice rep, never reported as
 // an anatomical knee angle. Do not mix the proxy and ankle angles.
 if(!push&&(kneeView||!sides.length)&&core.length===2&&good(25)&&good(26)){
  const size=mean(core.map(s=>Math.hypot((l[11+s][0]-l[23+s][0])*aspect,l[11+s][1]-l[23+s][1])))
  if(size<.065||y(23)-y(11)<size*.30)return null
  const thigh=core.map(s=>{
   const h=wl?.[23+s],k=wl?.[25+s]
   if(h&&k){
    const len=Math.hypot(...k.slice(0,3).map((x,i)=>x-h[i]))
    if(len>.12)return (k[1]-h[1])/len
   }
   const a=l[23+s],b=l[25+s]
   return (b[1]-a[1])/Math.max(.70*size,Math.hypot(aspect*(b[0]-a[0]),b[1]-a[1]))
  })
  const split=Math.max(Math.abs(l[25][1]-l[26][1]),Math.abs(l[25][0]-l[26][0])*aspect*.48,Math.abs(l[25][2]-l[26][2])*aspect*.5)
  const extension=Math.min(...thigh)
  return {kneeView:true,y:y(23),angle:90+90*extension,size:size*1.5,split,top:extension>.72&&y(25)-y(23)>size*.38}
 }
 if(kneeView||!sides.length)return null
 const bend=sides.map(s=>angle(l[k+s],l[k+2+s],l[k+4+s],aspect)).filter(Number.isFinite)
 if(!bend.length)return null
 const size=mean(sides.map(s=>[k+s,k+s+2].reduce((sum,j)=>sum+Math.hypot((l[j][0]-l[j+2][0])*aspect,l[j][1]-l[j+2][1]),0)))
 const torso=y(23)-y(11),height=mean(sides.map(s=>l[k+4+s][1]-l[k+s][1]))
 if(size<.072 || (push?torso>size*.69||height<-.025:torso<.012||height<.02))return null
 const split=good(25,.32)&&good(26,.32)?Math.max(Math.abs(l[25][1]-l[26][1]),Math.abs(l[25][0]-l[26][0])*aspect*.48,Math.abs(l[25][2]-l[26][2])*aspect*.5):0
 return {y:y(k),angle:Math.min(...bend),size,split,top:height>size*.62&&Math.max(...bend)>137&&(push?Math.abs(torso)<size*.58:torso>size*.27)}
}
export function createRange(move){
 let driftSince=null,base=null,range=null,ref=[],path=[],last=-Infinity,filtered,trough,peak=0,lock=false,prevTop,stage='setup',fraction=0
 const push=move==='PUSHUP',lunge=move==='LUNGE'
 const state=(event='',timing,reason)=>({stage,event,timing,reason,practiceDrop:base&&filtered!=null?Math.max(0,(filtered-base.y)/base.size):0,depth:range&&filtered!=null?Math.max(0,(filtered-base.y)/range.drop):0,fraction,calibrated:!!range})
 function clear(){path=[];peak=0;ref=[];prevTop=null;trough=Infinity;fraction=0}
 function lost(){
  driftSince=null;clear();filtered=undefined;stage=base?'recover':'setup';lock=false
  return state('lost')
 }
 function step(t,m){
  if(!m||![m.y,m.angle,m.size,t].every(Number.isFinite)){
   return t-last>360?lost():state('gap')
  }
  if(t<=last)return state('gap')
  if(t-last>360&&Number.isFinite(last))lost()
  const dt=Math.min(120,t-last);last=t
  filtered=filtered==null?m.y:filtered+(m.y-filtered)*(1-Math.exp(-dt/45))
  // A moved camera invalidates pixel distances. Confirm on extended limbs only.
  const shifted=base&&m.top&&m.angle>=base.angle-12&&
    (Math.abs(m.size/base.size-1)>.28||Math.abs(filtered-base.y)>base.size*.15)
  if(shifted){
   driftSince??=t
   if(t-driftSince>=850){
    base=range=null;lost()
    return state('moved')
   }
  }else driftSince=null
  if(stage==='setup'||stage==='recover'){
   const ready=!shifted&&m.top&&(!base||Math.abs(filtered-base.y)<(range?.drop*.24||base.size*.09))
   if(!ready||ref.length&&(Math.abs(ref[0].y-filtered)>m.size*.055||Math.abs(ref[0].size/m.size-1)>.16||t-ref.at(-1).t>250))ref=[]
   if(!ready){fraction=0;return state('position')}
   ref.push({...m,y:filtered,t})
   fraction=Math.min(1,(t-ref[0].t)/(base?380:550))
   if(fraction<1||ref.length<4)return state()
   if(!base)base=Object.fromEntries(['y','angle','size','split'].map(k=>[k,median(ref.map(v=>v[k]))]))
   clear();stage=range?'ready':'practice';prevTop=t
   return state(range?'restored':'baseline')
  }
  const d=filtered-base.y,unit=range?.drop||base.size*.38
  // A fast push-up can reverse before the smoothed shoulder catches up.
  // Require restored elbow extension as well as a near-top shoulder position.
  const extended=push&&range&&m.angle>=Math.max(120,base.angle-range.flex*.27)
  const top=d<=unit*.16||(extended&&d<=unit*.40&&m.y-base.y<=unit*.35)
  if(lock){
   if(!top){lock=false;stage='recover';clear();return state('position')}
   prevTop=t;return state()
  }
  if(!path.length){
   if(d<unit*.07)prevTop=t
   if(d<unit*.16||top)return state()
   path.push({t:Math.max(prevTop??t,t-600),d:0})
  }
  path.push({t,d,angle:m.angle,split:m.split})
  if(d>peak){peak=d;trough=Infinity}
  if(peak>unit*.55&&d<peak*.55)trough=Math.min(trough,d)
  if(d>trough+unit*.18){
   clear();stage='recover';return state('partial')
  }
  if(t-path[0].t>16000){clear();stage='recover';return state('timeout')}
  if(!top||peak<unit*.28){
   if(top&&d<unit*.09){clear();prevTop=t}
   return state()
  }
  const bottom=path.filter(v=>v.d>=peak*.93)
  const start=path[0].t,down=bottom[0].t,up=bottom.at(-1).t
  const span=peak,near=path.filter(v=>v.d>=peak*.64)
  // Require corroboration from at least two frames near the bottom.
  const angles=near.map(v=>v.angle).sort((a,b)=>a-b)
  const flex=base.angle-(angles[1]??angles[0])
  const split=median(near.map(v=>v.split))
  const evidence=lunge?split>base.size*.22&&(flex>9||split>base.size*.34):flex>(push?20:12)
  const valid=span>=base.size*(push?.17:.135)&&evidence&&near.length>=3&&down-start>=145&&t-up>=110&&t-start>=400
  const strong=valid&&(!range||span>=range.drop*.76&&flex>=Math.min(range.flex*.48,26))
  // The 7–93% motion window excludes jitter at both endpoints.
  const low=Math.min(.15,.07*unit/span)
  const lower=(down-start)/1000/(.93-low)
  const lift=(t-up)/1000/Math.max(.67,.93-Math.max(0,d/span))
  const duration=[lower,Math.max(0,(up-down)/1000-.07*(lower+lift)),lift]
  clear();prevTop=t
  if(!strong){
   const reason=span<(range?range.drop*.76:base.size*(push?.17:.135))?'depth':
     !evidence||near.length<3||valid?'joints':'speed'
   return state(span>=unit*.30?'partial':'',undefined,reason)
  }
  if(!range){range={drop:span,flex};stage='ready';return state('calibrated')}
  return state('rep',duration)
 }
 return {step,lost,hold(v){lock=v},get stage(){return stage},get last(){return last}}
}

// Keep side-on tracking usable when the far arm or leg is occluded.
export function inspectFrame(frame,move,kneeView=false){
 const push=move==='PUSHUP',lm=frame.lm
 const groups=push?[[11,'Shoulder'],[23,'Hip'],[13,'Elbow'],[15,'Wrist']]:
 [[11,'Shoulder'],[23,'Hip'],[25,'Knee'],[27,'Ankle']]
 const visible=i=>lm?.[i]?.[3]>=.45&&lm[i][0]>=0&&lm[i][0]<=1&&lm[i][1]>=0&&lm[i][1]<=1
 const sample=measure(frame,move,kneeView)
 if(kneeView||sample?.kneeView)groups.pop()
 const joints=groups.map(([i,name])=>({name,seen:kneeView?visible(i)&&visible(i+1):visible(i)||visible(i+1)}))
 const missing=joints.filter(j=>!j.seen)
 let hint=''
 if(missing.length===groups.length)hint='Step into view. Keep the camera still and face the light.'
 else if(missing.length)hint='Bring your '+missing.map(j=>j.name.toLowerCase()+'s').join(' and ')+' into view.'
 else if(![0,1].some(s=>groups.every(([i])=>visible(i+s))))hint='Turn slightly so one entire side is visible.'
 else if(!sample)hint=kneeView?'Show both knees and stand tall.':push?'Use a low side view. Show your hands and hips.':'Step back and stand tall with your feet in frame.'
 return {joints,hint,sample}
}
