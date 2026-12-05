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

// The guide card's room under the example: the app's tab-bar reserve (70)
// and a card of up to ~175 px with its gaps (ScreenGuide NAV_RESERVE, NEED).
const TOP = 12;
const CARD_ROOM = 70 + 175 + 42;
const APP_COL_W = 440;
// The ghost screen is a full page; it is drawn at a phone's size and scaled.
const GHOST_BOX = { width: 390, height: 700 };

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
      <div style={{ position: 'relative', ...GHOST_BOX, overflow: 'hidden', borderRadius: 18 }}>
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
  const boxH = Math.max(220, view.vh - TOP - CARD_ROOM);
  const TAG_H = 24;
  const scale = natural ? Math.min(1, boxW / natural.w, (boxH - TAG_H) / natural.h) : 1;
  const shownH = natural ? Math.ceil(natural.h * scale) + TAG_H : boxH;

  return (
    <OverlayPortal>
      <div aria-hidden data-guide-demo={kind} style={{
        position: 'fixed', inset: 0, zIndex: 1150, pointerEvents: 'none',
        // Near-solid: inside the spotlight the screen under it must not show through.
        background: 'rgba(5,0,12,0.97)',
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
