import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import swallowNextClick from './swallowNextClick';
import SafeImage from '../SafeImage';
import { MAX_FREEZES } from '../data/weekStreak';
import OpenCapsule from './OpenCapsule';

// Home's four notices as one pop-up (owner, 2026-12-01, the "neon ticket"):
// a 1UP earned, a 1UP that saved the streak, POWER running low and a revive.
// They used to sit under the header as a toast; now each opens in the middle
// of the hub, the hub dimmed and blurred behind it. It is an overlay (a portal
// to document.body, like shared/ConceptDropPopup), so the locked hub's layout
// never changes under it. HomeDashboard shows one a visit, as before.
//
// The words are noticeCopy()/powerNoticeCopy()'s, passed in as `text`; only
// GOT IT and the tag are new, and nothing here speaks. The X, GOT IT and the
// dimmed area around the card close it (every target 44px or more).
//
// The card: a tag chip, the owner's art slamming in, a title (not for the
// two 1UP ones: their art already says it), the line, a meter (the 1UP slots,
// filled = 1UPs held; or a POWER bar sliding from `bar.from` to `bar.to`),
// GOT IT with a glowing sheen, a soft diagonal sheen across the card, and a
// burst of sparks (not for POWER low). prefers-reduced-motion: no motion.

const H = "'Orbitron',sans-serif";
const B = "'Rajdhani',sans-serif";
export const HOME_NOTICE_Z = 900; // ConceptDropPopup's layer: over the hub and the tab bar's frame

const KINDS = {
  earned: { tag: 'WEEK STREAK', title: null, art: '/static/home-popups/up-earned.webp', ratio: '478 / 480', label: '1UP earned',
    edge: '#ffd24a', disc: '#ff9f1c', glow: '#ffb02e88', sparks: true },
  saved: { tag: 'STREAK SAFE', title: null, art: '/static/home-popups/up-saved.webp', ratio: '478 / 480', label: '1UP saved your streak',
    edge: '#7dffb0', disc: '#18c76a', glow: '#33ff9988', sparks: true },
  low: { tag: 'WARNING', title: 'POWER low', art: '/static/home-popups/power-low.webp', ratio: '470 / 480', label: 'POWER low',
    edge: '#ff6b57', disc: '#ff2e4d', glow: '#ff3b4e99', sparks: false },
  revive: { tag: 'POWER UP', title: 'Revived', art: '/static/home-popups/power-revive.webp', ratio: '424 / 480', label: 'Revived',
    edge: '#fff06a', disc: '#ffc400', glow: '#ffe03a99', sparks: true },
};
const ALIAS = { freeze_earned: 'earned', earned: 'earned', freeze_used: 'saved', saved: 'saved', low: 'low', revive: 'revive' };

// The sparks: the same 26 every time (a fixed sequence, not Math.random).
const SPARKS = (() => {
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  return Array.from({ length: 26 }, (_, i) => {
    const a = rnd() * Math.PI * 2; const r = 90 + rnd() * 130;
    return { i, dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r - 10), rot: Math.round(rnd() * 720 - 360), delay: (0.25 + rnd() * 0.2).toFixed(2) };
  });
})();

