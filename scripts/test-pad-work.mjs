// Pad Work in Practice Mode: the app's half of the result contract (data/padworkResult.js), the files the frame needs
// under public/pad-work, and the two things that keep the app's service worker and the page apart.
// Run: npm run test:padwork
import process from 'node:process';
import fs from 'node:fs';
import * as P from '../components/training-mode/data/padworkResult.js';
import { xpFor } from '../components/training-mode/data/practiceRound.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { if (ok) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}${detail ? ': ' + detail : ''}`); } };
const root = (p) => new URL(`../${p}`, import.meta.url);
const read = (p) => fs.readFileSync(root(p), 'utf8');
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const ORIGIN = 'https://app.example', FRAME = {}, NOW = Date.parse('2026-12-18T12:00:00Z');
const good = (over = {}) => ({ origin: ORIGIN, source: FRAME, data: {
  v: 1, type: 'padwork_result', id: 'pw-12345678', mode: 'pad_work', difficulty: 'normal', input: 'camera', roundsPlanned: 1, roundsCompleted: 1,
  activeSeconds: 60, endedEarly: false, strikesCalled: 20, strikesLanded: 15, accuracy: 1, prototypeXp: 9999, endedAt: new Date(NOW - 1000).toISOString(), ...over } });
const opts = (over = {}) => ({ expectedOrigin: ORIGIN, expectedSource: FRAME, now: NOW, ...over });
const why = (event, o) => P.validateResult(event, opts(o)).reasons.join(',');

console.log('validation');
const ok = P.validateResult(good(), opts());
check('a clean result is accepted', ok.ok);
check('accuracy is worked out here, not taken from the page', ok.result.accuracy === 0.75);
check('the page\'s own XP number is dropped', !('prototypeXp' in ok.result) && !('xp' in ok.result));
check('another origin is refused', why({ ...good(), origin: 'https://evil.example' }) === 'origin');
check('another window is refused', why({ ...good(), source: {} }) === 'source');
check('another message type is refused', why(good({ type: 'something' })) === 'shape');
check('a repeated id is refused', why(good(), { seenIds: new Set(['pw-12345678']) }) === 'duplicate');
check('more landed than called is refused', why(good({ strikesLanded: 21 })).includes('landed>called'));
check('more seconds than a round holds is refused', why(good({ activeSeconds: 61 })).includes('activeSeconds'));
check('an impossible cue rate is refused', why(good({ activeSeconds: 2, strikesCalled: 30, strikesLanded: 0 })).includes('implausible-rate'));
check('an old result is refused', why(good({ endedAt: new Date(NOW - 11 * 60 * 1000).toISOString() })).includes('timestamp'));
check('a result from the future is refused', why(good({ endedAt: new Date(NOW + 60 * 1000).toISOString() })).includes('timestamp'));
check('an unknown mode is refused', why(good({ mode: 'free_xp' })).includes('mode'));
check('fractions are refused', why(good({ strikesLanded: 1.5 })).includes('strikesLanded'));

console.log('award');
const full = ok.result;
check('a full minute earns the drill XP of the tier', [0, 1, 2, 3].every((t) => P.computeAward(full, { tier: t, xpFor }).xp === xpFor(t)));
check('half a minute earns half', P.computeAward({ ...full, activeSeconds: 30 }, { tier: 0, xpFor }).xp === 15);
check('under 30 seconds earns nothing', P.computeAward({ ...full, activeSeconds: 29 }, { tier: 3, xpFor }).xp === 0 && P.computeAward({ ...full, activeSeconds: 29 }, { xpFor }).tooShort);
check('the fourth round of the day earns nothing', P.computeAward(full, { tier: 3, xpFor, awardsToday: P.DAILY_CAP }).xp === 0 && P.computeAward(full, { xpFor, awardsToday: P.DAILY_CAP }).capped);
check('camera and touch earn the same', P.computeAward({ ...full, input: 'touch' }, { tier: 1, xpFor }).xp === P.computeAward(full, { tier: 1, xpFor }).xp);
check('accuracy does not change XP', P.computeAward({ ...full, strikesLanded: 0, accuracy: 0 }, { tier: 1, xpFor }).xp === xpFor(1));

console.log('daily count');
store.clear();
check('starts at zero', P.awardsToday(NOW) === 0);
P.noteAward(NOW); P.noteAward(NOW);
check('counts the day\'s awards', P.awardsToday(NOW) === 2);
check('a new day starts again', P.awardsToday(NOW + 24 * 3600 * 1000) === 0);
store.set(P.AWARDS_KEY, '{broken');
check('a broken record reads as zero', P.awardsToday(NOW) === 0);

