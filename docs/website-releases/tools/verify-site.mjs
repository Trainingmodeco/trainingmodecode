import { chromium } from 'playwright-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = process.argv[2], OUT = process.argv[3], TAG = process.argv[4];
const T = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const srv = http.createServer((req,res)=>{ let u=decodeURIComponent(req.url.split('?')[0]); if(u==='/features'||u==='/faq'||u==='/beta') u+='.html'; if(u==='/') u='/index.html'; const f=path.join(ROOT,u); if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('nf');} res.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(res); });
await new Promise(r=>srv.listen(0,r)); const BASE=`http://localhost:${srv.address().port}`;
const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome', headless:true });
fs.mkdirSync(OUT,{recursive:true}); let bad=0;
for (const [w,h] of [[390,844],[1280,900]]) {
  const ctx = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor: w<500?2:1 }); 
  for (const pg of ['features','faq','index']) {
    const p = await ctx.newPage(); const errs=[]; const broken=[];
    p.on('pageerror',e=>errs.push(e.message)); p.on('response',r=>{ if(r.status()>=400 && r.url().startsWith(BASE)) broken.push(r.status()+' '+r.url()); });
    await p.goto(`${BASE}/${pg}.html`,{waitUntil:'load'}); await p.waitForTimeout(700);
    // lazy images: scroll through
    await p.evaluate(async()=>{ for(let y=0;y<document.body.scrollHeight;y+=600){window.scrollTo(0,y); await new Promise(r=>setTimeout(r,60));} window.scrollTo(0,0); });
    await p.waitForTimeout(600);
    await p.evaluate(async()=>{ document.querySelectorAll('img[loading=lazy]').forEach(i=>{i.loading='eager';}); await Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r;}))); });
    await p.waitForTimeout(500);
    const m = await p.evaluate(()=>({ over: document.documentElement.scrollWidth - innerWidth, imgs:[...document.images].filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.src) }));
    const line = `${TAG} ${pg}@${w}: overflowX=${m.over} brokenImgs=${m.imgs.length} http>=400=${broken.length} pageerrors=${errs.length}`;
    if (m.over>1||m.imgs.length||broken.length||errs.length) { bad++; console.log('BAD',line, m.imgs, broken, errs); } else console.log('ok ',line);
    if (pg==='features') {
      await p.screenshot({ path:`${OUT}/${TAG}-features-${w}-top.png` });
      const sec = p.locator('#momentum'); if (await sec.count()) { await sec.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.addStyleTag({content:'.nav,#nav,.tm-disc--sections{position:static!important}'}); await sec.screenshot({ path:`${OUT}/${TAG}-features-${w}-section.png` }); }
    }
    if (pg==='faq') { const n = await p.locator('.faq-item').count(); console.log(`    faq items: ${n}`); }
    await p.close();
  }
  await ctx.close();
}
await b.close(); srv.close(); process.exit(bad?1:0);
