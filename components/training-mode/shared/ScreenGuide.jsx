import { useState, useEffect, useRef } from 'react';
import OverlayPortal from './OverlayPortal';
import { forwardIndex } from './guideFlow';

// Screen guide — the ⓘ button's spotlight walkthrough. Same coach-mark
// mechanics as the first-run FeatureTour, but scoped to the CURRENT screen:
// an intro card ("what this page is"), then each option lights up in turn
// with a direct "choose this if…" explanation. No navigation, no persistence —
// it can be replayed from the ⓘ any time.
//
// Steps: [{ target: 'data-guide value' | null, title, body }]
// A null target renders a centered intro card over a full dim.
//
// Optional step props (2026-12-05, the owner's "show, don't tell" pass):
//   tap: true   the lit element takes a tap, and the tap does what NEXT does
//               (a host step `screen` then switches the tab or opens the page).
//               The guide catches the tap itself, so a tap in a guide never
//               starts a session or changes a setting.
//   tap: 'in'   the tap opens the look-inside steps that follow it (marked
//               `detour: true`); NEXT walks past them to the next step.
//   detour: true  a look-inside step, reached only by tapping in. NEXT inside
//               one walks on through it and then back out to the main steps.
// BACK retraces the steps actually taken (a history), so it returns out of a
// look-inside the way it came, and through a tab switch the other way.
// forwardIndex (shared/guideFlow.js) is the one rule for NEXT and the tap.
const GOLD = '#fde047';

const GUIDE_STYLES = `
@keyframes sg-dim-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes sg-tip-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes sg-spot-pulse {
  0%, 100% { box-shadow: 0 0 26px rgba(253,224,71,0.5); border-color: ${GOLD}; }
  50% { box-shadow: 0 0 38px rgba(253,224,71,0.75); border-color: #fff3b0; }
}
`;

// The app renders in a centred column (PhoneFrame maxWidth 440). Bubbles must
// be clamped to THAT, not to the window — clamping to window.innerWidth let
// them hang outside the frame border on any screen wider than the column.
const APP_COL_W = 440;
const TIP_MAX_W = 300;
const EDGE = 12;
const NAV_RESERVE = 70;   // fixed bottom nav
const TIP_EST_H = 150;    // first-paint estimate; replaced by a real measurement

