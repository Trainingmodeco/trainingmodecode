import { useCallback, useEffect, useRef, useState } from 'react';
import SafeImage from '../SafeImage';

// GATE TRANSITION (concept, docs/retention/GATE-TRANSITION-CONCEPT.md): the
// owner's "elevator door" stage gate. Two thin gold lines drop through the
// middle, glow while the screen dims, the Training Mode logo lights up between
// them, the lines split like elevator doors (the logo splits with them) onto a
// hazy warm white, the white folds into a TV line and a spark, and the next
// screen is there. Plays over whatever is on screen; the navigation runs while
// the white covers everything, so no jump is seen.
//
// Transform and opacity only (WAAPI), no library. One duration scales every
// step; the steps below are fractions of the default 1100 ms.
// prefers-reduced-motion (or reduced: true): a 200 ms dim-and-back instead.
// Fail-safe: the overlay removes itself at duration + 300 ms whatever happens,
// and a navigation that throws is swallowed, so input is never held longer.

export const GATE_MS = 1100;
const LOGO = '/static/logo-mark.png'; // SafeImage serves the .webp
const GOLD = '#F2BE45';

// The timeline, in ms of the default 1100 (scaled to the chosen duration).
export const GATE_STEPS = {
  drop: [0, 250], // lines fall to full height
  glow: [250, 450], // lines glow, background dims
  logo: [450, 600], // logo lights up between the lines
  split: [600, 850], // doors open onto the white
  haze: [850, 950], // dim white haze fills the screen; navigation runs here (COVER)
  spark: [950, 1065], // white folds to a TV line and a faint white spark; the next screen
};
export const COVER_MS = 880;

const f = (ms) => ms / GATE_MS; // offset in the keyframe list

function reducedMotionPreferred() {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

// The keyframes of every layer, built at play time (the split needs the width).
function plan(w) {
  const out = w / 2 + 24; // a door line's travel to just past the screen edge
  const gap = 5; // each line sits 5 px from the centre
  return {
    dim: [
      { opacity: 0, offset: 0 }, { opacity: 0, offset: f(250) }, { opacity: 0.74, offset: f(450) },
      { opacity: 0.74, offset: f(900) }, { opacity: 0, offset: f(920) }, { opacity: 0, offset: 1 },
    ],
    lineL: [
      { transform: `translate3d(${-gap}px,-101%,0)`, offset: 0, easing: 'cubic-bezier(.55,0,.9,.4)' },
      { transform: `translate3d(${-gap}px,0,0)`, offset: f(250) },
      { transform: `translate3d(${-gap}px,0,0)`, offset: f(600), easing: 'cubic-bezier(.6,0,.2,1)' },
      { transform: `translate3d(${-out}px,0,0)`, offset: f(850) },
      { transform: `translate3d(${-out}px,0,0)`, offset: 1 },
    ],
    lineR: [
      { transform: `translate3d(${gap}px,-101%,0)`, offset: 0, easing: 'cubic-bezier(.55,0,.9,.4)' },
      { transform: `translate3d(${gap}px,0,0)`, offset: f(250) },
      { transform: `translate3d(${gap}px,0,0)`, offset: f(600), easing: 'cubic-bezier(.6,0,.2,1)' },
      { transform: `translate3d(${out}px,0,0)`, offset: f(850) },
      { transform: `translate3d(${out}px,0,0)`, offset: 1 },
    ],
    glow: [
      { opacity: 0, offset: 0 }, { opacity: 0.15, offset: f(250) }, { opacity: 1, offset: f(450) },
      { opacity: 1, offset: f(850) }, { opacity: 0, offset: f(900) }, { opacity: 0, offset: 1 },
    ],
    logoL: [
      { opacity: 0, transform: 'translate3d(0,0,0) scale(.86)', offset: 0 },
      { opacity: 0, transform: 'translate3d(0,0,0) scale(.86)', offset: f(450) },
      { opacity: 1, transform: 'translate3d(0,0,0) scale(1)', offset: f(600), easing: 'cubic-bezier(.6,0,.2,1)' },
      { opacity: 1, transform: `translate3d(${-out}px,0,0) scale(1)`, offset: f(850) },
      { opacity: 0, transform: `translate3d(${-out}px,0,0) scale(1)`, offset: f(870) },
      { opacity: 0, offset: 1 },
    ],
    logoR: [
      { opacity: 0, transform: 'translate3d(0,0,0) scale(.86)', offset: 0 },
      { opacity: 0, transform: 'translate3d(0,0,0) scale(.86)', offset: f(450) },
      { opacity: 1, transform: 'translate3d(0,0,0) scale(1)', offset: f(600), easing: 'cubic-bezier(.6,0,.2,1)' },
      { opacity: 1, transform: `translate3d(${out}px,0,0) scale(1)`, offset: f(850) },
      { opacity: 0, transform: `translate3d(${out}px,0,0) scale(1)`, offset: f(870) },
      { opacity: 0, offset: 1 },
    ],
    // The light behind the doors: a full-screen warm white, opened from a
    // sliver at the centre with the doors, then folded to a TV line and a dot.
    haze: [
      { opacity: 0, transform: 'scale3d(.004,1,1)', offset: 0 },
      { opacity: 0, transform: 'scale3d(.004,1,1)', offset: f(560) },
      { opacity: 0.9, transform: 'scale3d(.03,1,1)', offset: f(600), easing: 'cubic-bezier(.6,0,.2,1)' },
      { opacity: 0.94, transform: 'scale3d(1,1,1)', offset: f(820) },
      { opacity: 1, transform: 'scale3d(1,1,1)', offset: f(850) }, // opaque: the swap under it is unseen
      { opacity: 1, transform: 'scale3d(1,1,1)', offset: f(950), easing: 'cubic-bezier(.7,0,.9,.5)' },
      { opacity: 1, transform: 'scale3d(1,.006,1)', offset: f(1010), easing: 'cubic-bezier(.5,0,.9,.6)' },
      { opacity: 0.7, transform: 'scale3d(.01,.006,1)', offset: f(1050) },
      { opacity: 0, transform: 'scale3d(0,.006,1)', offset: f(1060) },
      { opacity: 0, transform: 'scale3d(0,.006,1)', offset: 1 },
    ],
    spark: [
      { opacity: 0, transform: 'scale(0) rotate(0deg)', offset: 0 },
      { opacity: 0, transform: 'scale(0) rotate(0deg)', offset: f(1010) },
      { opacity: 0.22, transform: 'scale(1) rotate(15deg)', offset: f(1035), easing: 'cubic-bezier(.3,0,.7,1)' },
      { opacity: 0, transform: 'scale(.3) rotate(30deg)', offset: f(1065) },
      { opacity: 0, transform: 'scale(.3) rotate(30deg)', offset: 1 },
    ],
  };
}

const RM = { overlay: [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }] };

