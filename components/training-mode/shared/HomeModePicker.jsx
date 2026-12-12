import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import SafeImage from '../SafeImage';
import { modeTabsCSS } from './ModeTabs';
import { openScreen } from './OpenCapsule';

// Home's mode picker, "Joined Tabs" (owner, 2026-11-30, layout B3): the FIT
// MODE | FIGHT MODE tabs of the Fit and Fight pages (shared/ModeTabs, its own
// classes) sitting straight on one art block cut by a slanted diagonal. The
// picked side is wider (60/40), shows its reveal art, its edge and glow and a
// TAP TO GO tag, and its tab runs straight into it like a folder tab.
//   - a TAB only moves the highlight (kept on this phone; FIT by default);
//   - a CARD, either side, even the narrow one, lights up for a moment and
//     then opens that mode (onGo('fit' | 'fight')).
// Each card is one tap area: the button holds the glow, and its clipped art is
// what takes the tap, so the two never steal each other's taps along the cut.
// The geometry is measured (a ResizeObserver on the block), the way the
// approved mock-up draws it: the cut leans by min(34px, 9% of the width) and
// leaves a 16px gap.

const PICK_KEY = 'tm_home_mode_pick';
const loadPick = () => { try { return localStorage.getItem(PICK_KEY) === 'fight' ? 'fight' : 'fit'; } catch { return 'fit'; } };
const savePick = (k) => { try { localStorage.setItem(PICK_KEY, k); } catch { /* storage */ } };

