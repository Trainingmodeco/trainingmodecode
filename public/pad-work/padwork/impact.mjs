// Authored lens impact. The same geometry is used in the preview scrubber
// and in the round ending, so pausing or redrawing never changes the cracks.
export const impactAt=1970
const clamp=x=>Math.max(0,Math.min(x,1))
export function lensState(t,reduced=false){
 const ms=t-impactAt
 if(ms<0)return {x:0,y:0,open:0,fade:0,flash:0}
 const force=reduced?0:clamp(1-ms/230)**1.55
 return {
  x:force*10*Math.cos(.095*ms),y:force*7*Math.sin(.13*ms+.8),
  open:reduced?1:clamp((ms-24)/145),flash:reduced?0:.52*clamp(1-ms/92),
  fade:clamp((3650-t)/265)
 }
}
let cache
function fracture(w,h){
 let seed=71229
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const ray=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r]
 const scale=Math.min(w,h),reach=Math.hypot(w*.5,h*.58)
 const strands=[],threads=[],faces=[],arms=[]
 for(let j=0;j<16;j++){
  const theta=(j+.42*rnd())*Math.PI/8,points=[[0,0]]
  let r=0,drift=0
  for(let i=0;i<19&&r<=reach;i++){
   r+=scale*(i<3?.009+.025*rnd():.037+.094*rnd())
   drift+=.035*(rnd()-.5)
   const p=ray(theta+drift+(rnd()-.5)*(i<4?.19:.066),r)
   points.push(p)
   if(i>=3&&rnd()<.39){
    const a=theta+(rnd()>.5?1:-1)*(.23+.48*rnd()),v=ray(a,scale*(.03+.105*rnd()))
    threads.push([p,[p[0]+v[0]*.47+3,p[1]+v[1]*.47-1],[p[0]+v[0],p[1]+v[1]]])
   }
  }
  arms.push(points);strands.push(points)
 }
 for(let j=0;j<16;j++){
  const a=arms[j],b=arms[(j+1)%16]
  for(let k=1;k<=7;k++){
   if(k>=3&&rnd()>.31)continue
   const p=a[k],q=b[k+(rnd()>.55?1:0)]
   if(!p||!q)continue
   const mid=[(p[0]+q[0])*.46+5*rnd(),(p[1]+q[1])*.46-5*rnd()]
   threads.push([p,mid,q])
   if(k<4||rnd()<.56)faces.push([p,mid,q,[0,0]])
  }
 }
 return {w,h,reach,strands,threads,faces}
}
export function drawGlass(c,w,h,t,reduced){
 const {open,flash,fade}=lensState(t,reduced)
 if(flash){c.fillStyle='rgba(255,237,218,'+flash+')';c.fillRect(0,0,w,h)}
 if(!open||!fade)return
 if(cache?.w!==w||cache?.h!==h)cache=fracture(w,h)
 const {reach,strands,threads,faces}=cache
 c.save();c.translate(w/2,h*.42)
 c.beginPath();c.arc(0,0,open*reach,0,Math.PI*2);c.clip()
 const draw=lines=>{
  c.beginPath()
  for(const line of lines){c.moveTo(...line[0]);for(let i=1;i<line.length;i++)c.lineTo(...line[i])}
 }
 const glint=reduced?0:clamp(1-(t-impactAt)/440)
 c.globalAlpha=fade
 const g=c.createRadialGradient(0,0,0,0,0,.48*Math.min(w,h))
 g.addColorStop(0,'#faffffff');g.addColorStop(.075,'#d5f5ff83');g.addColorStop(.26,'#effaff12');g.addColorStop(1,'#caeaff00')
 c.fillStyle=g;c.fillRect(-w,-h,2*w,2*h)
 for(let i=0;i<faces.length;i++){
  draw([faces[i]]);c.fillStyle=i%2?'#cbf3ff27':'#c4b8ff12';c.fill()
 }
 c.lineJoin='bevel'
 for(const [lines,width] of [[strands,1.45],[threads,.79]]){
  draw(lines)
  c.strokeStyle='#0c062eba';c.lineWidth=width*2.2;c.stroke()
  c.strokeStyle='rgba(217,245,255,'+(.79+glint*.21)+')';c.lineWidth=width;c.stroke()
 }
 const light=c.createLinearGradient(-w/2,0,w/2,h*.16)
 const shine=reduced?.6:clamp((t-impactAt-140)/790)
 light.addColorStop(Math.max(0,shine-.22),'#b6edff00')
 light.addColorStop(shine,'#cbecff22');light.addColorStop(Math.min(1,shine+.17),'#b6edff00')
 c.fillStyle=light;c.fillRect(-w,-h,w*2,h*2);c.restore()
}