const fill = { position: 'absolute', inset: 0 };

// Plays once on mount. onCover runs the navigation; onDone removes it.
// seek: a test hook (the preview's capture) that pauses the clock: the parent
// gets a function (ms) => void that draws that moment and runs onCover past COVER.
// The light behind the doors: 'white' (the default, the owner's pick of 2026-12-17) or 'warm' (dim warm white)
// (a clean white haze, softened to grey at the edges so its peak stays modest).
export const GATE_LIGHTS = {
  warm: 'radial-gradient(ellipse 75% 60% at 50% 50%, #E2DAC6 0%, #C3B9A2 50%, #8E8470 100%)',
  white: 'radial-gradient(ellipse 75% 60% at 50% 50%, #FFFFFF 0%, #CCCCCC 45%, #7C7C7C 100%)',
};

export function GateTransition({ duration = GATE_MS, reduced = false, light = 'white', onCover, onDone, seek }) {
  const root = useRef(null);
  const refs = useRef({});
  const r = (k) => (el) => { refs.current[k] = el; };
  const [logoW] = useState(() => Math.round(Math.min(220, (typeof window !== 'undefined' ? window.innerWidth : 390) * 0.54)));

  useEffect(() => {
    const el = root.current;
    let covered = false;
    let finished = false;
    const cover = () => { if (covered) return; covered = true; try { onCover?.(); } catch { /* never trap the user */ } };
    const done = () => { if (finished) return; finished = true; cover(); onDone?.(); };
    if (!el || typeof el.animate !== 'function') { done(); return undefined; }
    const anims = [];
    let coverAt;
    let total;
    if (reduced) {
      total = 200;
      coverAt = 100;
      anims.push(refs.current.rm.animate(RM.overlay, { duration: total, fill: 'forwards', easing: 'ease-in-out' }));
    } else {
      total = duration;
      coverAt = (COVER_MS / GATE_MS) * duration;
      const p = plan(el.clientWidth || window.innerWidth);
      for (const k of ['dim', 'lineL', 'lineR', 'logoL', 'logoR', 'haze', 'spark']) {
        anims.push(refs.current[k].animate(p[k], { duration, fill: 'forwards' }));
      }
      for (const g of ['glowL', 'glowR']) anims.push(refs.current[g].animate(p.glow, { duration, fill: 'forwards' }));
    }
    if (seek) {
      anims.forEach((a) => a.pause());
      seek((ms) => { anims.forEach((a) => { a.currentTime = Math.min(ms, total); }); if (ms >= coverAt) cover(); });
      return () => anims.forEach((a) => a.cancel());
    }
    const t1 = setTimeout(cover, coverAt);
    const t2 = setTimeout(done, total);
    const t3 = setTimeout(done, total + 300); // fail-safe
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); anims.forEach((a) => a.cancel()); };
    // One play per mount: the parent remounts it with a new key for each run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const half = logoW / 2;
  const line = (side) => (
    <div ref={r(side === 'L' ? 'lineL' : 'lineR')} style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 2, marginLeft: -1, willChange: 'transform', transform: 'translate3d(0,-101%,0)' }}>
      <div ref={r(side === 'L' ? 'glowL' : 'glowR')} style={{ position: 'absolute', top: 0, bottom: 0, left: -9, width: 20, opacity: 0, background: `linear-gradient(90deg, rgba(242,190,69,0) 0%, rgba(242,190,69,.55) 45%, rgba(255,236,170,.9) 50%, rgba(242,190,69,.55) 55%, rgba(242,190,69,0) 100%)` }} />
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${GOLD} 0%, #FFE9A8 50%, ${GOLD} 100%)` }} />
    </div>
  );
  const logoHalf = (side) => (
    <div ref={r(side === 'L' ? 'logoL' : 'logoR')} style={{ position: 'absolute', top: '50%', left: '50%', width: half, height: logoW * 1.12, marginTop: -logoW * 0.56, marginLeft: side === 'L' ? -half : 0, overflow: 'hidden', opacity: 0, willChange: 'transform,opacity', transformOrigin: side === 'L' ? '100% 50%' : '0% 50%' }}>
      <SafeImage src={LOGO} alt="" loading="eager" style={{ position: 'absolute', top: 0, left: side === 'L' ? 0 : -half, width: logoW, height: 'auto', filter: 'drop-shadow(0 0 14px rgba(242,190,69,.75))' }} />
    </div>
  );

  return (
    <div ref={root} aria-hidden="true" data-gate="" style={{ position: 'fixed', inset: 0, zIndex: 2147483000, overflow: 'hidden', pointerEvents: 'auto', contain: 'strict' }}>
      {reduced ? (
        <div ref={r('rm')} style={{ ...fill, background: '#07060C', opacity: 0 }} />
      ) : (
        <>
          <div ref={r('dim')} style={{ ...fill, background: '#05040A', opacity: 0 }} />
          <div ref={r('haze')} style={{ ...fill, opacity: 0, transform: 'scale3d(.004,1,1)', willChange: 'transform,opacity', background: GATE_LIGHTS[light] || GATE_LIGHTS.warm }} />
          {line('L')}
          {line('R')}
          {logoHalf('L')}
          {logoHalf('R')}
          <div ref={r('spark')} style={{ position: 'absolute', top: '50%', left: '50%', width: 56, height: 56, margin: '-28px 0 0 -28px', opacity: 0 }}>
            <svg viewBox="-60 -60 120 120" width="56" height="56" style={{ display: 'block' }}>
              <path d="M0-58C3-12 12-3 58 0C12 3 3 12 0 58C-3 12-12 3-58 0C-12-3-3-12 0-58Z" fill="#FFFFFF" />
            </svg>
          </div>
        </>
      )}
    </div>
  );
}

