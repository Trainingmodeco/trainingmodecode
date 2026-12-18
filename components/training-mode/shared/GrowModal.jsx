import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import OverlayPortal, { OVERLAY_Z } from './OverlayPortal';
import { HEAD, GOLD } from './FitSetupKit';
import { NAV_H } from '../Styles';
import OpenCapsule, { capsuleOn } from './OpenCapsule';

// A modal that opens from the middle of the screen (the simplified Quick
// Mission's CUSTOM, switch simplify.qm). No fade: it is uncovered by a
// clip-path that starts as a line and opens to its edges, and the X closes it
// back the same way. With reduced motion it appears and goes at once.
//
//   variant 'split' the tapped pill (`origin`) splits through the middle, its
//                   halves part to the top and bottom of the screen as the
//                   panel grows between them, a single white flash, and the
//                   halves stay as the panel's top and bottom bars (SplitModal)
//                   With the switch simplify.capsule on it runs through
//                   shared/OpenCapsule (closes in 0.3 s; `quiet`: 0.5 s, no flash)
//                   size="card" (split only): the same open, but into a compact centred card that
//                   hugs its content (at most 340 px wide and 70% of the screen tall, the body
//                   scrolling inside; title and X stay put) over the dimmed page; a tap on the
//                   dim, X, Escape or close() from `children({ close })` closes it. Without the
//                   capsule switch it opens as the full split panel.
//                   size="card" (split only): the same open, but into a compact centred card that
//                   hugs its content (at most 340 px wide and 70% of the screen tall, the body
//                   scrolling inside; title and X stay put) over the dimmed page; a tap on the
//                   dim, X, Escape or close() from `children({ close })` closes it. Without the
//                   capsule switch it opens as the full split panel.
//           'full'  (default) fills the whole page, opening from the middle line
//           'card'  a card with a margin over a dim scrim (a tap on the scrim closes)
//           'grow'  opens out of the box that was tapped (`origin`, an element)
//
// Sheets opened from inside (OVERLAY_Z, later in the body) paint over it.
// `children` may be a function ({ close }) => node, so a DONE inside closes with the same motion as X.
const css = `
.gm-in { animation: gmOpen .36s cubic-bezier(.2,.8,.2,1) both; }
.gm-out { animation: gmClose .28s cubic-bezier(.5,0,.8,.3) both; }
@keyframes gmOpen { from { clip-path: var(--gm-from); } to { clip-path: var(--gm-to); } }
@keyframes gmClose { from { clip-path: var(--gm-to); } to { clip-path: var(--gm-from); } }
@media (prefers-reduced-motion: reduce) { .gm-in, .gm-out { animation: none; } }
`;
const kids = (children, close) => (typeof children === 'function' ? children({ close }) : children);
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export default function GrowModal(props) {
  if (props.variant !== 'split' || !props.origin?.getBoundingClientRect) return <ClipModal {...props}/>;
  return capsuleOn() ? <CapsuleModal {...props}/> : <SplitModal {...props}/>;

}

