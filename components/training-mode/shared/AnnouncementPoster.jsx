import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import swallowNextClick from './swallowNextClick';
import SafeImage from '../SafeImage';
import { HOME_NOTICE_Z } from './HomeNoticeModal';

// An announcement poster over the hub (owner, 2026-12-01): the concept-drop
// poster's layout (shared/ConceptDropPopup) for anything worth announcing:
// a drop that is coming soon (shared/ComingSoonPoster), later a reminder to
// try a feature. Every word comes from the caller; nothing here speaks.
//
//   tag        the chip top left ("◆ COMING SOON"), on the accent;
//   art        the poster image (a concept's art.poster);
//   dateBlock  { label, big, sub } centred on the art ("DROPS / JAN 26 / IN 6 DAYS"), optional;
//   kicker     the small line over the title; title, tagline;
//   parts      [{ label, text, color }] tiles under the art, optional;
//   cta        the button's words (GOT IT); footer: a line (text or nodes) under it;
//   accent     the poster's colour; onClose: the X, the button, a tap on the
//              dimmed area and Esc all call it (each target 44px or more).
//
// A portal to document.body in the 440px column, on the layer of the
// concept-drop poster and the Home notices (z-index 900). prefers-reduced-motion:
// no motion.
const H = "'Orbitron',sans-serif";
const B = "'Rajdhani',sans-serif";

const css = `
@keyframes ap-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes ap-pop { 0% { transform: scale(.5) translateY(50px); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes ap-drift { to { transform: scale(1.07) } }
@keyframes ap-tag { from { transform: translateY(-14px) scale(.6); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes ap-lock { from { transform: translateX(-50%) translateY(-14px) scale(.6); opacity: 0 } to { transform: translateX(-50%); opacity: 1 } }
@keyframes ap-sweep { to { left: 130% } }
.ap-scrim { animation: ap-fade .25s ease both; }
.ap-card { animation: ap-pop .6s cubic-bezier(.2,1.5,.4,1) both; }
.ap-art { animation: ap-drift 8s ease-in-out infinite alternate; }
.ap-tag { animation: ap-tag .5s .3s both; }
.ap-lock { animation: ap-lock .6s .5s both; }
.ap-cta::after { content: ""; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, #fff9, transparent); transform: skewX(-18deg); animation: ap-sweep 2.4s .8s infinite; }
.ap-cta:focus-visible, .ap-x:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.ap-cap { container-type: inline-size; }
@media (prefers-reduced-motion: reduce) {
  .ap-scrim, .ap-card, .ap-art, .ap-tag, .ap-lock, .ap-cta::after {
    animation-duration: .01ms !important; animation-iteration-count: 1 !important; animation-delay: 0s !important; }
}
`;

const GUARD_MS = 350; // the tap that opened it can come again a moment later

