// One scorer per camera round. Match anatomical side even in a mirrored selfie.
// The first available source wins. No pose or movement is spent twice.
const types={
 JAB:['STRAIGHT'],CROSS:['STRAIGHT'],'SUPERMAN PUNCH':['STRAIGHT'],
 HOOK:['HOOK'],'REAR HOOK':['HOOK'],'LEAD BODY HOOK':['HOOK'],'REAR BODY HOOK':['HOOK'],BODY:['STRAIGHT','HOOK'],
 'LEAD UPPERCUT':['UPPERCUT'],'REAR UPPERCUT':['UPPERCUT'],OVERHAND:['OVERHAND','HOOK'],
 'LEAD OVERHAND':['OVERHAND','HOOK'],'REAR OVERHAND':['OVERHAND','HOOK'],
 'SPINNING BACKFIST':['HOOK','OVERHAND'],'SPINNING BACK ELBOW':['ELBOW','DIAGONAL_ELBOW'],
 'LEAD ELBOW':['ELBOW','DIAGONAL_ELBOW','UP_ELBOW'],'REAR ELBOW':['ELBOW','DIAGONAL_ELBOW','UP_ELBOW'],
 'LEAD TEEP':['TEEP'],'REAR TEEP':['TEEP'],'LEAD KNEE':['KNEE'],'REAR KNEE':['KNEE'],'FLYING KNEE':['KNEE']
}
const classes=name=>types[name]||(/KICK$/.test(name)?['ROUNDHOUSE']:[])
const heightOk=(name,h)=>!h||!/LOW KICK|HIGH KICK/.test(name)||(/LOW/.test(name)?h!=='HEAD':h!=='LOW')
const eventName=(c,role)=>c==='STRAIGHT'?(role==='lead'?'STRIKE_JAB':'STRIKE_CROSS'):'STRIKE_'+role.toUpperCase()+'_'+c
const visible=p=>p&&p[3]>=.40&&p[0]>0&&p[0]<1&&p[1]>0&&p[1]<1

// Only a unilateral rise relative to the hips counts with cropped ankles.
// Measure both thighs so a squat, phone bob or simply holding a knee up
// cannot fire a cue. No invented ankle coordinates or kick-height estimates.
export function kneeMotion(){
 const state={}
 return ({lm:l,t,aspect=1})=>{
  if(![11,12,23,24,25,26].every(i=>visible(l?.[i])))return []
  const span=Math.hypot((l[11][0]+l[12][0]-l[23][0]-l[24][0])*aspect,l[11][1]+l[12][1]-l[23][1]-l[24][1])/2
  if(span<.07)return []
  const h=[0,1].map(j=>(l[25+j][1]-l[23+j][1])/span),events=[]
  for(const j of [0,1]){
   const side=j?'R':'L',y=h[j],s=state[side]??={}
   if(s.last==null||t-s.last>250){s.history=[];s.armed=false;s.up=0;s.ready=0;s.framed=false}
   s.last=t
   // Use a short history so returning from a previous strike rearms the leg.
   if(y>.47&&h[1-j]-y<.18){
    if(++s.ready>=2){s.armed=true;s.up=0;s.framed=visible(l[27+j])}
   }else s.ready=0
   s.history=s.history.filter(q=>q.t>t-510)
   s.history.push({t,y,other:h[1-j]})
   const ref=s.history.reduce((a,b)=>a.y>b.y?a:b)
   const rise=ref.y-y,asym=rise-(ref.other-h[1-j])
   if(s.armed&&rise>.27&&asym>.21&&y<.44&&h[1-j]-y>.20){
    if(!s.up)s.start=t
    if(++s.up>=2&&t-ref.t>=45&&rise*1000/(t-ref.t)>.78){
     if(!s.framed||!visible(l[27+j]))events.push({side,t,tPeak:s.start,kind:'leg'})
     s.armed=false;s.history=[]
    }
   }else s.up=0
  }
  return events
 }
}

export function createScorer(){
 const last=new Map(),used=new WeakSet()
 return function evaluate({cue,now,stance,kind,events=[],fallback=[],knees=[],judge,accepts,seen,contact=false,form=false,foot=true}){
  if(!cue?.pad||now>cue.until||now<cue.at)return
  const {name,side}=cue,key=kind+side
  const role=side===(stance==='southpaw'?'R':'L')?'lead':'rear'
  const previous=last.get(key)??-Infinity
  // A combination can change targets during the classifier's short
  // peak-confirmation delay. Retain an unspent opposite-limb peak.
  const after=cue.at+(cue.comboStep>1?-55:32)
  const fresh=(peak,start,t)=>peak>=after&&peak-previous>=185&&t<=now&&now-peak<=320&&
    (start==null||start>previous+12)
  if(seen){cue.trackedFrames++;cue.lastTrackedAt=now;cue.trackingInterrupted=false}
  if(!seen&&now-(cue.lastTrackedAt??cue.at)>300)cue.trackingInterrupted=true
  if(now-cue.at<20)return
  const accept=(source,peak,e)=>{
   last.set(key,Math.max(peak,now-75))
   if(e)used.add(e)
   return source
  }
  const relevant=events.filter(e=>e.role===role&&e.limb===kind&&!used.has(e)&&fresh(e.tPeak,e.tStart,e.t))
  const eligible=relevant.find(e=>heightOk(name,e.height)&&classes(name).some(c=>judge(eventName(c,role),e)==='match'))
  if(eligible&&(kind!=='leg'||foot))return accept('technique',eligible.tPeak,eligible)
  if(kind==='leg'){
   const k=knees.find(e=>e.side===side&&!used.has(e)&&fresh(e.tPeak,null,e.t))
   if(k)return accept('knee drive',k.tPeak,k)
   if(!foot)return
  }
  if(!seen)return
  const conflict=relevant.some(e=>e.confidence>.72&&e.type!=='LIMB_MOVE'&&now-e.tPeak<170)
  if(conflict){cue.outside=true;return}
  // Use the older independent shape detector for unclassified excursions.
  const alt=fallback.find(e=>!used.has(e)&&fresh(e.peakT,e.start,e.t)&&accepts(name,side,e))
  const support=relevant.some(e=>classes(name).some(c=>(e.scores?.[c]||0)>=.15))
  if(alt&&(!judge||support||!classes(name).length))return accept('motion',alt.peakT,alt)
  if(kind==='arm'&&fresh(now,null,now)&&form&&!/ELBOW/.test(name)){
   if(contact)return accept('pad',now)
   if(form==='drive')return accept('extension',now)
  }
  if(relevant.length)cue.outside=true
 }
}
