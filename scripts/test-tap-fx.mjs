// The tap effects (switch `tapFx`, data/tapFx.js, shared/TapFx.jsx): the frozen
// settings are the owner's approved numbers, the cue sheets add up (rows and
// today's card arrive at 500 ms, the Arcade and the concept cards at 900), the
// switch is off for everyone, on in the owner preview and can be held off
// there, every target is wired in its file, and no target still navigates
// straight from its onClick. The effect itself runs in a browser: the smoke
// test's "tap effect" check (scripts/smoke-web.mjs) taps a Fit row with the
// switch on and watches the phases and the one landing.
// Run with `npm run test:tap-fx`.
import fs from 'node:fs';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const root = new URL('../', import.meta.url);
const src = (p) => fs.readFileSync(new URL(`components/training-mode/${p}`, root), 'utf8');

const F = await import('../components/training-mode/data/tapFx.js');
const S = F.TAP_FX;

console.log('the settings (hubfx setup2 v536)');
const WANT = {
  fit: { a: '#c4166d', b: '#ffda24', size: 9, rise: 195, hold: 500, dim: 60, pop: 60 },
  fight: { a: '#0000ff', b: '#ffea00', size: 14, rise: 300, hold: 500, dim: 60, pop: 60 },
  top: { a: '#ffffff', b: '#d9c125', size: 14, rise: 405, hold: 500, dim: 90, pop: 38 },
  arcade: { a: '#ffd24a', b: '#ffffff', size: 24, glow: 180, pix: 620, flash: 100, block: 13, pixc: '#ffdd78', dark: '#4d088a', flashColor: '#ffffff', dots: false, scan: true },
};
for (const [k, want] of Object.entries(WANT)) {
  const got = S[k] || {};
  const diff = Object.keys({ ...want, ...got }).filter((f) => got[f] !== want[f]);
  check(`${k}: exactly the approved values`, diff.length === 0, diff.map((f) => `${f}=${got[f]} (want ${want[f]})`).join(', '));
}
check('four kinds and nothing else', JSON.stringify(Object.keys(S).filter((k) => !k.startsWith('_')).sort()) === JSON.stringify([...F.TAP_FX_KINDS].sort()));
check('nothing at run time reads the mock-up', !/hubfx|hub-fx|setup2/.test(src('shared/TapFx.jsx')) && !/\/tmp\//.test(src('data/tapFx.js')));

console.log('the cue sheets');
const cue = (k) => F.timeline(k).map((e) => `${e.name} ${e.t}${e.end > e.t ? '-' + e.end : ''}`).join(' | ');
check('fit rows: TAP 0 | GLOW 0-195 | HOLD 195-500 | ARRIVE 500', cue('fit') === 'TAP 0 | GLOW 0-195 | HOLD 195-500 | ARRIVE 500', cue('fit'));
check('fight rows: GLOW 0-300, HOLD 300-500, ARRIVE 500', cue('fight') === 'TAP 0 | GLOW 0-300 | HOLD 300-500 | ARRIVE 500', cue('fight'));
check("today's card: GLOW 0-405, HOLD 405-500, ARRIVE 500", cue('top') === 'TAP 0 | GLOW 0-405 | HOLD 405-500 | ARRIVE 500', cue('top'));
check('arcade: GLOW 0-180 | PIXELATE 180-800 | FLASH 800-900 | ARRIVE 900', cue('arcade') === 'TAP 0 | GLOW 0-180 | PIXELATE 180-800 | FLASH 800-900 | ARRIVE 900', cue('arcade'));
for (const k of ['fit', 'fight', 'top']) check(`${k}: total 500 ms, the handler at ARRIVE`, F.arriveAt(k) === 500 && F.navAt(k) === 500);
check('arcade: total 900 ms, the handler behind the flash at 800', F.arriveAt('arcade') === 900 && F.navAt('arcade') === 800);
check('phases: fit glow at 100, hold at 300', F.phaseAt('fit', 100) === 'glow' && F.phaseAt('fit', 300) === 'hold');
check('phases: arcade glow, pixelate, flash', F.phaseAt('arcade', 50) === 'glow' && F.phaseAt('arcade', 500) === 'pixelate' && F.phaseAt('arcade', 850) === 'flash');
check('reduced motion opens after 150 ms (the Home hub\'s own)', F.REDUCED_MS === 150);

console.log('the drawing maths');
const g0 = F.glowFrame(S.fit, 0), gr = F.glowFrame(S.fit, 195), gh = F.glowFrame(S.fit, 499);
check('the glow rises from nothing to full by the end of GLOW', g0.level === 0 && Math.abs(gr.level - 1) < 1e-9 && gh.level === 1);
check('the dim reaches dim% x 0.8 (the mock-up\'s outside-the-row shade)', Math.abs(gh.dim - 0.6 * 0.8) < 1e-9 && Math.abs(F.glowFrame(S.top, 500).dim - 0.9 * 0.8) < 1e-9);
const pk = F.glowFrame(S.fit, 125);
check('the pop peaks a quarter of the way through the hold, then settles', Math.abs(pk.pop - 0.3) < 1e-9 && gh.pop < 0.05);
check('halo width and blur from the size (CSS px)', gh.haloWidth === 9 * 0.7 && gh.blur === 9 * 0.55);
check('the pixel block is a share of the width: 12 at 360, 13 at 390, 14 at 430', F.blockPx(S.arcade, 360) === 12 && F.blockPx(S.arcade, 390) === 13 && F.blockPx(S.arcade, 430) === 14);
check('the block grows from 1px to the full block', F.blockAt(13, 0) === 1 && F.blockAt(13, 1) === 13);
const px = F.tintPixels(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]), 1, S.arcade);
check('tinted fully: black goes to the dark base, white to the pixel colour', px[0] === 0x4d && px[1] === 0x08 && px[2] === 0x8a && px[4] === 0xff && px[5] === 0xdd && px[6] === 0x78);
const raw = new Uint8ClampedArray([10, 20, 30, 255]);
check('untinted at the start of PIXELATE', F.tintPixels(raw, 0, S.arcade).join() === '10,20,30,255');

