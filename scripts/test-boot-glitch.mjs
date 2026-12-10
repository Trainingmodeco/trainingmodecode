// The boot glitch on the splash (data/bootGlitch.js, shared/BootGlitch.jsx):
// the cue sheet ends by 1.2 s, it moves only transform and opacity, it never
// takes a tap, reduced motion / a quick re-open / a second splash skip it, a
// tap on the splash skips it, its mosaic pictures exist, and it adds no sound
// or spoken line. The look in a browser at 4x CPU throttle:
// scripts/boot-glitch/probe.mjs (on the built app).
// Run with `npm run test:boot-glitch`.
import fs from 'node:fs';

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => { if (cond) { pass++; console.log(`  ok   ${name}`); } else { fail++; console.log(`  FAIL ${name}  ${extra}`); } };
const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

const B = await import('../components/training-mode/data/bootGlitch.js');

console.log('the cue sheet');
check('it ends by 1.2 s', B.END_MS <= 1200, B.END_MS);
for (const [k, [a, b]] of Object.entries(B.CUES)) check(`${k} runs inside it (${a}-${b} ms)`, a >= 0 && b > a && b <= B.END_MS);
check('the screen is open (black gone) by 0.3 s', B.CUES.black[1] <= 300);
check('the Arcade mosaic is brief (under 0.4 s)', B.CUES.mosaic7[1] - B.CUES.mosaic13[0] <= 400);
check('the finished splash holds 1.5 s before the hand-over (the owner picked it)', B.HOLD_MS === 1500, B.HOLD_MS);
const H = B.HAND;
check('the hand-over runs in order: tear, splash mosaic, 13 px, 7 px, the screen', H.tear[1] <= H.splash13[0] && H.splash13[1] <= H.dest13[0] && H.dest13[1] <= H.dest7[0] && H.dest7[1] <= H.flash[0]);
check('the app goes in while a mosaic covers it', H.cover >= H.dest13[0] && H.cover < H.dest7[1]);
check('the hand-over is about half a second', H.end >= 500 && H.end <= 700, H.end);
check('the four slices cover the picture top to bottom', H.slices[0].y[0] === 0 && H.slices[3].y[1] === 844 && H.slices.every((s, i) => i === 0 || s.y[0] === H.slices[i - 1].y[1]));
check('showFrames is opacity only and ends hidden', B.showFrames(H.dest7).every((f) => Object.keys(f).every((k) => k === 'offset' || k === 'opacity')) && B.showFrames(H.dest7).at(-1).opacity === 0);
check('sliceFrames moves by transform and opacity only', B.sliceFrames(H.slices[0]).every((f) => Object.keys(f).every((k) => ['offset', 'opacity', 'transform', 'easing'].includes(k))));
check('new screen: welcome, set up: home', B.handDest(false) === 'welcome' && B.handDest(true) === 'home');
check('pct maps the end to 100%', B.pct(B.END_MS) === '100%');

