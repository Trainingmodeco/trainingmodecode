// Real Chromium + fake camera: after consent, the pose model must load from OUR origin only (wasm, bundle, .task), with no third-party request,
// and a second visit must serve the MediaPipe files from the service-worker cache. Also checks INTEGRITY.json hashes.
// Usage: node verify-selfhost.mjs [dist-dir]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
const dist = path.resolve(process.argv[2]||new URL('./dist',import.meta.url).pathname); let bad=0; const say=(ok,m)=>{if(!ok)bad++;console.log((ok?'OK   ':'FAIL ')+m)};
const integ=JSON.parse(fs.readFileSync(path.join(dist,'vendor/mediapipe/INTEGRITY.json'),'utf8'));
for(const [f,m] of Object.entries(integ.files)){const h=crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,f))).digest('hex'); if(h!==m.sha256)say(false,'hash mismatch '+f);} say(true,Object.keys(integ.files).length+' vendored files match INTEGRITY.json');
const types={'.html':'text/html','.webp':'image/webp','.png':'image/png','.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm','.task':'application/octet-stream'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p.endsWith('/'))p+='index.html';const f=path.join(dist,p);if(!fs.existsSync(f)){r.writeHead(404).end();return;}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));}).listen(0);
const base=`http://localhost:${srv.address().port}`;
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['camera']});
async function visit(){
  const page=await ctx.newPage(),errs=[],foreign=[],fromNet=[];
  page.on('pageerror',e=>errs.push(e.message)); page.on('request',r=>{const u=r.url();if(!u.startsWith(base)&&!u.startsWith('data:')&&!u.startsWith('blob:'))foreign.push(u);});
  page.on('response',r=>{const u=r.url().replace(base,'');if(/^\/(vendor|models)\//.test(u))fromNet.push({u,sw:r.fromServiceWorker()});});
  await page.goto(base+'/'); await page.waitForTimeout(600);
  await page.click('#camera'); if(await page.isVisible('#accept').catch(()=>false))await page.click('#accept');
  let ready=false; for(let i=0;i<120&&!ready;i++){await page.waitForTimeout(500); ready=await page.evaluate(()=>!!tracker).catch(()=>false);}
  await page.close(); return {ready,errs,foreign,fromNet};
}
const v1=await visit(); say(v1.ready,'pose model created from self-hosted files'); say(!v1.foreign.length,'no third-party requests'+(v1.foreign.length?': '+v1.foreign.join(' '):''));
say(v1.fromNet.some(x=>x.u.endsWith('.wasm'))&&v1.fromNet.some(x=>x.u.endsWith('.task')),'wasm and .task fetched from /vendor and /models: '+v1.fromNet.map(x=>x.u.split('/').pop()).join(', '));
await new Promise(r=>setTimeout(r,1500)); const v2=await visit(); say(v2.ready,'second visit also creates the model'); say(v2.fromNet.length>0&&v2.fromNet.every(x=>x.sw),'second visit served by the service worker cache ('+v2.fromNet.filter(x=>x.sw).length+'/'+v2.fromNet.length+')');
console.log(bad?'FAIL':'PASS - MediaPipe is self-hosted, pinned, hashed and cached'); await b.close(); srv.close(); process.exit(bad?1:0);
