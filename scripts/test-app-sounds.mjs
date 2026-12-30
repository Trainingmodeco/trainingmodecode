// The button and pop-up sounds (components/training-mode/sound): every sound the rules can ask
// for has its file, no file is left over, and the app's labels still get the owner's picks.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { soundFor, pageKind, dialogKind, clean } from '../components/training-mode/sound/appSoundRules.js';

const FILES = JSON.parse(readFileSync(new URL('../components/training-mode/sound/appSoundFiles.json', import.meta.url), 'utf8'));
const DIR = new URL('../public/sounds/app/', import.meta.url);
const onDisk = readdirSync(DIR);
assert.deepEqual([...new Set(Object.values(FILES))].sort(), onDisk.sort(), 'public/sounds/app holds exactly the listed files');
const total = onDisk.reduce((n, f) => n + statSync(new URL(f, DIR)).size, 0);
assert.ok(total < 1.3e6, `the sounds stay under 1.3 MB (${total})`);

// Every pop-up has its three sounds, but for the silent ones the owner chose or that cannot happen.
const POPS = ['ghost-m', 'ghost-f', 'vs-m', 'vs-f', 'win', 'lose', 'drop-shoto', 'drop', 'comeback', 'invite', 'soon', 'levelup', 'complete', 'up-earned', 'up-saved', 'power-low', 'rusty', 'end-session', 'readiness', 'parq', 'q1', 'level', 'stage', 'more', 'customize', 'swap', 'code', 'guide', 'share', 'rush'];
const SILENT = ['rush.open', 'parq.close', 'q1.close'];
for (const p of POPS) for (const e of ['open', 'go', 'close']) assert.equal(!!FILES[`${p}.${e}`], !SILENT.includes(`${p}.${e}`), `${p}.${e}`);

// [label, expected sound, what else is known about the button]
const TAPS = [
  ['HOME', 'tick', { guide: 'nav-tabs' }], ['FIT MODE', 'box-hub', { card: true }], ['FIT MODE', 'tab-fit'], ['FIGHT MODE', 'tab-fight'],
  ['MUAY THAI', 'tab-sport'], ['PROGRAMS', 'tab-fitsub'], ['EASY YOUR LEVEL', 'tab-fitsub'], ['COACH ON', 'tab-coachon'], ['COACH OFF', 'tab-coachoff'],
  ['CALLS THE COMBOS', 'tab-coachoff'], ['PAUSE', 'tm-pause'], ['RESUME', 'tm-play'], ['RESTART ROUND', 'tm-rewind'], ['SKIP ROUND', 'tm-forward'],
  ['END SESSION', null], ['MORE OPTIONS NAMES · COMBO · 4.0S', null], ['BACK', 'box-back'], ['START', 'box-startmenu'], ['START TIMER', 'box-startgo'],
  ['START COMBOS · 23 MIN', 'box-startgo'], ['SKIP START WORKOUT', 'box-startgo'], ['INCREASE ROUNDS', 'tick'],
  ['ON', 'tick', { pressed: true }], ['OFF', 'tick', { pressed: true }], ['BUILD WORKOUT', 'box-startgo'], ['DRILL IT · 1:00', 'box-startgo'], ['NUMBERS', 'tick'], ['Q3 YES', 'tick'], ['SLEEP 4', 'tick'],
  ['CHEST', 'tick', { guide: 'wb-muscles', pressed: true }], ['MACHINE', 'tab-fitsub', { guide: 'cm-method-machine' }], ['ROUNDS', 'tab-fitsub', { guide: 'cm-method-rounds' }],
  ['CUSTOM', 'tab-fitsub', { guide: 'wb-tabs-custom' }], ['CUSTOM YOUR NUMBERS', 'tick', { role: 'radio' }], ['FIT · 12', 'tab-fitsub'], ['FIGHT · 8', 'tab-fitsub'],
  ['START RUN', 'box-startgo'], ['START MACHINE', 'box-startgo'], ['START ROUNDS', 'box-startgo'], ['QUICK START: 3 MILE OUTDOOR RUN', 'box-startgo'], ['ANYTHING', 'tick', { role: 'switch' }],
  ['GAS TANK BAG WORK', 'select', { guide: 'ccs-style', pressed: true }], ['TRAINING ARCADE', 'select'], ['QUICK MISSION', 'select'], ['QR CODE', 'select'],
];
for (const [t, want, more] of TAPS) assert.equal(soundFor({ t, text: t, ...more }, null), want, t);

// In a pop-up: yes, no, and an X with no words.
const IN = [
  ['end-session', 'END SESSION', 'go'], ['end-session', 'CANCEL', 'close'], ['level', 'START SESSION', 'go'], ['level', '', 'close'], ['levelup', 'CONTINUE', 'close'],
  ['complete', 'TRAIN AGAIN', 'go'], ['complete', 'BACK TO START', 'close'], ['win', 'REMATCH', 'go'], ['win', 'DONE', 'close'], ['more', 'DONE', 'go'], ['more', 'CLOSE', 'close'],
  ['vs-f', 'ACCEPT · FIGHT', 'go'], ['vs-f', 'BACK', 'close'], ['swap', 'ARCHER PUSH-UPS Ⓘ 3X12-15 · BODYWEIGHT', 'go'], ['rusty', 'LATER', 'close'], ['q1', 'GET FIT', 'go'],
];
for (const [p, t, e] of IN) { const s = soundFor({ t, text: t }, p); assert.equal(s, `${p}.${e}`); assert.ok(FILES[s], s); }
assert.equal(soundFor({ t: 'ACCEPT', text: 'ACCEPT' }, 'ghost'), null, 'the Ghost Challenge pop-up plays its own sounds');

assert.equal(pageKind(['BACK', 'CANCEL', 'END SESSION']), 'end-session');
assert.equal(pageKind(['END SESSION', 'PAUSE']), null, 'the timer itself is not the Quit Session card');
assert.equal(pageKind(['CLOSE', 'WIDE PUSH-UPS Ⓘ 3X10-12 · BODYWEIGHT']), 'swap');
assert.equal(dialogKind(clean('New concept drop: Shoto')), 'drop-shoto');
assert.equal(dialogKind(clean('New concept drop: Destroyer')), 'drop');
assert.equal(dialogKind(clean('1UP saved')), 'up-saved');
console.log(`app sounds: ${Object.keys(FILES).length} sounds in ${onDisk.length} files (${Math.round(total / 1024)} KB), ${TAPS.length + IN.length} labels ok`);
