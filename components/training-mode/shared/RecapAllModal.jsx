import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import OverlayPortal, { OVERLAY_Z } from './OverlayPortal';

// The round recap's "+N more rounds completed" line as a button that opens
// every round in a card centered over the screen (owner, 2026-12-09). The
// recap card lists only a few rounds so the end screen fits one phone screen;
// growing it in place would push the actions off the bottom, so the full list
// opens over the page instead and the page itself never scrolls.
//
// The card zooms out of the button (transform-origin at the button, scale
// 0.08 -> 1 in 0.32s) and back into it on close; under prefers-reduced-motion
// it only fades (0.1s). It closes by its X, a tap on the scrim, Escape and the
// Android Back button: opening pushes one history entry, Back pops it and
// closes the card, and a close by any other way takes the entry back off.
//
//   <RecapAllModal items={rounds} hidden={n} title="ROUND RECAP" unit="round"
//     renderRow={(r, i) => ...}/>
// Renders nothing when no item is hidden.

const ZOOM_MS = 320;
const FADE_MS = 100;
const HIST_KEY = 'tmRecapModal';

const CSS = `
.rcm-more { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 36px; margin-top: 4px; padding: 0 12px; box-sizing: border-box; background: rgba(168,85,247,0.14); border: 1px solid rgba(168,85,247,0.45); border-radius: 8px; color: #e9ddf5; font: 600 11px 'Rajdhani',sans-serif; letter-spacing: 0.02em; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.rcm-more.rcm-side { flex-direction: column; justify-content: center; align-items: flex-end; gap: 2px; width: auto; min-height: 44px; margin-top: 0; padding: 4px 10px; text-align: right; }
.rcm-more:focus-visible { outline: 2px solid #fde047; outline-offset: 2px; }
.rcm-more i { font: 800 8.5px 'Orbitron',sans-serif; font-style: normal; color: #fde047; letter-spacing: 0.12em; white-space: nowrap; flex-shrink: 0; }
.rcm-wrap { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; padding: 0 24px; box-sizing: border-box; }
.rcm-scrim { position: absolute; inset: 0; background: rgba(0,0,0,0.6); opacity: 0; transition: opacity 0.25s; touch-action: none; }
.rcm-card { position: relative; width: 100%; max-width: 420px; box-sizing: border-box; display: flex; flex-direction: column;
  min-height: min(240px, calc(100vh - 48px)); max-height: min(calc(100vh - 32px), max(240px, 50vh));
  background: #1a0a2c; border: 1px solid rgba(168,85,247,0.5); border-radius: 18px; padding: 10px 12px 12px 14px; box-shadow: 0 18px 50px rgba(0,0,0,0.6);
  transform: scale(0.08); opacity: 0; transition: transform 0.32s cubic-bezier(.2,.9,.25,1), opacity 0.2s; }
@supports (height: 1dvh) { .rcm-card { min-height: min(240px, calc(100dvh - 48px)); max-height: min(calc(100dvh - 32px), max(240px, 50dvh)); } }
.rcm-wrap[data-phase="open"] .rcm-scrim { opacity: 1; }
.rcm-wrap[data-phase="open"] .rcm-card { transform: none; opacity: 1; }
.rcm-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.rcm-title { font: 700 9px 'Orbitron',sans-serif; color: #c4a4d8; letter-spacing: 0.16em; }
.rcm-x { flex-shrink: 0; width: 44px; height: 44px; margin: -4px -6px 0 0; display: flex; align-items: center; justify-content: center; background: transparent; border: 1px solid #6b46a0; border-radius: 10px; color: #e9ddf5; font: 700 16px sans-serif; cursor: pointer; }
.rcm-x:focus-visible { outline: 2px solid #fde047; outline-offset: 2px; }
.rcm-body { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.rcm-list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 8px; padding: 4px 0 6px; }
.rcm-fade { position: absolute; left: 0; right: 0; bottom: 0; height: 26px; pointer-events: none; background: linear-gradient(rgba(26,10,44,0), #1a0a2c); opacity: 0; transition: opacity 0.15s; }
.rcm-body[data-more="1"] .rcm-fade { opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .rcm-card { transform: none !important; transition: opacity 0.1s linear; }
  .rcm-scrim { transition: opacity 0.1s linear; }
}
`;

