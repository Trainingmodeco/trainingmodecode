import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { NAV_H } from '../Styles';
import { howTo } from '../data/exerciseHowTo';
import useBackGuard from '../hooks/useBackGuard';
import { LoopHowToHost } from './loopHowToHost';
import ExerciseLoop from './ExerciseLoop';

// The expanded view of an exercise loop (design approved 2026-12-09): the larger loop, the move's name, its kit and
// target muscles, and at most three bullets (SET UP, MOVE, TIPS: data/exerciseHowTo.js). Opened by tapping any loop tile
// (shared/ExerciseLoop.jsx), closed by its X, Escape, or a tap on the dimmed area; focus goes back to the tile.
//
// It never stops a workout and never touches the coach's voice. Inside a running player (a LoopHowToHost) it covers
// the top of the screen down to the player's controls (data-howto-keep="bottom"), which stay live, and shows the
// player's clock in a strip at its top. Nothing it renders is in the page's flow, so no screen under it can scroll.
//
// The loop is as large as the space allows: up to 240 px (the files are 480 px), down to 96 px on the shortest phone.
const VIOLET = '168,85,247';
const GOLD = '#fde047';
const HEAD = "'Orbitron',sans-serif";
const BODY = "'Rajdhani',sans-serif";
const MAX_LOOP = 240;
const MIN_LOOP = 96;

const CSS = `
@keyframes tm-howto-in { from { opacity: 0; } to { opacity: 1; } }
[data-loop-howto] { animation: tm-howto-in 140ms ease-out; }
@media (prefers-reduced-motion: reduce) { [data-loop-howto] { animation: none; } }
[data-loop-howto] button:focus-visible { outline: 2px solid ${GOLD}; outline-offset: 2px; }
`;

const stop = (e) => e.stopPropagation();

// Where the player's controls start (px from the top), or null outside a player.
function controlsTop(host) {
  if (!host || typeof document === 'undefined') return null;
  let top = null;
  document.querySelectorAll('[data-howto-keep="bottom"]').forEach((el) => {
    const r = el.getBoundingClientRect();
    // Controls already below the fold (a short phone, behind the player's MORE) keep nothing in view: then the how-to
    // stops above the tab bar, as it does outside a player.
    if (r.height > 0 && r.top > 0 && r.bottom <= window.innerHeight) top = top == null ? r.top : Math.min(top, r.top);
  });
  return top;
}

