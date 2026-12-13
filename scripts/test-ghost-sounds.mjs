// The ghost challenge's sounds (switch `ghostSounds`, data/ghostSounds.js and
// data/ghostSoundPlayer.js): the approved table and its files, the parts
// chosen for each ghost sex, the coach kept clear (the set ducks under a coach line), sound off and the
// switch off silent, and the player on a fake Web Audio (one set at a time,
// the master chain, the clock schedule, no context before a first tap).
// Run with `npm run test:ghost-sounds`.
import fs from 'node:fs';

const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
globalThis.localStorage = ls;

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const root = new URL('../', import.meta.url);
const src = (p) => fs.readFileSync(new URL(`components/training-mode/${p}`, root), 'utf8');

const S = await import('../components/training-mode/data/ghostSounds.js');
const T = S.GHOST_SOUND_TABLE;
const AUDIO_DIR = new URL('public/audio/ghost/', root);

console.log('the table and the files');
check('four events: appear, accept, decline, defeat', JSON.stringify(Object.keys(T.events)) === JSON.stringify(S.GHOST_EVENTS));
const used = new Set();
for (const ev of Object.values(T.events)) for (const p of ev.parts) used.add(p.file);
for (const f of used) check(`${f} is in public/audio/ghost`, fs.existsSync(new URL(f, AUDIO_DIR)));
const shipped = fs.readdirSync(AUDIO_DIR);
check('every file in public/audio/ghost is used by an event (nothing extra shipped)', shipped.every((f) => used.has(f)), shipped.filter((f) => !used.has(f)).join(', '));
check('no curse countdown or "curse runs out" files', !shipped.some((f) => /(^|-)(curse|countdown|seven|six|five|four|three|two|one)(-|\d|$)/i.test(f.replace(/\.mp3$/, ''))));
for (const ev of Object.values(T.events)) for (const p of ev.parts) {
  if (!(p.vol >= 0 && p.vol <= 1) || !(p.delayMs >= 0) || (p.ghost && !['f', 'm'].includes(p.ghost))) check(`part ${p.file} is well formed`, false);
}
check('every part has vol 0..1, delayMs >= 0, ghost f|m or none', true);
check('master chain: 0.9 bus, compressor -3 / knee 0 / ratio 20', S.GHOST_MASTER.busGain === 0.9 && S.GHOST_MASTER.threshold === -3 && S.GHOST_MASTER.knee === 0 && S.GHOST_MASTER.ratio === 20
  && /GainNode\(0\.9\)/.test(T.masterChain) && /threshold -3, knee 0, ratio 20/.test(T.masterChain));

console.log('parts chosen');
const on = { enabled: true, level: 1 };
const files = (plan) => (plan ? plan.parts.map((p) => p.file).sort() : []);
const same = (a, b) => JSON.stringify(a) === JSON.stringify([...b].sort());
check('appear, female ghost: violin, drone, her line', same(files(S.planGhostSound('appear', { ...on, sex: 'female' })), ['hf-violin-music-2.mp3', 'hf-drone-sfx-2.mp3', 'line-f-vera-challenge.mp3']));
check('appear, male ghost: violin, drone, his line', same(files(S.planGhostSound('appear', { ...on, sex: 'male' })), ['hf-violin-music-2.mp3', 'hf-drone-sfx-2.mp3', 'line-m-barrett-defeat.mp3']));
check('accept, female', same(files(S.planGhostSound('accept', { ...on, sex: 'f' })), ['hf-ckl-pick-accept-f.mp3', 'hf-damage-sfx-1-octup1.mp3']));
check('accept, male', same(files(S.planGhostSound('accept', { ...on, sex: 'm' })), ['hf-ckl-accept-m2.mp3', 'hf-damage-sfx-1-octup1.mp3']));
check('decline is the slash and the cackle only (female)', same(files(S.planGhostSound('decline', { ...on, sex: 'female' })), ['hf-damage-sfx-1.mp3', 'hf-ckl-pick-decline-f.mp3']));
check('decline is the slash and the cackle only (male)', same(files(S.planGhostSound('decline', { ...on, sex: 'male' })), ['hf-damage-sfx-1.mp3', 'hf-ckl-quick-m2.mp3']));
check('defeat, female / male', same(files(S.planGhostSound('defeat', { ...on, sex: 'female' })), ['hf-ko-f1.mp3']) && same(files(S.planGhostSound('defeat', { ...on, sex: 'male' })), ['hf-ko-m1.mp3']));
for (const e of S.GHOST_EVENTS) for (const sex of ['female', 'male']) {
  const k = sex[0];
  const plan = S.planGhostSound(e, { ...on, sex });
  const wrong = plan.parts.filter((p) => { const row = T.events[e].parts.find((r) => r.file === p.file); return row.ghost && row.ghost !== k; });
  if (wrong.length) check(`${e} ${sex}: only matching-sex parts`, false, wrong.map((p) => p.file).join(','));
  const row = (f) => T.events[e].parts.find((r) => r.file === f);
  if (plan.parts.some((p) => p.vol !== Number(row(p.file).vol) || p.delayMs !== row(p.file).delayMs || p.url !== `/audio/ghost/${p.file}`)) check(`${e} ${sex}: vol, delay and url as in the table`, false);
}
check('every event, both sexes: only matching-sex parts, vol and delay as the table', true);
check('unknown sex plays the male parts (the art default)', same(files(S.planGhostSound('defeat', { ...on, sex: undefined })), ['hf-ko-m1.mp3']));
check('parts come in start order', S.planGhostSound('appear', { ...on, sex: 'f' }).parts.map((p) => p.delayMs).join() === '190,310,740');
check('unknown event plays nothing', S.planGhostSound('curse', { ...on, sex: 'f' }) === null);
check('prefetch list for a female ghost has no male voice', S.ghostSoundUrls('female').every((u) => !/-m\d?\.mp3$|line-m-/.test(u)) && S.ghostSoundUrls('female').length === 8);

