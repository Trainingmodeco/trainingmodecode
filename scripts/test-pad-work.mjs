// Pad Work in Practice Mode: the app's half of the result contract (data/padworkResult.js), the files the frame needs
// under public/pad-work, and the two things that keep the app's service worker and the page apart.
// Run: npm run test:padwork
import process from 'node:process';
import fs from 'node:fs';
import * as P from '../components/training-mode/data/padworkResult.js';
import { xpFor } from '../components/training-mode/data/practiceRound.js';
import { DISCIPLINE_STRIKES } from '../components/training-mode/data/customCombos.js';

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
const base = (d, x) => P.padWorkSrc(d, x).split('?')[0];
check('one page for every discipline', ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'].every((d) => base(d) === '/pad-work/index.html'));
const q = (d, x) => new URLSearchParams(P.padWorkSrc(d, x).split('?')[1]);
check('the page is told the discipline', q('Boxing').get('discipline') === 'boxing' && q('Kickboxing').get('discipline') === 'kickboxing' && q('Muay Thai').get('discipline') === 'muay-thai' && q('MMA').get('discipline') === 'mma');
check('an unknown discipline gets the boxing round', [undefined, null, '', 'Karate'].every((d) => q(d).get('discipline') === 'boxing'));
check('the frame addresses end in .html (a folder address would be stored as the app shell by an older worker)', ['Boxing', 'Kickboxing'].every((d) => ['male', 'female'].every((x) => base(d, x).endsWith('.html'))));
check('a female profile gets the female trainer', P.padWorkSrc('Boxing', 'female') === '/pad-work/index.html?discipline=boxing&trainer=female&bottom=16' && P.padWorkSrc('Muay Thai', 'FEMALE') === '/pad-work/index.html?discipline=muay-thai&trainer=female&bottom=16');
check('every other profile gets the male trainer', [undefined, null, '', 'male', 'MALE', 'other', 'x'].every((x) => P.padWorkSrc('Boxing', x) === '/pad-work/index.html?discipline=boxing&bottom=16'));
check('the page is told the app keeps the tab bar room (?bottom=16)', ['Boxing', 'Kickboxing', 'MMA', 'Muay Thai'].every((d) => ['male', 'female'].every((x) => q(d, x).get('bottom') === '16')));
check('only boxing is kick-free', !P.hasKicks('Boxing') && ['Kickboxing', 'Muay Thai', 'MMA'].every((d) => P.hasKicks(d)));

console.log('the line under the title');
check('boxing talks about punches', /punch/i.test(P.padWorkHint('Boxing')) && !/kick/i.test(P.padWorkHint('Boxing')));
check('the kick disciplines talk about punches and kicks, not checks', ['Kickboxing', 'Muay Thai', 'MMA'].every((d) => /punch/i.test(P.padWorkHint(d)) && /kick/i.test(P.padWorkHint(d)) && !/check|camera/i.test(P.padWorkHint(d))));
check('Muay Thai and MMA also name knees and elbows', ['Muay Thai', 'MMA'].every((d) => /knee/i.test(P.padWorkHint(d)) && /elbow/i.test(P.padWorkHint(d))));
check('Kickboxing names knees but no elbows (its round has knees since 2026-12-19)', /knee/i.test(P.padWorkHint('Kickboxing')) && !/elbow/i.test(P.padWorkHint('Kickboxing')));
check('Move Lab\'s Kickboxing strikes have the knee as Muay Thai lists it, no elbow or flying knee', DISCIPLINE_STRIKES.kickboxing.includes('Knee') && DISCIPLINE_STRIKES['muay-thai'].includes('Knee') && !DISCIPLINE_STRIKES.kickboxing.some((s) => /elbow|flying/i.test(s)));
check('the lines stay short', ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'].every((d) => P.padWorkHint(d).length <= 64));

console.log('the page\'s hand-off (padwork_next)');
const next = (data, over = {}) => P.readNext({ origin: ORIGIN, source: FRAME, data, ...over }, { expectedOrigin: ORIGIN, expectedSource: FRAME });
check('combo opens Combo Coach', next({ v: 1, type: 'padwork_next', to: 'combo' }) === 'combo');
check('back returns to Practice', next({ v: 1, type: 'padwork_next', to: 'back' }) === 'back');
check('the reserved shadowbox and unknown places are ignored', [ 'shadowbox', 'home', '', 1, null, undefined ].every((to) => next({ v: 1, type: 'padwork_next', to }) === null));
check('another origin is ignored', next({ v: 1, type: 'padwork_next', to: 'combo' }, { origin: 'https://evil.example' }) === null);
check('another window is ignored', next({ v: 1, type: 'padwork_next', to: 'combo' }, { source: {} }) === null);
check('another version or type is ignored', next({ v: 2, type: 'padwork_next', to: 'combo' }) === null && next({ v: 1, type: 'padwork_result', to: 'combo' }) === null && next('combo') === null && next(null) === null);
check('no expected window means nothing is accepted', P.readNext({ origin: ORIGIN, source: undefined, data: { v: 1, type: 'padwork_next', to: 'back' } }, { expectedOrigin: ORIGIN }) === null);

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
check('the page runs one round per discipline (tools/discipline.py), no drill tabs in the app', /TM-DISC/.test(page) && /muay-thai/.test(page) && /\.tmField:has\(\[aria-label="Drill"\]\)\{display:none!important\}/.test(page));
check('the page reports mode pad_work and the discipline for its round', /mode:window\.TMDisc&&TMDisc\.round\(\)\?'pad_work'/.test(page) && /discipline:window\.TMDisc&&TMDisc\.round\(\)\?TMDisc\.label/.test(page));
check('the dev comparison page is not shipped', !fs.existsSync(root('public/pad-work/compare')) && !page.includes('/compare/'));
const sw = read('public/sw.js');
check('the app\'s service worker leaves /pad-work/ alone, before the navigation branch', sw.includes("url.pathname.startsWith('/pad-work/')") && sw.indexOf("startsWith('/pad-work/')") < sw.indexOf("req.mode === 'navigate'"));
const mode = read('components/training-mode/PracticeMode.jsx');
check('PAD WORK is held: off for everyone but the owner preview', /export const PAD_WORK = false;/.test(mode) && mode.includes('PAD_WORK || isOwnerPreview()'));
const screen = read('components/training-mode/PracticePadWork.jsx');
check('the frame may use the camera and keep the screen on, nothing else', /allow="camera; screen-wake-lock"/.test(screen) && !/allow="[^"]*(microphone|geolocation)/.test(screen));
check('the screen reads the trainer from the profile, once', /const \[sex\] = useState\(\(\) => loadProfile\(\)\?\.sex\)/.test(screen) && /padWorkSrc\(discipline, sex, \{ combo: !!onComboCoach \}\)/.test(screen));
check('the discipline tabs are Practice Mode\'s own, on the profile\'s pick', /import DisciplineTabs from '\.\/shared\/DisciplineTabs'/.test(screen)
  && /<DisciplineTabs value=\{discipline\} onChange=\{pick\}/.test(screen) && /onDiscipline=\{pickDiscipline\}/.test(mode) && /<DisciplineTabs value=\{discipline\} onChange=\{pickDiscipline\}[ />]/.test(mode));
check('a tab is ignored mid-round, and the tabs are locked while the page is in a round', /if \(running \|\| d === discipline \|\| !onDiscipline\) return;/.test(screen)
  && /data-testid="pad-work-tabs" aria-disabled=\{running \? 'true' : undefined\}/.test(screen) && /running \? \{ opacity: 0\.45, pointerEvents: 'none' \}/.test(screen));
check('a tab starts the screen over on a new frame (no history entry, the round state reset, the phase watch re-attached)', /key=\{src\}/.test(screen)
  && /setLast\(null\);\s*setPhase\('setup'\);\s*setConfirmEnd\(false\);\s*onDiscipline\(d\);/.test(screen) && /\}, \[src\]\);/.test(screen));
