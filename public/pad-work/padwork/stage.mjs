import {drawGlass,lensState} from './impact.mjs?v=15'
import * as routines from './combos.mjs'
import {palette,cell,attack,defense,neutral,place,layout,sequence,durations} from './choreography.mjs'
window.TMCombos=routines
const el=id=>document.getElementById(id)
const assets=new Map(), cels=new Map()
const file=sheet=>sheet==='holders'?'/pad-work/padwork/holders.webp':'/pad-work/padwork/poses/'+sheet+'.webp'
const needed=disc=>disc==='boxing'?['holders','boxing','spar','endings']:['holders','punch','thai','check','endings']
const discNow=()=>window.padSettings().disc
function request(key,url=file(key)){
  if(!assets.has(key)){
    const img=new Image()
    img.decoding='async'
    const asset={img,ready:false,failed:false}
    assets.set(key,asset)
    img.src=url
    img.decode().then(()=>asset.ready=true,()=>asset.failed=true)
  }
  return assets.get(key)
}
let loading=null
function prepare(disc){
  const list=needed(disc).map(id=>request(id))
  const failed=list.some(a=>a.failed)
  const status=failed?'error':list.every(a=>a.ready)?'ready':'loading'
  if(loading!==status){
    loading=status
    const wait=el('poseWait')
    wait.hidden=status==='ready'
    wait.textContent=failed?'Coach artwork unavailable. Tap to retry.':'Loading coach…'
    wait.disabled=!failed
    el('playPoses').disabled=el('camera').disabled=el('touch').disabled=status!=='ready'
  }
  return status==='ready'
}
el('poseWait').onclick=()=>{
  for(const [key,a] of assets)if(a.failed)assets.delete(key)
  prepare(discNow())
}
function imageFor(cel,disc,avatar){
  const key=[disc,avatar,cel.name].join('/')
  if(cels.has(key))return cels.get(key)
  const asset=assets.get(cel.sheet)
  if(!asset?.ready)return null
  const node=document.createElement('canvas')
  node.width=cel.w;node.height=cel.h
  const pen=node.getContext('2d')
  pen.drawImage(asset.img,cel.x,cel.y,cel.w,cel.h,0,0,cel.w,cel.h)
  if(disc!=='boxing'){
    const pixels=pen.getImageData(0,0,cel.w,cel.h)
    palette(pixels.data,cel,disc,avatar)
    pen.putImageData(pixels,0,0)
  }
  // Cap decoded texture use on phones when switching disciplines.
  if(cels.size>=30)cels.delete(cels.keys().next().value)
  cels.set(key,node)
  return node
}
function paint(ctx,frame,avatar,disc,box){
  const p=place(frame,avatar,disc,box)
  const art=imageFor(p.cel,disc,avatar)
  if(!art)return
  ctx.save()
  ctx.globalAlpha=frame.opacity??1
  ctx.translate(p.pivot,p.foot)
  ctx.scale(p.dir,1)
  const radius=box.unit*.31
  const shade=ctx.createRadialGradient(0,0,0,0,0,radius)
  shade.addColorStop(0,'rgba(7,0,17,.88)');shade.addColorStop(1,'rgba(7,0,17,0)')
  ctx.save();ctx.scale(1,.104);ctx.fillStyle=shade;ctx.fillRect(-radius,-radius,2*radius,2*radius);ctx.restore()
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  // Draw the entire transparent cell once, at uniform scale. No body-part rig.
  ctx.drawImage(art,p.dx,p.dy,p.cel.w*p.k,p.cel.h*p.k)
  ctx.restore()
  return p
}
function scene(ctx,box,disc,avatar,kind,t,reduced,w,h){
  const glass=kind==='glass'
  const frame=sequence(kind,disc,avatar,t,reduced)
  // The departing cel takes three steps into the gym. Hold the same
  // floor point between steps, with the hips centered over both feet.
  let exit=box
  if(t>=2380&&kind!=='starter'&&!reduced){
   const beat=(t-2380)/305,n=Math.min(3,Math.floor(beat)),lift=Math.sin((beat-n)*Math.PI)
   exit={...box,unit:box.unit*(1-n*.063),foot:box.foot-box.unit*(n*.021+lift*.006)}
  }
  const j=glass?lensState(t,reduced):null
  const motion=j&&(j.x||j.y)?'translate('+j.x+'px,'+j.y+'px) scale(1.055)':''
  if(ctx.canvas.style.transform!==motion)ctx.canvas.style.transform=motion
  if(ctx.canvas.id!=='venuePreview')el('venueStage').style.transform=motion
  paint(ctx,frame,avatar,disc,exit)
  if(glass&&t>=1970&&(reduced||t>2243))drawGlass(ctx,w,h,t,reduced)
  if(kind==='starter'||reduced||t<1550)return
  const p=(t-1550)/420
  const cam=kind==='glass'
  if(p>1.65||(!cam&&p>1))return
  // A released pad is an independent prop. Sample the same guard leather
  // used during the round, preserving the stitch detail and color.
  const pad=imageFor(cell('guard',avatar,disc),disc,avatar)
  if(!pad)return
  const mitt=disc==='boxing', f=avatar==='female'
  const diameter=mitt?(f?70:80):(f?72:76)
  const height=mitt?(f?90:102):(f?148:156)
  const u=180-(mitt?(f?54:62):(f?61:65))
  const v=mitt?(f?220:211):(f?235:228)
  const src=place(sequence(kind,disc,avatar,1440),avatar,disc,box)
  const q=Math.min(1,p),size=box.unit*(disc==='boxing'?.155:.21)*(cam?1+2.7*q*q:1-q*.5)
  const x=src.x+((cam?w/2:w+size)-src.x)*q
  const y=src.y+((cam?h*.42:h*.32)-src.y)*q-Math.sin(q*Math.PI)*box.unit*.18+Math.max(0,p-1)**2*h*2.4
  const width=size*diameter/height
  ctx.save();ctx.translate(x,y);ctx.rotate(p*6.28)
  ctx.beginPath()
  if(mitt)ctx.ellipse(0,0,width/2,size/2,0,0,Math.PI*2)
  else ctx.roundRect(-width/2,-size/2,width,size,width*.3)
  ctx.save();ctx.clip()
  ctx.drawImage(pad,u-diameter/2,v-height/2,diameter,height,-width/2,-size/2,width,size)
  ctx.restore()
  ctx.lineWidth=Math.max(1,width*.045);ctx.strokeStyle='#120a16';ctx.stroke()
  ctx.restore()
  if(cam&&t>=1970)drawGlass(ctx,w,h,t,reduced)
}
function locate(g,call,avatar,disc){
  const {x,y}=place(attack(disc,call),avatar,disc,g.box)
  return {x,y}
}
function game(ctx,g,avatar,disc,active,reaction,now,reduced){
  let frame=neutral()
  if(active?.contacts)frame=defense(disc,active,now,reduced)
  else if(active?.pad)frame=attack(disc,active)
  else if(reaction?.kind==='hit'&&now<reaction.until)frame=attack(disc,reaction.call)
  paint(ctx,frame,avatar,disc,g.box)
}
const menu=el('poseMenu'),select=el('poseSelect'),play=el('playPoses'),seek=el('poseSeek')
let currentTier='',items=[],config='',playing=false,offset=0,mark=0,previewDisc='',wasOpen=false
const index=()=>Math.max(0,select.selectedIndex)
function options(){
  const {disc,avatar,stance,tier}=window.padSettings()
  const next=disc+avatar+stance+tier
  if(config===next)return
  config=next
  const keep=tier!==currentTier&&select.value.startsWith('chain-')?'':select.value,resume=playing&&menu.open
  currentTier=tier
  items=window.padSettings(true).entries
  if(tier){
    const sequences=routines.bank(disc,window.TMDisc.configs[disc].seq,tier)
    const demos=[]
    for(let count=routines.limits[tier];count>=2;count--){
      const moves=sequences.find(seq=>seq.length===count)
      const chain=moves.map(name=>items.find(item=>item.id===name))
      if(chain.every(item=>item?.call?.pad))demos.push({id:'chain-'+count,group:'Combos',label:'Combo · '+count+' strikes',chain})
    }
    items.unshift(...demos)
  }
  select.replaceChildren()
  const groups={}
  for(const item of items){
    if(!groups[item.group]){
      const g=document.createElement('optgroup');g.label=item.group;select.append(g);groups[item.group]=g
    }
    groups[item.group].append(new Option(item.label,item.id))
  }
  if(items.some(i=>i.id===keep))select.value=keep
  previewDisc=disc
  pick(resume)
}
function toggle(value){
  playing=value;mark=performance.now()
  play.textContent=value?'Pause':'Play'
  play.setAttribute('aria-label',value?'Pause preview':'Play preview')
}
function pick(start=true){
  const i=items[index()]
  if(!i)return
  seek.max=i.length=i.chain?i.chain.length*650+770:durations[i.id]??(i.call?.contacts?i.call.length+420:1950)
  offset=start?0:i.chain?470:i.call?.contacts?i.call.contacts[0]:i.id==='fail'||i.id==='glass'?1300:890
  seek.value=offset
  el('poseIndex').textContent=(index()+1)+' / '+items.length
  toggle(start)
}
function step(d){
  select.selectedIndex=(index()+d+items.length)%items.length
  pick(playing)
}
select.onchange=()=>pick(!matchMedia('(prefers-reduced-motion: reduce)').matches)
el('prevPose').onclick=()=>step(-1)
el('nextPose').onclick=()=>step(1)
play.onclick=()=>{if(offset>=+seek.max)offset=0;toggle(!playing)}
seek.oninput=()=>{toggle(false);offset=Number(seek.value)}
menu.ontoggle=()=>{if(!menu.open)toggle(false);else{options();pick(!matchMedia('(prefers-reduced-motion: reduce)').matches)}}
function preview(ctx,w,h,avatar,now,reduced){
  const disc=discNow()
  const box=layout(w,h,true)
  if(ctx.canvas.style.transform)ctx.canvas.style.transform=''
  if(!menu.open||loading!=='ready'){
    wasOpen=false
    paint(ctx,neutral(),avatar,disc,box)
    return
  }
  if(!wasOpen||previewDisc!==disc)mark=now
  wasOpen=true
  options()
  if(playing){
    offset+=Math.min(100,Math.max(0,now-mark))*(el('slowPoses').checked?.5:1);mark=now
    if(offset>=+seek.max){
      if(el('cyclePoses').checked)step(1)
      else offset=0
    }
    seek.value=offset
  }
  const {id,chain,call:single}=items[index()]
  const beat=Math.floor((offset-260)/650)
  const current=chain?.[beat]
  const call=chain?current?.call:single
  if(durations[id])return scene(ctx,box,disc,avatar,id,offset,reduced,w,h)
  const shown=chain?!!current:offset>=320&&offset<=1440
  const frame=call?.contacts?defense(disc,call,offset,false):shown?attack(disc,call):neutral()
  const p=paint(ctx,frame,avatar,disc,box)
  if(chain){
    const caption=beat<0?'READY':current?((beat+1)+' / '+chain.length+'   ·   '+current.label.toUpperCase()):'RESET'
    ctx.save()
    ctx.font='bold 12px system-ui'
    const span=ctx.measureText(caption).width+28
    ctx.fillStyle='#120922ec';ctx.beginPath();ctx.roundRect((w-span)/2,h-29,span,24,5);ctx.fill()
    ctx.fillStyle='#ffdb74';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(caption,w/2,h-17)
    ctx.restore()
  }
  if(p&&shown&&call?.pad){
    ctx.save()
    ctx.lineWidth=2;ctx.strokeStyle='#ffdf65'
    ctx.beginPath();ctx.arc(p.x,p.y,Math.max(14,box.unit*.091),0,2*Math.PI);ctx.stroke()
    ctx.restore()
  }
}
function sync(){
  if(el('setup').hidden)return
  const {disc,avatar,stance,tier}=window.padSettings()
  prepare(disc)
  if(config!==disc+avatar+stance+tier)options()
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-disc],[data-avatar],[data-stance],[data-level-combo]'))sync()
})
window.PadStage={game,scene,locate,layout,preview,sync,durations,ready:()=>loading==='ready'}
sync()

const view=new URLSearchParams(location.search).get('preview')
if(view==='glass'){
  options();select.value='glass'
  menu.open=true
  el('cyclePoses').checked=false
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
   pick(false);seek.value=offset=2480
  }else pick(true)
}
if(view==='1'||view==='combo'){
  menu.open=true
  el('cyclePoses').checked=view==='1'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
}
