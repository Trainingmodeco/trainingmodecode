// Each cue selects a portrait sequence and an optional full-body coaching pose.
export const cues={
 ready:['GET READY','Start at the top.',3,-1],
 lower:['LOWER','Control the descent.',3,2],
 hold:['HOLD','Stay steady.',3,2],
 lift:['LIFT','Drive back up!',2,4],
 perfect:['ON TEMPO','You nailed it!',0,5],
 streak:['STREAK','Keep that rhythm!',2,4],
 partial:['RESET','Back to the top. Try again.',3,2],
 fast:['SLOW DOWN','Give the next rep more time.',3,-1],
 slow:['PICK IT UP','Follow the next cue.',3,-1],
 recover:['BACK IN VIEW','Take a breath. Reset at the top.',0,-1],
 lost:['PAUSED','Step back into view.',3,-1],
 last:['ONE MORE','Make this one count!',3,4],
 win:['ROUND CLEAR','Six reps down. Nice work!',0,5],
 practice:['PRACTICE','Show me one comfortable rep.',3,2],
 breathe:['RECOVER','Take a breath. You earned it.',0,-1]
}
export function verdict(feedback,streak,count){
 if(feedback.every(f=>f.ok))return count===5?'last':streak>=3?'streak':'perfect'
 const miss=feedback.filter(f=>!f.ok).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))[0]
 return miss.delta<0?'fast':'slow'
}
export function portrait(canvas){
 const sheet=new Image(),ctx=canvas.getContext('2d')
 sheet.src=new URL('./reactions.webp',import.meta.url).href
 let last=''
 return (id,key,age,reduced)=>{
  if(!id||!sheet.naturalWidth||!cues[key])return
  const clap=key==='perfect'||key==='win',female=id==='f'
  let column=cues[key][2]
  if(clap&&!reduced&&age<1150)column=Math.floor(age/155)%2
  const closed=column===2&&!reduced&&age<1350&&[1,3,4,7].includes(Math.floor(age/95)%9)
  const signature=[id,column,closed].join()
  if(last===signature)return
  last=signature
  ctx.clearRect(0,0,444,444)
  ctx.drawImage(sheet,Math.round(column*443.5),female?444:0,443,443,0,0,444,444)
  if(closed){
   ctx.save()
   ctx.translate(female?238:225,female?190:155)
   ctx.rotate(.29)
   const g=ctx.createLinearGradient(-19,0,19,0)
   g.addColorStop(0,'#d58055');g.addColorStop(.62,'#dd8655');g.addColorStop(1,'#a64b38')
   ctx.fillStyle=g
   ctx.beginPath();ctx.ellipse(0,0,female?18:20,female?17:20,0,0,Math.PI*2);ctx.fill()
   ctx.strokeStyle='#341018';ctx.lineWidth=3
   ctx.beginPath();ctx.moveTo(-12,0);ctx.quadraticCurveTo(0,-3,12,0);ctx.stroke()
   ctx.restore()
  }
  const pixels=ctx.getImageData(0,0,444,444);palette(pixels.data,id);ctx.putImageData(pixels,0,0)
 }
}

// Apply a palette adjustment at render time, retaining ink, hair, violet light and gold trim.
export function palette(data,id){
 const strength=id==='m'?.18:.095
 for(let i=0;i<data.length;i+=4){
  const r=data[i],g=data[i+1],b=data[i+2]
  if(!data[i+3]||r<44||r<=g||g<=b||r-b<22)continue
  const hue=(g-b)/(r-b)
  const amount=strength*Math.max(0,Math.min(1,(hue-.025)*13,(.56-hue)*10,(r-b)/55))
  data[i]*=1-amount*.88;data[i+1]*=1-amount;data[i+2]*=1-amount*.73
 }
}
