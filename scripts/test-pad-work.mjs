// Pad Work in Practice Mode: the app's half of the result contract (data/padworkResult.js), the files the frame needs
// under public/pad-work, and the two things that keep the app's service worker and the page apart.
// Run: npm run test:padwork
import crypto from 'node:crypto';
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
check('one page for every discipline', ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'].every((d) => base(d) === '/pad-work/padwork/index.html'));
const q = (d, x) => new URLSearchParams(P.padWorkSrc(d, x).split('?')[1]);
check('the page is told the discipline', q('Boxing').get('discipline') === 'boxing' && q('Kickboxing').get('discipline') === 'kickboxing' && q('Muay Thai').get('discipline') === 'muay-thai' && q('MMA').get('discipline') === 'mma');
check('an unknown discipline gets the boxing round', [undefined, null, '', 'Karate'].every((d) => q(d).get('discipline') === 'boxing'));
check('the frame addresses end in .html (a folder address would be stored as the app shell by an older worker)', ['Boxing', 'Kickboxing'].every((d) => ['male', 'female'].every((x) => base(d, x).endsWith('.html'))));
check('a female profile gets the female trainer', P.padWorkSrc('Boxing', 'female') === '/pad-work/padwork/index.html?discipline=boxing&trainer=female&bottom=16' && P.padWorkSrc('Muay Thai', 'FEMALE') === '/pad-work/padwork/index.html?discipline=muay-thai&trainer=female&bottom=16');
check('every other profile gets the male trainer', [undefined, null, '', 'male', 'MALE', 'other', 'x'].every((x) => P.padWorkSrc('Boxing', x) === '/pad-work/padwork/index.html?discipline=boxing&bottom=16'));
check('the page is told the app keeps the tab bar room (?bottom=16)', ['Boxing', 'Kickboxing', 'MMA', 'Muay Thai'].every((d) => ['male', 'female'].every((x) => q(d, x).get('bottom') === '16')));
check('only boxing is kick-free', !P.hasKicks('Boxing') && ['Kickboxing', 'Muay Thai', 'MMA'].every((d) => P.hasKicks(d)));

console.log('the line under the title');
check('boxing talks about punches', /punch/i.test(P.padWorkHint('Boxing')) && !/kick/i.test(P.padWorkHint('Boxing')));
check('the kick disciplines talk about punches and kicks, not checks', ['Kickboxing', 'Muay Thai', 'MMA'].every((d) => /punch/i.test(P.padWorkHint(d)) && /kick/i.test(P.padWorkHint(d)) && !/check/i.test(P.padWorkHint(d))));
check('every discipline offers the camera round (2026-12-21)', ['Boxing', 'Kickboxing', 'Muay Thai', 'MMA'].every((d) => /camera/i.test(P.padWorkHint(d))));
check('a camera result from a kick discipline passes the check', ['Kickboxing', 'Muay Thai', 'MMA'].every((discipline) => P.validateResult(good({ id: 'pw-kick-camera-1', input: 'camera', discipline, cameraVerified: true }), opts()).ok));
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

for (const f of ['padwork/index.html', 'night/index.html', 'night/host.mjs', 'camera.mjs', 'motion.mjs', 'sw.js', 'PACKAGE.json', 'moves/ring/tm-ring-bg.webp',
  'vendor/mediapipe/0.10.22-rc.20250304/vision_bundle.mjs', 'models/pose_landmarker_full.task', 'models/pose_landmarker_lite.task']) {
  check(`public/pad-work/${f} is there`, fs.existsSync(root(`public/pad-work/${f}`)));
}
const page = read('public/pad-work/padwork/index.html');
check('the page asks for nothing at the site root', !/["'(]\/(moves|models|vendor|sw\.js)/.test(page));
{
  // Since the Motion Arcade (V17) the games save themselves for offline play with a worker of their own. It must stay
  // inside /pad-work/ and never touch the app's worker at the root.
  const off = read('public/pad-work/offline.mjs'), gsw = read('public/pad-work/sw.js');
  check('the games\' offline worker is registered for /pad-work/ only', off.includes("register(base+'/sw.js',{scope:base+'/',updateViaCache:'none'})") && !/scope:'\/'/.test(off)
    && off.includes("getRegistration(base+'/')"));
  check('that worker answers only its own two pages and its own files', gsw.includes("new Set(['/pad-work/padwork/','/pad-work/night/'])") && gsw.includes('/^\\/pad-work\\/(?:vendor')
    && gsw.includes("u.origin!==self.location.origin||r.method!=='GET'"));
}
check('the page posts its result to its own origin only', page.includes('postMessage(') && page.includes('location.origin') && !/postMessage\([^)]*['"]\*['"]/.test(page));
check('the page loads no script from another site', !/<script[^>]+src=["']https?:/i.test(page) && /script-src 'self'/.test(page) && /connect-src 'self'/.test(page));
check('the kick disciplines need both knees in view (feet help, V17), boxing does not', page.includes("legsNeeded=()=>drill==='kickcheck'||!!(window.TMDisc&&TMDisc.round()&&TMDisc.kicks)")
  && page.includes('Show both knees') && page.includes('Feet help identify kicks') && page.includes('Knees and feet are optional'));
check('the page runs one round per discipline (tools/discipline.py), no drill tabs in the app', /TM-DISC/.test(page) && /muay-thai/.test(page) && /\.tmField:has\(\[aria-label="Drill"\]\)\{display:none!important\}/.test(page));
check('the page reports mode pad_work and the discipline for its round', /mode:window\.TMDisc&&TMDisc\.round\(\)\?'pad_work'/.test(page) && /discipline:window\.TMDisc&&TMDisc\.round\(\)\?TMDisc\.label/.test(page));
check('the dev comparison page is not shipped', !fs.existsSync(root('public/pad-work/compare')) && !page.includes('/compare/'));
const sw = read('public/sw.js');
check('the app\'s service worker leaves /pad-work/ alone, before the navigation branch', sw.includes("url.pathname.startsWith('/pad-work/')") && sw.indexOf("startsWith('/pad-work/')") < sw.indexOf("req.mode === 'navigate'"));
const mode = read('components/training-mode/PracticeMode.jsx');
check('PAD WORK is held: off for everyone but the owner preview', /export const PAD_WORK = false;/.test(mode) && mode.includes('PAD_WORK || isOwnerPreview()'));
const screen = read('components/training-mode/PracticePadWork.jsx');
check('the frame may use the camera and keep the screen on, nothing else', /allow="camera; screen-wake-lock"/.test(screen) && !/allow="[^"]*(microphone|geolocation)/.test(screen));
check('the screen reads the trainer from the profile, once', /const \[sex\] = useState\(\(\) => loadProfile\(\)\?\.sex\)/.test(screen) && /padWorkSrc\(discipline, sex, \{ combo: !!onComboCoach, level, voice \}\)/.test(screen));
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
  const page = fs.readFileSync(new URL('../public/pad-work/padwork/index.html', import.meta.url), 'utf8');
  check('the page shows the app\'s award on its result card', /TM-AWARD/.test(page) && /padwork_award/.test(page) && /id="awardNote"/.test(page));
  check('the page keeps the screen on by itself too', /TM-AWAKE/.test(page) && /wakeLock\.request\('screen'\)/.test(page));
  check('in the app the trainer comes from the profile and the picker is hidden', /data-tm="embed-head"/.test(page) && page.includes("d.setAttribute('data-profile-avatar',t==='female'?'female':'male')")
    && page.includes('html[data-profile-avatar] .tmField:has(#trainerSelect),html[data-embed] .tmField:has(#trainerSelect){display:none}'));
}
check('the screen checks who sent a hand-off and acts on it', /readNext\(event, \{ expectedOrigin: window\.location\.origin, expectedSource: frame\.contentWindow \}\)/.test(screen)
  && /to === 'combo'[^\n]*onComboCoach\(\)/.test(screen) && /to === 'back'[^\n]*onBack/.test(screen));
check('the frame ends above the tab bar (the Ladder\'s bottom lane)', screen.includes("calc(max(108px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))") && /paddingBottom: BOTTOM_LANE/.test(screen));
check('the sub-line comes from padWorkHint (the discipline\'s wording)', /padWorkHint\(discipline\)/.test(screen));
check('the result line says landed for every discipline', !/isKickPage|checked/.test(screen) && /of \$\{last\.strikesCalled\} landed/.test(screen));
check('Back mid-round asks first: the back arrow and the phone Back (useBackGuard while the page is in a round)',
  /useBackGuard\([^\n]*running\)/.test(screen) && /const running = phase === 'round'/.test(screen) && /onClick=\{leave\}/.test(screen) && /END THIS ROUND\?/.test(screen));
check('ending from the prompt presses the page\'s own STOP (logged as an early end, as today)', /getElementById\('stop'\)/.test(screen) && /stop\.click\(\)/.test(screen));
check('the page has that STOP, which ends a running round early', page.includes("$('stop').onclick=()=>{") && page.includes("if(state==='round'&&!warming)finish(true);else showSetup()") && /data-phase/.test(page));
check('the page copy is in embed mode and sends padwork_next to its own origin', page.includes("d.setAttribute('data-embed','app')") && /postMessage\(\{v:1,type:'padwork_next',to\},location\.origin\)/.test(page));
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
  const page = read('public/pad-work/padwork/index.html');
  check('combo=0 only when Combo Coach is held, and the default address is unchanged', P.padWorkSrc('Boxing', 'male', { combo: false }) === '/pad-work/padwork/index.html?discipline=boxing&bottom=16&combo=0'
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
{
  const G = await import('../components/training-mode/shared/screenGuides.js');
  const app = read('components/training-mode/App.jsx');
  const owner = G.hubGuide('fight', { fightHub: true, fightRounds: true, practiceTabs: true }).filter((s) => s.screen === 'practice');
  const pub = G.hubGuide('fight', { fightHub: true, fightRounds: true }).filter((s) => s.screen === 'practice');
  check('the guides light the PRACTICE | PAD WORK tabs, not the held COMBO COACH, in the tabbed layout', owner.some((s) => s.target === 'pm-section') && !owner.some((s) => s.target === 'pm-combo')
    && /guide="pm-section"/.test(mode) && /practiceTabs: PAD_WORK \|\| isOwnerPreview\(\)/.test(app) && /withPracticeTabs\(tourCardioed\)/.test(app));
  check('everyone else\'s guides keep the COMBO COACH step', pub.some((s) => s.target === 'pm-combo') && !pub.some((s) => s.target === 'pm-section'));
}
check('the screen checks who sent a result', screen.includes('expectedSource: frame.contentWindow') && screen.includes('expectedOrigin: window.location.origin'));

// Kept off the public site until it ships (owner, 2026-12-21): Netlify's edge answers 404 for all of /pad-work/ unless
// the request carries the owner preview cookie, which the app sets whenever the owner preview is on.
console.log('\npublic site gate (netlify/edge-functions/pad-work-gate.mjs)');
{
  const G = await import('../netlify/edge-functions/pad-work-gate.mjs');
  const OC = await import('../components/training-mode/data/ownerCookie.js');
  const re = new RegExp(G.config.pattern);
  check('the gate is declared on the whole folder, runs before the cache and fails closed',
    G.config.pattern === G.PAD_WORK_PATTERN && G.config.onError === 'fail' && !('cache' in G.config) && !('path' in G.config));
  const gated = ['/pad-work', '/pad-work/', '/pad-work/index.html', '/pad-work/index.html?discipline=boxing', '/pad-work/vendor/x/vision_wasm_internal.wasm',
    '/pad-work/models/pose_landmarker_lite.task', '/pad-work/moves/thai/a.webp', '/pad-work/.well-known/x', '/PAD-WORK/index.html', '/Pad-Work/', '/pad%2Dwork/index.html', '/pad%2dwork/', '//pad-work/index.html'];
  const open = ['/', '/index.html', '/voice/female/manifest.json', '/pad-workout', '/pad-works/a', '/practice', '/sw.js', '/static/exercise-loops/a.mp4', '/x/pad-work/a'];
  const miss = gated.filter((u) => !re.test(u.split('?')[0]));
  const over = open.filter((u) => re.test(u));
  check('every spelling of /pad-work/ is gated', miss.length === 0, miss.join(' '));
  check('nothing else on the site is', over.length === 0, over.join(' '));
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const files = walk(new URL('../public/pad-work', import.meta.url).pathname).map((f) => f.slice(f.indexOf('/public/') + 7));
  const loose = files.filter((f) => !re.test(f));
  check(`every file in public/pad-work is under the gate (${files.length} files)`, files.length > 0 && loose.length === 0, loose.slice(0, 3).join(' '));

  let nexts = 0;
  const ctx = (headers = {}) => ({ next: async () => { nexts++; return new Response('PAGE', { status: 200, headers: { 'content-type': 'text/html', ...headers } }); } });
  const req = (cookie) => new Request('https://apptrainingmode.com/pad-work/index.html', cookie ? { headers: { cookie } } : {});
  const anon = await G.default(req(), ctx());
  check('anonymous: 404, not stored by any cache, noindex, the file is never fetched',
    anon.status === 404 && anon.headers.get('cache-control') === 'private, no-store' && /noindex/.test(anon.headers.get('x-robots-tag') || '') && nexts === 0);
  for (const c of ['tm_owner_preview=0', 'tm_owner_preview=', 'xtm_owner_preview=1', 'tm_owner_preview_x=1', 'other=1; tm_owner_preview=yes']) {
    const r = await G.default(req(c), ctx());
    check(`a cookie that is not the owner's is refused (${c})`, r.status === 404 && nexts === 0);
  }
  const owner = await G.default(req('sb=abc; tm_owner_preview=1; other=2'), ctx({ 'cache-control': 'public, max-age=31536000, immutable' }));
  check('owner cookie: the file comes through unchanged',
    owner.status === 200 && nexts === 1 && (await owner.text()) === 'PAGE' && owner.headers.get('content-type') === 'text/html');
  check('owner cookie: kept private (no shared cache can hand it to someone else), varies on Cookie, noindex',
    owner.headers.get('cache-control') === 'private, max-age=31536000, immutable' && /cookie/i.test(owner.headers.get('vary') || '') && /noindex/.test(owner.headers.get('x-robots-tag') || ''));
  check('a file with no cache rule is private too', G.privateCacheControl('') === 'private, no-cache' && G.privateCacheControl('public, s-maxage=60, max-age=60') === 'private, max-age=60');

  // The tester link (owner, 2026-12-26): a deploy preview only, never the live site; the key is not in the repository.
  {
    const PRE = 'https://deploy-preview-161--lovely-hummingbird-5282da.netlify.app', key = 'k'.repeat(22);
    const sha = crypto.createHash('sha256').update(key).digest('hex');
    const at = (base, pathAndQuery, cookie) => G.default(new Request(base + pathAndQuery, cookie ? { headers: { cookie } } : {}), ctx());
    check('the tester key is stored as a SHA-256 only, and no key is written anywhere in the gate',
      /^[0-9a-f]{64}$/.test(G.TESTER_KEY_SHA256) && !(await G.isTesterKey(G.TESTER_KEY_SHA256)) && !(await G.isTesterKey('')) && !(await G.isTesterKey(key)));
    check('only a pull request preview of this site counts as a preview host',
      G.isPreviewHost('deploy-preview-161--lovely-hummingbird-5282da.netlify.app') && ['apptrainingmode.com', 'lovely-hummingbird-5282da.netlify.app', 'main--lovely-hummingbird-5282da.netlify.app',
        'deploy-preview-1--other-site.netlify.app', 'deploy-preview-161--lovely-hummingbird-5282da.netlify.app.evil.com', 'xdeploy-preview-1--lovely-hummingbird-5282da.netlify.app'].every((h) => !G.isPreviewHost(h)));
    const before = nexts;
    const wrong = await at(PRE, '/pad-work/testers?key=' + key), none = await at(PRE, '/pad-work/testers'), badCookie = await at(PRE, '/pad-work/night/index.html', 'tm_tester=' + key);
    check('preview: a wrong key, no key and a wrong cookie are all 404', wrong.status === 404 && none.status === 404 && badCookie.status === 404 && nexts === before);
    // With a key whose hash the gate holds (a copy of the gate with this test's hash), the link works on a preview only.
    const src = read('netlify/edge-functions/pad-work-gate.mjs').replace(G.TESTER_KEY_SHA256, sha);
    const T = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
    const tAt = (base, pathAndQuery, cookie) => T.default(new Request(base + pathAndQuery, cookie ? { headers: { cookie } } : {}), ctx());
    const link = await tAt(PRE, '/pad-work/testers?key=' + key), set = link.headers.get('set-cookie') || '';
    check('preview: the right key opens the page at once, becomes a cookie for /pad-work only, and the page clears the key from the address',
      link.status === 200 && (await link.text()).includes("history.replaceState(null,'',location.pathname)") && set.startsWith('tm_tester=' + key + ';') && /Path=\/pad-work;/.test(set) && /HttpOnly/.test(set) && /Secure/.test(set) && /SameSite=Lax/.test(set) && link.headers.get('cache-control') === 'private, no-store');
    const page = await tAt(PRE, '/pad-work/testers', 'tm_tester=' + key), html = await page.text();
    check('preview: the tester page offers the two games in a frame with the camera allowed, private and noindex',
      page.status === 200 && /NIGHT SHIFT/.test(html) && /PAD WORK/.test(html) && html.includes("frame.allow='camera; screen-wake-lock'") && html.includes('/pad-work/night/index.html?embed=app&coach=') && html.includes('/pad-work/padwork/index.html?discipline=')
      && page.headers.get('cache-control') === 'private, no-store' && /noindex/.test(page.headers.get('x-robots-tag') || '') && !/supabase|owner=1|tm_owner_preview/i.test(html));
    const n0 = nexts, file = await tAt(PRE, '/pad-work/night/night.js', 'tm_tester=' + key);
    check('preview: a tester gets the game files, kept private', file.status === 200 && nexts === n0 + 1 && /^private/.test(file.headers.get('cache-control') || ''));
    const n1 = nexts;
    const live = [await tAt('https://apptrainingmode.com', '/pad-work/testers?key=' + key), await tAt('https://apptrainingmode.com', '/pad-work/testers', 'tm_tester=' + key),
      await tAt('https://apptrainingmode.com', '/pad-work/night/index.html', 'tm_tester=' + key), await tAt('https://lovely-hummingbird-5282da.netlify.app', '/pad-work/padwork/index.html?key=' + key, 'tm_tester=' + key)];
    check('the live site: the same key and cookie are refused everywhere', live.every((r) => r.status === 404 && !r.headers.get('set-cookie')) && nexts === n1);
  }

  const toml = read('netlify.toml');
  check('netlify.toml keeps the default edge functions folder and does not route /pad-work/ around the gate',
    !/^\s*edge_functions\s*=/m.test(toml) && !/from\s*=\s*"\/pad-work/i.test(toml));
  const padHeaders = toml.split('[[headers]]').filter((b) => /for\s*=\s*"\/pad-work/.test(b));
  check('netlify.toml never marks a /pad-work/ file public', padHeaders.length > 0 && padHeaders.every((b) => !/public/.test(b.replace(/^#.*$/gm, '')) && /private/.test(b)));

  check('the app and the gate use the same cookie', OC.OWNER_COOKIE === G.OWNER_COOKIE);
  const on = OC.ownerCookieString(true, true), off = OC.ownerCookieString(false, true);
  check('the app\'s cookie: owner=1 for the whole site, a year, SameSite=Lax, Secure on https',
    /^tm_owner_preview=1; /.test(on) && /Path=\//.test(on) && /Max-Age=31536000/.test(on) && /SameSite=Lax/.test(on) && /Secure/.test(on) && !/Secure/.test(OC.ownerCookieString(true, false)));
  check('turning the preview off clears it', /^tm_owner_preview=; Max-Age=0; Path=\//.test(off));
  check('the gate lets the app\'s own cookie through', G.hasOwnerCookie(on.split(';')[0]) && !G.hasOwnerCookie(off.split(';')[0]));
  const jar = [];
  globalThis.document = { set cookie(v) { jar.push(v); }, get cookie() { return ''; } };
  const C = await import('../components/training-mode/data/concepts/index.js');
  store.delete('tm_owner_preview');
  C.isOwnerPreview(); C.isOwnerPreview();
  check('on load the app writes the cookie once from the stored flag (off here)', jar.length === 1 && /Max-Age=0/.test(jar[0]));
  C.setOwnerPreview(true);
  check('turning the owner preview on sets the cookie', jar.length === 2 && /^tm_owner_preview=1;/.test(jar[1]) && C.isOwnerPreview());
  C.setOwnerPreview(false);
  check('turning it off clears the cookie', jar.length === 3 && /Max-Age=0/.test(jar[2]) && !C.isOwnerPreview());
  delete globalThis.document;
  check('no document (native app): nothing to write, no error', (() => { try { OC.syncOwnerCookie(true, null); return true; } catch { return false; } })());
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
