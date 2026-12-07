import { useLayoutEffect, useRef, useState, useEffect } from 'react';
import OverlayPortal from './OverlayPortal';
import { RustyCard } from '../retention/ui/RustyPopup';
import GhostChallenge from '../GhostChallenge';
import { demoChallenge, demoStakes, demoSex, DEMO_DAYS_AWAY } from './guideDemos';

// A guide step's live example (shared/guideDemos.js): the REAL pop-up, drawn
// through its own component so it can never drift from what the athlete
// meets, tagged EXAMPLE, at the top of the screen with the guide card below
// it. The guide's overlay (z 1200) sits over this layer (z 1150), so none of
// the pop-up's buttons can be pressed: NEXT, BACK and ✕ on the guide card are
// the only controls, and closing the guide removes the example.
//
// `GuideDemoContent` is the pop-up alone (no portal, no sizing), for the
// test's renderer; the default export is the layer the guide hosts.

// The guide card's room under the example. The demo layer is opaque and covers
// the app's tab bar, and ScreenGuide drops its nav reserve on a demo step (it
// keeps only its EDGE), so the example takes everything above the card: the
// card's MEASURED height, its 14 px gap, ScreenGuide's 24 px of slack, the
// spotlight's 6 px pad and the bottom EDGE (ScreenGuide roomBelow / NEED).
const TOP = 12;
const EDGE = 12;
const CARD_EST_H = 160;
const cardRoom = (cardH) => cardH + 14 + 24 + 6 + EDGE + 2;
// Below this the example would be a sliver: the card is centred over it instead
// (only on a window shorter than any phone held upright, ~440 px).
const MIN_BOX_H = 200;
const APP_COL_W = 440;
// The ghost screen is a full page, drawn at a phone's width and scaled. Its
// height is the least each form needs with nothing clipped (the test checks
// it), so it scales as little as it can: the stakes modal's art shrinks to its
// minimum, and on a short window (GhostChallenge's own SHORT_SCREEN, under
// 560) the stakes modal drops its art, as the real one does there.
const GHOST_W = 390;
const ghostH = (stakes) => (stakes ? (typeof window !== 'undefined' && window.innerHeight < 560 ? 460 : 562) : 600);

export function GuideDemoContent({ kind, sex }) {
  const s = demoSex(sex);
  // Built once per mount: the example ghost and its stakes never change under it.
  const [challenge] = useState(() => demoChallenge());
  if (kind === 'rusty' || kind === 'revive') {
    // key: the REVIVE beat mounts a fresh card, so the burst plays as it opens.
    return (
      <div style={{ width: 340 }}>
        <RustyCard key={kind} sex={s} daysSince={DEMO_DAYS_AWAY} reviving={kind === 'revive'}/>
      </div>
    );
  }
  if (kind === 'ghost' || kind === 'ghost_stakes') {
    const stakes = kind === 'ghost_stakes';
    return (
      <div data-guide-demo-box style={{ position: 'relative', width: GHOST_W, height: ghostH(stakes), overflow: 'hidden', borderRadius: 18 }}>
        <GhostChallenge key={kind} inline view="challenge" challenge={challenge} gender={s}
          forceStakes={stakes} stakesPreview={stakes ? demoStakes() : undefined}/>
      </div>
    );
  }
  return null;
}

export default function GuideDemo({ kind, sex }) {
  const innerRef = useRef(null);
  const [view, setView] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 390,
    vh: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  const [natural, setNatural] = useState(null);
  // The guide card's real height (ScreenGuide's bubble for this step): it is
  // mounted by the host next to this layer, so it is looked for each frame
  // until it is there, then watched. Read-only: nothing is written anywhere.
  const [cardH, setCardH] = useState(CARD_EST_H);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    let raf = 0; let ro = null; let tries = 0;
    const find = () => {
      const el = document.querySelector('[data-step-target="guide-demo"]');
      if (!el) { if (tries++ < 120) raf = requestAnimationFrame(find); return; }
      const read = () => { const h = Math.round(el.getBoundingClientRect().height); if (h > 0) setCardH((p) => (p === h ? p : h)); };
      read();
      if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(read); ro.observe(el); }
    };
    find();
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
  }, [kind]);
  useEffect(() => {
    const onResize = () => setView({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return undefined;
    const read = () => setNatural((p) => (p && p.w === el.offsetWidth && p.h === el.offsetHeight ? p : { w: el.offsetWidth, h: el.offsetHeight }));
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [kind]);
  if (!kind) return null;

  const colW = Math.min(view.vw, APP_COL_W);
  const boxW = colW - 24;
  const boxH = Math.max(MIN_BOX_H, view.vh - TOP - cardRoom(cardH));
  const TAG_H = 24;
  const scale = natural ? Math.min(1, boxW / natural.w, (boxH - TAG_H) / natural.h) : 1;
  const shownH = natural ? Math.ceil(natural.h * scale) + TAG_H : boxH;

  return (
    <OverlayPortal>
      {/* inert: a picture only. Its real buttons can be neither tapped nor
          reached by the keyboard (Tab), and a screen reader skips it. */}
      <div inert aria-hidden data-guide-demo={kind} data-guide-demo-scale={scale.toFixed(3)} style={{
        position: 'fixed', inset: 0, zIndex: 1150, pointerEvents: 'none',
        // Solid: inside the spotlight the screen under it must not show through.
        background: '#05000c',
      }}>
        {/* The spotlight's target: the example and its tag, nothing else. */}
        <div data-guide="guide-demo" style={{
          position: 'absolute', top: TOP, left: '50%', transform: 'translateX(-50%)',
          width: natural ? Math.ceil(natural.w * scale) : boxW, height: shownH,
          display: 'flex', flexDirection: 'column', alignItems: 'center',
        }}>
          <div style={{
            height: TAG_H - 6, marginBottom: 6, padding: '0 10px', borderRadius: 99, display: 'flex', alignItems: 'center',
            background: 'rgba(253,224,71,0.14)', border: '1px solid rgba(253,224,71,0.7)', color: '#fde047',
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9, letterSpacing: '0.18em',
          }}>EXAMPLE</div>
          <div style={{ width: natural ? Math.ceil(natural.w * scale) : boxW, height: natural ? Math.ceil(natural.h * scale) : boxH - TAG_H, position: 'relative' }}>
            <div ref={innerRef} style={{ position: 'absolute', top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: '0 0', visibility: natural ? 'visible' : 'hidden' }}>
              <GuideDemoContent kind={kind} sex={sex}/>
            </div>
          </div>
        </div>
      </div>
    </OverlayPortal>
  );
}
