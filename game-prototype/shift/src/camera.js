// The body as a controller, for the first-person mode. Uses Pad Work's own camera and motion engine, unchanged.
// It needs those files next to the game (camera.mjs, motion.mjs, tracking.mjs, vendor/, models/) and a secure page: localhost or https.
// Nothing is recorded or sent. NOT yet tested with a real person in front of a real camera.
let parts = null;
export async function prepare() { // '' when the camera can be used here, else the reason
  try {
    if (!parts) { const root = new URL('../', import.meta.url), ok = await fetch(new URL('camera.mjs', root), { method: 'HEAD' }); if (!ok.ok) return 'files'; const [C, M, E] = await Promise.all([import(new URL('camera.mjs?v=15', root)), import(new URL('motion.mjs?v=17', root)), import(new URL('vendor/tm-motion/3.0.0/src/index.js', root))]); parts = { C, M, E, models: await E.loadModels() }; }
    return parts.C.availability();
  } catch { return 'files'; }
}
export const why = code => code === 'files' ? 'Camera play is in the download, not on this page. Buttons, touch and a controller work here.' : parts.C.explain(code).join('. ');
// Leaning is read from the body on every frame, because the engine only reports a slip once it is over.
export function createLean({ side = .2, drop = .42, quiet = 260 } = {}) {
  let base = null, last = 0, busy = -1e9;
  return { strike(t) { busy = t; }, read(B, t, stance) {
    if (!B || !B.headOk) return 0; const v = B.headX - B.hipX, dt = Math.min(200, t - last); last = t; base ??= v; const d = v - base;
    if (Math.abs(d) < side) base += d * Math.min(1, dt / 2500); if (t - busy < quiet) return 0;
    if (B.headDrop > drop) return 2; if (Math.abs(d) < side) return 0; const lead = d < 0, left = lead === (stance === 'orthodox'); return left ? -1 : 1;
  } };
}
export function createBodyInput({ video, stance, feed, lean, onState }) { // onState: '' = playing, else what to tell the player
  const { C, M, E, models } = parts, engine = E.createEngine({ stance, mode: 'combat', models }), level = M.createLeveler(), leaner = createLean(); let bad = 0, ready = false, lost = false;
  const camera = C.createCamera({ video, onPhase: k => onState((C.startup[k] || ['Starting the camera'])[0]), onFailure: k => onState(C.explain(k).join('. '), true) });
  engine.on(e => { if (e.type === 'TRACKING_LOST') { lost = true; feed(e); onState('Step back until your whole body is in the picture'); } else if (e.type === 'TRACKING_OK') { lost = false; if (ready) onState(''); } else if (ready && !lost && !/^DEFENSE_(SLIP|DUCK|PULL)/.test(e.type)) { if (/^STRIKE_/.test(e.type)) leaner.strike(e.t); feed(e); } });
  return {
    async start() {
      const { detector } = await camera.start();
      camera.observe(now => { let r; try { r = detector.detectForVideo(video, now); bad = 0; } catch { if (++bad >= 4) camera.fail('inference'); return; }
        const f = level.apply(E.frameFrom(r, now, video.videoWidth / video.videoHeight), !ready); engine.push(f); const c = engine.calibration.state;
        if (!ready) { if (c.ready && !lost) { ready = true; onState(''); } else onState(c.hint || 'Stand back so your whole body is in the picture'); } else if (!lost) lean(leaner.read(engine.body, now, stance)); });
    },
    stop() { camera.stop(); },
  };
}
