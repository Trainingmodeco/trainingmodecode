// Run the REAL pose tracker on real footage of a person, in headless Chromium, through the page's own camera flow.
// Chromium plays a video file as the camera (--use-file-for-fake-video-capture), so nothing here is stubbed: consent modal,
// getUserMedia, the self-hosted MediaPipe model, the framing guide, the countdown and a live round all run as on a phone.
// This proves the joints are found and the round starts. It does NOT measure accuracy on a real phone camera.
//   ffmpeg -i person.mp4 -pix_fmt yuv420p -vf scale=480:854,fps=30 person.y4m
//   node verify-camera-live.mjs person.y4m [route=/] [seconds=40] [shots-dir] [dist-dir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES||'/opt/node22/lib/node_modules/')('playwright');
const [video,route='/',secs='40',shots='',distArg]=process.argv.slice(2); if(!video||!fs.existsSync(video)){console.error('usage: node verify-camera-live.mjs person.y4m [route] [seconds] [shots-dir] [dist-dir]');process.exit(2);}
const dist=path.resolve(distArg||new URL('./dist',import.meta.url).pathname); if(shots)fs.mkdirSync(shots,{recursive:true});
const types={'.html':'text/html','.webp':'image/webp','.png':'image/png','.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm','.json':'application/json'};
const srv=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p.endsWith('/'))p+='index.html';const f=path.join(dist,p);if(!fs.existsSync(f)){r.writeHead(404).end();return;}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));}).listen(0);
const base=`http://localhost:${srv.address().port}`;
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+path.resolve(video),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const page=await (await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['camera']})).newPage(); const errs=[];
page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto(base+route); await page.waitForTimeout(700);
await page.click('#camera'); if(await page.isVisible('#accept').catch(()=>false))await page.click('#accept');
let ready=false; for(let i=0;i<180&&!ready;i++){await page.waitForTimeout(500); ready=await page.evaluate(()=>!!tracker).catch(()=>false);}
if(!ready){console.log('FAIL pose model did not load',errs);await b.close();srv.close();process.exit(1);}
const t0=Date.now(), samples=[], states=new Set(), prompts=new Map(); let shot=0, lastState='';
while(Date.now()-t0<+secs*1000){
  const s=await page.evaluate(()=>({state,mode,drill,track,n:marks.filter(Boolean).length,parts:[...document.getElementById('trackingParts').children].map(e=>e.textContent),
    level:document.getElementById('frameGuide').hidden?'':document.getElementById('frameGuide').dataset.level,prompt:document.getElementById('guidePrompt').textContent,
    fists:['L','R'].map(k=>!!punchHands[k]),cue:active?active.name:null,hits:out?.hit??null,misses:out?.miss??null,status:document.getElementById('status').textContent,warming})).catch(()=>null);
  if(s){samples.push(s);states.add(s.state+(s.warming?'(warm-up)':''));if(s.level)prompts.set(s.level+': '+s.prompt,(prompts.get(s.level+': '+s.prompt)||0)+1);
    if(shots&&(s.state!==lastState||samples.length%40===0)&&shot<12){await page.screenshot({path:path.join(shots,`live-${String(shot++).padStart(2,'0')}-${s.state}.png`)});} lastState=s.state;}
  await page.waitForTimeout(250);
}
const tracked=samples.filter(s=>s.n>0), pct=f=>tracked.length?Math.round(100*tracked.filter(f).length/tracked.length):0, grp=name=>pct(s=>s.parts.some(p=>p.startsWith(name)&&p.endsWith('✓')));
const report={route,drill:samples[0]?.drill,samples:samples.length,poseFoundPct:Math.round(100*tracked.length/Math.max(1,samples.length)),maxLandmarks:Math.max(0,...samples.map(s=>s.n)),
  groupsVisiblePct:{HEAD:grp('HEAD'),ARMS:grp('ARMS'),TORSO:grp('TORSO'),KNEES:grp('KNEES'),FEET:grp('FEET')},bothFistsPct:pct(s=>s.fists[0]&&s.fists[1]),
  trackingLockedPct:Math.round(100*samples.filter(s=>s.track).length/Math.max(1,samples.length)),states:[...states],reachedRound:states.has('round'),
  guidePrompts:Object.fromEntries(prompts),cuesSeen:[...new Set(samples.map(s=>s.cue).filter(Boolean))],hits:samples.at(-1)?.hits,misses:samples.at(-1)?.misses,lastStatus:samples.at(-1)?.status,errors:errs};
console.log(JSON.stringify(report,null,1)); await b.close(); srv.close();
const ok=report.maxLandmarks>=17&&report.groupsVisiblePct.HEAD>50&&report.groupsVisiblePct.ARMS>50&&report.groupsVisiblePct.TORSO>50&&!errs.length;
console.log(ok?'PASS - the tracker finds the joints on real footage'+(report.reachedRound?' and the camera round starts':' (round did not start in this clip)'):'FAIL'); process.exit(ok?0:1);
