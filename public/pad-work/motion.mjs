// Screen geometry stays in camera space. Level only scoring coordinates.
// Require an upright torso and two independently agreeing horizontal axes.
const rad=Math.PI/180
const inside=p=>p&&p[0]>0&&p[0]<1&&p[1]>0&&p[1]<1
function estimate({lm:p,aspect:a=1}){
 if(![11,12,23,24].every(i=>inside(p?.[i])&&p[i][3]>=.65))return
 const x=i=>a*(p[i][0]+p[i+1][0])/2,y=i=>(p[i][1]+p[i+1][1])/2
 const height=y(23)-y(11)
 if(height<.075||Math.abs(x(11)-x(23))>height*.48)return
 const slope=i=>Math.atan((p[i][1]-p[i+1][1])/(a*(p[i][0]-p[i+1][0])))/rad
 if(Math.abs(p[11][0]-p[12][0])*a<height*.42||Math.abs(p[23][0]-p[24][0])*a<height*.25)return
 const s=slope(11),h=slope(23),axis=Math.atan2(x(11)-x(23),height)/rad
 if(Math.abs(s-h)>6||Math.abs(axis-(s+h)/2)>7)return
 return (s+h+axis)/3
}
export function createLeveler(){
 let roll=0,samples=[],last=-Infinity,fixed=false,warning=false
 return {
  get label(){return warning?'Level phone':roll?'Leveled '+Math.round(Math.abs(roll))+'°':''},
  get degrees(){return roll},
  apply(frame,setup=false){
   if(setup&&!fixed){
    const e=estimate(frame)
    if(frame.t-last>200||frame.t<=last||e==null)samples=[]
    last=frame.t
    if(e!=null)samples.push({e,t:last})
    samples=samples.slice(-16)
    if(samples.length>=6&&last-samples[0].t>=220){
     const sorted=samples.map(p=>p.e).sort((a,b)=>a-b)
     const m=sorted[Math.floor(sorted.length/2)]
     if(sorted.filter(v=>Math.abs(v-m)<2.5).length>=sorted.length*.8){
      warning=Math.abs(m)>15
      if(!warning){fixed=true;roll=Math.abs(m)<1.5?0:m}
     }
    }
   }
   if(!roll||!frame.lm)return frame
   const c=Math.cos(roll*rad),s=Math.sin(roll*rad)
   const turn=(p,a,o)=>{
    const x=(p[0]-o)*a,y=p[1]-o
    return [o+(x*c+y*s)/a,o+y*c-x*s,...p.slice(2)]
   }
   return {...frame,raw:frame.lm,lm:frame.lm.map(p=>{
    const q=turn(p,frame.aspect||1,.5)
    if(!inside(p))q[3]=0
    return q
   }),wl:frame.wl?.map(p=>turn(p,1,0))??null}
  }
 }
}

// Good visibility is separate from athletic performance. Use the better
// complete side for floor exercises and require both legs for knee view.
export function signalLabel(points,profile){
 const val=i=>inside(points?.[i])?points[i][3]||0:0
 const min=ids=>Math.min(...ids.map(val))
 const best=ids=>Math.max(min(ids),min(ids.map(i=>i+1)))
 let q
 if(profile==='PUSHUP')q=best([11,13,15,23])
 else if(profile==='standing')q=best([11,23,25,27])
 else if(profile==='knees')q=min([11,12,23,24,25,26])
 else q=min([11,12,13,14,15,16,23,24,...(profile==='combat'?[25,26]:[])])
 return q>=.72?'Signal strong':q>=.42?'Signal fair':'Signal weak'
}

// Two matching results move the next window one step. A gap breaks the
// streak. No score changes, target swaps, or changes mid-combination.
export function adaptiveWindow(enabled=true){
 let step=0,last=0
 return {
  get factor(){return 1+step*.08},
  get label(){return !enabled?'':step?'Window '+(step>0?'+':'')+step*8+'%':'Auto pace'},
  record(success){
   if(!enabled)return
   const n=success==null?0:success?-1:1
   if(n&&last===n){step=Math.max(-2,Math.min(2,step+n));last=0}
   else last=n
  }
 }
}