console.log('sound off, switch off, the coach');
check('switch off: nothing', S.GHOST_EVENTS.every((e) => S.planGhostSound(e, { sex: 'f', enabled: false, level: 1 }) === null));
check('switch not given: nothing', S.planGhostSound('appear', { sex: 'f' }) === null);
check('master volume 0: nothing', S.GHOST_EVENTS.every((e) => S.planGhostSound(e, { ...on, sex: 'f', level: S.effectsLevel({ masterVolume: 0, sfxVolume: 1 }) }) === null));
check('effects level 0: nothing', S.GHOST_EVENTS.every((e) => S.planGhostSound(e, { ...on, sex: 'm', level: S.effectsLevel({ masterVolume: 1, sfxVolume: 0 }) }) === null));
check('no saved settings: full level, bus 0.9 exactly', S.effectsLevel(undefined) === 1 && S.planGhostSound('appear', { ...on, sex: 'f', level: S.effectsLevel({}) }).busGain === 0.9);
check('a lower level scales the shared bus only', Math.abs(S.planGhostSound('appear', { ...on, sex: 'f', level: 0.5 }).busGain - 0.45) < 1e-9 && S.planGhostSound('appear', { ...on, sex: 'f', level: 0.5 }).parts.some((p) => p.vol === 0.81));
check('coach speaking: every part still plays', same(files(S.planGhostSound('appear', { ...on, sex: 'f', coachSpeaking: true })), files(S.planGhostSound('appear', { ...on, sex: 'f' }))));
check('coach speaking: quietly in the background', (() => { const a = S.planGhostSound('appear', { ...on, sex: 'f' }), b = S.planGhostSound('appear', { ...on, sex: 'f', coachSpeaking: true }); return b.ducked === true && a.ducked === false && Math.abs(b.busGain - a.busGain * S.GHOST_DUCK) < 1e-9 && S.GHOST_DUCK > 0 && S.GHOST_DUCK <= 0.3; })());
check('coach speaking at defeat: the screech plays, quietly', (() => { const p = S.planGhostSound('defeat', { ...on, sex: 'f', coachSpeaking: true }); return p && p.parts.length === 1 && p.ducked; })());
check('voice fader at zero still drops the voiced parts', same(files(S.planGhostSound('appear', { ...on, sex: 'f', voiceMuted: true })), ['hf-violin-music-2.mp3', 'hf-drone-sfx-2.mp3']));
check('voice fader at zero: no ghost voice, effects stay', same(files(S.planGhostSound('decline', { ...on, sex: 'm', voiceMuted: true })), ['hf-damage-sfx-1.mp3']));
check('ghostSexFromProfile: avatar first, then sex, else male', S.ghostSexFromProfile({ avatarPreference: 'female', sex: 'male' }) === 'female' && S.ghostSexFromProfile({ sex: 'Female' }) === 'female' && S.ghostSexFromProfile(null) === 'male');

console.log('the switch');
const C = await import('../components/training-mode/data/concepts/index.js');
const R = await import('../components/training-mode/data/retentionFlags.js');
C.setOwnerPreview(false);
check('ghostSounds is off for everyone (held until AUG-OCT 2027)', R.retentionOn('ghostSounds') === false);
ls.setItem('tm_classic_ui', '1');
check('ghostSounds is off with the classic screens (tm_classic_ui=1, no preview)', R.retentionOn('ghostSounds') === false);
ls.removeItem('tm_classic_ui');
C.setOwnerPreview(true);
check('ghostSounds is on in the owner preview', R.retentionOn('ghostSounds') === true);