const css = `
@keyframes hn-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes hn-pop { 0% { transform: scale(.4) translateY(40px) rotate(-4deg); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes hn-sheen { 0% { left: -70% } 55%, 100% { left: 140% } }
@keyframes hn-tag { from { transform: translateY(-14px) scale(.6); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes hn-slam { from { transform: scale(2.6) rotate(24deg); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes hn-bob { 50% { transform: translateY(-5px) scale(1.04) } }
@keyframes hn-fill { to { width: 100% } }
@keyframes hn-slide { from { width: var(--hn-from) } to { width: var(--hn-to) } }
@keyframes hn-sweep { to { left: 130% } }
@keyframes hn-burst { 0% { transform: translate(-50%, 0) rotate(0); opacity: 1 } 100% { transform: translate(calc(-50% + var(--dx)), var(--dy)) rotate(var(--r)); opacity: 0 } }
.hn-scrim { animation: hn-fade .25s ease both; }
.hn-card { animation: hn-pop .55s cubic-bezier(.2,1.5,.4,1) both; }
.hn-body::before { content: ""; position: absolute; top: 0; bottom: 0; left: -70%; width: 50%; background: linear-gradient(100deg, transparent, #ffffff22, transparent); transform: skewX(-18deg); animation: hn-sheen 3.2s 1s ease-in-out infinite; pointer-events: none; }
.hn-body > * { position: relative; }
.hn-tag { animation: hn-tag .5s .25s both; }
.hn-icon { animation: hn-slam .6s .2s cubic-bezier(.3,1.7,.5,1) both; }
.hn-art { animation: hn-bob 2.2s 1s ease-in-out infinite; }
.hn-slot > i { animation: hn-fill .8s ease-out forwards; }
.hn-bar > i { animation: hn-slide 1.1s .5s ease-in-out both; }
.hn-cta::after { content: ""; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, #fff9, transparent); animation: hn-sweep 2.2s .8s infinite; }
.hn-cta:focus-visible, .hn-x:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.hn-pt { animation: hn-burst 1.3s ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .hn-scrim, .hn-card, .hn-tag, .hn-icon, .hn-art, .hn-slot > i, .hn-bar > i, .hn-body::before, .hn-cta::after {
    animation-duration: .01ms !important; animation-iteration-count: 1 !important; animation-delay: 0s !important; }
  .hn-pt { display: none; }
}
`;

const GUARD_MS = 350; // the tap that opened Home can come again a moment later

// `capsule` (switch simplify.capsule, shared/OpenCapsule): a small pill with
// the tag appears in the middle and opens quietly (0.5 s, no flash) into the
// notice; every way of closing shrinks it back into the pill (0.3 s).
export default function HomeNoticeModal(props) {
  const k = KINDS[ALIAS[props.kind]];
  const [pill] = useState(() => {
    if (!props.capsule || !k || typeof window === 'undefined') return null;
    const W = window.innerWidth, H = window.innerHeight, w = Math.min(220, W - 80);
    return { rect: { left: (W - w) / 2, top: H / 2 - 20, width: w, height: 40 }, bg: '#1a1230', border: { width: 2, color: k.edge }, radius: 20, label: k.tag, color: k.edge };
  });
  if (!pill) return <NoticeBody {...props}/>;
  return (
    <OpenCapsule origin={pill} quiet label={k.label} z={HOME_NOTICE_Z} onClosed={props.onClose} panelStyle={{ background: 'transparent' }}>
      {({ close }) => <NoticeBody {...props} onClose={close} embedded/>}
    </OpenCapsule>
  );
}