// A pad just beyond the last measured fist can lie inside the unsampled
// apex of an out-and-back strike. Queue one short projection, require a
// measured reversal AND corroborating changes in extension on the next
// frame. The projection alone never produces a hit.
export function fastContact(cue,prev,p,target,form){
 const pending=cue.apex
 cue.apex=null
 if(!prev||!p||p.assisted||prev.assisted||p.estimated||prev.estimated||cue.trackingInterrupted)return false
 const dt=p.now-prev.now,scale=prev.scale
 if(dt<15||dt>110||!(scale>0)||Math.abs(p.scale/scale-1)>.28)return false
 const dx=(p.x-prev.x)/scale,dy=(p.y-prev.y)/scale
 const d=Math.hypot(dx,dy),speed=d*1000/dt
 if(d<.055||speed<1.05||speed>12)return false
 if(pending&&pending.p===prev&&pending.side===cue.side&&
    Math.hypot(target.x-pending.x,target.y-pending.y)<.045*scale&&
    (dx*pending.ux+dy*pending.uy)<-.58*d&&
    (p.depthReach<prev.depthReach-.045||p.elbow<prev.elbow-9||p.forwardDepth<prev.forwardDepth-.055)&&
    pending.ms<=dt*.55)return true
 if(!form||speed<2||d<.14||!(p.depthReach>prev.depthReach+.055||p.elbow>prev.elbow+9||p.forwardDepth>prev.forwardDepth+.065))return false
 const ux=dx/d,uy=dy/d,tx=target.x-p.x,ty=target.y-p.y
 const r=target.r+Math.min(p.radius||0,target.r*.35),along=tx*ux+ty*uy,across=Math.abs(tx*uy-ty*ux)
 if(along<=0||across>=r||Math.hypot(tx,ty)<=r)return false
 const gap=(along-Math.sqrt(r*r-across*across))/scale,ms=1000*gap/speed
 if(gap<=.135&&ms<=Math.min(40,dt*.55))cue.apex={p,side:cue.side,ux,uy,ms,x:target.x,y:target.y}
 return false
}

// Detect a compact head hook when the classifier only reports general arm
// motion. Relative trajectories subtract step-in and camera translation.
// The elbow must rise, then the bent forearm sweeps inward in camera space.
// Side is anatomical. Raw camera x increases toward the athlete's left.
export function shortHook(cue,f){
 if(!['HOOK','REAR HOOK'].includes(cue.name)||!f)return false
 const {lm:l,aspect:a=1,t}=f,j=cue.side==='R'?1:0,sign=j?1:-1
 const ids=[11,12,23,24,13+j,15+j]
 if(t<cue.at||!ids.every(k=>inside(l?.[k])&&l[k][3]>=.48)||cue.trackingInterrupted){
  cue.arc=[];return false
 }
 const [left,right,hipL,hipR,e,w]=ids.map(k=>l[k])
 const sx=(left[0]+right[0])/2,sy=(left[1]+right[1])/2
 const size=Math.hypot((sx-(hipL[0]+hipR[0])/2)*a,sy-(hipL[1]+hipR[1])/2)
 // Ignore counterbalancing arms when a knee is tucked for a kick.
 if(size<.075||[25,26].some(k=>inside(l[k])&&l[k][3]>.5&&(l[k][1]-l[k-2][1])/size<.40)){
  cue.arc=[];return false
 }
 const x=sign*(w[0]-sx)*a/size,y=(sy-w[1])/size,h=(sy-e[1])/size
 const across=sign*(w[0]-e[0])*a/size
 const past=cue.arc??=[]
 if(t-past.at(-1)?.t>115)past.length=0
 while(past.length&&t-past[0].t>300)past.shift()
 const prev=past.at(-1)
 past.push({t,x,y,h,across,size})
 if(!prev||t<=prev.t||h<-.22||y<-.10||y>.63||across<.24||Math.abs(y-h)>.36)return false
 // At an oblique angle the mitt may finish short of the midline.
 // Require a shoulder-height elbow and a longer sweep in that case.
 if(x<-.04&&(x<-.55||h<-.065||across<.30||Math.abs(y-h)>.22))return false
 // Use two measured inward intervals and forbid jumping hand assignments.
 if(x<prev.x+.025||x-prev.x>.48||prev.h<-.34)return false
 return past.some(q=>{
  const dt=t-q.t
  return dt>=55&&dt<=270&&q.t<prev.t&&Math.abs(q.size/size-1)<.23&&
    q.x<prev.x-.035&&x-q.x>.26&&(x-q.x)*1000/dt>1.5&&
    h-q.h>.095&&across-q.across>.14&&Math.abs(y-q.y)<.42
 })
}