const MODES = {
  fit: { label: 'FIT MODE', word: 'FIT', sub: 'Strength · quick workouts · conditioning', edge: '#B794FF', rest: 'rgba(176,140,255,.55)' },
  fight: { label: 'FIGHT MODE', word: 'FIGHT', sub: 'Combat skills · technique · fight conditioning', edge: '#7EA6FF', rest: 'rgba(91,141,255,.55)' },
};
const GAP = 16;
const FLASH_MS = 500;
// The FIGHT MODE card as a capsule's origin (switch simplify.capsule): its box
// on the stage (the card's own box is the whole stage, cut by a clip-path), its
// copy riding on the halves inside an .hmp (its CSS needs one).
export function fightCardOrigin() {
  const stage = typeof document !== 'undefined' && document.querySelector('[data-guide="home-modes"] .hmp-stage');
  const btn = stage?.querySelector('.mc.fight');
  if (!btn) return null;
  const sr = stage.getBoundingClientRect();
  const w = sr.width;
  const x = w * (btn.classList.contains('cur') ? 0.4 : 0.6);
  const left = sr.left + x - Math.min(34, w * 0.09) + GAP / 2;
  return { rect: { left, top: sr.top, width: sr.right - left, height: sr.height }, face: stage, faceWrap: 'hmp', hide: btn, bg: '#07060c' };
}
const reducedMotion = () => { try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

const CSS = `
.hmp { display: flex; flex-direction: column; min-height: 0; }
.hmp .mt { height: var(--hm-tabs-h, 50px); border-radius: 16px 16px 0 0; border-bottom: 0; }
.hmp .mt-tab .mt-bar { display: none !important; }
.hmp-stage { position: relative; flex: 1 1 auto; min-height: 0; }
.hmp .mc { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; background: none; cursor: pointer;
  pointer-events: none; outline: none; -webkit-tap-highlight-color: transparent; transition: filter .25s; text-align: left; }
.hmp .mc .clip { position: absolute; inset: 0; overflow: hidden; background: #07060c; pointer-events: auto; transition: clip-path .35s ease; }
.hmp .mc img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; transition: opacity .35s ease, transform .5s ease; }
.hmp .mc .sil { opacity: .6; filter: brightness(.75); }
.hmp .mc .rev { opacity: 0; transform: scale(1.04); }
.hmp .mc:hover .rev, .hmp .mc:focus-visible .rev, .hmp .mc.cur .rev, .hmp .mc.go .rev { opacity: .9; transform: none; }
.hmp .mc:hover .sil, .hmp .mc:focus-visible .sil, .hmp .mc.cur .sil, .hmp .mc.go .sil { opacity: 0; }
.hmp .mc .shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(8,6,16,0) 50%, rgba(8,6,16,.75) 78%, rgba(8,6,16,.95) 100%); }
.hmp .mc .name { position: absolute; bottom: 12px; font: italic 900 22px/0.95 'Orbitron', sans-serif; letter-spacing: .02em; color: #fff;
  -webkit-text-stroke: 1px rgba(0,0,0,.6); text-shadow: 0 2px 0 #1b0f33, 0 0 12px rgba(0,0,0,.8); }
.hmp .mc.fit .name { left: 14px; } .hmp .mc.fight .name { right: 14px; text-align: right; }
.hmp .mc.fit .name em { color: #D2BCFF; font-style: inherit; } .hmp .mc.fight .name em { color: #8FB4FF; font-style: inherit; }
.hmp .mc .sub { display: block; margin-top: 5px; font: 600 8.5px 'Chakra Petch', sans-serif; letter-spacing: .12em; text-transform: uppercase;
  color: #d9d4ec; -webkit-text-stroke: 0; text-shadow: none; font-style: normal; }
.hmp .mc:not(.cur) .name { font-size: 16px; } .hmp .mc:not(.cur) .sub { display: none; }
/* Short cards (a busy day on a small phone): the name alone, clear of the tag. */
.hmp-stage.short .mc .sub { display: none; }
.hmp-stage.short .mc .name { bottom: 9px; }
/* Thinner still: the name alone, no tag over it. */
.hmp-stage.tiny .mc .go-tag { display: none; }
.hmp-stage.tiny .mc .name { bottom: 6px; }
.hmp .mc .go-tag { position: absolute; top: 10px; padding: 4px 9px; border-radius: 99px; color: #fff; font: 800 9px 'Orbitron', sans-serif;
  letter-spacing: .14em; opacity: 0; transition: opacity .25s; white-space: nowrap; }
.hmp .mc.fit .go-tag { left: 12px; background: linear-gradient(180deg,#C4A8FF,#7B4DF2); }
.hmp .mc.fight .go-tag { right: 12px; background: linear-gradient(180deg,#8FB4FF,#2458E0); }
.hmp .mc.cur .go-tag { opacity: 1; }
.hmp .mc.fit.cur { filter: drop-shadow(0 0 10px rgba(157,108,255,.8)) drop-shadow(0 0 3px rgba(242,190,69,.45)); }
.hmp .mc.fight.cur { filter: drop-shadow(0 0 10px rgba(61,123,255,.8)) drop-shadow(0 0 3px rgba(242,190,69,.45)); }
.hmp .mc:hover, .hmp .mc:focus-visible, .hmp .mc.go { z-index: 2; filter: drop-shadow(0 0 10px rgba(157,108,255,.75)) drop-shadow(0 0 3px rgba(242,190,69,.6)); }
.hmp-stage.picking .mc:not(.go) { filter: brightness(.45) saturate(.6); }
.hmp .mc.go .clip { animation: hmp-flash .5s ease-out; }
@keyframes hmp-flash { 0% { filter: brightness(1) } 25% { filter: brightness(1.9) } 100% { filter: brightness(1.05) } }
.hmp .frame { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; z-index: 3; }
.hmp .frame polygon { fill: none; stroke-width: 2; stroke-linejoin: round; transition: stroke .2s; }
/* The edge: the picked side's own colour, gold under a pointer, keyboard focus or a tap. */
.hmp-stage:has(.mc.fit:hover) .fr-fit, .hmp-stage:has(.mc.fit:focus-visible) .fr-fit, .hmp-stage:has(.mc.fit.go) .fr-fit,
.hmp-stage:has(.mc.fight:hover) .fr-fight, .hmp-stage:has(.mc.fight:focus-visible) .fr-fight, .hmp-stage:has(.mc.fight.go) .fr-fight { stroke: #F2BE45 !important; }
.hmp-stage:has(.mc:focus-visible) .frame polygon { stroke-width: 3; }
@media (prefers-reduced-motion: reduce) { .hmp .mc .clip, .hmp .mc img { transition: none; } .hmp .mc.go .clip { animation: none; } }
`;

export default function HomeModePicker({ onGo, capsule }) {
  const [cur, setCur] = useState(loadPick);
  const [going, setGoing] = useState(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const stageRef = useRef(null);
  const timer = useRef(null);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const read = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }));
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pickTab = (k) => { if (going) return; setCur(k); savePick(k); };
  const open = (k) => {
    if (going) return;
    // FIGHT MODE opens as a quiet capsule (0.5 s, no flash) and the Fight hub closes back into it.
    if (capsule && k === 'fight') { savePick(k); openScreen({ key: 'fight', origin: fightCardOrigin(), go: () => onGo?.(k), quiet: true, back: fightCardOrigin }); return; }
    setCur(k); savePick(k); setGoing(k);
    timer.current = setTimeout(() => { setGoing(null); onGo?.(k); }, reducedMotion() ? 150 : FLASH_MS);
  };

  // The cut, from the approved mock-up's paint().
  const { w, h } = box;
  const x = w * (cur === 'fit' ? 0.6 : 0.4);
  const k = Math.min(34, w * 0.09);
  const L = [[0, 0], [x + k - GAP / 2, 0], [x - k - GAP / 2, h], [0, h]];
  const R = [[x + k + GAP / 2, 0], [w, 0], [w, h], [x - k + GAP / 2, h]];
  const clip = (pts) => `polygon(${pts.map((p) => `${p[0]}px ${p[1]}px`).join(',')})`;
  const pts = (p) => p.map((q) => q.join(',')).join(' ');
  const nameMax = { fit: Math.max(80, x - k - 24), fight: Math.max(80, w - x - k - 24) };
  const stroke = (m) => (cur === m ? MODES[m].edge : MODES[m].rest);

  const tab = (m) => (
    <button key={m} type="button" className={`mt-tab ${m}${cur === m ? ' on' : ''}`} aria-pressed={cur === m} onClick={() => pickTab(m)} style={{ font: 'inherit' }}>
      <span>{MODES[m].label}</span>
      <i className="mt-bar" aria-hidden="true"/>
    </button>
  );
  const card = (m, poly) => (
    <button key={m} type="button" className={`mc ${m}${cur === m ? ' cur' : ''}${going === m ? ' go' : ''}`} aria-label={MODES[m].label} onClick={() => open(m)}>
      <span className="clip" style={w ? { clipPath: clip(poly) } : undefined}>
        <SafeImage className="sil" src={`/static/revamp/hub-${m}-silhouette.webp`} alt=""/>
        <SafeImage className="rev" src={`/static/revamp/hub-${m}-reveal.webp`} alt=""/>
        <span className="shade"/>
        <span className="name" style={{ maxWidth: nameMax[m] }}><em>{MODES[m].word}</em><br/>MODE<span className="sub">{MODES[m].sub}</span></span>
        <span className="go-tag" aria-hidden="true">TAP TO GO ▶</span>
      </span>
    </button>
  );

  return (
    <div data-guide="home-modes" className="hmp hm-picker">
      <style dangerouslySetInnerHTML={{ __html: modeTabsCSS + CSS }}/>
      <nav className="mt" aria-label="Highlight a mode">{tab('fit')}{tab('fight')}</nav>
      <div ref={stageRef} className={`hmp-stage${going ? ' picking' : ''}${h && h < 150 ? ' short' : ''}${h && h < 84 ? ' tiny' : ''}`}>
        {card('fit', L)}
        {card('fight', R)}
        {w > 0 && (
          <svg className="frame" aria-hidden="true">
            <polygon className="fr-fit" points={pts(L)} style={{ stroke: stroke('fit') }}/>
            <polygon className="fr-fight" points={pts(R)} style={{ stroke: stroke('fight') }}/>
          </svg>
        )}
      </div>
    </div>
  );
}
