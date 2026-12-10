import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CUES, END_MS, HOLD_MS, LAST_KEY, OFF_KEY, MOSAIC, TEARS, mosaicPlacement, pct, shouldBoot, tearClip, tearHoles } from '../data/bootGlitch';

// The boot glitch over the splash (data/bootGlitch has the cue sheet and the
// rules). Two pieces, both drawn only while it runs:
//   <BootScreen/>    over the whole splash: the CRT line and panel, the
//                    Arcade mosaic and scanlines, the sweeping band
//   <BootWordmark/>  inside the wordmark's box: the torn slices and the RGB
//                    ghosts, copies of the wordmark that only move and fade
// useBootGlitch() decides once, at mount, whether it plays, and ends it at
// END_MS or at skip(). Nothing here takes a tap (pointer-events: none), so the
// splash under it is live the whole time.

export const MOSAIC_13 = '/static/boot-mosaic-13.png';
export const MOSAIC_7 = '/static/boot-mosaic-7.png';

// Once per page load: the splash coming back later (a restart from Settings)
// goes straight to it.
let seenThisPage = false;

const reducedMotion = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* best effort */ } };

// Three phases: 'boot' (the overlay plays, END_MS), 'hold' (the finished
// splash stays HOLD_MS so the eye can take it in), 'done' (the splash hands
// over). With no boot it is 'done' at once. skip() goes to 'done'.
export function useBootGlitch() {
  const [phase, setPhase] = useState(() => {
    if (typeof window === 'undefined') return 'done';
    const play = shouldBoot({
      reduced: reducedMotion(), off: read(OFF_KEY) === '1', seenThisPage,
      now: Date.now(), lastAt: read(LAST_KEY),
    });
    seenThisPage = true;
    if (play) write(LAST_KEY, String(Date.now()));
    return play ? 'boot' : 'done';
  });
  useEffect(() => {
    if (phase === 'done') return undefined;
    const t = setTimeout(() => setPhase(phase === 'boot' ? 'hold' : 'done'), phase === 'boot' ? END_MS : HOLD_MS);
    return () => clearTimeout(t);
  }, [phase]);
  return { on: phase === 'boot', done: phase === 'done', skip: () => setPhase('done') };
}

const C = CUES;
const P = pct;
// Every keyframe moves only transform and opacity. One run, END_MS long.
export const bootCSS = `
@keyframes tmb-line { 0% { transform: scaleX(0); } ${P(C.line[1])}, 100% { transform: scaleX(1); } }
@keyframes tmb-panel { 0%, ${P(C.panel[0])} { opacity: 1; transform: scaleY(0.004); } ${P(C.panel[1])} { opacity: 1; transform: scaleY(1); } ${P(C.flash[1])}, 100% { opacity: 0; transform: scaleY(1); } }
@keyframes tmb-black { 0%, ${P(C.black[1] - 1)} { opacity: 1; } ${P(C.black[1])}, 100% { opacity: 0; } }
@keyframes tmb-m13 { 0%, ${P(C.mosaic13[0] - 1)} { opacity: 0; } ${P(C.mosaic13[0])}, ${P(C.mosaic13[1] - 1)} { opacity: 1; } ${P(C.mosaic13[1])}, 100% { opacity: 0; } }
@keyframes tmb-m7 { 0%, ${P(C.mosaic7[0] - 1)} { opacity: 0; } ${P(C.mosaic7[0])}, ${P(C.mosaic7[1] - 1)} { opacity: 1; } ${P(C.mosaic7[1])}, 100% { opacity: 0; } }
@keyframes tmb-mos { 0%, ${P(C.mosaic7[1] - 1)} { opacity: 1; } ${P(C.mosaic7[1])}, 100% { opacity: 0; } }
@keyframes tmb-scan { 0%, ${P(C.scan[1] - 1)} { opacity: 1; } ${P(C.scan[1])}, 100% { opacity: 0; } }
@keyframes tmb-band { 0%, ${P(C.band[0])} { opacity: 0; transform: translateY(-80px); } ${P(C.band[0] + 1)} { opacity: 1; transform: translateY(-80px); } ${P(C.band[1])} { opacity: 1; transform: translateY(100%); } ${P(C.band[1] + 1)}, 100% { opacity: 0; transform: translateY(100%); } }
@keyframes tmb-tearA { 0%, ${P(C.tearA[0])} { transform: none; } ${P(C.tearA[0] + 1)} { transform: translateX(14px); } ${P(700)} { transform: translateX(-9px); } ${P(780)} { transform: translateX(5px); } ${P(C.tearA[1])}, 100% { transform: none; } }
@keyframes tmb-tearB { 0%, ${P(C.tearB[0])} { transform: none; } ${P(C.tearB[0] + 1)} { transform: translateX(-12px); } ${P(740)} { transform: translateX(7px); } ${P(C.tearB[1])}, 100% { transform: none; } }
@keyframes tmb-gm { 0%, ${P(C.jolt[0])} { opacity: 0; transform: none; } ${P(C.jolt[0] + 1)} { opacity: 0.85; transform: translateX(-4px); } ${P(C.jolt[0] + 40)} { opacity: 0.85; transform: translateX(3px); } ${P(C.jolt[0] + 80)} { opacity: 0.6; transform: translateX(-2px); } ${P(C.jolt[1])}, 100% { opacity: 0; transform: none; } }
@keyframes tmb-gc { 0%, ${P(C.jolt[0])} { opacity: 0; transform: none; } ${P(C.jolt[0] + 1)} { opacity: 0.85; transform: translateX(4px); } ${P(C.jolt[0] + 40)} { opacity: 0.85; transform: translateX(-3px); } ${P(C.jolt[0] + 80)} { opacity: 0.6; transform: translateX(2px); } ${P(C.jolt[1])}, 100% { opacity: 0; transform: none; } }
@keyframes tmb-jolt { 0%, ${P(C.jolt[0])} { transform: none; } ${P(C.jolt[0] + 1)} { transform: translate(-2px, 1px) skewX(-3deg); } ${P(C.jolt[0] + 40)} { transform: translate(2px, -1px) skewX(2deg); } ${P(C.jolt[0] + 80)} { transform: translateX(-1px); } ${P(C.jolt[1])}, 100% { transform: none; } }
`;