export default function AnnouncementPoster({
  name = 'poster', ariaLabel, tag, art, artPosition = '50% 20%', dateBlock, kicker, title, tagline,
  parts, cta = 'GOT IT', footer, accent = '#e879f9', onClose,
}) {
  const openedAt = useRef(0);
  const ctaRef = useRef(null);
  useLayoutEffect(() => { openedAt.current = performance.now(); }, []);
  const close = () => {
    if (performance.now() - openedAt.current < GUARD_MS) return;
    swallowNextClick();
    onClose?.();
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    ctaRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (typeof document === 'undefined') return null;

  // The title's longest word always fits the poster's width (a long name
  // shrinks rather than runs off the card).
  const longest = Math.max(6, ...String(title || '').split(/\s+/).map(w => w.length));
  const titleSize = `min(38px, calc(100cqw / ${(longest * 0.86).toFixed(2)}))`;

  return createPortal(
    <div
      role="dialog" aria-modal="true" aria-label={ariaLabel || [tag, title].filter(Boolean).join(': ')} data-announcement={name}
      className="ap-scrim"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      style={{
        position: 'fixed', inset: 0, maxWidth: 440, margin: '0 auto', zIndex: HOME_NOTICE_Z, boxSizing: 'border-box',
        display: 'flex', padding: 22, overflowY: 'auto',
        background: 'rgba(5,0,12,0.84)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: css }}/>
      <div className="ap-card" data-announcement-card="" style={{
        position: 'relative', width: '100%', maxWidth: 346, margin: 'auto', borderRadius: 20, overflow: 'hidden', background: '#0c0218', color: '#fff',
        boxShadow: `0 0 0 1px ${accent}88, 0 0 30px rgba(168,85,247,0.45)`,
      }}>
        <div style={{ position: 'relative', height: 'clamp(230px, 47dvh, 400px)', overflow: 'hidden' }}>
          {art && (
            <SafeImage className="ap-art" src={art} alt="" loading="eager" style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: artPosition,
              filter: 'saturate(.75) brightness(.9)',
            }}/>
          )}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(12,2,24,.2) 0%,rgba(12,2,24,0) 38%,rgba(12,2,24,.9) 86%,#0c0218 100%)' }}/>
          <div style={{ position: 'absolute', top: 12, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {tag ? (
              <span className="ap-tag" style={{ padding: '6px 11px', borderRadius: 99, background: accent, color: '#1a0420', font: `800 9px ${H}`, letterSpacing: '0.14em' }}>{tag}</span>
            ) : <span/>}
            <button type="button" className="ap-x" aria-label="Close" onClick={close} style={{
              width: 44, height: 44, borderRadius: '50%', border: 0, background: 'rgba(0,0,0,0.55)', color: '#ddd', fontSize: 16, cursor: 'pointer', margin: '-6px -6px 0 0',
            }}>✕</button>
          </div>
          {dateBlock && (
            <div className="ap-lock" data-announcement-date="" style={{
              position: 'absolute', left: '50%', top: '24%', transform: 'translateX(-50%)', padding: '8px 16px', borderRadius: 12,
              background: '#0009', border: `1px solid ${accent}aa`, textAlign: 'center', whiteSpace: 'nowrap',
            }}>
              {dateBlock.label && <small style={{ display: 'block', font: `800 8px ${H}`, letterSpacing: '0.18em', color: '#f5d0fe' }}>{dateBlock.label}</small>}
              <strong style={{ display: 'block', font: `900 26px ${H}`, color: '#fff', textShadow: `0 0 18px ${accent}`, letterSpacing: '0.06em' }}>{dateBlock.big}</strong>
              {dateBlock.sub && <small style={{ display: 'block', font: `800 8px ${H}`, letterSpacing: '0.18em', color: '#f5d0fe' }}>{dateBlock.sub}</small>}
            </div>
          )}
          <div className="ap-cap" style={{ position: 'absolute', left: 18, right: 18, bottom: 12 }}>
            {kicker && <div style={{ font: `800 8px ${H}`, letterSpacing: '0.16em', color: accent }}>{kicker}</div>}
            <div style={{ fontFamily: H, fontWeight: 900, fontSize: titleSize, lineHeight: 1, marginTop: 4, color: '#fff', textShadow: `0 0 26px ${accent}99` }}>{title}</div>
            {tagline && <div style={{ font: `600 14px ${B}`, color: '#f5d0fe', marginTop: 4 }}>{tagline}</div>}
          </div>
        </div>
        <div style={{ padding: '12px 16px 16px' }}>
          {parts?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${parts.length},1fr)`, gap: 7, marginBottom: 12 }}>
              {parts.map((p) => (
                <div key={p.label} style={{ borderRadius: 10, border: `1px solid ${p.color || accent}`, background: `${p.color || accent}1a`, padding: '8px 6px', textAlign: 'center' }}>
                  <b style={{ display: 'block', font: `900 11px ${H}`, color: p.color || accent }}>{p.label}</b>
                  <span style={{ display: 'block', font: `600 10.5px/1.25 ${B}`, color: '#cfc3e8', marginTop: 2 }}>{p.text}</span>
                </div>
              ))}
            </div>
          )}
          <button ref={ctaRef} type="button" className="ap-cta" onClick={close} style={{
            position: 'relative', overflow: 'hidden', width: '100%', height: 52, borderRadius: 12, border: 0, cursor: 'pointer', color: '#1a0420',
            background: `linear-gradient(180deg, color-mix(in srgb, ${accent} 55%, #fff), color-mix(in srgb, ${accent} 88%, #000))`,
            boxShadow: `0 6px 0 color-mix(in srgb, ${accent} 45%, #000), 0 0 30px ${accent}66`,
            font: `900 14px ${H}`, letterSpacing: '0.18em',
          }}>{cta}</button>
          {footer && <div style={{ textAlign: 'center', font: `600 12px ${B}`, color: '#9a90b8', marginTop: 10 }}>{footer}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
