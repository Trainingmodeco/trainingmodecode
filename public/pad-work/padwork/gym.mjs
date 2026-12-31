// Background action in each gym's native coordinates. The lead coach and its
// targets are on a different layer and never inherit this animation.
const mix=(a,b,p)=>a+(b-a)*p
const ease=x=>x<=0?0:x>=1?1:(1-Math.cos(Math.PI*x))*.5
const pulse=(t,peak,wind,back)=>t<peak?ease(1+(t-peak)/wind):ease(1-(t-peak)/back)
function oval(c,x,y,rx,ry,r=0){
 c.beginPath();c.ellipse(x,y,rx,ry,r,0,Math.PI*2);c.fill()
}
function path(c,w,...xy){
 c.lineWidth=w;c.beginPath();c.moveTo(xy[0],xy[1])
 for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
 c.stroke()
}
// Fixed upper-arm and forearm lengths, with the elbow bending below the guard.
function arm(c,shoulder,sy,targetX,targetY,shade){
 const dx=targetX-shoulder,dy=targetY-sy,len=Math.hypot(dx,dy)||1
 const reach=Math.min(len,37.8),ux=dx/len,uy=dy/len,drop=Math.sqrt(19**2-reach**2/4)
 const ex=shoulder+ux*reach*.5-uy*drop,ey=sy+uy*reach*.5+ux*drop
 const wx=shoulder+ux*reach,wy=sy+uy*reach
 c.fillStyle=c.strokeStyle=shade
 oval(c,shoulder,sy,6,6)
 path(c,8,shoulder,sy,ex,ey)
 path(c,6.4,ex,ey,wx,wy)
 oval(c,wx+1,wy-2,5.6,6.25,-.3)
}
function fighter(c,x,y,height,face,action,aspect){
 const {jab=0,cross=0,kick=0,chamber=0,guard=0,breathe=0,dim=false}=action
 const throwHand=Math.max(jab,cross)
 const sway=throwHand*8-guard*5-kick*9
 const tilt=3+sway
 const sy=-77+breathe+guard*4+kick*3
 const hip=-2+throwHand*3+chamber*6
 const waist=-48+guard*2+breathe*.45
 const dark=dim?'#25132f':'#130d23',lit=dim?'#351839':'#20132f'
 c.save();c.translate(x,y);c.scale(face*height/100,height/100*aspect)
 c.lineCap=c.lineJoin='round'
 c.fillStyle='#09051e66';oval(c,0,0,34,2.4)
 // The two soles stay still unless the back leg is chambered for a body kick.
 const footX=mix(-25,17,chamber)+kick*38,footY=mix(-4,-35,chamber)-kick*29
 const kneeX=mix(-9,25,chamber)+kick*5,kneeY=mix(-26,-59,chamber)-kick*3
 c.fillStyle=c.strokeStyle=dark
 path(c,12,hip-3,waist,kneeX,kneeY)
 path(c,8,kneeX,kneeY,footX,footY)
 path(c,5,footX-1,footY,footX+8,footY+1-4*kick)
 path(c,13,hip+2,waist,16+guard*3,-28)
 path(c,8,16+guard*3,-28,20,-5)
 path(c,5,19,-4,30,-3)
 path(c,17,hip-3,waist+1,mix(hip,kneeX,.41)-1,mix(waist,kneeY,.41))
 path(c,18,hip,waist+1,hip+8,waist+10)
 // Far arm and ribcage rotate into the strike before the near glove follows.
 arm(c,tilt+3,sy+1,mix(tilt+17,50,cross),-84-2*cross+guard*4,dark)
 c.fillStyle=c.strokeStyle=dark
 path(c,16,hip,waist,tilt-2,sy+3)
 path(c,20,tilt-3,sy+3,tilt+2,sy+1)
 path(c,10,tilt,sy+1,tilt+5,sy-10)
 const hx=tilt+5,hy=sy-13
 oval(c,hx,hy,7.3,8.8,.31)
 path(c,4,hx+5,hy+1,hx+7,hy+3,hx+4,hy+6)
 // A slim reflected edge reads in the shadows of the bag rack.
 c.strokeStyle='#e18aff42'
 path(c,1.25,hx-7,hy-2,hx-5,hy-7,hx-1,hy-9,hx+3,hy-8)
 path(c,1.25,hip-9,waist-1,tilt-12,sy+4,tilt-10,sy-1)
 arm(c,tilt-2+4*jab,sy+1,mix(tilt+12,50,jab),mix(-82+4*guard,-86,jab),lit)
 c.restore()
}