// Areas already entered through the gate this session (this page load).
const SEEN = new Set();
export const gateSeen = (area) => SEEN.has(area);
export const resetGateSession = () => SEEN.clear();

// useGate(): const { gate, gateNode } = useGate(); render {gateNode} once, then
// gate(() => router.push('/fight'), { area: 'fight' }) plays the gate and
// navigates under it. Once per area per session: an area already entered
// goes straight in (opts.oncePerArea: false, or o.always, plays it every time).
// opts.reduced overrides the system setting; opts.duration (ms) scales it;
// opts.light picks the light behind the doors ('warm' or 'white').
export function useGate(opts = {}) {
  const [run, setRun] = useState(null);
  // Warm the logo so the first gate never shows an empty middle.
  useEffect(() => { try { const i = new Image(); i.src = LOGO.replace(/\.png$/, '.webp'); } catch { /* no DOM */ } }, []);
  const gate = useCallback((navigate, o = {}) => {
    const once = o.always ? false : (opts.oncePerArea ?? true);
    if (once && o.area && SEEN.has(o.area)) { navigate(); return false; }
    if (o.area) SEEN.add(o.area);
    setRun((cur) => {
      if (cur) return cur; // one gate at a time: a double tap is ignored
      const reduced = o.reduced ?? opts.reduced ?? reducedMotionPreferred();
      return { id: Date.now(), navigate, reduced, light: o.light ?? opts.light ?? 'white', duration: o.duration ?? opts.duration ?? GATE_MS, seek: o.seek };
    });
    return true;
  }, [opts.reduced, opts.duration, opts.oncePerArea, opts.light]);
  const gateNode = run ? (
    <GateTransition
      key={run.id}
      duration={run.duration}
      light={run.light}
      reduced={run.reduced}
      onCover={run.navigate}
      onDone={() => setRun(null)}
      seek={run.seek}
    />
  ) : null;
  return { gate, gateNode, playing: !!run, end: () => setRun(null) };
}

export default GateTransition;