export default function LoopHowTo({ exercise, onClose }) {
  const host = useContext(LoopHowToHost);
  const info = useMemo(() => howTo(exercise), [exercise]);
  const closeRef = useRef(null);
  const regionRef = useRef(null);
  const panelRef = useRef(null);
  const [bottomAt, setBottomAt] = useState(() => controlsTop(host));
  const [loopPx, setLoopPx] = useState(160);
  const strip = host?.strip || null;

  useEffect(() => { closeRef.current?.focus(); }, []);
  // Android Back closes the panel first (it is armed last, so it gets the press before a player's End prompt under it).
  // The panel only mounts while open, so the guard is held exactly while it is open.
  useBackGuard(onClose);

  // Follow the controls and the phone turning.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const read = () => setBottomAt(controlsTop(host));
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [host]);

  // The loop takes what the words leave: the region's height less everything in the panel but the loop.
  useLayoutEffect(() => {
    const region = regionRef.current;
    const panel = panelRef.current;
    if (!region || !panel) return undefined;
    const fit = () => {
      const cs = getComputedStyle(region);
      const room = region.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const rest = panel.offsetHeight - loopPx;
      const wide = panel.clientWidth - 32;
      const next = Math.max(MIN_LOOP, Math.min(MAX_LOOP, wide, Math.floor(room - rest)));
      if (Math.abs(next - loopPx) > 1) setLoopPx(next);
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(region);
    return () => ro.disconnect();
  }, [loopPx, bottomAt, info]);

  if (typeof document === 'undefined') return null;
  const name = info?.name || exercise?.name || 'Exercise';
  const bottom = bottomAt != null && typeof window !== 'undefined'
    ? `${Math.max(0, Math.round(window.innerHeight - bottomAt + 6))}px`
    : NAV_H;

  return createPortal(
    <div
      data-loop-howto="true"
      onClick={stop} onPointerDown={stop} onTouchStart={stop} onMouseDown={stop}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); }}
      style={{ position: 'fixed', left: 0, right: 0, top: 0, bottom, zIndex: 1200, display: 'flex', flexDirection: 'column' }}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }}/>
      <button type="button" tabIndex={-1} aria-label="Close how-to" onClick={onClose} style={{
        position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'pointer',
        background: 'rgba(7,2,15,0.78)', backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)',
      }}/>
      {strip && (
        <div aria-hidden="true" data-howto-strip="true" style={{
          position: 'relative', flex: 'none', display: 'flex', alignItems: 'center', gap: 12, boxSizing: 'border-box',
          minHeight: 52, padding: 'calc(env(safe-area-inset-top, 0px) + 6px) 16px 6px',
          background: 'rgba(7,2,15,0.92)', borderBottom: `1px solid rgba(${VIOLET},0.3)`, pointerEvents: 'none',
        }}>
          {strip.label && <span style={{ font: `700 11px ${HEAD}`, letterSpacing: '0.2em', color: GOLD }}>{strip.label}</span>}
          {strip.value && <span style={{ font: `900 26px/1 ${HEAD}`, color: '#fff', fontVariantNumeric: 'tabular-nums' }}>{strip.value}</span>}
          <span style={{ flex: 1 }}/>
          {strip.right && <span style={{ font: `700 12px ${HEAD}`, letterSpacing: '0.1em', color: '#ece4fa', whiteSpace: 'nowrap' }}>{strip.right}</span>}
        </div>
      )}
      <div ref={regionRef} style={{
        position: 'relative', flex: 1, minHeight: 0, boxSizing: 'border-box', overflowY: 'auto',
        display: 'flex', flexDirection: 'column', justifyContent: strip ? 'flex-start' : 'center',
        padding: strip ? '10px 12px' : 'calc(env(safe-area-inset-top, 0px) + 12px) 12px 12px', pointerEvents: 'none',
      }}>
        <div ref={panelRef} role="dialog" aria-modal="false" aria-labelledby="tm-howto-name" style={{
          pointerEvents: 'auto', width: '100%', maxWidth: 420, margin: '0 auto', boxSizing: 'border-box',
          display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 14px 16px',
          background: '#13072a', border: `1.5px solid rgba(${VIOLET},0.6)`, borderRadius: 20,
          boxShadow: `0 0 28px rgba(${VIOLET},0.32)`, color: '#ece4fa',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0, paddingTop: 6 }}>
              <h2 id="tm-howto-name" style={{ margin: 0, font: `900 16px/1.2 ${HEAD}`, letterSpacing: '0.03em', color: '#fff', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{name}</h2>
              {(info?.gear || info?.muscles) && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
                  {info.gear && <span data-howto-chip="gear" style={{ font: `700 10px ${HEAD}`, letterSpacing: '0.08em', color: GOLD, border: '1px solid rgba(253,224,71,0.55)', borderRadius: 6, padding: '4px 7px' }}>{info.gear}</span>}
                  {info.muscles && <span data-howto-chip="muscles" style={{ font: `700 10px ${HEAD}`, letterSpacing: '0.08em', color: '#d6c2ff', border: `1px solid rgba(${VIOLET},0.55)`, borderRadius: 6, padding: '4px 7px' }}>{info.muscles}</span>}
                </div>
              )}
            </div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close how-to" style={{
              flex: 'none', width: 44, height: 44, borderRadius: 12, cursor: 'pointer', padding: 0,
              border: `1px solid rgba(${VIOLET},0.5)`, background: `rgba(${VIOLET},0.12)`, color: '#e2d2ff',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}><X size={18} strokeWidth={2.4} aria-hidden="true"/></button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <ExerciseLoop exercise={exercise} slug={exercise?.loop} size={loopPx} radius={18} glow expandable={false} allowPlay whenMissing="ghost"/>
          </div>
          {info?.bullets?.length > 0 && (
            <ul data-howto-bullets="true" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
              {info.bullets.map((b) => (
                <li key={b.label} style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
                  <span style={{ flex: 'none', width: 58, font: `700 10px ${HEAD}`, letterSpacing: '0.1em', color: GOLD }}>{b.label}</span>
                  <span style={{ font: `600 16px/1.25 ${BODY}` }}>{b.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
