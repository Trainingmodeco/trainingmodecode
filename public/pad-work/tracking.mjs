// Shared, camera-space landmarks. Only the paint step mirrors x. No points
// from the previous frame are ever used to invent a contact.
export const hands=[[15,17,19,21],[16,18,20,22]]
const seen=(p,min=.43)=>p&&p.x>0&&p.x<1&&p.y>0&&p.y<1&&Math.min(p.visibility??1,p.presence??1)>=min
const centroid=ps=>Object.fromEntries(['x','y','z'].map(k=>[k,ps.reduce((s,p)=>s+(p[k]||0),0)/ps.length]))
export function recoverHands(result,aspect=1){
 const l=result?.landmarks?.[0],w=result?.worldLandmarks?.[0]
 if(!l)return result
 for(const [i,...ids] of hands){
  if(seen(l[i],.42)||!seen(l[i-2]))continue
  const good=ids.filter(k=>seen(l[k],.57))
  if(good.length<2)continue
  const center=centroid(good.map(k=>l[k]))
  const distance=(a,b)=>Math.hypot(aspect*(a.x-b.x),a.y-b.y)
  const span=seen(l[11])&&seen(l[12])?distance(l[11],l[12]):.16
  if(good.some(k=>distance(l[k],center)>Math.max(.022,span*.28)))continue
  if(w&&!good.every(k=>w[k]&&Number.isFinite(w[k].z)))continue
  // Wrist is slightly proximal to the knuckles. Avoid substituting a
  // lone blurred finger or a hand that has left the picture.
  for(const list of [l,w].filter(Boolean)){
   const p=centroid(good.map(k=>list[k])),e=list[i-2]
   for(const key of ['x','y','z'])p[key]+=.16*((e?.[key]??p[key])-p[key])
   list[i]={...p,visibility:.58,presence:.58,estimated:true}
  }
 }
 return result
}
export function coverage(ok){
 const n=ids=>ids.filter(i=>ok[i]).length
 return 'Hands L '+n(hands[0])+'/4  R '+n(hands[1])+'/4 · Knees '+n([25,26])+'/2 · Feet '+[27,28].filter(i=>ok[i]&&(ok[i+2]||ok[i+4])).length+'/2'
}
const edges=[[0,1],[1,2],[2,3],[3,7],[0,4],[4,5],[5,6],[6,8],[9,10],[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[31,27],[28,30],[30,32],[32,28],[33,34],[34,35],[35,36],[33,37],
 ...hands.flatMap(([w,p,i,t])=>[[w,p],[w,i],[w,t],[p,i],[t,i]])]
export function drawSkeleton(c,points,u=1,lead=1){
 const a=points.slice()
 const blend=(p,q,f=.5)=>p&&q&&{x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f}
 // A neck anchor, sternum and pelvis derived from the tracked joints.
 a[34]=blend(a[11],a[12]);a[36]=blend(a[23],a[24]);a[35]=blend(a[34],a[36],.42)
 a[37]=blend(a[7],a[8])||a[0];a[33]=blend(a[34],a[37],.42)
 c.save();c.lineCap='round'
 for(const [color,width] of [['#100520a0',3.1],['#6cf7ec',1.35]]){
  c.strokeStyle=color;c.lineWidth=width*u;c.beginPath()
  for(const [i,j] of edges)if(a[i]&&a[j]){c.moveTo(a[i].x,a[i].y);c.lineTo(a[j].x,a[j].y)}
  c.stroke()
 }
 a.forEach((p,i)=>{
  if(!p||i===37)return
  const hand=i>=15&&i<=22
  c.fillStyle=hand?(i%2!==lead?'#ffe16a':'#ffa4ff'):i<11?'#fafaff':'#8df9ff'
  c.beginPath();c.arc(p.x,p.y,u*(i<11?1.65:hand?2.3:2.65),0,2*Math.PI);c.fill()
 })
 hands.forEach((ids,s)=>{
  const ps=ids.map(i=>a[i]).filter(Boolean)
  if(!ps.length)return
  const p=centroid(ps)
  c.strokeStyle=lead===s?'#ffe16a':'#ffa4ff';c.lineWidth=u*1.5
  c.beginPath();c.arc(p.x,p.y,u*7,0,2*Math.PI);c.stroke()
 })
 c.restore()
}

// Only count inferred video frames. A 60 Hz screen can still receive 8 poses/s.
export function sampleRate(){
 let from=-1,frames=0,label=''
 return t=>{
  if(from<0||t<from||t-from>3000){from=t;frames=0;label=''}
  if(t-from>=1000){
   label=' · '+Math.round(1000*frames/(t-from))+' fps'
   from=t;frames=0
  }
  frames++
  return label
 }
}
