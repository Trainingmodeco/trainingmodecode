/* Shared camera for the games: opens the front camera, runs MediaPipe Pose on the device and feeds the motion engine. No picture leaves the phone.
   Pad Work keeps its own approved camera flow and only shares the engine; Combat Arcade and Fitness Rush use this file. */
import { createEngine } from './engine.js';
const PAIRS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
export async function loadModels(base = new URL('../models/', import.meta.url)) { const get = async n => { const r = await fetch(new URL(n, base)); if (!r.ok) throw new Error('motion model ' + n + ' ' + r.status); return r.json(); }; const [arm, leg] = await Promise.all([get('arm.json'), get('leg.json')]); return { arm, leg }; }
export const frameFrom = (r, t, aspect) => { const l = r?.landmarks?.[0], w = r?.worldLandmarks?.[0]; return { t, aspect, lm: l ? l.map(p => [p.x, p.y, p.z, p.visibility ?? 1]) : null, wl: w ? w.map(p => [p.x, p.y, p.z]) : null }; };
/* root: folder of the MediaPipe files; poseModels: folder with pose_landmarker_full.task and _lite.task */
export async function openCamera({ video, overlay = null, root, poseModels, stance = 'southpaw', mode = 'all', slowMs = 55, onStatus = () => {}, engineOptions = {} }) {
  if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('insecure'), { code: 'unsupported' });
  onStatus('Waiting for camera permission'); let stream = null, closed = false, raf = 0, last = -1, land = null, tier = 'full', errors = 0; const times = [];
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 }, frameRate: { ideal: 30, max: 30 } } }); } catch (e) { throw Object.assign(e, { code: e.name === 'NotAllowedError' ? 'refused' : 'nocamera' }); }
  const stop = () => { closed = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); stream = null; video.pause(); video.srcObject = null; try { land?.close(); } catch { /* already closed */ } land = null; };
  try {
    video.srcObject = stream; video.muted = true; video.playsInline = true; await video.play(); onStatus('Loading on-device tracking');
    const [{ FilesetResolver, PoseLandmarker }, models] = await Promise.all([import(root + '/vision_bundle.mjs'), loadModels()]); const files = await FilesetResolver.forVisionTasks(root + '/wasm');
    const make = (m, delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${poseModels}/pose_landmarker_${m}.task`, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.55, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    const open = async m => { try { return await make(m, 'GPU'); } catch { return make(m, 'CPU'); } };
    try { land = await open('full'); } catch { tier = 'lite'; land = await open('lite'); }
    const engine = createEngine({ stance, mode, models, ...engineOptions }); let switching = false; const frames = new Set(); const g = overlay?.getContext('2d');
    const tick = now => {
      if (closed) return; raf = requestAnimationFrame(tick); if (video.readyState < 2 || video.currentTime === last) return; last = video.currentTime; const t0 = performance.now(); let r = null;
      try { r = land.detectForVideo(video, now); errors = 0; } catch { if (++errors > 6) { stop(); onStatus('stopped'); return; } }
      times.push(performance.now() - t0); if (times.length > 60) times.shift();
      const f = frameFrom(r, now, video.videoWidth / video.videoHeight); engine.push(f); for (const fn of frames) fn(f, engine);
      if (g) { overlay.width = overlay.clientWidth; overlay.height = overlay.clientHeight; if (f.lm) { const X = p => (1 - p[0]) * overlay.width, Y = p => p[1] * overlay.height; g.strokeStyle = engine.lost ? '#ff8181' : '#fde047'; g.lineWidth = 2; g.beginPath(); for (const [a, b] of PAIRS) if (f.lm[a][3] > 0.4 && f.lm[b][3] > 0.4) { g.moveTo(X(f.lm[a]), Y(f.lm[a])); g.lineTo(X(f.lm[b]), Y(f.lm[b])); } g.stroke(); } }
      if (tier === 'full' && times.length === 60 && !switching) { const m = [...times].sort((a, b) => a - b)[30]; if (m > slowMs) { switching = true; open('lite').then(n => { if (closed) return n.close(); const old = land; land = n; tier = 'lite'; times.length = 0; old.close(); }).catch(() => {}); } } // slow phone: the smaller body model
    };
    raf = requestAnimationFrame(tick); const hide = () => { if (document.hidden) { stop(); onStatus('stopped'); } }; document.addEventListener('visibilitychange', hide); addEventListener('pagehide', stop, { once: true }); onStatus('ready');
    return { engine, stop() { document.removeEventListener('visibilitychange', hide); stop(); }, onFrame(f) { frames.add(f); }, get tier() { return tier; }, get detectMs() { const s = [...times].sort((a, b) => a - b); return s[s.length >> 1] || 0; } };
  } catch (e) { stop(); throw Object.assign(e, { code: e.code || 'model' }); }
}