check('the tabs are 30 px (28 on a short screen)', /style=\{\{ height: 30 \}\}/.test(screen) && /max-height: 699px\)\{'/.test(screen) && /\[data-testid="pad-work-tabs"\] \[role="tablist"\]\{height:28px!important\}/.test(screen));
check('the screen answers the page with the award it worked out', /type: 'padwork_award'/.test(screen) && /xp: award\.xp/.test(screen) && /window\.location\.origin\)/.test(screen));
check('the screen is kept awake while Pad Work is open', /useWakeLock\(true\)/.test(screen));
{
  const page = fs.readFileSync(new URL('../public/pad-work/index.html', import.meta.url), 'utf8');
  check('the page shows the app\'s award on its result card', /TM-AWARD/.test(page) && /padwork_award/.test(page) && /id="awardNote"/.test(page));
  check('the page keeps the screen on by itself too', /TM-AWAKE/.test(page) && /wakeLock\.request\('screen'\)/.test(page));
  check('the app copy sets the trainer itself (no picker)', /data-tm="trainer"/.test(page) && !/Pick your trainer|Both trainers/.test(page));
}
check('the screen checks who sent a hand-off and acts on it', /readNext\(event, \{ expectedOrigin: window\.location\.origin, expectedSource: frame\.contentWindow \}\)/.test(screen)
  && /to === 'combo'[^\n]*onComboCoach\(\)/.test(screen) && /to === 'back'[^\n]*onBack/.test(screen));
check('the frame ends above the tab bar (the Ladder\'s bottom lane)', screen.includes("calc(max(108px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))") && /paddingBottom: BOTTOM_LANE/.test(screen));
check('the sub-line comes from padWorkHint (the discipline\'s wording)', /padWorkHint\(discipline\)/.test(screen));
check('the result line says landed for every discipline', !/isKickPage|checked/.test(screen) && /of \$\{last\.strikesCalled\} landed/.test(screen));
check('Back mid-round asks first: the back arrow and the phone Back (useBackGuard while the page is in a round)',
  /useBackGuard\([^\n]*running\)/.test(screen) && /const running = phase === 'round'/.test(screen) && /onClick=\{leave\}/.test(screen) && /END THIS ROUND\?/.test(screen));