// centerTip: keep the spotlight on the target but always park the tooltip card
// in the middle of the screen (readable even when the highlighted element is
// tall enough to push an adjacent card off-screen — e.g. the arcade ladder).
// A step may override per-step with `center: true|false`.
// onStep(index, step): fired on mount and each advance, so the host can swap in
// the screen a step points at (e.g. open a modal / show the timer preview).
export default function ScreenGuide({ steps, onClose, centerTip = false, onStep }) {
  const [step, setStep] = useState(0);
  const cfg = steps[step];
  // Which way the athlete is travelling. The missing-target fallback below
  // skips in THIS direction: without it, stepping BACK onto a step whose
  // target isn't on screen would auto-advance forward again, and BACK would
  // look broken exactly where it is most needed.
  const dirRef = useRef(1);
  // Notify the host SYNCHRONOUSLY on navigation, so a step that opens a modal
  // (the camp level card) opens it in the same React batch as the step change.
  // Notifying from the effect alone painted the new step first — full dim,
  // bubble centred — and only then opened the modal, so the bubble visibly
  // teleported onto its target a beat later. The effect stays as the fallback
  // for the initial mount and the missing-target auto-skip; notifiedRef keeps
  // the two paths from double-firing.
  const notifiedRef = useRef(-1);
  const notify = (i) => {
    if (notifiedRef.current === i) return;
    notifiedRef.current = i;
    onStep?.(i, steps[i]);
  };
  // The steps actually taken, for BACK (see forwardIndex above).
  const histRef = useRef([]);
  const go = (d, enter = false) => {
    dirRef.current = d;
    let n;
    if (d > 0) {
      n = forwardIndex(steps, step, enter);
      if (n == null) return;
      histRef.current.push(step);
    } else {
      n = histRef.current.length ? histRef.current.pop() : Math.max(0, step - 1);
    }
    notify(n);
    setStep(n);
  };

  useEffect(() => { notify(step); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const [rect, setRect] = useState(null);
  const scrolledRef = useRef(false);
  // Real rendered height of the bubble. The old fixed 150px estimate was wrong
  // the moment a step's copy ran long, which pushed tall cards off-screen.
  const tipRef = useRef(null);
  const [tipH, setTipH] = useState(TIP_EST_H);
  useEffect(() => {
    const el = tipRef.current;
    if (!el) return undefined;
    const read = () => setTipH(el.getBoundingClientRect().height || TIP_EST_H);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [step]);

  useEffect(() => {
    setRect(null);
    scrolledRef.current = false;
    if (!cfg?.target) return;
    let cancelled = false;
    let tries = 0;

    const measure = () => {
      if (cancelled) return;
      const el = document.querySelector(`[data-guide="${cfg.target}"]`);
      if (!el) {
        tries++;
        // 6s before giving up: cross-screen steps land on lazy-loaded screens
        // (Arcade, the stage ladder) that show LOADING… while their chunk
        // fetches — a 2s budget skipped those steps on slow connections.
        if (tries > 60) {
          // Skip in the direction of travel: forward past it (into a
          // look-inside only if one was being entered), back along the history.
          if (dirRef.current > 0) {
            const n = forwardIndex(steps, step, !!steps[step]?.detour);
            if (n != null) { histRef.current.push(step); setStep(n); }
          } else {
            setStep(histRef.current.length ? histRef.current.pop() : Math.max(0, step - 1));
          }
          return;
        }
        setTimeout(measure, 100);
        return;
      }
      if (!scrolledRef.current) {
        scrolledRef.current = true;
        // Only scroll when the target is actually out of view. Unconditional
        // block:'center' also scrolled targets INSIDE a freshly-opened modal
        // (the camp level card), yanking its body the moment it appeared.
        const r0 = el.getBoundingClientRect();
        if (r0.top < 0 || r0.bottom > window.innerHeight) {
          try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch { /* noop */ }
        }
      }
      requestAnimationFrame(() => {
        if (cancelled) return;
        const r = el.getBoundingClientRect();
        // Re-render only on real movement — the 500ms re-measure otherwise
        // pushed a fresh rect object (and a re-render) twice a second.
        setRect((p) => (
          p && Math.abs(p.top - r.top) < 1 && Math.abs(p.left - r.left) < 1 &&
          Math.abs(p.width - r.width) < 1 && Math.abs(p.height - r.height) < 1
            ? p
            : { top: r.top, left: r.left, width: r.width, height: r.height }
        ));
      });
    };

    measure();
    const iv = setInterval(measure, 500);
    window.addEventListener('resize', measure);
    return () => { cancelled = true; clearInterval(iv); window.removeEventListener('resize', measure); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (!cfg) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const PAD = 6;
  const hole = cfg.target && rect ? {
    top: rect.top - PAD, left: rect.left - PAD,
    width: rect.width + PAD * 2, height: rect.height + PAD * 2,
  } : null;

  // The centred app column — every bubble is clamped inside this, never to the
  // raw window, so it can't spill past the phone frame's border.
  const colW = Math.min(vw, APP_COL_W);
  const colLeft = (vw - colW) / 2;
  const TIP_W = Math.min(TIP_MAX_W, colW - EDGE * 2);

  // Tooltip below the spotlight, or above when the target sits low; centered
  // card for the intro step. Uses the MEASURED height, so long copy is placed
  // as accurately as short copy.
  const NEED = tipH + 24;
  // A step with a live example (shared/GuideDemo) draws an opaque layer over
  // the whole screen, tab bar included: the card may use the bar's room then.
  const BOTTOM = cfg?.demo ? EDGE : NAV_RESERVE;
  const roomBelow = hole ? (vh - BOTTOM) - (hole.top + hole.height) : Infinity;
  const roomAbove = hole ? hole.top : Infinity;
  const below = roomBelow >= NEED;
  // A target too tall to fit a card above OR below → centre the card over it so
  // it never clips off-screen (e.g. the full-height arcade carousel / ladder).
  const forceCenter = hole ? (!below && roomAbove < NEED) : false;
  const centered = cfg.center != null ? cfg.center : (centerTip || !cfg.target || forceCenter);
  const holeCx = hole ? hole.left + hole.width / 2 : vw / 2;
  const tipLeft = Math.min(
    Math.max(holeCx - TIP_W / 2, colLeft + EDGE),
    colLeft + colW - TIP_W - EDGE,
  );
  const notchX = Math.min(Math.max(holeCx - tipLeft - 6, 18), TIP_W - 30);
  // Vertical clamp too: keep the whole card between the top edge and the nav.
  const rawTop = hole ? hole.top + hole.height + 14 : 0;
  const maxTop = Math.max(EDGE, vh - BOTTOM - tipH);
  const tipTop = (hole && !centered && below) ? Math.min(rawTop, maxTop) : undefined;
  const rawBottom = hole ? vh - hole.top + 14 : 0;
  const maxBottom = Math.max(EDGE, vh - EDGE - tipH);
  const tipBottom = (hole && !centered && !below) ? Math.min(rawBottom, maxBottom) : undefined;
  const isLast = forwardIndex(steps, step) == null;
  // A tappable step: the lit element answers a tap (see the header).
  const tappable = !!(cfg.tap && hole);
  const long = steps.length > 16 || steps.some((x) => x.detour);
  // The counter counts the main steps; inside a look-inside it counts that page's steps.
  const counter = (() => {
    if (!cfg.detour) {
      const main = steps.filter((x) => !x.detour);
      return `${main.indexOf(cfg) + 1} / ${main.length}`;
    }
    let a = step; while (steps[a - 1]?.detour) a -= 1;
    let b = step; while (steps[b + 1]?.detour) b += 1;
    return `INSIDE · ${step - a + 1} / ${b - a + 1}`;
  })();

  // PORTALLED to document.body: PhoneFrame's `isolation: isolate` opens a
  // stacking context, so any z-index inside the frame — however large — can
  // never outrank a body-level portal. The camp level card portals to body at
  // OVERLAY_Z (1000) and was painting OVER an in-frame guide, hiding the
  // explainer behind the very modal it had just opened. From body, z 1200
  // genuinely wins, and the dim now covers the bottom nav too.
  return (
    <OverlayPortal>
    <div style={{ position: 'fixed', inset: 0, zIndex: 1200 }} onClick={e => e.stopPropagation()}>
      <style dangerouslySetInnerHTML={{ __html: GUIDE_STYLES }} />

      {/* Dim layer (with a spotlight hole when a target is highlighted) */}
      {hole ? (
        <div style={{
          position: 'fixed', top: hole.top, left: hole.left, width: hole.width, height: hole.height,
          borderRadius: 14, boxShadow: '0 0 0 200vmax rgba(8,0,18,0.66)',
          animation: 'sg-dim-in 0.25s ease',
        }} />
      ) : (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(8,0,18,0.72)', animation: 'sg-dim-in 0.25s ease' }} />
      )}

      {/* Gold pulse ring on the highlighted element */}
      {hole && (
        <div style={{
          position: 'fixed', top: hole.top - 3, left: hole.left - 3,
          width: hole.width + 6, height: hole.height + 6,
          border: `2px solid ${GOLD}`, borderRadius: 13,
          animation: 'sg-spot-pulse 2.2s ease-in-out infinite',
          pointerEvents: 'none',
        }} />
      )}

      {/* The lit element's tap, caught here: it advances the guide the way
          NEXT does (or opens the look-inside), never the element's own action. */}
      {tappable && (
        <button
          type="button" aria-label={`Tap ${String(cfg.title).replace(/^[^A-Za-z0-9]+/, '')}`}
          onClick={() => go(1, cfg.tap === 'in')}
          style={{
            position: 'fixed', top: hole.top, left: hole.left, width: hole.width, height: hole.height,
            background: 'transparent', border: 0, padding: 0, cursor: 'pointer', borderRadius: 14,
          }}
        />
      )}

      {/* Tooltip / intro card */}
      <div ref={tipRef} data-step-target={cfg.target || ''} style={{
        position: 'fixed', width: TIP_W,
        // Centred cards centre on the APP COLUMN, not the window, so they line
        // up with the frame on desktop instead of drifting off it.
        left: centered ? colLeft + (colW - TIP_W) / 2 : tipLeft,
        ...(centered
          ? { top: Math.max(EDGE, (vh - tipH) / 2) }
          : { ...(tipTop !== undefined ? { top: tipTop } : {}), ...(tipBottom !== undefined ? { bottom: tipBottom } : {}) }),
        background: 'rgba(16,9,31,0.94)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        border: '1.5px solid rgba(253,224,71,0.5)', borderRadius: 14,
        boxShadow: '0 14px 34px rgba(0,0,0,0.55)',
        padding: '13px 14px 11px',
        animation: 'sg-tip-in 0.28s ease',
      }}>
        {hole && !centered && (
          <div style={{
            position: 'absolute', left: notchX, width: 12, height: 12,
            background: 'rgba(16,9,31,0.96)', transform: 'rotate(45deg)',
            ...(below
              ? { top: -7, borderTop: '1.5px solid rgba(253,224,71,0.5)', borderLeft: '1.5px solid rgba(253,224,71,0.5)' }
              : { bottom: -7, borderBottom: '1.5px solid rgba(253,224,71,0.5)', borderRight: '1.5px solid rgba(253,224,71,0.5)' }),
          }} />
        )}

        {/* Red ✕ exit — top-right corner of the card. */}
        <button aria-label="Close guide" onClick={() => onClose?.(isLast)} style={{
          position: 'absolute', top: 6, right: 6, width: 22, height: 22,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.55)',
          borderRadius: 7, cursor: 'pointer', padding: 0,
          fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 10,
          color: '#ef4444', lineHeight: 1,
        }}>✕</button>

        <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: GOLD, letterSpacing: '0.08em', lineHeight: 1.4, paddingRight: 24 }}>
          {cfg.title}
        </div>
        <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 12, color: '#e7ddf7', lineHeight: 1.45, margin: '6px 0 10px', whiteSpace: 'pre-line' }}>
          {cfg.body}
        </div>
        {tappable && !isLast && (
          <div data-guide-hint="" style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 8.5, color: GOLD, letterSpacing: '0.1em', margin: '-4px 0 9px', opacity: 0.85 }}>
            {cfg.tap === 'in' ? '👆 TAP IT TO LOOK INSIDE · NEXT SKIPS' : '👆 TAP IT, OR PRESS NEXT'}
          </div>
        )}

        {/* Dots on their own row, then BACK / NEXT below them so the buttons
            never crowd the dots. Long tours get smaller dots so the row fits. */}
        {long ? (
          <div style={{ textAlign: 'center', marginBottom: 8, fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 8.5, letterSpacing: '0.12em', color: 'rgba(255,255,255,0.55)' }}>
            {counter}
          </div>
        ) : (
        <div style={{ display: 'flex', justifyContent: 'center', gap: steps.length > 10 ? 3 : 5, marginBottom: 8 }}>
          {steps.map((_, i) => {
            const d = steps.length > 10 ? 4 : 5;
            return (
              <span key={i} style={{
                width: i === step ? d + 8 : d, height: d, borderRadius: 99,
                background: i === step ? GOLD : 'rgba(255,255,255,0.28)',
                transition: 'width 0.25s ease',
              }} />
            );
          })}
        </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {/* Re-read the previous step without losing the guide. Hidden on the
              first step, where there is nothing behind it. */}
          {step > 0 ? (
            <button onClick={() => go(-1)} style={{
              background: 'none', border: `1px solid rgba(253,224,71,0.45)`, cursor: 'pointer',
              borderRadius: 9, padding: '8px 12px',
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9,
              color: GOLD, opacity: 0.9, letterSpacing: '0.1em',
            }}>‹ BACK</button>
          ) : <span />}

          {isLast ? (
            <button onClick={() => onClose?.(true)} style={{
              background: 'linear-gradient(135deg,#fde047,#f59e0b)', border: 'none', cursor: 'pointer',
              borderRadius: 9, padding: '9px 14px',
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9, color: '#0a0014', letterSpacing: '0.1em',
              boxShadow: '0 0 16px rgba(253,224,71,0.4)',
            }}>GOT IT ✓</button>
          ) : (
            <button onClick={() => go(1)} style={{
              background: 'rgba(253,224,71,0.12)', border: `1px solid ${GOLD}`, cursor: 'pointer',
              borderRadius: 9, padding: '8px 14px',
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9, color: GOLD, letterSpacing: '0.1em',
            }}>NEXT ›</button>
          )}
        </div>
      </div>
    </div>
    </OverlayPortal>
  );
}