console.log('the page and the app');
check('boxing opens pad work', P.padWorkSrc('Boxing') === '/pad-work/index.html' && P.padWorkSrc('MMA') === '/pad-work/index.html');
check('kicking disciplines open kick checks', P.padWorkSrc('Kickboxing') === '/pad-work/kickboxing/index.html' && P.padWorkSrc('Muay Thai') === '/pad-work/kickboxing/index.html');
check('the frame addresses end in .html (a folder address would be stored as the app shell by an older worker)', ['Boxing', 'Kickboxing'].every((d) => ['male', 'female'].every((x) => P.padWorkSrc(d, x).split('?')[0].endsWith('.html'))));
check('a female profile gets the female trainer', P.padWorkSrc('Boxing', 'female') === '/pad-work/index.html?trainer=female' && P.padWorkSrc('Muay Thai', 'FEMALE') === '/pad-work/kickboxing/index.html?trainer=female');
check('every other profile gets the male trainer', [undefined, null, '', 'male', 'MALE', 'other', 'x'].every((x) => P.padWorkSrc('Boxing', x) === '/pad-work/index.html'));
for (const f of ['index.html', 'kickboxing/index.html', 'moves/anim/male-idle.png', 'moves/anim/female-idle.png', 'moves/ring/tm-ring-bg.webp',
  'vendor/mediapipe/0.10.22-rc.20250304/vision_bundle.mjs', 'models/pose_landmarker_full.task', 'models/pose_landmarker_lite.task']) {
  check(`public/pad-work/${f} is there`, fs.existsSync(root(`public/pad-work/${f}`)));
}
const page = read('public/pad-work/index.html');
check('the page asks for nothing at the site root', !/["'(]\/(moves|models|vendor|sw\.js)/.test(page));
check('the page registers no service worker of its own', !page.includes('serviceWorker'));
check('the page posts its result to its own origin only', page.includes('postMessage(') && page.includes('location.origin') && !/postMessage\([^)]*['"]\*['"]/.test(page));
check('the page loads no script from another site', !/<script[^>]+src=["']https?:/i.test(page) && /script-src 'self'/.test(page) && /connect-src 'self'/.test(page));
check('kickboxing needs knees and feet, boxing does not', page.includes("legsNeeded=()=>drill==='kickcheck'") && page.includes('Show your feet') && page.includes('Knees and feet are optional'));
check('the dev comparison page is not shipped', !fs.existsSync(root('public/pad-work/compare')) && !page.includes('/compare/'));
const sw = read('public/sw.js');
check('the app\'s service worker leaves /pad-work/ alone, before the navigation branch', sw.includes("url.pathname.startsWith('/pad-work/')") && sw.indexOf("startsWith('/pad-work/')") < sw.indexOf("req.mode === 'navigate'"));
const mode = read('components/training-mode/PracticeMode.jsx');
check('PAD WORK is held: off for everyone but the owner preview', /export const PAD_WORK = false;/.test(mode) && mode.includes('PAD_WORK || isOwnerPreview()'));
const screen = read('components/training-mode/PracticePadWork.jsx');
check('the frame may use the camera and keep the screen on, nothing else', /allow="camera; screen-wake-lock"/.test(screen) && !/allow="[^"]*(microphone|geolocation)/.test(screen));
check('the screen reads the trainer from the profile', /padWorkSrc\(discipline, loadProfile\(\)\?\.sex\)/.test(screen));
check('the screen answers the page with the award it worked out', /type: 'padwork_award'/.test(screen) && /xp: award\.xp/.test(screen) && /window\.location\.origin\)/.test(screen));
check('the screen is kept awake while Pad Work is open', /useWakeLock\(true\)/.test(screen));
{
  const page = fs.readFileSync(new URL('../public/pad-work/index.html', import.meta.url), 'utf8');
  check('the page shows the app\'s award on its result card', /TM-AWARD/.test(page) && /padwork_award/.test(page) && /id="awardNote"/.test(page));
  check('the page keeps the screen on by itself too', /TM-AWAKE/.test(page) && /wakeLock\.request\('screen'\)/.test(page));
  check('the app copy sets the trainer itself (no picker)', /data-tm="trainer"/.test(page) && !/Pick your trainer|Both trainers/.test(page));
}
check('the screen checks who sent a result', screen.includes('expectedSource: frame.contentWindow') && screen.includes('expectedOrigin: window.location.origin'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