console.log('the player on a fake Web Audio');
const log = { ctx: 0, sources: [], gains: [], comps: [], fetches: [] };
class Param { constructor(v) { this.value = v; this.ramps = []; } setValueAtTime(v) { this.value = v; } cancelScheduledValues() {} linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); } }
class Node { constructor(ctx) { this.context = ctx; this.out = []; } connect(n) { this.out.push(n); return n; } disconnect() { this.out = []; } }
class FakeCtx {
  constructor() { log.ctx++; this.state = 'running'; this.currentTime = 10; this.destination = { name: 'dest' }; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  addEventListener() {}
  createGain() { const g = new Node(this); g.gain = new Param(1); log.gains.push(g); return g; }
  createDynamicsCompressor() { const c = new Node(this); c.threshold = new Param(-24); c.knee = new Param(30); c.ratio = new Param(12); c.attack = new Param(0.003); c.release = new Param(0.25); log.comps.push(c); return c; }
  createBufferSource() { const s = new Node(this); s.startAt = null; s.stopAt = null; s.start = (t) => { s.startAt = t; }; s.stop = (t) => { s.stopAt = t ?? 0; }; log.sources.push(s); return s; }
  decodeAudioData(buf) { return Promise.resolve({ duration: 1, from: buf }); }
}
let tapped = true;
globalThis.window = { AudioContext: FakeCtx, addEventListener() {}, removeEventListener() {}, localStorage: ls, location: { search: '', hostname: 'example.test' } };
globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
Object.defineProperty(globalThis, 'navigator', { value: { get userActivation() { return { hasBeenActive: tapped }; } }, configurable: true });
globalThis.fetch = (url) => { log.fetches.push(url); return Promise.resolve({ ok: true, headers: { get: () => 'audio/mpeg' }, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }); };
const settle = () => new Promise((r) => setTimeout(r, 20));
const P = await import('../components/training-mode/data/ghostSoundPlayer.js');
const A = await import('../components/training-mode/data/audioEngine.js');

C.setOwnerPreview(false);
ls.setItem('tm_classic_ui', '1');
P.playGhostSound('appear', 'female');
P.prefetchGhostSounds('female');
await settle();
check('switch off: no context, no fetch, no sound', log.ctx === 0 && log.fetches.length === 0 && log.sources.length === 0);
ls.removeItem('tm_classic_ui');
C.setOwnerPreview(true);
tapped = false;
P.playGhostSound('appear', 'female');
await settle();
check('before the first tap: skipped, no context made', log.ctx === 0 && log.sources.length === 0);
tapped = true;
A.saveAudioSettings({ sfxVolume: 0 });
P.playGhostSound('appear', 'female');
P.prefetchGhostSounds('female');
await settle();
check('sound effects at zero: nothing plays, nothing fetched', log.sources.length === 0 && log.fetches.length === 0);
A.saveAudioSettings({ sfxVolume: 1, masterVolume: 1 });
P.prefetchGhostSounds('male', ['appear']);
await settle();
check('prefetch fetches only that sex and event, with no context', log.ctx === 0 && log.fetches.length === 3 && log.fetches.includes('/audio/ghost/line-m-barrett-defeat.mp3'));
P.playGhostSound('appear', 'female');
await settle();
const ap = log.sources.slice();
check('appear plays three sources', ap.length === 3, String(ap.length));
const comp = log.comps.at(-1);
check('master chain: compressor -3 / 0 / 20, default attack and release, to destination', comp && comp.threshold.value === -3 && comp.knee.value === 0 && comp.ratio.value === 20 && comp.attack.value === 0.003 && comp.release.value === 0.25 && comp.out[0]?.name === 'dest');
const bus = log.gains.find((g) => g.out[0] === comp);
check('one shared bus gain 0.9 into the compressor', bus && bus.gain.value === 0.9);
check('each part: its own gain (vol) into the shared bus', ap.every((s) => s.out[0]?.out[0] === bus) && ap.map((s) => s.out[0].gain.value).sort().join() === '0.19,0.45,0.81');
const starts = ap.map((s) => s.startAt).sort((a, b) => a - b);
check('scheduled on the context clock, gaps as the delays (190, 310, 740 ms)', Math.abs((starts[1] - starts[0]) - 0.12) < 1e-6 && Math.abs((starts[2] - starts[0]) - 0.55) < 1e-6 && starts[0] >= 10);
P.playGhostSound('accept', 'female');
await settle();
check('a new event stops the previous set', ap.every((s) => s.stopAt !== null));
check('accept plays two sources on the same chain', log.sources.length === 5 && log.comps.length === 1);

console.log('the hooks');
const gc = src('GhostChallenge.jsx');
check('pop-up: appear on open, not inline (guides) or the haunt view', /const sounds = !inline && !haunt;/.test(gc) && /playGhostSound\('appear', gender\)/.test(gc));
check('pop-up: accept on the fight button, decline on DECLINE / NOT NOW / close', /answer\(fightIt\) : fightIt/.test(gc) && /answer\(declineIt\)/.test(gc) && /onClick=\{haunt \? onClose : declineIt\}/.test(gc) && /className="gc-txt" onClick=\{declineIt\}/.test(gc));
check('result screen: defeat on a win', /won = b\?\.result\?\.outcome === 'victory'/.test(src('shared/GhostResultScreen.jsx')) && /playGhostSound\('defeat'/.test(src('shared/GhostResultScreen.jsx')));
check('cardio summary: defeat on a ghost run won', /runResult\?\.ghost\?\.outcome === 'victory'\) playGhostSound\('defeat'/.test(src('CardioSummary.jsx')));
check('service worker keeps /audio/ghost/ in the kept cache', /\/audio\/ghost\//.test(fs.readFileSync(new URL('public/sw.js', root), 'utf8')));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
