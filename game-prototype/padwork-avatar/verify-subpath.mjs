// Check the build still works when hosted under a sub-path (as it will be inside the app): node verify-subpath.mjs <site-root> [/pad-work]
// <site-root> is a folder that CONTAINS the packaged folder (tools/package_for_app.py --out <site-root>/pad-work).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
const site=path.resolve(process.argv[2]), base=process.argv[3]||'/pad-work';
const types={'.html':'text/html','.webp':'image/webp','.png':'image/png','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(site,p);
  if(!f.startsWith(site)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404).end();return;}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));}).listen(0);
const origin=`http://localhost:${srv.address().port}`; const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
let bad=0; const say=(ok,m)=>{if(!ok)bad++;console.log((ok?'OK   ':'FAIL ')+m);};
for(const route of ['/','/boxing/','/combo/','/defense/','/kickboxing/','/technique/','/compare/']){
  if(route==='/compare/'&&!fs.existsSync(path.join(site,base,'compare'))){console.log('SKIP '+base+route+' (not in this package)');continue;}
  const page=await (await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage(); const errs=[],miss=[],outside=[];
  page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  page.on('response',r=>{const u=new URL(r.url()); if(r.status()>=400)miss.push(u.pathname); if(u.origin===origin&&!u.pathname.startsWith(base+'/'))outside.push(u.pathname);});
  await page.goto(origin+base+route); await page.waitForTimeout(900);
  let extra='';
  if(route!=='/compare/'){ const drill=await page.evaluate(()=>drill); const playable=await page.isVisible('#touch'); // the technique route is a preview with no round to start
    if(playable){ await page.click('#touch'); await page.waitForTimeout(2500);
      const s=await page.evaluate(()=>({sprite:!!geometry().sprite,bg:getComputedStyle(arena).backgroundImage.includes('tm-ring-bg')})); extra=` drill=${drill} sprite=${s.sprite} ringBg=${s.bg}`; if(!s.bg)errs.push('ring background missing'); }
    else { await page.waitForTimeout(1500); extra=` drill=${drill} (preview, no round)`; }
    if(route==='/kickboxing/'&&(drill!=='combo'||await page.evaluate(()=>TMDisc.key)!=='kickboxing'))errs.push('kickboxing route did not open the kickboxing round'); }
  say(!errs.length&&!miss.length&&!outside.length,`${base}${route}${extra}`+(errs.length?' errors: '+errs.join('; '):'')+(miss.length?' missing: '+miss.join(', '):'')+(outside.length?' requests outside '+base+': '+outside.join(', '):''));
  await page.context().close();
}
console.log(bad?`FAIL (${bad})`:`PASS - all routes work under ${base}/ with no request outside it`); await b.close(); srv.close(); process.exit(bad?1:0);