const reducedMotion = () => {
  try { return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
const ourEntry = () => {
  try { return !!window.history.state?.[HIST_KEY]; } catch { return false; }
};

export default function RecapAllModal({ items, hidden, renderRow, title = 'ROUND RECAP', unit = 'round', doneWord = 'completed', side = false }) {
  // phase: null (closed) | 'enter' (mounted small) | 'open' | 'exit' (zooming back)
  const [phase, setPhase] = useState(null);
  const btnRef = useRef(null);
  const cardRef = useRef(null);
  const closeRef = useRef(null);
  const listRef = useRef(null);
  const bodyRef = useRef(null);
  const timer = useRef(0);
  const openRef = useRef(false);
  const titleId = useId();

  const total = items.length;
  const plural = (n) => `${n} ${unit}${n === 1 ? '' : 's'}`;

  const open = useCallback(() => {
    if (openRef.current) return;
    openRef.current = true;
    clearTimeout(timer.current);
    try { window.history.pushState({ ...(window.history.state || {}), [HIST_KEY]: 1 }, ''); } catch { /* no history: Back just leaves */ }
    setPhase('enter');
  }, []);

  const close = useCallback((fromBack = false) => {
    if (!openRef.current) return;
    openRef.current = false;
    if (!fromBack && ourEntry()) { try { window.history.back(); } catch { /* ignore */ } }
    setPhase('exit');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setPhase(null);
      btnRef.current?.focus?.({ preventScroll: true });
    }, (reducedMotion() ? FADE_MS : ZOOM_MS) + 40);
  }, []);

  // Grow out of the button: put the card's transform origin on the button's
  // centre (measured untransformed), then let it run to full size.
  useLayoutEffect(() => {
    if (phase !== 'enter') return undefined;
    const card = cardRef.current; const b = btnRef.current;
    if (card && b) {
      const prev = card.style.transform;
      card.style.transition = 'none'; card.style.transform = 'none';
      const cr = card.getBoundingClientRect(); const br = b.getBoundingClientRect();
      card.style.transformOrigin = `${br.left + br.width * 0.8 - cr.left}px ${br.top + br.height / 2 - cr.top}px`;
      card.style.transform = prev;
      void card.offsetWidth; // the small state is painted before it grows
      card.style.transition = '';
    }
    const r = requestAnimationFrame(() => { setPhase((p) => (p === 'enter' ? 'open' : p)); });
    return () => cancelAnimationFrame(r);
  }, [phase]);

  // Focus into the card once it is up.
  useEffect(() => {
    if (phase === 'enter') closeRef.current?.focus?.({ preventScroll: true });
  }, [phase]);

  // While it is up: Escape and Back close it, Tab stays inside it, and the
  // page behind it does not scroll.
  const shown = phase !== null;
  useEffect(() => {
    if (!shown) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') {
        const card = cardRef.current;
        const f = card ? [...card.querySelectorAll('button,[href],[tabindex]:not([tabindex="-1"])')] : [];
        if (!f.length) { e.preventDefault(); return; }
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
      }
    };
    const onPop = () => { if (!ourEntry()) close(true); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    const de = document.documentElement; const bd = document.body;
    const prev = [de.style.overflow, bd.style.overflow];
    de.style.overflow = 'hidden'; bd.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      de.style.overflow = prev[0]; bd.style.overflow = prev[1];
    };
  }, [shown, close]);

  // Leaving the screen while it is open takes its history entry with it.
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (openRef.current && ourEntry()) { try { window.history.back(); } catch { /* ignore */ } }
    openRef.current = false;
  }, []);

  // The bottom fade shows while there is more list below.
  const syncFade = useCallback(() => {
    const l = listRef.current; const b = bodyRef.current;
    if (!l || !b) return;
    b.setAttribute('data-more', l.scrollHeight - l.clientHeight - l.scrollTop > 2 ? '1' : '0');
  }, []);
  useLayoutEffect(() => { if (shown) syncFade(); }, [shown, syncFade]);

  if (!(hidden > 0)) return null;
  return (
    <>
      <style>{CSS}</style>
      <button
        ref={btnRef}
        type="button"
        className={side ? 'rcm-more rcm-side' : 'rcm-more'}
        data-ui="recap-see-all"
        aria-haspopup="dialog"
        aria-expanded={shown && phase !== 'exit'}
        aria-label={`Show all ${plural(total)}`}
        onClick={open}
      >
        <span>+{hidden} more {unit}{hidden === 1 ? '' : 's'}{side ? '' : ` ${doneWord}`}</span>
        <i aria-hidden="true">▾ SEE ALL</i>
      </button>
      {shown && (
        <OverlayPortal>
          <div className="rcm-wrap" data-ui="recap-modal" data-phase={phase} style={{ zIndex: OVERLAY_Z }}>
            <div className="rcm-scrim" data-ui="recap-scrim" aria-hidden="true" onClick={() => close()}/>
            <div ref={cardRef} className="rcm-card" role="dialog" aria-modal="true" aria-labelledby={titleId}>
              <div className="rcm-head">
                <span id={titleId} className="rcm-title">{title} · {plural(total).toUpperCase()}</span>
                <button ref={closeRef} type="button" className="rcm-x" aria-label="Close round list" onClick={() => close()}>✕</button>
              </div>
              <div ref={bodyRef} className="rcm-body" data-more="0">
                <div ref={listRef} className="rcm-list" data-ui="recap-modal-list" onScroll={syncFade}>
                  {items.map((it, i) => renderRow(it, i))}
                </div>
                <div className="rcm-fade" aria-hidden="true"/>
              </div>
            </div>
          </div>
        </OverlayPortal>
      )}
    </>
  );
}
