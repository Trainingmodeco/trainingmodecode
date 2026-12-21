// Camera-tracking harness, stage 1: run the page's own pinned MediaPipe Pose Landmarker (dist/vendor + dist/models) on
// video files in headless Chromium, frame by frame, in VIDEO mode as the page runs it, and save the landmarks.
//   node harness/extract.mjs <out.json> <tier: full|lite> <clip.mp4>... [--dist dist] [--max-seconds 30]
// Each clip is cropped to a 9:16 portrait window around the person (as a phone held upright sees them) and scaled to
// 360x640, about what the page's getUserMedia request gives on a phone. Nothing leaves this machine: the page and the
// clips are served from localhost and the browser has no other network.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.PW_MODULES || '/opt/node22/lib/node_modules/')('playwright');
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf(k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const dist = path.resolve(opt('--dist') || new URL('../dist', import.meta.url).pathname), maxSec = +(opt('--max-seconds') || 40);
const [outFile, tier, ...clips] = argv;
if (!outFile || !['full', 'lite'].includes(tier) || !clips.length) { console.error('usage: node harness/extract.mjs out.json full|lite clip.mp4...'); process.exit(2); }
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.mp4': 'video/mp4' };
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/harness.html') { r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset="utf-8"><body></body>'); return; }
  const f = p.startsWith('/clip/') ? clips[+p.slice(6)] : path.join(dist, p);
  if (!f || !fs.existsSync(f)) { r.writeHead(404).end(); return; }
  const data = fs.readFileSync(f), range = q.headers.range;
  if (range) { const [a, b] = range.replace('bytes=', '').split('-'); const s = +a, e = b ? +b : data.length - 1;
    r.writeHead(206, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'content-range': `bytes ${s}-${e}/${data.length}`, 'accept-ranges': 'bytes', 'content-length': e - s + 1 }).end(data.subarray(s, e + 1)); return; }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes' }).end(data);
}).listen(0);
const base = `http://localhost:${srv.address().port}`;
const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage(); page.on('pageerror', e => console.error('pageerror', e.message));
await page.goto(base + '/harness.html');
const delegate = await page.evaluate(async (tier) => {
  const root = '/vendor/mediapipe/0.10.22-rc.20250304';
  const { FilesetResolver, PoseLandmarker } = await import(root + '/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks(root + '/wasm');
  const open = d => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '/models/pose_landmarker_' + tier + '.task', delegate: d }, runningMode: 'VIDEO', numPoses: 1,
    minPoseDetectionConfidence: .55, minPosePresenceConfidence: .5, minTrackingConfidence: .5, outputSegmentationMasks: false }); // the page's options
  let d = 'CPU'; try { window.lm = await open('CPU'); } catch (e) { d = 'GPU'; window.lm = await open('GPU'); }
  window.clock = 0; return d;
}, tier);
const out = { tier, delegate, machine: `headless Chromium ${b.version()}, ${process.platform}, CPU delegate (no GPU in this container)`, clips: [] };
for (let i = 0; i < clips.length; i++) {
  const t0 = Date.now();
  const res = await page.evaluate(async ({ i, maxSec }) => {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = '/clip/' + i; document.body.append(v);
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('video')); });
    const W = v.videoWidth, H = v.videoHeight, fps = 30, n = Math.min(Math.floor(v.duration * fps), maxSec * fps);
    const seek = t => new Promise(ok => { v.onseeked = ok; v.currentTime = t; });
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    // 1) where is the person? a few detections on the whole frame (IMAGE-like: big clock gaps reset tracking)
    const xs = [], hs = [];
    for (const f of [.15, .35, .55, .75]) { await seek(v.duration * f); cv.width = W; cv.height = H; cx.drawImage(v, 0, 0);
      window.clock += 5000; const r = lm.detectForVideo(cv, window.clock); const p = r.landmarks?.[0];
      if (p) { const vis = p.filter(q => (q.visibility ?? 1) > .5); xs.push(vis.reduce((s, q) => s + q.x, 0) / vis.length); hs.push(Math.max(...vis.map(q => q.y)) - Math.min(...vis.map(q => q.y))); } }
    xs.sort((a, b) => a - b); const cxm = xs.length ? xs[xs.length >> 1] : .5;
    const cw = Math.min(W, Math.round(H * 9 / 16)), sx = Math.max(0, Math.min(W - cw, Math.round(cxm * W - cw / 2)));
    const crop = W > H * 0.75 ? { x: sx, y: 0, w: cw, h: H } : { x: 0, y: 0, w: W, h: H };
    const oh = 640, ow = Math.round(oh * crop.w / crop.h); cv.width = ow; cv.height = oh;
    const frames = []; window.clock += 5000; const start = window.clock;
    for (let k = 0; k < n; k++) {
      await seek((k + .5) / fps); cx.drawImage(v, crop.x, crop.y, crop.w, crop.h, 0, 0, ow, oh);
      const ts = start + Math.round(k * 1000 / fps), a = performance.now(); const r = lm.detectForVideo(cv, ts); const ms = performance.now() - a;
      const q = x => Math.round(x * 1e4) / 1e4, p = r.landmarks?.[0], w = r.worldLandmarks?.[0];
      frames.push({ t: Math.round(k * 1000 / fps), ms: Math.round(ms * 10) / 10, lm: p ? p.map(o => [q(o.x), q(o.y), q(o.z), q(o.visibility ?? 1)]) : null, wl: w ? w.map(o => [q(o.x), q(o.y), q(o.z)]) : null });
    }
    window.clock = start + n * 34; v.remove();
    return { w: W, h: H, fps, crop, size: [ow, oh], frames, personHeight: hs.length ? hs.sort()[hs.length >> 1] : null };
  }, { i, maxSec });
  const found = res.frames.filter(f => f.lm).length, ms = res.frames.map(f => f.ms).sort((a, b) => a - b);
  out.clips.push({ clip: path.basename(clips[i]), ...res });
  console.log(`${path.basename(clips[i])}: ${res.frames.length} frames, pose in ${Math.round(100 * found / Math.max(1, res.frames.length))}%, median ${ms[ms.length >> 1]} ms/frame, p90 ${ms[Math.floor(ms.length * .9)]} ms (${Math.round((Date.now() - t0) / 1000)} s)`);
}
fs.writeFileSync(outFile, JSON.stringify(out)); await b.close(); srv.close();
