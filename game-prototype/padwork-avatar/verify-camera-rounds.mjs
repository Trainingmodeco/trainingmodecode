// Camera rounds in every discipline (tools/camera_track.py, CAMERA-TRACKING.md). Two parts:
//  A. The harness on real footage: the app's own clips (origin/app, read with git show, kept on this machine) go through the
//     page's pinned MediaPipe build in headless Chromium (harness/extract.mjs), then through the page's own strike code
//     (harness/evaluate.mjs). Pass marks: jab, cross and rear hook >= 75% detected, a knee found, 0 strikes credited while
//     the person only stands in stance. Skip with --no-harness, or pass --landmarks <file> to reuse an extraction.
//  B. A live Muay Thai camera round in Chromium with a fake camera (the owner's gym clips, see below): the camera is asked
//     for only when a camera round starts, the kick framing tip shows, the round starts, the tracker gets every pose result,
//     the page does not scroll at 390x844, 360x640 or 412x915, and a refused camera or a missing model falls back to touch.
//     --video <out.mp4> records the round at 390x844.
// Usage: node verify-camera-rounds.mjs [--no-harness] [--landmarks f.json] [--video out.mp4] [--ref origin/app] [--keep dir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const argv = process.argv.slice(2), flag = k => { const i = argv.indexOf(k); if (i < 0) return false; argv.splice(i, 1); return true; }, opt = k => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const noHarness = flag('--no-harness'), lmArg = opt('--landmarks'), videoOut = opt('--video'), ref = opt('--ref') || 'origin/app';
const here = path.dirname(new URL(import.meta.url).pathname), dist = path.join(here, 'dist');
const work = opt('--keep') || fs.mkdtempSync(path.join(os.tmpdir(), 'tm-cam-')); fs.mkdirSync(work, { recursive: true });
let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
const git = (...a) => execFileSync('git', a, { cwd: here, maxBuffer: 1 << 28 });
const clip = (p, name) => { const f = path.join(work, name); if (!fs.existsSync(f)) fs.writeFileSync(f, git('show', `${ref}:public/static/${p}`)); return f; };

/* ---- A. harness ---- */
if (!noHarness) {
  let lm = lmArg;
  if (!lm) {
    const files = [['practice/shadow/boxing-jab.mp4', 'practice_shadow_boxing-jab.mp4'], ['practice/shadow/boxing-cross.mp4', 'practice_shadow_boxing-cross.mp4'],
      ['practice/shadow/boxing-rear-hook.mp4', 'practice_shadow_boxing-rear-hook.mp4'], ['practice/calls/stance-boxing.mp4', 'practice_calls_stance-boxing.mp4'],
      ['practice/rear-knee.mp4', 'practice_rear-knee.mp4']].map(([p, n]) => clip(p, n));
    lm = path.join(work, 'landmarks.json');
    console.log('extracting landmarks (pose_landmarker_full, CPU) ... a few minutes');
    execFileSync('node', [path.join(here, 'harness/extract.mjs'), lm, 'full', ...files], { stdio: 'inherit' });
  }
  const out = path.join(work, 'eval.json');
  execFileSync('node', [path.join(here, 'harness/evaluate.mjs'), lm, '--json', out], { stdio: ['ignore', 'inherit', 'ignore'] });
  const T = JSON.parse(fs.readFileSync(out, 'utf8')).table, row = k => T.find(r => r.strike === k);
  const rate = r => r ? +(/\((\d+)%\)/.exec(r.after)?.[1] ?? 0) : -1;
  for (const k of ['JAB', 'CROSS', 'REAR HOOK']) say(rate(row(k)) >= 75, `harness: ${k} detected ${row(k)?.after ?? 'no reps'} (pass mark 75%)`);
  say(rate(row('REAR KNEE')) >= 50, `harness: REAR KNEE detected ${row('REAR KNEE')?.after ?? 'no reps'} (pass mark 50%)`);
  const idle = row('(idle: stance and bounce)'); say(idle && /^0 \//.test(idle.afterFP), `harness: strikes credited while only standing in stance: ${idle?.afterFP}`);
}

/* ---- B. live camera round ---- */
/* the fake camera: the owner's gym clips cut to a phone's portrait window (stance, jabs, then a rear roundhouse, a rear knee and
   a knee, which are close-ups with the feet cut off: those cues should come out as not tracked, never as misses) */
const y4m = path.join(work, 'real-mix.y4m');
if (!fs.existsSync(y4m)) {
  const segs = [['practice/shadow/boxing-stance.mp4', .5, 6, 421], ['practice/shadow/boxing-jab.mp4', 1, 5, 438], ['practice/rear-roundhouse-kick.mp4', .3, 1.7, 76],
    ['practice/rear-knee.mp4', 7.5, 2.2, 137], ['practice/lead-shuffle-knee.mp4', 13.6, 1.4, 43]];
  const args = ['-v', 'error', '-y']; segs.forEach(([p, ss, d], i) => args.push('-ss', String(ss), '-t', String(d), '-i', clip(p, 'seg' + i + '.mp4')));
  const fc = segs.map(([, , , x], i) => `[${i}:v]crop=405:720:${x}:0,scale=360:640,fps=30,setsar=1[s${i}]`).join(';') + ';' + segs.map((_, i) => `[s${i}]`).join('') + `concat=n=${segs.length}:v=1:a=0,format=yuv420p[v]`;
  execFileSync('ffmpeg', [...args, '-filter_complex', fc, '-map', '[v]', '-an', y4m]);
}
const types = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.woff2': 'font/woff2' };
let blockModels = false;
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p);
  if ((blockModels && p.startsWith('/models/')) || !f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f)); }).listen(0);