// 'split' through OPEN CAPSULE: the same panel (title, X, gold corners).
function CapsuleModal({ title, onClose, origin, children, guide, quiet, size }) {
  const card = size === 'card';
  return (
    <OpenCapsule origin={origin} quiet={!!quiet} label={title} guide={guide} onClosed={onClose} card={card}>
      {({ close }) => (
        <div data-variant={card ? 'split-card' : 'split'} style={{ position: 'relative', flex: card ? '1 1 auto' : 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {!card && ['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((p) => <Bracket key={p} pos={p}/>)}
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, padding: card ? '8px 12px 6px 16px' : '14px 18px 8px' }}>
            <span style={{ flex: 1, minWidth: 0, font: `700 ${card ? 15 : 18}px ${HEAD}`, letterSpacing: '0.12em', color: '#fff' }}>{title}</span>
            <button data-capsule-focus="" type="button" onClick={close} aria-label="Close" style={{
              width: card ? 40 : 44, height: card ? 40 : 44, borderRadius: 10, border: '1px solid rgba(255,255,255,0.18)', background: '#16131F', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            }}><X size={20}/></button>
          </div>
          <div className="no-scrollbar" style={{ flex: card ? '1 1 auto' : 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: card ? 12 : 16 }}>
            {kids(children, close)}
          </div>
        </div>
      )}
    </OpenCapsule>
  );
}

function ClipModal({ title, onClose, variant = 'full', origin, children, guide }) {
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
          {kids(children, close)}
        </div>
      </div>
    </OverlayPortal>
  );
}

// ── 'split' (the owner's storyboard, 2026-12-12) ─────────────────────────────
// One 820 ms timeline, like a mechanical shutter: 0-120 a line splits the pill,
// 120-220 the halves break apart, 220-720 they travel to the top and bottom of
// the screen (and to its full width) while the panel opens between them, 720-820
// one white flash (0.85 at its peak). Closing runs the travel and the break
// backwards in 520 ms, with no line and no flash, and the pill comes back. The
// halves are clones of the pill; the pill itself is hidden meanwhile, so the
// page behind never moves. Reduced motion: no halves, no flash, at once.
const SPLIT_MS = 820;
const CLOSE_MS = 520;
const SHUTTER = 'cubic-bezier(.77,0,.18,1)';
const o = (ms) => ms / SPLIT_MS;
const Bracket = ({ pos }) => {
  const [v, h] = pos.split('-');
  return <span aria-hidden="true" style={{ position: 'absolute', [v]: 6, [h]: 6, width: 16, height: 16, pointerEvents: 'none',
    [`border${v === 'top' ? 'Top' : 'Bottom'}`]: `2px solid ${GOLD}`, [`border${h === 'left' ? 'Left' : 'Right'}`]: `2px solid ${GOLD}` }}/>;
};

function SplitModal({ title, onClose, origin, children, guide }) {
  const [still] = useState(reduced);
  const [geo] = useState(() => {
    const r = origin.getBoundingClientRect();
    const W = window.innerWidth, H = window.innerHeight, top = Math.round(r.height / 2);
    return { r, W, H, top, bot: r.height - top, cy: r.top + top };
  });
  const refs = { panel: useRef(null), top: useRef(null), bot: useRef(null), line: useRef(null), flash: useRef(null), closeBtn: useRef(null) };
  const clones = useRef([]);
  const busy = useRef(false);
  const { r, W, H, top, bot, cy } = geo;
  const lineClip = `inset(${cy}px ${W - r.right}px ${H - cy}px ${r.left}px)`;
  const at = {
    top0: { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px` },
    topB: { top: `${r.top - 3}px`, left: `${r.left}px`, width: `${r.width}px` },
    top1: { top: '0px', left: '0px', width: `${W}px` },
    bot0: { top: `${cy}px`, left: `${r.left}px`, width: `${r.width}px` },
    botB: { top: `${cy + 3}px`, left: `${r.left}px`, width: `${r.width}px` },
    bot1: { top: `${H - bot}px`, left: '0px', width: `${W}px` },
  };
  // The tracks; `rev` plays travel and break backwards (closing).
  const play = (rev) => {
    const T = rev ? CLOSE_MS : SPLIT_MS;
    const k = (frames) => (rev ? [...frames].reverse().map((f) => ({ ...f, offset: f.offset == null ? f.offset : 1 - f.offset })) : frames);
    const brk = rev ? 1 - 100 / CLOSE_MS : null; // closing: travel 0-420, break 420-520
    const half = (a, b, c) => (rev
      ? [{ ...c, offset: 0, easing: SHUTTER }, { ...b, offset: brk }, { ...a, offset: 1 }]
      : [{ ...a, offset: 0 }, { ...a, offset: o(120) }, { ...b, offset: o(220), easing: SHUTTER }, { ...c, offset: o(720) }, { ...c, offset: 1 }]);
    const opts = { duration: T, fill: 'both', easing: 'linear' };
    const anims = [
      refs.top.current.animate(half(at.top0, at.topB, at.top1), opts),
      refs.bot.current.animate(half(at.bot0, at.botB, at.bot1), opts),
      refs.panel.current.animate(half({ clipPath: lineClip }, { clipPath: lineClip }, { clipPath: 'inset(0px 0px 0px 0px)' }), opts),
      ...clones.current.map((c) => c.animate(half({ borderRadius: getComputedStyle(origin).borderRadius }, { borderRadius: getComputedStyle(origin).borderRadius }, { borderRadius: '0px' }), opts)),
      ...clones.current.flatMap((c) => [...c.children].map((ch) => ch.animate(half({ opacity: 1 }, { opacity: 1 }, { opacity: 0 }), opts))),
    ];
    if (!rev) {
      anims.push(refs.line.current.animate(k([{ transform: 'scaleX(0)', opacity: 1, offset: 0 }, { transform: 'scaleX(1)', opacity: 1, offset: o(120) }, { transform: 'scaleX(1)', opacity: 1, offset: o(200) }, { transform: 'scaleX(1)', opacity: 0, offset: o(220) }, { opacity: 0, offset: 1 }]), opts));
      anims.push(refs.flash.current.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: o(720) }, { opacity: 0.85, offset: o(770) }, { opacity: 0, offset: 1 }], opts));
    }
    return Promise.all(anims.map((a) => a.finished.catch(() => {})));
  };
  useEffect(() => {
    origin.style.visibility = 'hidden';
    if (!still) {
      // The halves: a clone of the pill each, the top one showing its top half.
      [refs.top, refs.bot].forEach((ref, i) => {
        const c = origin.cloneNode(true);
        c.removeAttribute('data-guide'); c.removeAttribute('id'); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1;
        Object.assign(c.style, { visibility: 'visible', position: 'absolute', left: '0', top: i ? `-${top}px` : '0', width: '100%', height: `${r.height}px`, minHeight: '0', margin: '0', pointerEvents: 'none' });
        ref.current.appendChild(c);
        clones.current.push(c);
      });
      busy.current = true;
      play(false).then(() => { busy.current = false; refs.closeBtn.current?.focus({ preventScroll: true }); });
    } else refs.closeBtn.current?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); origin.style.visibility = ''; origin.focus?.({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => {
    if (busy.current) return;
    if (still) { onClose(); return; }
    busy.current = true;
    play(true).then(() => onClose());
  };
  const fixed = { position: 'fixed', zIndex: OVERLAY_Z - 1 };
  return (
    <OverlayPortal>
      <div ref={refs.panel} role="dialog" aria-modal="true" aria-label={title} data-guide={guide} data-variant="split" style={{
        ...fixed, inset: 0, display: 'flex', flexDirection: 'column', background: '#07020f', boxSizing: 'border-box',
        paddingTop: top, paddingBottom: bot, clipPath: still ? 'none' : lineClip,
      }}>
        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((p) => <Bracket key={p} pos={p}/>)}
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px 8px' }}>
            <span style={{ flex: 1, minWidth: 0, font: `700 18px ${HEAD}`, letterSpacing: '0.12em', color: '#fff' }}>{title}</span>
            <button ref={refs.closeBtn} type="button" onClick={close} aria-label="Close" style={{
              width: 44, height: 44, borderRadius: 10, border: '1px solid rgba(255,255,255,0.18)', background: '#16131F', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            }}><X size={20}/></button>
          </div>
          <div className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: 16 }}>
            {kids(children, close)}
          </div>
        </div>
      </div>
      {!still && (
        <>
          <div ref={refs.top} aria-hidden="true" style={{ ...fixed, ...at.top1, height: top, overflow: 'hidden', pointerEvents: 'none' }}/>
          <div ref={refs.bot} aria-hidden="true" style={{ ...fixed, ...at.bot1, height: bot, overflow: 'hidden', pointerEvents: 'none' }}/>
          <div ref={refs.line} aria-hidden="true" style={{ ...fixed, top: cy - 1, left: r.left + 8, width: r.width - 16, height: 2, background: '#FFE9A8', boxShadow: `0 0 8px ${GOLD}`, opacity: 0, pointerEvents: 'none' }}/>
          <div ref={refs.flash} aria-hidden="true" style={{ ...fixed, inset: 0, background: '#fff', opacity: 0, pointerEvents: 'none' }}/>
        </>
      )}
    </OverlayPortal>
  );
}
