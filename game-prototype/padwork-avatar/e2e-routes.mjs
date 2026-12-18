// Real-Chromium check of all 7 routes: console errors, 404s, sprite loads, external requests, a touch round.
// Usage: node e2e-routes.mjs [dist-dir]   env: PW_MODULES, CHROME. NOTE: /favicon.ico 404s (no icon declared) - benign, shows as 1 console error on first load.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
const dist = path.resolve(process.argv[2]||new URL('./dist',import.meta.url).pathname); const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png'};
const srv = http.createServer((q,r)=>{ let p=decodeURIComponent(q.url.split('?')[0]); if(p.endsWith('/'))p+='index.html'; const f=path.join(dist,p);
  if(!f.startsWith(dist)||!fs.existsSync(f)){r.writeHead(404).end();return;} r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f)); }).listen(0);
const base=`http://localhost:${srv.address().port}`;
const b = await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',args:['--no-sandbox']});
const ctx = await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const rows=[]; let bad=0;
for (const route of ['/','/boxing/','/combo/','/defense/','/kickboxing/','/technique/','/compare/']) {
  const page = await ctx.newPage(); const errs=[], failed=[], moves=new Set(), foreign=[];
  page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  page.on('response',r=>{const u=r.url(); if(process.env.LIST)console.log(route,r.status(),u.replace(base,'')); if(r.status()>=400)failed.push(r.status()+' '+u.replace(base,'')); else if(u.includes('/moves/'))moves.add(u.split('/moves/')[1]);});
  page.on('request',r=>{const u=r.url(); if(!u.startsWith(base)&&!u.startsWith('data:'))foreign.push(u);});
  await page.clock.install({time:new Date(2026,11,20,12)}); await page.goto(base+route,{waitUntil:'load'}); await page.clock.runFor(1500);
  let played='-';
  if (route!=='/compare/' && route!=='/technique/') {
    await page.click('#touch'); let taps=0;
    for(let i=0;i<60;i++){ for(const sel of ['#target:not([hidden])','#defenseKeys button']){ for(const el of await page.$$(sel)){ if(await el.isVisible()){ try{await el.click({timeout:200});taps++;}catch{} } } } await page.clock.runFor(250); }
    played=taps+' taps, hits='+(await page.textContent('#hits').catch(()=>'?'));
  }
  const title = await page.title(); const ok = !errs.length && !failed.length && !foreign.length; if(!ok)bad++;
  rows.push({route,title,played,sprites:moves.size,errs,failed,foreign:[...new Set(foreign)]});
  await page.close();
}
console.log(JSON.stringify(rows,null,1)); console.log(bad?`FAIL: ${bad} route(s) with problems`:'ALL 7 ROUTES CLEAN'); await b.close(); srv.close(); process.exit(bad?1:0);
