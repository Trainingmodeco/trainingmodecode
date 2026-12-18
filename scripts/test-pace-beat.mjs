// Rush pace beat (data/paceBeat.js): per-level bpm / pattern / accent, and the look-ahead
// scheduler's times: evenly spaced, no drift over 10 minutes of 25 ms ticks.
import assert from 'node:assert/strict';
import { beatSpec, planBeats, beatOn, LEVELS, PEAK_GAIN, BEAT_FREQ, ACCENT_FREQ } from '../components/training-mode/data/paceBeat.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok  ', m); };

ok(PEAK_GAIN <= 0.25 && ACCENT_FREQ > BEAT_FREQ, 'volume cap 0.25 and the accent is higher');
for (const [lv, bpm, pat, acc] of [['easy', 120, 'pairs', 0], ['normal', 160, 'steady', 0], ['hard', 200, 'steady', 0], ['advanced', 240, 'steady', 3]]) {
  const s = beatSpec(lv);
  ok(s.bpm === bpm && s.pattern === pat && s.accentEvery === acc, `${lv}: ${bpm} bpm, ${pat}, accent every ${acc}`);
}
ok(beatSpec('Hard').bpm === 200 && beatSpec('nonsense').level === 'normal' && beatSpec(undefined).bpm === 160, 'case-insensitive; unknown level = normal');
ok(LEVELS.easy.bpm < LEVELS.normal.bpm && LEVELS.normal.bpm < LEVELS.hard.bpm && LEVELS.hard.bpm < LEVELS.advanced.bpm, 'faster each level');
ok(beatSpec('advanced', 4).accentEvery === 4 && beatSpec('advanced', 1).accentEvery === 3 && beatSpec('easy', 4).accentEvery === 0, 'accent follows the called combo length (3 if unknown); only Advanced accents');

// Run the scheduler the way the hook does: a tick every 25 ms, 100 ms ahead.
function run(spec, seconds, startT = 1.234) {
  const out = []; let slot = 0;
  for (let ms = 0; ms <= seconds * 1000; ms += 25) {
    const now = ms / 1000;
    const p = planBeats(spec, startT, slot, now, now + 0.1);
    slot = p.nextSlot; out.push(...p.beats);
  }
  return { out, startT };
}
for (const lv of ['easy', 'normal', 'hard', 'advanced']) {
  const spec = beatSpec(lv);
  const { out, startT } = run(spec, 600);
  const perMinute = out.filter((b) => b.t >= startT && b.t < startT + 60).length;
  const drift = Math.max(...out.map((b) => Math.abs(b.t - (startT + b.slot * spec.slotSec))));
  ok(drift < 1e-9, `${lv}: every beat sits on its grid slot after 10 min (drift ${drift})`);
  ok(out.every((b, i) => i === 0 || b.slot > out[i - 1].slot), `${lv}: no beat twice, in order`);
  const gaps = new Set(out.slice(1).map((b, i) => Math.round((b.t - out[i].t) * 1000)));
  if (spec.pattern === 'steady') ok(gaps.size === 1 && [...gaps][0] === Math.round(spec.slotSec * 1000), `${lv}: steady gap ${[...gaps]} ms`);
  else ok(gaps.size === 2 && [...gaps].includes(Math.round(spec.slotSec * 1000)) && [...gaps].includes(Math.round(spec.slotSec * 2000)), `${lv}: pairs with a gap ${[...gaps]} ms`);
  const want = spec.pattern === 'pairs' ? Math.round(spec.bpm * 2 / 3) : spec.bpm;
  ok(Math.abs(perMinute - want) <= 1, `${lv}: ${perMinute} beeps in the first minute (want ${want})`);
}
{ // accent: the 1st, 4th, 7th... beat of the advanced beat; none elsewhere
  const spec = beatSpec('advanced');
  const { out } = run(spec, 10);
  ok(out.every((b, i) => b.accent === (i % 3 === 0)), 'advanced accents beats 0,3,6... only');
  ok(run(beatSpec('hard'), 10).out.every((b) => !b.accent), 'hard has no accent');
}
{ // a stalled clock: late slots are skipped, not fired in a burst
  const spec = beatSpec('normal');
  const p = planBeats(spec, 0, 0, 5.2, 5.3);
  ok(p.beats.length > 0 && p.beats.every((b) => b.t >= 5.2 - 0.03) && p.nextSlot > 0, 'a stalled audio clock skips missed beats');
}
{ // Fight Rounds' own PACE BEAT (cfg.paceBeat) works without Rush; Rush's beat only in a surge; both = one beat
  ok(beatOn({ paceBeat: true }, false) && beatOn({ paceBeat: true, rushMode: false }, false), 'PACE BEAT sounds all round with Rush off');
  ok(!beatOn({}, true) && !beatOn({ paceBeat: false, rushBeat: false, rushMode: true }, true) && !beatOn(null, false), 'nothing asked: no beat');
  ok(beatOn({ rushBeat: true, rushMode: true }, true) && !beatOn({ rushBeat: true, rushMode: true }, false) && !beatOn({ rushBeat: true, rushMode: false }, true), "Rush's beat: in a surge only, as before");
  ok(beatOn({ paceBeat: true, rushBeat: true, rushMode: true }, true) === true && beatOn({ paceBeat: true, rushBeat: true, rushMode: true }, false) === true,
    'both on: one boolean for the one usePaceBeat (one beat, on through surges and between them)');
  // Both on: the same scheduler run once, never doubled (one hook = one slot grid).
  const spec = beatSpec('hard');
  const one = run(spec, 10).out;
  ok(new Set(one.map((b) => b.slot)).size === one.length, 'both on: each slot sounds once');
  ok(beatSpec('Easy').bpm === 120 && beatSpec('Normal').bpm === 160 && beatSpec('Hard').bpm === 200 && beatSpec('Advanced').bpm === 240, 'the row\'s chip names map to 120 / 160 / 200 / 240 BPM');
}
{ // one PACE BEAT control for both modals: Rush Mode's and Fight Rounds' MORE OPTIONS share it and the sheet
  const fs = await import('node:fs');
  const rush = fs.readFileSync(new URL('../components/training-mode/shared/RushMode.jsx', import.meta.url), 'utf8');
  const fr = fs.readFileSync(new URL('../components/training-mode/FightRoundsSetup.jsx', import.meta.url), 'utf8');
  ok(/export function BeatToggle/.test(rush) && /<BeatToggle on=\{beatSel\} onChange=\{setBeatSel\} level=\{beatLevel\}\/>/.test(rush) && /<BeatSwitch on=\{beatOnNow\}/.test(fr) && /\$\{spec\.bpm\} BPM/.test(fr),
    'Rush Mode has its PACE BEAT toggle; MORE OPTIONS its compact PACE BEAT switch, saying the level and BPM');
  ok(/<GrowModal title="MORE OPTIONS" variant="split"/.test(fr) && /beat=\{beatRow\}/.test(fr), 'MORE OPTIONS opens as a split modal; the beat inside it only behind the owner gate');
  ok(/\$\{spec\.bpm\} per minute/.test(rush), 'the toggle says the level and the pace when on');
}
console.log(`\n${n} checks passed`);