const run = (name, timing = 'linear') => `tmb-${name} ${END_MS}ms ${timing} both`;
const STEP = 'steps(1, end)';
const fill = { position: 'absolute', inset: 0 };
const SCANLINES = 'repeating-linear-gradient(180deg, rgba(0,0,0,0.18) 0 1px, transparent 1px 3px)';

// `markRef`: the wordmark, to put the mosaic's wordmark on it.
export function BootScreen({ markRef }) {
  const boxRef = useRef(null);
  const [place, setPlace] = useState(null);
  // One read at mount, before the first paint (the black covers it anyway).
  useLayoutEffect(() => {
    const box = boxRef.current?.getBoundingClientRect(), mark = markRef?.current?.getBoundingClientRect();
    if (box && mark) setPlace(mosaicPlacement(box.width, mark.top + mark.height / 2 - box.top));
  }, [markRef]);
  const p = place || mosaicPlacement(0, NaN);
  const mosaic = { position: 'absolute', left: 0, top: 0, width: place ? p.width : '100%', height: place ? p.height : '100%', transform: `translateY(${p.ty}px)`, imageRendering: 'pixelated', opacity: 0 };
  return (
    <div ref={boxRef} data-boot-glitch="" aria-hidden="true" style={{ ...fill, zIndex: 20, overflow: 'hidden', pointerEvents: 'none' }}>
      <style dangerouslySetInnerHTML={{ __html: bootCSS }}/>
      <div style={{ ...fill, animation: run('band') }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 80, background: 'linear-gradient(180deg, transparent, rgba(255,221,120,0.16) 60%, rgba(255,255,255,0.35) 96%, transparent)' }}/>
      </div>
      {/* The mosaic, cut straight to the real splash (no cross-fade, so
          nothing shows doubled). Its edge colour fills above and below it. */}
      <div style={{ ...fill, background: MOSAIC.edge, opacity: 0, animation: run('mos') }}>
        <img src={MOSAIC_7} alt="" decoding="async" style={{ ...mosaic, animation: run('m7') }}/>
        <img src={MOSAIC_13} alt="" decoding="async" style={{ ...mosaic, animation: run('m13') }}/>
      </div>
      <div style={{ ...fill, background: SCANLINES, opacity: 0, animation: run('scan') }}/>
      <div style={{ ...fill, background: '#000', animation: run('black') }}/>
      <div style={{ ...fill, background: '#fff', animation: run('panel', 'cubic-bezier(.6,0,.4,1)') }}/>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 2, animation: run('black') }}>
        <div style={{ width: '100%', height: 2, background: '#fff', animation: run('line', 'cubic-bezier(.2,.8,.2,1)') }}/>
      </div>
    </div>
  );
}

// Copies of the wordmark over it. `text` is the wordmark's own style; the
// children are its lines.
export function BootWordmark({ text, children }) {
  const copy = { ...fill, ...text, textShadow: 'none', pointerEvents: 'none' };
  return (
    <>
      <div aria-hidden="true" style={{ ...copy, clipPath: tearClip(TEARS.a), animation: run('tearA', STEP) }}>{children}</div>
      <div aria-hidden="true" style={{ ...copy, clipPath: tearClip(TEARS.b), animation: run('tearB', STEP) }}>{children}</div>
      <div aria-hidden="true" style={{ ...copy, color: '#ff005a', opacity: 0, animation: run('gm', STEP) }}>{children}</div>
      <div aria-hidden="true" style={{ ...copy, color: '#00e1ff', opacity: 0, animation: run('gc', STEP) }}>{children}</div>
    </>
  );
}

// While the boot runs: the jolt moves the wordmark's box (the wordmark and
// its copies together, so no slice is left behind), and the wordmark itself
// has holes where the torn slices are.
export const BOOT_WORDMARK_ANIMATION = run('jolt', STEP);
export const BOOT_WORDMARK_CLIP = tearHoles();