const origin = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + y4m, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const COUNT = () => { window.__gum = 0; window.__sent = []; const md = navigator.mediaDevices; if (md) { const g = md.getUserMedia.bind(md); md.getUserMedia = (c) => { window.__gum++; return g(c); }; }
  /* anything the page tries to send off this machine while a camera round runs */
  const f = window.fetch; window.fetch = (u, ...a) => { window.__sent.push(String(u)); return f(u, ...a); };
  const sb = navigator.sendBeacon?.bind(navigator); if (sb) navigator.sendBeacon = (u, d) => { window.__sent.push('beacon ' + u); return sb(u, d); };
  try { sessionStorage.setItem('tm-pad-intro-off', '1'); } catch {} };
async function newPage(w = 390, h = 844, video) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, permissions: ['camera'], ...(video ? { recordVideo: { dir: video, size: { width: w, height: h } } } : {}) });
  await c.addInitScript(COUNT); const page = await c.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return { c, page, errs };
}
const noScroll = page => page.evaluate(() => { const e = document.scrollingElement; return { ok: e.scrollHeight <= innerHeight + 1 && e.scrollWidth <= innerWidth + 1, h: e.scrollHeight, w: e.scrollWidth, vh: innerHeight }; });
const vdir = videoOut ? path.join(work, 'video') : null;
const { c, page, errs } = await newPage(390, 844, vdir);
const reqs = []; page.on('request', r => { const u = new URL(r.url()); if (u.origin !== origin) reqs.push(r.url()); else if (!['GET', 'HEAD'].includes(r.method())) reqs.push(r.method() + ' ' + u.pathname); });
await page.goto(origin + '/?discipline=muay-thai'); await page.waitForTimeout(900);
say(await page.evaluate(() => TMDisc.key === 'muay-thai' && TMDisc.camera && !document.getElementById('camera').hidden), 'muay thai menu: START CAMERA ROUND offered next to touch');
say(await page.evaluate(() => !/Touch only/i.test(document.getElementById('drillBlurb').textContent) && !/boxing/i.test(document.getElementById('paceHint').textContent)), `muay thai menu copy: "${await page.evaluate(() => document.getElementById('drillBlurb').textContent)}" · pace "${await page.evaluate(() => document.getElementById('paceHint').textContent)}"`);
say(await page.evaluate(() => window.__gum === 0 && !tracker), 'no camera request and no pose model on page load');
await page.click('#touch'); await page.waitForTimeout(1500); await page.click('#stop').catch(() => {}); await page.waitForTimeout(600);
await page.evaluate(() => { if (state !== 'setup') showSetup(); });
say(await page.evaluate(() => window.__gum === 0 && !tracker), 'a touch round asks for no camera');
const m0 = await noScroll(page); say(m0.ok, `menu fits 390x844 with no scroll (${m0.w}x${m0.h})`);
await page.click('#camera'); await page.waitForTimeout(300);
say(await page.evaluate(() => !document.getElementById('kickFrameTip').hidden && document.getElementById('boxingFrameTip').hidden && window.__gum === 0), 'consent box: the head-to-feet tip shows, camera not asked yet');
await page.click('#accept');
let ready = false; for (let i = 0; i < 120 && !ready; i++) { await page.waitForTimeout(500); ready = await page.evaluate(() => !!tracker).catch(() => false); }
say(ready && await page.evaluate(() => window.__gum === 1), 'camera asked once, after START CAMERA ROUND; pose model loaded on demand');
say(await page.evaluate(() => legsNeeded()), 'kick discipline frames head to feet (knees and feet required)');
const seen = new Set(); let maxEv = 0, hits = 0, cues = new Set(), t0 = Date.now(), shot = 0;
while (Date.now() - t0 < 75000) {
  const s = await page.evaluate(() => ({ state, warming, fed: TMTrack.fed, ev: TMTrack.tracker.state.events.length, cue: active && active.name, hits: out ? out.hit : 0, prompt: document.getElementById('guidePrompt').textContent })).catch(() => null);
  if (s) { seen.add(s.state + (s.warming ? '(warm-up)' : '')); maxEv = Math.max(maxEv, s.ev); hits = Math.max(hits, s.hits || 0); if (s.cue) cues.add(s.cue); if (s.state === 'round' && !s.warming && Date.now() - t0 > 40000) break; }
  if (s && s.state === 'round') { const ns = await noScroll(page); if (!ns.ok) say(false, `camera round scrolls (${ns.w}x${ns.h})`); }
  await page.waitForTimeout(400);
}
const fed = await page.evaluate(() => TMTrack.fed);
say(seen.has('round') || seen.has('round(warm-up)'), `the camera round starts on the fake camera (states: ${[...seen].join(', ')})`);
say(fed > 30 && maxEv > 0, `the tracker got ${fed} pose results and found strikes (${maxEv} in its buffer); cues seen: ${[...cues].slice(0, 8).join(', ')}; hits: ${hits}`);
say(!reqs.length, `nothing sent off the page's own server during the camera round${reqs.length ? ': ' + reqs.slice(0, 4).join(', ') : ''}`);
say(await page.evaluate(() => window.__sent.every(u => /\/(models|vendor)\//.test(u) || !/^https?:/.test(u) || u.startsWith(location.origin))), 'no fetch or beacon to another origin');
await page.waitForTimeout(800); await page.evaluate(() => finish(true)).catch(() => {}); await page.waitForTimeout(1200);
say(await page.evaluate(() => window.TMLastResult && window.TMLastResult.input === 'camera' && window.TMLastResult.discipline === 'Muay Thai'), 'result: input camera, discipline Muay Thai, same fields');
say(await page.evaluate(() => !stream), 'camera stopped at the end of the round');
say(!errs.length, `no page errors${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
await c.close();
if (videoOut) { const v = fs.readdirSync(vdir).find(f => f.endsWith('.webm')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(vdir, v), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-an', '-movflags', '+faststart', videoOut]); console.log('video', videoOut); }

/* the app's copy (embed) at the three phone sizes; the standalone prototype menu was already taller than 640 before this change */
for (const [w, h] of [[360, 640], [390, 844], [412, 915]]) {
  const { c, page } = await newPage(w, h);
  await page.goto(origin + '/?discipline=kickboxing&embed=app'); await page.waitForTimeout(700); const m = await noScroll(page);
  await page.click('#camera'); await page.click('#accept'); let ok = false; for (let i = 0; i < 120 && !ok; i++) { await page.waitForTimeout(500); ok = await page.evaluate(() => ['frame', 'count', 'round'].includes(state)).catch(() => false); }
  await page.waitForTimeout(1500); const r = await noScroll(page);
  say(m.ok && r.ok, `app copy ${w}x${h}: menu and camera setup fit with no scroll (${m.w}x${m.h}, ${r.w}x${r.h})`); await c.close();
}
{ /* refused camera: touch stays */
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await c.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })); });
  const page = await c.newPage(); await page.goto(origin + '/?discipline=mma'); await page.waitForTimeout(600); await page.click('#camera'); await page.click('#accept'); await page.waitForTimeout(1200);
  const s = await page.evaluate(() => ({ st: document.getElementById('status').textContent, touch: !document.getElementById('touch').disabled, state }));
  say(s.state === 'setup' && s.touch && /TOUCH/.test(s.st), `camera refused: back to the menu, touch works ("${s.st}")`); await c.close();
}
{ /* model missing: touch stays */
  blockModels = true; const { c, page } = await newPage(); await page.goto(origin + '/?discipline=kickboxing'); await page.waitForTimeout(600); await page.click('#camera'); await page.click('#accept');
  let s; for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); s = await page.evaluate(() => ({ st: document.getElementById('status').textContent, state, touch: !document.getElementById('touch').disabled })); if (s.state === 'setup' && /COULD NOT LOAD/.test(s.st)) break; }
  say(s.state === 'setup' && s.touch && /COULD NOT LOAD/.test(s.st), `pose model missing: back to the menu, touch works ("${s.st}")`); await c.close(); blockModels = false;
}
await b.close(); srv.close();
console.log(bad ? `FAIL: ${bad} check(s)` : 'PASS - camera rounds in every discipline'); process.exit(bad ? 1 : 0);