function NoticeBody({ kind, text, onClose, slots, bar, embedded }) {
  const key = ALIAS[kind];
  const k = KINDS[key];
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
  if (!k || typeof document === 'undefined') return null;

  const one = key === 'earned' || key === 'saved';
  const total = Math.max(1, slots?.total ?? MAX_FREEZES);
  const filled = Math.min(total, Math.max(0, slots?.filled ?? 1));
  const from = bar?.from ?? (key === 'low' ? 70 : 20);
  const to = bar?.to ?? (key === 'low' ? 22 : 100);
  const grad = `linear-gradient(90deg,${k.disc},${k.edge})`;

  const body = (
    <div
      role={embedded ? undefined : 'dialog'} aria-modal={embedded ? undefined : 'true'} aria-label={embedded ? undefined : k.label} data-home-notice={key}
      {...(key === 'low' || key === 'revive' ? { 'data-retention': 'power-notice' } : {})}
      className={embedded ? undefined : 'hn-scrim'}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      style={{
        position: embedded ? 'absolute' : 'fixed', inset: 0, maxWidth: 440, margin: '0 auto', zIndex: HOME_NOTICE_Z, boxSizing: 'border-box',
        display: 'flex', padding: 22, overflowY: 'auto',
        background: 'radial-gradient(circle at 50% 45%, #0b0814aa, #05030bdd)',
        backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)',
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: css }}/>
      <div className={embedded ? undefined : 'hn-card'} data-home-notice-card="" style={{ position: 'relative', width: '100%', maxWidth: 330, margin: 'auto', textAlign: 'center', color: '#fff' }}>
        <button type="button" className="hn-x" aria-label="Close notice" onClick={close} style={{
          position: 'absolute', top: 6, right: 6, width: 44, height: 44, border: 0, borderRadius: '50%',
          background: '#0006', color: '#fff', fontSize: 20, cursor: 'pointer', zIndex: 6,
        }}>✕</button>
        <div className="hn-body" style={{
          position: 'relative', borderRadius: 20, padding: '22px 20px 20px', overflow: 'hidden',
          background: 'linear-gradient(180deg,#1a1230,#0d0919)', border: `2px solid ${k.edge}`,
          boxShadow: `0 0 0 1px #000, 0 0 36px ${k.glow}, inset 0 0 40px #ffffff0d`,
        }}>
          <span className="hn-tag" style={{
            display: 'inline-block', font: `800 11px ${H}`, letterSpacing: '0.22em', padding: '5px 12px', borderRadius: 99,
            background: k.edge, color: '#140c00', marginBottom: 12,
          }}>{k.tag}</span>
          <div className="hn-icon" style={{ width: 170, margin: '0 auto 6px' }}>
            <SafeImage className="hn-art" src={k.art} alt="" loading="eager" preferWebp={false} style={{
              display: 'block', width: '100%', height: 'auto', aspectRatio: k.ratio,
              filter: `drop-shadow(0 10px 18px #000a) drop-shadow(0 0 22px ${k.glow})`,
            }}/>
          </div>
          {!one && k.title && (
            <h2 style={{ font: `900 26px/1 ${H}`, letterSpacing: '0.04em', textTransform: 'uppercase', margin: 0 }}>{k.title}</h2>
          )}
          <p style={{ font: `600 17px/1.3 ${B}`, margin: '10px 0 0', textWrap: 'balance' }}>{text}</p>
          {one ? (
            <div aria-hidden="true" style={{ display: 'flex', gap: 8, justifyContent: 'center', margin: '14px 0 2px' }}>
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className="hn-slot" style={{ width: 46, height: 14, borderRadius: 7, background: '#2a2340', overflow: 'hidden' }}>
                  <i style={{
                    display: 'block', height: '100%', width: 0, background: grad,
                    animationDelay: `${(0.6 + i * 0.3).toFixed(1)}s`, ...(i < filled ? {} : { animation: 'none' }),
                  }}/>
                </span>
              ))}
            </div>
          ) : (
            <div className="hn-bar" aria-hidden="true" style={{ height: 16, borderRadius: 8, background: '#2a2340', margin: '14px 6px 2px', overflow: 'hidden' }}>
              <i style={{ display: 'block', height: '100%', width: `${to}%`, background: grad, '--hn-from': `${from}%`, '--hn-to': `${to}%` }}/>
            </div>
          )}
          <button ref={ctaRef} data-capsule-focus="" type="button" className="hn-cta" onClick={close} style={{
            position: 'relative', overflow: 'hidden', minHeight: 48, width: '100%', marginTop: 18, border: 0, borderRadius: 14,
            background: k.edge, color: '#140c00', boxShadow: `0 0 22px ${k.glow}`,
            font: `900 16px ${H}`, letterSpacing: '0.12em', cursor: 'pointer',
          }}>GOT IT</button>
        </div>
        {k.sparks && SPARKS.map((p) => (
          <i key={p.i} className="hn-pt" aria-hidden="true" style={{
            position: 'absolute', left: '50%', top: 96, width: 10, height: 14, borderRadius: 2, pointerEvents: 'none',
            background: ['#fff', k.edge, k.disc, '#ffe9a8'][p.i % 4],
            '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--r': `${p.rot}deg`, animationDelay: `${p.delay}s`,
          }}/>
        ))}
      </div>
    </div>
  );
  return embedded ? body : createPortal(body, document.body);
}