check('ending from the prompt presses the page\'s own STOP (logged as an early end, as today)', /getElementById\('stop'\)/.test(screen) && /stop\.click\(\)/.test(screen));
check('the page has that STOP, which ends a running round early', /\$\('stop'\)\.onclick=\(\)=>state==='round'&&!warming\?finish\(true\)/.test(page) && /data-phase/.test(page));
check('the page copy is in embed mode and sends padwork_next to its own origin', /data-embed="app"/.test(page) && /postMessage\(\{v:1,type:'padwork_next',to\},location\.origin\)/.test(page));
{
  const round = read('components/training-mode/PracticeRound.jsx');
  const shadow = read('components/training-mode/PracticeShadowboxing.jsx');
  check('the hand-offs are gated like PAD WORK (owner preview or the flag)',
    /onShadowbox=\{padWork && shadowClips\.length > 0 \?/.test(mode) && /onPadWork=\{padWork \?/.test(mode) && /const \[padWork\] = useState\(\(\) => PAD_WORK \|\| isOwnerPreview\(\)\)/.test(mode));
  check('the drill end shows SHADOWBOX only when it is handed one (in one row with COMBO COACH and BACK)', /\{onShadowbox \? \(/.test(round) && /data-testid="drill-ways"/.test(round) && /data-testid="drill-shadowbox"/.test(round));
  check('Shadowbox shows PAD WORK only when it is handed one', /\{onPadWork && \(/.test(shadow) && /data-testid="shadow-pad-work"/.test(shadow));
}
console.log('the tabbed Practice Mode (owner preview) and the Combo Coach timer on hold');
{
  const round = read('components/training-mode/PracticeRound.jsx');
  const shadow = read('components/training-mode/PracticeShadowboxing.jsx');
  const page = read('public/pad-work/index.html');
  check('combo=0 only when Combo Coach is held, and the default address is unchanged', P.padWorkSrc('Boxing', 'male', { combo: false }) === '/pad-work/index.html?discipline=boxing&bottom=16&combo=0'
    && P.padWorkSrc('Boxing', 'male', { combo: true }) === P.padWorkSrc('Boxing', 'male') && !P.padWorkSrc('MMA').includes('combo'));
  check('the page hides TAKE IT TO COMBO COACH on combo=0 (BACK TO PRACTICE stays)', page.includes("back.hidden=!f;combo.hidden=!f||/[?&]combo=0(&|$)/.test(location.search);"));
  check('the hold is one named flag, off, and only the tabbed layout reads it', /export const COMBO_TIMER_PRACTICE = false;/.test(mode) && /const combo = !padWork \|\| COMBO_TIMER_PRACTICE;/.test(mode));
  check('the PRACTICE | PAD WORK binder tabs show only where Pad Work shows; everyone else keeps LEARN | SHADOWBOX', /\{padWork \? sectionTabs : shadowClips\.length > 0 && \(/.test(mode)
    && /<FolderTabs label="Practice section"/.test(mode) && /testid: 'pad-work-entry'/.test(mode) && /testid: 'practice-entry'/.test(mode));
  check('PAD WORK opens the page at its menu inside Practice Mode, with the same tabs on top', /if \(padWork && tab === 'pad'\)/.test(mode) && /title="PRACTICE MODE" tabs=\{sectionTabs\}/.test(mode)
    && /onBack=\{\(\) => setTab\('practice'\)\} onLeave=\{onBack\}/.test(mode) && /\{tabs && <div data-testid="pad-work-section"/.test(screen));
  check('the section tabs sit inside the locked tab block, so a round cannot be left by a tab', screen.indexOf('data-testid="pad-work-tabs"') < screen.indexOf('data-testid="pad-work-section"'));
  check('every Combo Coach way out in Practice goes through the hold', /onComboCoach=\{toCombo\}/.test(mode) && /onComboCoach=\{combo \?/.test(mode) && /onComboCoach=\{toCombo \?/.test(mode)
    && /\{combo \? \(\s*<button[^\n]*data-testid="pm-combo-coach"/.test(mode) && /combo \? 'TAKE IT TO COMBO COACH' : 'TAKE IT TO PAD WORK'/.test(mode));
  check('the drill end and Shadowbox show Combo Coach only when handed it', (round.match(/\{onComboCoach && /g) || []).length === 2 && /\{onCombo && <button/.test(shadow)
    && /onCombo=\{onComboCoach \?/.test(shadow));
}
check('the screen checks who sent a result', screen.includes('expectedSource: frame.contentWindow') && screen.includes('expectedOrigin: window.location.origin'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
