/* Calibration: one short check that the whole body is visible and standing still, and which leg is in front. Everything stays on the device. */
export function createCalibration(profile) {
  let st = { ready: !!profile, stance: profile?.stance || null, scale: profile?.scale || null, votes: 0 }, still = 0, prev = null, buf = [], lastT = 0;
  return { get state() { return { ready: st.ready, suggestedStance: st.stance, scale: st.scale, progress: Math.min(1, still / 1200), hint: st.hint || '' }; }, restart() { st = { ready: false, stance: null, scale: null }; still = 0; buf = []; },
    push(F, stance) {
      if (st.ready || !F) return; const dt = Math.min(100, F.t - lastT); lastT = F.t; const q = F.quality;
      if (!F.pts || q.core !== 'good' || q.lower !== 'good' || q.upper !== 'good') { st.hint = q.lower !== 'good' ? 'Step back until your feet are in the picture' : 'Get your whole body in the picture'; still = 0; return; }
      if (F.scale < 0.1) { st.hint = 'Come a little closer'; still = 0; return; }
      const move = prev ? Math.hypot(F.hip[0] - prev[0], F.hip[1] - prev[1]) / F.scale / Math.max(0.01, dt / 1000) : 9; prev = F.hip.slice(); st.hint = 'Hold your guard'; still = move < 0.8 ? still + dt : 0;
      if (F.world) { const d = F.world[28][2] - F.world[27][2]; buf.push(d); if (buf.length > 45) buf.shift(); } // smaller z = nearer to the camera
      if (still >= 1200) { const m = buf.reduce((a, b) => a + b, 0) / (buf.length || 1), fr = stance === 'orthodox' ? -m : m; st.scale = F.scale; if (Math.abs(m) > 0.06) st.stance = (stance === 'orthodox' ? fr > 0 : m > 0) ? 'orthodox' : 'southpaw'; st.ready = true; st.hint = 'Ready'; }
    } };
}