console.log('the mosaic and the tears');
const at390 = B.mosaicPlacement(390, B.MOSAIC.markY);
check('at 390 wide the mosaic sits as made', at390.width === 390 && Math.abs(at390.ty) < 0.01);
const at360 = B.mosaicPlacement(360, 300);
check('at 360 wide it is scaled to the width and its wordmark moved onto the real one', Math.abs(at360.width - 360) < 0.01 && Math.abs(at360.ty + B.MOSAIC.markY * (360 / 390) - 300) < 0.01);
check('no wordmark measured: it covers the screen as is', B.mosaicPlacement(0, NaN).ty === 0);
const holes = B.tearHoles();
check('the wordmark\'s holes are an even-odd polygon around both slices', /^polygon\(evenodd,/.test(holes) && holes.includes('18%') && holes.includes('86%'));
check('each slice clips to its own band', B.tearClip(B.TEARS.a) === 'inset(18% 0 62% 0)');
check('the slices do not overlap', B.TEARS.a[1] < B.TEARS.b[0]);

console.log('when it plays');
const now = 10_000_000;
check('a first open plays', B.shouldBoot({ now }) === true);
check('reduced motion: no boot', B.shouldBoot({ now, reduced: true }) === false);
check('held off for the test scripts', B.shouldBoot({ now, off: true }) === false);
check('a second splash in the same page: no boot', B.shouldBoot({ now, seenThisPage: true }) === false);
check('a quick re-open (the last boot under 10 minutes ago): no boot', B.shouldBoot({ now, lastAt: String(now - 60_000) }) === false);
check('a re-open after the window: plays', B.shouldBoot({ now, lastAt: String(now - B.QUICK_REOPEN_MS - 1) }) === true);
check('a clock that went back: plays', B.shouldBoot({ now, lastAt: String(now + 5000) }) === true);
check('junk in storage: plays', B.shouldBoot({ now, lastAt: 'x' }) === true);

console.log('the overlay');
const fx = read('components/training-mode/shared/BootGlitch.jsx');
const { bootCSS } = { bootCSS: fx.slice(fx.indexOf('export const bootCSS'), fx.indexOf('`;', fx.indexOf('export const bootCSS'))) };
const props = [...bootCSS.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
const bad = [...new Set(props.filter((p) => !['transform', 'opacity'].includes(p)))];
check('every keyframe moves only transform and opacity', bad.length === 0, bad.join(', '));
check('no filter, blur or backdrop-filter anywhere in it', !/filter|blur\(/i.test(fx));
check('it never takes a tap (pointer-events: none)', /pointerEvents: 'none'/.test(fx));
check('it is hidden from screen readers', /aria-hidden="true"/.test(fx));
check('it plays no sound and speaks no line', !/audio|sound|speak|voiceCoach|playSfx|new Audio/i.test(fx + read('components/training-mode/data/bootGlitch.js').replace(/no sound|spoken/g, '')));
check('the overlay ends on a timer at END_MS, then the hold on HOLD_MS', /phase === 'boot' \? END_MS : HOLD_MS/.test(fx));
for (const f of ['boot-mosaic-13.png', 'boot-mosaic-7.png']) {
  const ok = fs.existsSync(new URL(`public/static/${f}`, root));
  check(`${f} exists and is small`, ok && fs.statSync(new URL(`public/static/${f}`, root)).size < 20_000);
}
const S = JSON.parse(read('components/training-mode/data/tapFxSettings.json')).arcade;
check('the mosaic is made with the Arcade tap settings', /tapFxSettings\.json/.test(read('scripts/boot-glitch/make-mosaic.mjs')) && S.block === 13);

console.log('the splash');
const sp = read('components/training-mode/SplashScreen.jsx');
check('the splash runs it', /useBootGlitch\(\)/.test(sp) && /<BootScreen markRef=\{markRef\}\/>/.test(sp));
check('a tap skips it', /onClick=\{boot\.skip\}/.test(sp));
check('when the hold ends the hand-over takes the app in, once (no boot or a tap: straight in)', /if \(!boot\.done \|\| entered\.current\) return;\s*\n\s*entered\.current = true;/.test(sp) && /boot\.handOver && playHandOver\(\{ from: rootRef\.current, markRef, onCovered: onStart \}\)\) return;\s*\n\s*onStart\(\);/.test(sp));
for (const f of ['boot-hand-splash.webp', 'boot-hand-home-13.png', 'boot-hand-home-7.png', 'boot-hand-welcome-13.png', 'boot-hand-welcome-7.png']) {
  const u = new URL(`public/static/${f}`, root);
  check(`${f} exists and is small`, fs.existsSync(u) && fs.statSync(u).size < 70_000);
}
const hf = read('components/training-mode/shared/BootGlitch.jsx');
check('the hand-over uses transform and opacity only', !/filter|blur|boxShadow|backdrop/.test(hf.slice(hf.indexOf('export function playHandOver'))));
check('no "tap anywhere to enter", loading bar or end blink is left', !/TAP ANYWHERE|barPhase|fillPct|Blink/.test(sp));
check('the splash is not a button any more (nothing gates the app)', !/role="button"|tabIndex/.test(sp));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
