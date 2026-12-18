// Real-Chromium check that the animated pad holder is on screen and each mitt target sits on a red mitt.
// Usage: node verify-sprites.mjs [dist-dir]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
const dist = path.resolve(process.argv[2]||new URL('./dist',import.meta.url).pathname); const types={'.html':'text/html','.webp':'image/webp','.png':'image/png'};
const srv = http.createServer((q,r)=>{ let p=q.url.split('?')[0]; if(p.endsWith('/'))p+='index.html'; const f=path.join(dist,p);
  if(!fs.existsSync(f)){r.writeHead(404).end();return;} r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f)); }).listen(0);
const base=`http://localhost:${srv.address().port}`;
const b = await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
let bad=0; const rows=[];
for (const vp of [{width:390,height:844},{width:360,height:640}]) for (const who of ['male','female']) {
  const seen={},errs=[]; // pad order is random, so retry a round (up to 4) until left, right and low have each been active
  for(let attempt=0;attempt<4&&Object.keys(seen).length<3;attempt++){
  const page=await (await b.newContext({viewport:vp,isMobile:true,hasTouch:true})).newPage(); 
  page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await page.goto(base+'/'); await page.waitForTimeout(800);
  if(who==='female') await page.click('#trainerSelect [data-avatar="female"]');
  await page.click('#touch');
  for(let i=0;i<700&&Object.keys(seen).length<3;i++){
    const pad=await page.evaluate(()=>active?.pad||null);
    if((pad==='left'||pad==='right'||pad==='low')&&!seen[pad]){
      await page.waitForTimeout(500); // let the raise animation finish
      seen[pad]=await page.evaluate(pad=>{const g=geometry(),p=g.points[pad],d=c.width/rect.w,r=Math.round(Math.max(3,g.r*.35*d));
        const x=Math.round(p.x*d),y=Math.round(p.y*d),im=ctx.getImageData(Math.max(0,x-r),Math.max(0,y-r),2*r,2*r).data;let red=0,n=0;
        for(let k=0;k<im.length;k+=4){n++;if(im[k]>110&&im[k]-im[k+1]>70&&im[k]-im[k+2]>50)red++;}
        return {sprite:!!g.sprite,inside:p.x>0&&p.x<rect.w&&p.y>0&&p.y<rect.h,redFrac:+(red/n).toFixed(2)};},pad);
    }
    await page.waitForTimeout(60);
  }
  await page.context().close();}
  for(const pad of ['left','right','low']){const s=seen[pad]; const ok=s&&s.sprite&&s.inside&&s.redFrac>=.2; if(!ok)bad++; rows.push(`${vp.width}x${vp.height} ${who} ${pad}: ${s?JSON.stringify(s):'never active'} ${ok?'OK':'FAIL'}`);}
  if(errs.length){bad++;rows.push('errors: '+errs.join('; '));}
}
console.log(rows.join('\n')); console.log(bad?`FAIL (${bad})`:'PASS - sprite mitts land on the targets for both trainers and both phone sizes'); await b.close(); srv.close(); process.exit(bad?1:0);