console.log('the switch');
const flags = src('data/retentionFlags.js');
check('tapFx is in FOR_EVERYONE, true (on for everyone, the owner 2026-12-08)', /FOR_EVERYONE = \{[^}]*\btapFx: true\b/.test(flags));
check('tapFx is documented in the header', /^\/\/\s+tapFx\s+—/m.test(flags));
store.clear();
check('on for everyone, with nothing saved', F.tapFxOn() === true);
store.set('tm_owner_preview', '1');
check('on in the owner preview too', F.tapFxOn() === true);
store.clear();
store.set('tm_tapfx_off', '1');
check('tm_tapfx_off = 1 holds it off (the test scripts)', F.tapFxOn() === false);
store.set('tm_tapfx_off', '0');
check('any other value of tm_tapfx_off leaves it on', F.tapFxOn() === true);
store.set('tm_preview_off', 'tapFx');
check('tm_preview_off no longer holds it off: it is on for everyone', F.tapFxOn() === true);
store.clear();
const hook = src('shared/TapFx.jsx');
check('the hook reads the switch once per mount (a useState initialiser)', /useState\(tapFxOn\)/.test(hook) && !/tapFxOn\(\)/.test(hook.replace(/^import.*$/gm, '')));
check('a row whose handler returns a promise holds its glow (taps ignored) until it settles or its screen goes, capped', /const ARRIVING_CAP_MS = 1500;/.test(hook) && /fx\.arriving = true; holdAt = navMs; setPhase\('hold'\);/.test(hook) && /Promise\.resolve\(r\)\.then\(done, done\);/.test(hook) && /setTimeout\(done, pending \? ARRIVING_CAP_MS : ARRIVE_CAP_MS\)/.test(hook) && /else if \(active\.arriving\) active\.end\(\);/.test(hook));
check('off: wrap hands the handler back untouched', /if \(!on \|\| typeof handler !== 'function'\) return handler;/.test(hook));
check('one effect at a time: a tap while one runs is ignored', /if \(active\) \{[^}]*return; \}/.test(hook));
check('a row that opens a lazy screen (ready) holds its glow for the transition, capped at ARRIVE_CAP_MS, instead of dropping the dim at once', /if \(\(!pending && !ready\) \|\| fx\.gone \|\| !target\.isConnected\) \{ teardown\(\); return; \}/.test(hook) && /pending \? ARRIVING_CAP_MS : ARRIVE_CAP_MS/.test(hook));
check('the mosaic block follows the phone column (440 px), not a wide desktop window', /blockPx\(cfg, Math\.min\(vw, 440\)\)/.test(hook));
check('an unmount before it navigates cancels it', /if \(!active \|\| active\.owner !== token\) return;\s*if \(!active\.navigated\) active\.cancel\(\);\s*else if \(active\.arriving\) active\.end\(\);\s*else active\.gone = true;/.test(hook));
check('hardware back cancels it', /addEventListener\('popstate', onPop\)/.test(hook));
check('reduced motion: no animation, no mosaic', /reduced \? REDUCED_MS/.test(hook) && /const mosaic = arcade && !reduced;/.test(hook) && /if \(mosaic\) \{/.test(hook));
// The clock starts at the tap, the first glow frame is drawn at once and the
// sketch of the screen comes after that frame (never inside the tap handler).
check('the clock starts at the tap and every timer is set against it', /const tapAt = typeof performance/.test(hook) && /let raf = 0, rafSketch = 0, phase = '', t0 = tapAt;/.test(hook)
  && /const after = \(ms, fn\) => timers\.push\(setTimeout\(fn, Math\.max\(0, ms - \(performance\.now\(\) - t0\)\)\)\)/.test(hook) && !/setTimeout\(nav, navMs\)/.test(hook));
check('the first glow frame is drawn at the tap; the sketch only after it is painted', /step\(performance\.now\(\)\); \/\/ the first glow frame/.test(hook)
  && /rafSketch = requestAnimationFrame\(\(\) => \{\s*timers\.push\(setTimeout\(\(\) => \{[\s\S]{0,200}rasterize\(vw, vh, target, cfg, cap,/.test(hook)
  && (hook.match(/\brasterize\(vw, vh, target, cfg/g) || []).length === 2);
// The sketch's pictures are decoded off the main thread (fetch + createImageBitmap),
// never by drawing an <img> into a canvas (a main-thread decode: 0.3 s at 4x CPU).
check('the sketch decodes its pictures off the main thread', /async function rasterize\(/.test(hook) && /createImageBitmap\(b, \{ resizeWidth/.test(hook) && !/drawImage\(it\.el/.test(hook));
check('the flash only fades once the old screen has gone (a lazy screen is a transition)', /startTransition\(\(\) => \{ handler\(\.\.\.args\); \}\)/.test(hook) && /ARRIVE_CAP_MS = \d+/.test(hook) && /holdAt = navMs;/.test(hook));
check('the Arcade opens only once its screen has loaded (no LOADING under the flash), capped', /const navWhenReady = \(\) =>/.test(hook) && /READY_CAP_MS = \d+/.test(hook) && /after\(navMs, navWhenReady\)/.test(hook));
check('the overlay is above every pop-up (OVERLAY_Z) and always removed', /OVERLAY_Z \+ 10/.test(hook) && /root\.remove\(\)/.test(hook));
check('the canvas is drawn with requestAnimationFrame and stopped', /requestAnimationFrame\(step\)/.test(hook) && /cancelAnimationFrame\(raf\)/.test(hook));
check('the phase is exposed as data-tapfx', /setAttribute\('data-tapfx', ph\)/.test(hook));

console.log('the targets are wired');
const fit = src('FitModeHub.jsx'), fight = src('FightModeHub.jsx'), home = src('HomeDashboard.jsx'), concept = src('shared/ConceptFeatureCard.jsx');
const uses = (s) => /import \{ useTapFx \} from '\.\/(shared\/)?TapFx';/.test(s) && /const fx = useTapFx\(\);/.test(s);
check('every target file uses the one shared hook', [fit, fight, home, concept].every(uses));
check("Fit: today's mission START, lit on the whole card", /data-guide="fit-quick" onClick=\{fx\.wrap\('fit', startPick, \{ glow: '\[data-guide="fit-today"\]' \}\)\}/.test(fit));
check('Fit: Build Workout, Programs, Coach\'s Tapes (the ROWS)', /data-guide=\{'fit-' \+ r\.key\} onClick=\{fx\.wrap\('fit', r\.onClick\)\}/.test(fit));
check('Fit: Cardio', /data-guide="fit-cardio" onClick=\{fx\.wrap\('fit', onCardioMode\)\}/.test(fit));
check('Fit: Ghost, Back, help, Home untouched', /className="fm-ghost" onClick=\{onGhostMode\}/.test(fit) && /onClick=\{onBack\} aria-label="Back"/.test(fit) && /onClick=\{onHome\} aria-label="Home"/.test(fit));
check('Fight: the ladder (Just Train, Fight Focus, Combo Coach, Training Camp, Coach\'s Tapes)', /data-guide=\{b\.guide\} onClick=\{fx\.wrap\('fight', \(\) => goMode\(b\.key\), \{ onTap: \(\) => primeAtTap\(b\.key\), ready: b\.key === 'training_camp' \? loadCampMap : undefined \}\)\}/.test(fight));
check('Fight: Training Camp loads the camp map (a lazy screen) at the tap, no LOADING at ARRIVE', /const loadCampMap = \(\) => import\('\.\/TrainingCampMap'\);/.test(fight));
check('Fight: the three timers prime speech at the tap and goMode opens without waiting for it (awaits only when none was made)', /const primeAtTap = \(key\) => \{\s*if \(!primesSpeech\(key\)\) return;/.test(fight)
  && /if \(!\(early && Date\.now\(\) - early\.at < 3000\)\) \{\s*setVoiceGender[^\n]*\n\s*await primeSpeech\(\)/.test(fight) && !/await early\.p/.test(fight));
check('Fight: Practice and Conditioning', /data-guide="fh-practice" onClick=\{fx\.wrap\('fight', \(\) => goMode\('practice'\)\)\}/.test(fight) && /data-guide="fh-conditioning" onClick=\{fx\.wrap\('fight', \(\) => goMode\('conditioning'\)\)\}/.test(fight));
const fightCards = src('FightHubCards.jsx'), fitTabs = src('FitHubTabs.jsx'), shine = src('shared/goShine.js');
check("Fight (simplified hub): the top card's go button lights like Fit's (kind 'fit', the whole fh-top card), the rows stay 'fight'", /const goTop = \(c\) => fx\.wrap\('fit', \(\) => goMode\(c\.key\), \{ glow: '\[data-guide="fh-top"\]', onTap: \(\) => primeAtTap\(c\.key\), ready: c\.ready \}\);/.test(fightCards) && /className="fhc-go"[^>]*onClick=\{goTop\(t\)\}/.test(fightCards) && /const go = \(c\) => fx\.wrap\('fight'/.test(fightCards) && /className=\{`fb\$\{c\.noShift[^\n]*onClick=\{go\(c\)\}/.test(fightCards));
check('Fight and Fit START: the white shine (0.7 s sweep every 3.5 s, still under reduced motion)', /goShineCss\('\.fhc-go'/.test(fightCards) && /goShineCss\('\.fm-go'/.test(fitTabs) && /skewX\(-20deg\)/.test(shine) && /3\.5s/.test(shine) && /20%, 100%/.test(shine) && /prefers-reduced-motion: reduce/.test(shine) && /pointer-events: none/.test(shine));
check("Home: today's card, both forms (TODAY'S BOUT and the Continue / pick card)", /onGo=\{fx\.wrap\('top', \(\) => \{ armBout\(\); runBout\(b\.run\); \}, \{ glow: TOP_CARD, onTap: \(\) => primeAtTap\(runPrimes\(b\.run\), !!chunkForRun\(b\.run\)\), ready: chunkForRun\(b\.run\) \|\| undefined \}\)\}/.test(home) && /className="hm-go" onClick=\{fx\.wrap\('top', card\.onGo, \{ glow: TOP_CARD, onTap: \(\) => primeAtTap\(card\.primes, !!card\.chunk\), ready: card\.chunk \|\| undefined \}\)\}/.test(home));
check("Home: today's card primes speech at the tap only for routes that prime, and primeThen does not wait for it (awaits only when none was made)", /if \(!fresh\) \{\s*setVoiceGender[^\n]*\n\s*await primeSpeech\(\)/.test(home) && !/await early\.p/.test(home) && /const primeAtTap = \(will, lazy\) => \{\s*if \(!will\) return;/.test(home));
check("Home: today's card loads a lazy destination at the tap (camp map, saga, paused arcade session) and opens it as a transition",
  /const chunkForNext = \(n\) => \(!n \? null : n\.kind === 'camp' \? \(\) => import\('\.\/TrainingCampMap'\) : \(\) => import\('\.\/ArcadeSeriesDetail'\)\);/.test(home)
  && /const chunkForLast = \(l\) => \(l\?\.kind === 'camp' \? \(\) => import\('\.\/TrainingCampMap'\) : l\?\.kind === 'arcade' \? \(\) => import\('\.\/ArcadeSeriesDetail'\) : null\);/.test(home)
  && /pausedSession\.screen === 'arcade_session' \? \(\) => import\('\.\/ArcadeSessionPlayer'\)/.test(home)
  && /chunk: chunkForNext\(nextUp\)/.test(home) && /chunk: chunkForLast\(last\)/.test(home)
  && /if \(fresh && early\.lazy\) startTransition\(fn\); else fn\(\);/.test(home)
  // declared before the card that uses them (a const used earlier throws)
  && home.indexOf('const chunkForNext') < home.indexOf('chunk: chunkForNext(nextUp)'));
// Every lazy screen in ScreenRouter that a target can open is one of those the targets load at the tap.
{
  const router = src('ScreenRouter.jsx');
  const lazies = [...router.matchAll(/lazy\(\(\) => import\('\.\/(\w+)'\)\)/g)].map((m) => m[1]);
  const loaded = new Set([...[fit, fight, home, concept].join('\n').matchAll(/import\('\.\.?\/(\w+)'\)/g)].map((m) => m[1]));
  const reached = ['TrainingArcade', 'ConceptScreen', 'TrainingCampMap', 'ArcadeSeriesDetail', 'ArcadeSessionPlayer'];
  check('the lazy screens the targets reach are lazy in ScreenRouter and loaded at the tap', reached.every((n) => lazies.includes(n) && loaded.has(n)));
}
// The banner's tap is `arcadeTap`: the tap effect while the open capsule is off, the capsule (openScreen) when simplify.capsule is on.
check('Home: the Training Arcade banner, only when it opens the Arcade', /onClick=\{arcNext \? \(\) => onNextUp\?\.\(nextUp\) : arcadeTap\}/.test(home) && /const arcadeTap = !capsule \? fx\.wrap\('arcade', \(\) => onTrainingArcade\?\.\(\), \{ ready: \(\) => import\('\.\/TrainingArcade'\) \}\)/.test(home));
check('Home: the Fit and Fight cards and the three tiles stay instant', /<HomeModePicker onGo=\{\(m\) =>/.test(home) && /className="hm-tile hm-quick-tile" onClick=\{t\.go\}/.test(home) && (home.match(/fx\.wrap\(/g) || []).length === 3);
check('Home: REVIVE still runs the card straight (no effect from a pop-up)', /const startTop = \(\) => \{\s*if \(b\) \{ armBout\(\); runBout\(b\.run\); return; \}\s*card\.onGo\?\.\(\);/.test(home));
check('Home: NEW CAMPAIGN and COMING SOON (the poster) keep their own taps', /data-arcade="new" onClick=\{\(\) => onOpenConcept\?\.\('fit'\)\}/.test(home) && /onClick=\{\(\) => \(comingSoonPosterDue\(banner\.entry\) \? setSoonPoster\(banner\) : openSoon\(banner\)\)\}/.test(home));
check('concept card: Fit and Fight glow and pixelate, Home\'s opens at once', /onClick=\{mode === 'home' \? \(\) => onOpen\?\.\('fit'\) : fx\.wrap\('arcade', \(\) => onOpen\?\.\(mode\), \{ ready: \(\) => import\('\.\.\/ConceptScreen'\) \}\)\}/.test(concept));
check('the hook is called before the card\'s early return', concept.indexOf('useTapFx()') < concept.indexOf('if (!entry) return null'));

console.log('no target navigates straight from its onClick');
for (const [name, s, re] of [
  ['Fit START', fit, /onClick=\{startPick\}/], ['Fit rows', fit, /onClick=\{r\.onClick\}/], ['Fit Cardio', fit, /onClick=\{onCardioMode\}/],
  ['Fight ladder', fight, /onClick=\{\(\) => goMode\(b\.key\)\}/], ['Fight Practice', fight, /onClick=\{\(\) => goMode\('practice'\)\}/], ['Fight Conditioning', fight, /onClick=\{\(\) => goMode\('conditioning'\)\}/],
  ["Home today's card", home, /onClick=\{card\.onGo\}/], ['Home TODAY\'S BOUT', home, /onGo=\{\(\) => \{ armBout\(\); runBout/], ['Home Arcade', home, /: onTrainingArcade\?\.\(\)\)\}/],
  ['concept card', concept, /onClick=\{\(\) => onOpen\?\.\(mode === 'home' \? 'fit' : mode\)\}/],
]) check(`${name}: no direct handler left`, !re.test(s));

console.log('the smoke test');
const smoke = fs.readFileSync(new URL('scripts/smoke-web.mjs', root), 'utf8');
check('the smoke test seeds tm_tapfx_off so every check but the tap effect ones opens a screen at once', /localStorage\.setItem\('tm_tapfx_off', '1'\)/.test(smoke) && /localStorage\.removeItem\('tm_tapfx_off'\)/.test(smoke));
const demos = fs.readFileSync(new URL('scripts/test-guide-demos.mjs', root), 'utf8');
check('the guide demos hold the effect off too', /tm_tapfx_off/.test(demos));
check('one smoke check runs the effect with it on', /await check\('tap effect: a Fit row glows, holds and lands once'/.test(smoke));

// Reduced motion is held app-wide, not screen by screen: the splash, the help
// glow and the player's ring and START looped on a phone set to reduce motion.
{
  const styles = src('Styles.js');
  const block = (styles.match(/@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{([^}]*)\}/) || [])[1] || '';
  check('reduced motion: one app-wide rule stops every looping animation, inline ones included', /animation-iteration-count: 1 !important/.test(block) && /animation-duration: 0\.01ms !important/.test(block));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
