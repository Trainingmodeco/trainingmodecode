// Real Chromium: Pad Work inside a same-origin iframe emits ONE `padwork_result` per scored round (counts only), and the app-side validator accepts it.
// Usage: node verify-result.mjs [dist-dir]   env: PW_MODULES, CHROME
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { validateResult, computeAward } from './app-integration/padwork-result.js';
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
const dist = path.resolve(process.argv[2]||new URL('./dist',import.meta.url).pathname); let bad=0; const say=(ok,m)=>{if(!ok)bad++;console.log((ok?'OK   ':'FAIL ')+m)};
const types={'.html':'text/html','.webp':'image/webp','.png':'image/png'};
const HOST='<!doctype html><iframe id="f" src="/" style="width:390px;height:800px;border:0"></iframe><script>window.got=[];addEventListener("message",e=>got.push({origin:e.origin,data:e.data,fromFrame:e.source===document.getElementById("f").contentWindow}))</script>';
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p==='/__host.html'){r.writeHead(200,{'content-type':'text/html'}).end(HOST);return;}if(p.endsWith('/'))p+='index.html';const f=path.join(dist,p);if(!fs.existsSync(f)){r.writeHead(404).end();return;}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));}).listen(0);
const base=`http://localhost:${srv.address().port}`;
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
async function round(early){
  const page=await (await b.newContext({viewport:{width:420,height:820},hasTouch:true})).newPage(); await page.clock.install({time:new Date(2026,11,20,12)});
  await page.goto(base+'/__host.html'); await page.clock.runFor(1500); const fr=page.frames().find(f=>f!==page.mainFrame());
  await fr.click('#touch'); await page.clock.runFor(early?16000:70000);
  if(early){await fr.click('#stop');await page.clock.runFor(500);}
  const got=await page.evaluate(()=>got); await page.context().close(); return got;
}
let got=await round(false); say(got.length===1,'full round: exactly one message ('+got.length+')'); let m=got[0];
say(m&&m.fromFrame&&m.origin===base,'sent from the iframe, same origin'); say(m&&m.data.type==='padwork_result'&&m.data.roundsCompleted===1&&m.data.activeSeconds===60&&!m.data.endedEarly,'full round: completed, 60 s, not early');
say(m&&Object.keys(m.data).every(k=>/^(v|type|id|feature|mode|discipline|difficulty|input|rounds\w+|activeSeconds|endedEarly|strikes\w+|accuracy|cleanRounds|cameraVerified|prototypeXp|startedAt|endedAt)$/.test(k)),'payload carries only the documented count fields');
let v=validateResult({origin:base,data:m.data,source:'w'},{expectedOrigin:base,expectedSource:'w',now:Date.parse(m.data.endedAt)+1000}); say(v.ok,'app validator accepts it'+(v.ok?'':' '+v.reasons)); if(v.ok)say(computeAward(v.result,{tier:0}).xp===30,'award recompute: 30 XP at tier 0');
got=await round(true); m=got[0]; say(got.length===1&&m.data.endedEarly&&m.data.roundsCompleted===0&&m.data.activeSeconds>=8&&m.data.activeSeconds<=20,'early stop: one message, endedEarly, '+(m&&m.data.activeSeconds)+' s');
console.log(bad?'FAIL':'PASS - result event contract'); await b.close(); srv.close(); process.exit(bad?1:0);
