import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import OverlayPortal, { OVERLAY_Z } from './OverlayPortal';
import { HEAD, GOLD } from './FitSetupKit';
import { NAV_H } from '../Styles';

// A modal that opens from the middle of the screen (the simplified Quick
// Mission's CUSTOM, switch simplify.qm). No fade: it is uncovered by a
// clip-path that starts as a line and opens to its edges, and the X closes it
// back the same way. With reduced motion it appears and goes at once.
//
//   variant 'full'  (default) fills the whole page, opening from the middle line
//           'card'  a card with a margin over a dim scrim (a tap on the scrim closes)
//           'grow'  opens out of the box that was tapped (`origin`, an element)
//
// Sheets opened from inside (OVERLAY_Z, later in the body) paint over it.
const css = `
.gm-in { animation: gmOpen .36s cubic-bezier(.2,.8,.2,1) both; }
.gm-out { animation: gmClose .28s cubic-bezier(.5,0,.8,.3) both; }
@keyframes gmOpen { from { clip-path: var(--gm-from); } to { clip-path: var(--gm-to); } }
@keyframes gmClose { from { clip-path: var(--gm-to); } to { clip-path: var(--gm-from); } }
@media (prefers-reduced-motion: reduce) { .gm-in, .gm-out { animation: none; } }
`;
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export default function GrowModal({ title, onClose, variant = 'full', origin, children, guide }) {
  const [closing, setClosing] = useState(false);
  const boxRef = useRef(null);
  const closeRef = useRef(null);
  // Where it opens from, measured once when it opens.
  const [from] = useState(() => {
    if (variant === 'grow' && origin?.getBoundingClientRect) {
      const r = origin.getBoundingClientRect();
      return `inset(${Math.round(r.top)}px ${Math.round(window.innerWidth - r.right)}px ${Math.round(window.innerHeight - r.bottom)}px ${Math.round(r.left)}px round 12px)`;
    }
    return variant === 'card' ? 'inset(50% 0 50% 0 round 20px)' : 'inset(50% 0 50% 0)';
  });
  const to = variant === 'card' ? 'inset(0 0 0 0 round 20px)' : 'inset(0 0 0 0 round 0px)';
  const close = () => {
    if (closing) return;
    if (reduced()) { onClose(); return; }
    setClosing(true);
  };
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); origin?.focus?.({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const box = variant === 'card'
    ? { top: 'calc(env(safe-area-inset-top, 0px) + 40px)', left: 10, right: 10, bottom: `calc(${NAV_H} + 10px)`, borderRadius: 20, border: `1.5px solid ${GOLD}` }
    : { inset: 0 };
  return (
    <OverlayPortal>
      <style dangerouslySetInnerHTML={{ __html: css }}/>
      {variant === 'card' && <div onClick={close} style={{ position: 'fixed', inset: 0, zIndex: OVERLAY_Z - 1, background: 'rgba(5,2,10,.78)' }}/>}
      <div ref={boxRef} role="dialog" aria-modal="true" aria-label={title} data-guide={guide} data-variant={variant}
        className={closing ? 'gm-out' : 'gm-in'}
        onAnimationEnd={(e) => { if (closing && e.target === boxRef.current) onClose(); }}
        style={{
          position: 'fixed', ...box, zIndex: OVERLAY_Z - 1, boxSizing: 'border-box', display: 'flex', flexDirection: 'column',
          background: '#07020f', overflow: 'hidden', '--gm-from': from, '--gm-to': to,
          paddingTop: variant === 'card' ? 0 : 'env(safe-area-inset-top, 0px)',
        }}>
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px 8px' }}>
          <span style={{ flex: 1, minWidth: 0, font: `700 18px ${HEAD}`, letterSpacing: '0.08em', color: '#fff' }}>{title}</span>
          <button ref={closeRef} type="button" onClick={close} aria-label="Close" style={{
            width: 44, height: 44, borderRadius: 10, border: '1px solid rgba(255,255,255,0.18)', background: '#16131F', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
          }}><X size={20}/></button>
        </div>
        <div className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: variant === 'card' ? 12 : 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}>
          {children}
        </div>
      </div>
    </OverlayPortal>
  );
}
