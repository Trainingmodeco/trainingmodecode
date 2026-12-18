'use strict';
(() => {
 const D=window.TRAINER_COMPARISON;
 const $=id=>document.getElementById(id), move=$('move'), speed=$('speed'), seek=$('seek'), play=$('play'), playAll=$('playAll');
 const shortcut=[...document.querySelectorAll('[data-move]')], canvases=['male','female'].map(k=>$(k));
 const sheets=new Map(), groups=D.groups, order=groups.flatMap(g=>g.moves);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let key='shell',t=0,last=0,started=false,running=!reduced,playlist=false,ready=false,generation=0;
 const clip=k=>D.clips[k];
 const timeOf=v=>v.ms.reduce((a,b)=>a+b,0);
 const length=()=>timeOf(clip(key).male);
 const cycle=()=>length()+410;
 function frame(seq,time){for(let i=0;i<seq.ms.length;i++){if(time<seq.ms[i])return seq.seq[i];time-=seq.ms[i];}return seq.seq.at(-1);}
 function load(name){
  if(!sheets.has(name)){
   const i=new Image(), promise=new Promise((resolve,reject)=>{i.onload=()=>resolve(i);i.onerror=()=>reject(new Error(name));i.src='/moves/'+name;});
   sheets.set(name,{image:i,promise});
  }
  return sheets.get(name).promise;
 }
 for(const group of groups){
  const g=document.createElement('optgroup');g.label=group.label;
  for(const k of group.moves){const o=document.createElement('option');o.value=k;o.textContent=clip(k).label;g.append(o);}
  move.append(g);
 }
 function update(){
  play.textContent=running?'Pause':'Play';
  playAll.setAttribute('aria-pressed',String(playlist));playAll.textContent=playlist?'Loop this move':'Play all moves';
 }
 function select(next,{keepTour=false}={}){
  if(!Object.hasOwn(D.clips,next))return;
  if(!keepTour)playlist=false;
  key=next;move.value=key;t=0;ready=false;started=false;
  const entry=clip(key);
  $('current').textContent=entry.label;$('moveNote').textContent=D.notes[key]||'';
  shortcut.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.move===key)));
  seek.value=0;$('percent').textContent='0%';$('phase').textContent='Guard';
  $('loadState').hidden=false;$('loadState').textContent='Loading both trainers…';update();
  const thisRequest=++generation;
  const names=new Set([...entry.male.seq,...entry.female.seq].map(k=>D.frames[k].file));
  Promise.all([...names].map(load)).then(()=>{
   if(thisRequest!==generation)return;ready=true;$('loadState').hidden=true;
  },()=>{if(thisRequest===generation)$('loadState').textContent='A sprite sheet did not load. Refresh to try again.';});
 }
 function draw(canvas,pose){
  const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;
  if(w<1||h<1)return;
  const d=Math.min(devicePixelRatio||1,2);const cw=Math.round(w*d),ch=Math.round(h*d);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
  const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
  const ground=h*.94,model=Math.min(h*.85,w*.95*334/(2*D.maxHalfWidth));
  c.strokeStyle='#a17cc0';c.lineWidth=1;c.beginPath();c.moveTo(w*.12,ground+.5);c.lineTo(w*.88,ground+.5);c.stroke();
  if(!pose)return;
  const asset=sheets.get(pose.file)?.image;if(!asset?.naturalWidth)return;
  const scale=model/pose.designHeight;
  c.save();c.translate(w*.5,ground);
  if(pose.flip)c.scale(-1,1);
  c.drawImage(asset,pose.x,pose.y,256,448,-pose.anchorX*scale,-420*scale,256*scale,448*scale);c.restore();
 }
 function tick(now){
  if(ready){
   if(started&&running)t+=Math.min(65,Math.max(0,now-last))*Number(speed.value);
   if(t>=cycle()){
    if(playlist){
      const n=order.indexOf(key)+1;
      if(n<order.length)select(order[n],{keepTour:true});
      else {playlist=false;running=false;t=length();update();}
    }else t%=cycle();
   }
   started=true;
  }
  last=now;
  const m=clip(key);
  canvases.forEach((canvas,i)=>draw(canvas,ready?D.frames[frame(i?m.female:m.male,t)]:null));
  const pct=Math.min(100,Math.round(100*t/length())), val=Math.min(1000,Math.round(1000*t/length()));
  if(Number(seek.value)!==val)seek.value=val;
  const p=pct+'%';if($('percent').textContent!==p)$('percent').textContent=p;
  const phase=pct<15?'Guard':pct<78?'Move':'Reset';if($('phase').textContent!==phase)$('phase').textContent=phase;
  requestAnimationFrame(tick);
 }
 seek.oninput=()=>{t=Number(seek.value)/1000*length();running=false;update();};
 move.onchange=()=>select(move.value);
 play.onclick=()=>{running=!running;if(running&&t>=length())t=0;update();};
 $('replay').onclick=()=>{t=0;running=true;update();};
 playAll.onclick=()=>{if(playlist){playlist=false;update();}else{playlist=true;running=true;select(order[0],{keepTour:true});}};
 shortcut.forEach(b=>b.onclick=()=>{if(!reduced)running=true;select(b.dataset.move);});
 const requested=new URLSearchParams(location.search).get('move');select(Object.hasOwn(D.clips,requested)?requested:'shell');requestAnimationFrame(tick);
})();