function exchange(c,x,floor,h,t,cage,aspect){
 const p=t%(cage?11.9:10.6)
 const a=pulse(p,1.85,.66,.89),b=pulse(p,5.62,cage?.85:.74,cage?.96:.9)
 const second=pulse(p,8.9,.55,.84)
 const shoulder=.9*Math.sin(2*Math.PI*4*p/(cage?11.9:10.6))
 const space=h*.343
 fighter(c,x-space,floor,h,1,{jab:a,cross:second,guard:b,breathe:shoulder,dim:cage},aspect)
 fighter(c,x+space,floor,h,-1,{jab:cage?0:b,kick:cage?b:0,chamber:cage?pulse(p,5.58,1.16,1.28):0,guard:Math.max(a,second),breathe:-shoulder,dim:cage},aspect)
}
// Reuse the illuminated glass inside the adjacent bay. Restore the original
// front ropes above the moving figures so they remain inside the ring.
function ring(c,img,t,merged,aspect){
 const left=merged?710:722,right=merged?851:878
 const top=merged?609:398,base=merged?696:497
 const srcX=merged?566:509
 const w=right-left,h=base-top
 c.save()
 c.beginPath();c.rect(left,top-3,w,h+3);c.clip()
 c.drawImage(img,srcX,top-3,w,h+3,left,top-3,w,h+3)
 exchange(c,merged?795:806,merged?691:491,merged?79:87,t,false,aspect)
 // The back window includes distant ring ropes. Put their foreground edge
 // in front of the knees and torso without moving the post or platform.
 const ropes=merged?[654,673,690]:[440,465,490]
 for(const y of ropes){
  c.drawImage(img,srcX,y-2,w,5,left,y-2,w,5)
 }
 c.restore()
}
function cagePanel(c,t,merged,aspect){
 const left=merged?1058:716,right=merged?1208:862
 const top=merged?602:410,bottom=merged?717:512
 const w=right-left,h=bottom-top
 c.save()
 c.beginPath();c.rect(left,top,w,h);c.clip()
 const sky=c.createLinearGradient(0,top,0,bottom)
 sky.addColorStop(0,'#a44095');sky.addColorStop(.52,'#cc58ad');sky.addColorStop(1,'#ee67b4')
 c.fillStyle=sky;c.fillRect(left,top,w,h)
 const light=c.createLinearGradient(left,0,right,0)
 light.addColorStop(0,'#4915507a');light.addColorStop(.6,'#fb75c000');light.addColorStop(1,'#61176644')
 c.fillStyle=light;c.fillRect(left,top,w,h)
 c.fillStyle='#50184b70';c.fillRect(left,bottom-11,w,3)
 exchange(c,(left+right)/2,bottom-6,merged?87:79,t+2.63,true,aspect)
 // Chain links pass in front of the fighters, on the same fixed plane.
 c.beginPath()
 for(let x=left-h;x<right+h;x+=10.5){
  c.moveTo(x,top);c.lineTo(x+h*.83,bottom)
  c.moveTo(x,top);c.lineTo(x-h*.83,bottom)
 }
 c.strokeStyle='#301237b0';c.lineWidth=1.3;c.stroke()
 c.restore()
}
function bagStation(c,t,merged,cage,aspect){
 // The outside edge, hanger height and floor line belong to the *painted*
 // bag at the end of each rack. There is no second bag on the gym floor.
 const [edge,feet,height]=merged?[173,795,201]:cage?[135,575,154]:[211,575,164]
 const beat=t%8.8
 const jab=Math.max(pulse(beat,1.3,.56,.68),pulse(beat,5.8,.6,.67))
 const cross=pulse(beat,3.17,.7,.93)
 const target=edge+height*.543
 // Reflected neon separates the gloves and feet from the shelves.
 const aura=c.createRadialGradient(target,feet-height*aspect*.63,0,target,feet-height*aspect*.63,height*.57)
 aura.addColorStop(0,'#dd70ff69');aura.addColorStop(1,'#c950ff00')
 c.fillStyle=aura;c.fillRect(target-height*.57,feet-height*1.3,height*1.14,height*1.32)
 fighter(c,target,feet,height,-1,{jab,cross,breathe:1.25*Math.sin(beat*Math.PI*6/8.8)},aspect)
}
export function gymMotion(c,img,w,h,t,merged,cage){
 const units=merged?1254:887
 const aspect=Math.min(1.11,Math.max(.72,w/h))
 c.save()
 c.scale(887/units,887/units)
 if(merged||!cage)ring(c,img,t,merged,aspect)
 if(merged||cage)cagePanel(c,t,merged,aspect)
 bagStation(c,t,merged,cage,aspect)
 c.restore()
}
