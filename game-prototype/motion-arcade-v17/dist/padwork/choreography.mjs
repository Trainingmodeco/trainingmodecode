// One cel = one complete coach. All coordinates below are measured in the original
// PNGs, before scaling. The foot midpoint is the pivot; the last two coordinates
// are the contact point on the leather. A crouch keeps the standing scale.
const cells = {
  straight: ['boxing',0,[222,435,207,112],[222,878,208,559]],
  hook:     ['boxing',1,[670,435,543,75],[670,878,542,524]],
  upper:    ['boxing',2,[1104,435,1087,153],[1105,878,1090,597]],
  body:     ['boxing',3,[1550,435,1525,205],[1552,878,1529,655]],
  down:     ['spar',0,[222,437],[222,879]],
  reach:    ['spar',1,[666,437,629,95],[666,880,635,551]],
  swing:    ['spar',2,[1098,437,1174,92],[1100,880,1177,547]],
  angry:    ['spar',3,[1546,437,1505,36],[1547,880,1505,479]],
  high:     ['thai',0,[276,437,191,77],[276,879,197,519]],
  round:    ['thai',1,[669,437,589,182],[670,879,598,623]],
  low:      ['thai',2,[1087,437,1015,273],[1089,879,1020,715]],
  front:    ['thai',3,[1496,437,1496,193],[1503,879,1506,637]],
  catch:    ['punch',0,[223,433,165,87],[224,878,164,544]],
  angle:    ['punch',1,[665,432,588,70],[665,878,584,540]],
  scoop:    ['punch',2,[1108,432,1064,225],[1109,878,1065,677]],
  thrust:   ['punch',3,[1547,433,1507,128],[1549,878,1514,585]],
  relax:    ['check',0,[226,429],[229,879]],
  chamber:  ['check',1,[681,429],[687,879]],
  kick:     ['check',2,[1120,429],[1119,879]],
  shout:    ['check',3,[1546,429,1488,54],[1547,879,1486,501]],
  toss:     ['endings',0,[207,491],[208,1011]],
  exit:     ['endings',1,[565,487],[567,1008]],
  release:  ['endings',2,[952,491],[953,1011]],
  leave:    ['endings',3,[1332,487],[1335,1008]]
}
export const actions=Object.keys(cells)
export function cell(name,avatar,disc){
  const f=avatar==='female',thai=disc!=='boxing'
  if(name==='guard'){
    const x=f?812:290, y=thai?701:0
    return {name,sheet:'holders',x:x-180,y,w:360,h:700,cx:x,foot:y+686,unit:677,tx:x,ty:y+(thai?231:214)}
  }
  const a=cells[name], [sheet,col]=a, [cx,foot,tx,ty]=a[f?3:2]
  const end=sheet==='endings'
  const x=end?384*col:Math.floor(443.5*col)
  // The seam lies in a transparent gutter. The punch sheet's second row
  // starts just above the mathematical midpoint.
  const cut=end?502:sheet==='punch'?437:441
  return {name,sheet,x,y:f?cut:0,w:(end?384*(col+1):Math.floor(443.5*(col+1)))-x,h:f?(end?1024:887)-cut:cut,
          cx,foot,tx,ty,unit:end?(f?495:480):f?432:428}
}
export const neutral=()=>({name:'guard',flip:false})
const pose=(name,flip=false)=>({name,flip})
export function attack(disc,call){
  if(!call)return neutral()
  const n=call.name, right=call.side==='R'
  if(disc==='boxing'){
    if(n==='BODY'||n==='LEAD BODY HOOK')return pose('body',right)
    if(n.includes('UPPERCUT'))return pose('upper',right)
    if(n.includes('HOOK')||n==='OVERHAND')return pose('hook',right)
    return pose('straight',right)
  }
  // Screen side, after cross-body techniques and stance are resolved by the game.
  const flip=/-(L|R)$/.test(call.pad)?call.pad.endsWith('-R'):call.pad==='right'||(call.pad!=='left'&&right)
  if(n.includes('LOW KICK'))return pose('low',flip)
  if(n.includes('HIGH KICK')||n==='HOOK KICK'||n==='QUESTION MARK KICK')return pose('high',flip)
  if(n.includes('BODY KICK')||n==='SWITCH KICK'||n==='BODY'||n==='LEAD BODY HOOK')return pose('round',flip)
  if(n.includes('TEEP'))return pose('front')
  if(n.includes('KNEE')||n.includes('UPPERCUT'))return pose('scoop',flip)
  if(n.includes('HOOK')||n.includes('ELBOW')||n.includes('BACKFIST'))return pose('angle',flip)
  return pose('catch',flip)
}
export function defense(disc,call,now,reduced=false){
  if(!call?.contacts)return neutral()
  const elapsed=now-call.at, stretch=call.stretch||1
  let closest=0
  for(let i=1;i<call.contacts.length;i++)if(Math.abs(elapsed-call.contacts[i])<Math.abs(elapsed-call.contacts[closest]))closest=i
  const d=(elapsed-call.contacts[closest])/stretch
  const right=call.name==='check'?call.checkLeg==='R':(closest?-call.side:call.side)>0
  const thai=disc!=='boxing'
  if(reduced)return call.name==='check'?pose('kick',right):pose(thai?'thrust':/duck|cover/.test(call.name)?'swing':'reach',right)
  if(d< -520||d>310)return neutral()
  if(call.name==='check')return pose(d< -145||d>118?'chamber':'kick',right)
  const sweep=call.name==='duck'||call.name==='cover'
  if(sweep&&!thai){
    if(d< -170||d>145)return pose('hook',right)
    return pose('swing',right)
  }
  return pose(d< -140||d>125?(thai?'catch':'straight'):(thai?'thrust':'reach'),right)
}
export const durations={starter:3300,fail:3650,glass:3650}
export function sequence(kind,disc,avatar,t,reduced=false){
  const thai=disc!=='boxing',down=thai?'relax':'down'
  if(kind==='starter'){
    if(reduced)return t<1500?pose(down):neutral()
    if(t<1050)return pose(down)
    if(t<1480)return neutral()
    if(t<1880)return pose(thai?'catch':'straight')
    if(t<2090)return neutral()
    if(t<2490)return pose(thai?'catch':'straight',true)
    return neutral()
  }
  if(t<420)return neutral()
  if(t<1050)return pose(down)
  if(t<1550)return pose(thai?'shout':'angry',true)
  if(t<2380)return pose(thai?'release':'toss')
  const progress=Math.min(1,(t-2380)/1120)
  return {...pose(thai?'leave':'exit'),opacity:reduced?1:1-Math.max(0,progress-.52)/.48}
}
// A single size and fixed floor for all clips, including defense and the starter.
// Center the weight-bearing shoe during a check on the same spot as in guard.
export function layout(w,h,preview=false){
  const floor=preview?h*.875:Math.min(h*.866,h-58)
  const top=preview?Math.min(15,h*.048):Math.min(89,Math.max(66,h*.156))
  // Reserve the full reach of the widest hook on narrow phones.
  const unit=Math.max(1,Math.min(floor-top,w*1.06))
  return {x:w*.5,foot:floor,unit}
}
// Supporting shoe center measured at the sole, in 1/1000 standing heights.
// The other foot steps out to brace. Mirroring swaps the roles of the shoes.
// Neutral, down and turn-away poses have centered weight.
const support={
  straight:[197,197],hook:[208,205],upper:[227,221],body:[245,238],
  reach:[211,207],swing:[218,214],high:[172,170],round:[202,199],
  low:[216,215],catch:[173,171],angle:[227,223],scoop:[228,219],
  thrust:[214,216],chamber:[5,1],kick:[1,2]
}
export function place(frame,avatar,disc,box){
  const cel=cell(frame.name,avatar,disc),k=box.unit/cel.unit
  const dir=frame.flip?-1:1
  const f=avatar==='female',axis=support[frame.name]?.[f?1:0]
  const resting=f?135:136
  const shift=axis===undefined?0:(resting-axis)/1000
  const pivot=box.x+dir*shift*box.unit
  const dx=(cel.x-cel.cx)*k,dy=(cel.y-cel.foot)*k
  return {cel,pivot,dir,k,dx,dy,foot:box.foot,
    x:pivot+dir*((cel.tx??cel.cx)-cel.cx)*k,
    y:box.foot+((cel.ty??cel.foot)-cel.foot)*k}
}

export function palette(data,cel,disc,avatar){
  // Preserve the uniform trim, skin and hair. The ready reference has gold pads;
  // other Thai pad cels use a separate saturated blue leather color channel.
  const original=cel.sheet==='holders', golden=disc==='muay-thai'
  if(disc==='boxing'||(original&&golden))return
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue
    const r=data[i],g=data[i+1],b=data[i+2]
    let light
    if(original){
      const x=(i/4)%cel.w, y=Math.floor(i/4/cel.w)
      const dx=Math.abs(x-180)-(avatar==='female'?61:65)
      if((Math.abs(dx)/39)**5+(Math.abs(y-(avatar==='female'?236:227))/82)**5>1)continue
      if(g<1.23*b||g<.48*r||r<40)continue
      light=(r+g)*.5
    }else{
      if(disc==='kickboxing'||b<36||b<r*1.33||b<g*1.15)continue
      light=b*.93
    }
    const shine=original?Math.max(0,b-70):Math.max(0,g-92)
    const rgb=golden?[1.15,.804,.087]:disc==='mma'?[.145,.16,.19]:[.084,.35,1.02]
    for(let j=0;j<3;j++)data[i+j]=light*rgb[j]+shine
  }
}
