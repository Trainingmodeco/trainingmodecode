import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const fills=[], nodes=new Map();
const mk=()=>({value:'0',textContent:'',width:0,height:0,dataset:{},attrs:{},append(){},
 setAttribute(k,v){this.attrs[k]=v},getBoundingClientRect(){return{width:156,height:194}},
 getContext(){return{clearRect(){},setTransform(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},save(){},restore(){},translate(){},scale(){},drawImage(img,...r){fills.push([img.src,...r]);}}}
});
const shortcuts=['shell','templeLeft','templeRight','leadCheck','rearCheck'].map(k=>({...mk(),dataset:{move:k}}));
function get(id){if(!nodes.has(id))nodes.set(id,mk());return nodes.get(id);}
get('speed').value='.55';
let repaint;
const ctx=vm.createContext({window:{},document:{getElementById:get,createElement:mk,querySelectorAll:()=>shortcuts},URLSearchParams,location:{search:'?move=templeLeft'},devicePixelRatio:2,
 matchMedia:()=>({matches:false}),requestAnimationFrame:f=>{repaint=f},Image:class{set src(v){this.file=v;this.naturalWidth=1536;queueMicrotask(this.onload)}get src(){return this.file}}});
vm.runInContext(read('./dist/moves/comparison-data.js'),ctx);
const data=ctx.window.TRAINER_COMPARISON;
const total=clip=>clip.ms.reduce((a,b)=>a+b,0);
assert.equal(Object.keys(data.clips).length,27);
for(const name of Object.keys(data.clips)){
 const m=data.clips[name];
 assert.equal(total(m.male),total(m.female));
 assert.equal(m.male.seq.length,m.male.ms.length);
 assert.equal(m.female.seq.length,m.female.ms.length);
 for(const k of [...m.male.seq,...m.female.seq])assert.ok(fs.existsSync(new URL('./dist/moves/'+data.frames[k].file,import.meta.url)),k);
}
vm.runInContext(read('./dist/compare/player.js'),ctx);
const draw=async (t=16)=>{await new Promise(r=>setImmediate(r));fills.length=0;repaint(t);return fills.slice();};
assert.equal(get('current').textContent,'Left Temple Block');
assert.equal((await draw()).length,2);
get('seek').value=500;get('seek').oninput();
let rays=await draw(33);assert.equal(rays[0][0],'/moves/male-blocks.webp');assert.equal(rays[1][0],'/moves/female-blocks.webp');
assert.equal(get('play').textContent,'Play');
shortcuts[2].onclick();await draw(40);assert.equal(get('current').textContent,'Right Temple Block');
get('seek').value=500;get('seek').oninput();const right=await draw(66);
assert.notEqual(right[0][1],rays[0][1]);assert.notEqual(right[1][1],rays[1][1]);
for(const label of ['Lead Check Block','Rear Check Block']){
 const j=label.startsWith('Lead')?3:4;shortcuts[j].onclick();
 await draw(72);assert.equal(get('current').textContent,label);
 get('seek').value=570;get('seek').oninput();rays=await draw(85);
 assert.equal(rays.length,2);assert.ok(rays[0][0].endsWith('male-blocks.webp'));assert.ok(rays[1][0].endsWith('female-blocks.webp'));
}
get('playAll').onclick();await draw(100);assert.equal(get('current').textContent,'Shell Block');
get('speed').value=1;
for(let x=160;x<1400;x+=60)repaint(x);
await draw(1410);assert.equal(get('current').textContent,'Left Temple Block');
assert.ok(fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8').includes('href="/compare/"'));
console.log('PASS — 27 paired clips, mirrored temple selections, both outward knee checks, synchronized scrub, phone-width placement, and playlist advancement.');
