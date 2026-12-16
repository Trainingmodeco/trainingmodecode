import { useEffect, useRef } from 'react';
import { getAudioContext, getCueOut, unlockAudio, getAudioSettings, isCoachSpeaking, BEEP_DUCK } from '../data/audioEngine';
import { beatSpec, planBeats, BEAT_FREQ, ACCENT_FREQ, BEAT_SEC, PEAK_GAIN } from '../data/paceBeat';

// Plays the Rush pace beat (data/paceBeat.js) while `active`. Tones only.
// Look-ahead scheduler: every 25 ms it schedules the beats due in the next
// ~100 ms on the app's own AudioContext (through its cue limiter), so the
// beat is on the audio clock and does not drift with the JS timers.
// Stops when active turns false (surge over, round over, paused, screen left,
// session stopped = unmount) and while the page is hidden. The coach is never
// talked over: a beat sounding while the coach speaks plays at BEEP_DUCK of
// its level (the countdown beeps' rule), and the start waits START_DELAY_MS
// for the activation line to begin. Master volume 0 = silent.
const TICK_MS = 25;
const AHEAD_SEC = 0.1;
const START_DELAY_MS = 1200;

function blip(ctx, out, t, accent, level) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = accent ? ACCENT_FREQ : BEAT_FREQ;
  const peak = Math.min(PEAK_GAIN, PEAK_GAIN * level);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.006);          // short attack: no click
  g.gain.exponentialRampToValueAtTime(0.0001, t + BEAT_SEC); // decay to silence
  osc.connect(g);
  g.connect(out);
  osc.start(t);
  osc.stop(t + BEAT_SEC + 0.01);
}

export default function usePaceBeat({ active, level, comboLen }) {
  const comboRef = useRef(comboLen);
  comboRef.current = comboLen;

  useEffect(() => {
    if (!active || typeof document === 'undefined') return undefined;
    let timer = null;
    let startTimer = null;
    let startT = 0;
    let slot = 0;

    const tick = () => {
      const ctx = getAudioContext();
      const out = getCueOut();
      if (!ctx || !out) return;
      const now = ctx.currentTime;
      const spec = beatSpec(level, comboRef.current);
      const plan = planBeats(spec, startT, slot, now, now + AHEAD_SEC);
      slot = plan.nextSlot;
      const master = Math.max(0, Math.min(1, Number(getAudioSettings().masterVolume) || 0));
      if (master <= 0) return;
      const level01 = master * (isCoachSpeaking() ? BEEP_DUCK : 1);
      for (const b of plan.beats) blip(ctx, out, b.t, b.accent, level01);
    };
    const loop = () => { tick(); timer = setTimeout(loop, TICK_MS); };

    const begin = () => {
      stop();
      unlockAudio();
      const ctx = getAudioContext();
      if (!ctx) return;
      startT = ctx.currentTime + 0.05;
      slot = 0;
      loop();
    };
    const stop = () => {
      if (timer) { clearTimeout(timer); timer = null; }
      if (startTimer) { clearTimeout(startTimer); startTimer = null; }
    };
    const onVis = () => {
      if (document.hidden) stop();
      else if (!timer && !startTimer) startTimer = setTimeout(begin, 200);
    };

    if (!document.hidden) startTimer = setTimeout(begin, START_DELAY_MS);
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); stop(); };
  }, [active, level]);
}
