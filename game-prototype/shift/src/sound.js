// Small built-in sounds, no files. Starts on the first tap because phones require it.
let ac, out, noise;
export function wake() {
  if (ac) { ac.resume?.(); return; } const C = self.AudioContext || self.webkitAudioContext; if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function tone(f0, f1, len, vol, type = 'sine', at = 0) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); }
function hiss(freq, len, vol, q = 1) { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len); }
const bell = at => { for (const [f, v] of [[830, .4], [1245, .2], [2090, .12]]) tone(f, f * .995, 1.3, v, 'sine', at); };
const LEG = new Set(['kick', 'kick2', 'lowKick', 'highKick', 'sideKick', 'spin', 'scissor', 'teep', 'knee', 'flyKnee', 'dive', 'airKick']);
export function play(e) {
  if (e.type === 'fight') bell(0); if (e.type === 'round-end') { bell(0); bell(.28); bell(.56); }
  if (e.type === 'swing') hiss(LEG.has(e.move) ? 760 : 1500, LEG.has(e.move) ? .17 : .1, .18); if (e.type === 'dash') hiss(700, .14, .16);
  if (e.type === 'hit') { hiss(e.heavy ? 900 : 1800, e.heavy ? .16 : .08, .8); tone(e.heavy ? 170 : 230, 50, e.heavy ? .26 : .13, e.heavy ? .9 : .6); }
  if (e.type === 'block') { hiss(520, .08, .45); tone(130, 80, .09, .4); }
  if (e.type === 'break') { hiss(2600, .3, .5, 3); tone(400, 60, .35, .5, 'square'); }
  if (e.type === 'parry') { hiss(4200, .16, .5, 4); tone(1500, 700, .2, .3, 'triangle'); tone(150, 70, .1, .4); }
  if (e.type === 'wind') { tone(260, 780, .5, .3, 'triangle'); hiss(900, .5, .3); }
  if (e.type === 'slip') { hiss(1100, .22, .3, 2); tone(420, 840, .12, .16); }
  if (e.type === 'tell') tone(LEG.has(e.move) ? 330 : 520, LEG.has(e.move) ? 330 : 520, .07, .16, 'triangle'); // low note: a kick is coming
  if (e.type === 'takedown') { tone(110, 34, .4, .9); hiss(380, .3, .6); }
  if (e.type === 'style' && !e.i) tone(620, 930, .1, .2, 'triangle');
  if (e.type === 'pov') { tone(90, 520, .3, .3, 'sawtooth'); hiss(1800, .3, .3); }
  if (e.type === 'pov-swing') { hiss(e.finish ? 420 : 1400, e.finish ? 1 : .1, e.finish ? .7 : .18); if (e.finish) tone(60, 210, 1, .3, 'sawtooth'); }
  if (e.type === 'pov-hit') { hiss(e.heavy ? 900 : 1800, e.finish ? .5 : .13, .8); tone(e.finish ? 130 : e.heavy ? 175 : 235, 38, e.finish ? .9 : .2, .9); }
  if (e.type === 'super') { tone(110, 880, .42, .28, 'sawtooth'); hiss(3000, .4, .2); }
}
