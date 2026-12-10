import { useEffect, useRef } from 'react';
import SafeImage from './SafeImage';
import { useBootGlitch, playHandOver, BootScreen, BootWordmark, BOOT_WORDMARK_ANIMATION, BOOT_WORDMARK_CLIP } from './shared/BootGlitch';

// Matches design 24a (Hero Enter — the splash) exactly.
const splashCSS = `
@keyframes spark-rise {
  0%   { transform: translateY(0) translateX(0) scale(0.7); opacity: 0; }
  15%  { opacity: 1; }
  100% { transform: translateY(-92vh) translateX(var(--drift)) scale(1.3); opacity: 0; }
}
/* Brief RGB-split glitch burst on the wordmark every few seconds */
@keyframes wmGlitch {
  0%, 90%, 100% { transform: none; text-shadow: 0 0 24px rgba(168,85,247,0.55); }
  91% { transform: translate(-2px, 1px) skewX(-3deg); text-shadow: -3px 0 0 rgba(255,0,90,0.85), 3px 0 0 rgba(0,225,255,0.85), 0 0 24px rgba(168,85,247,0.55); }
  93% { transform: translate(2px, -1px) skewX(2deg); text-shadow: 3px 0 0 rgba(255,0,90,0.85), -3px 0 0 rgba(0,225,255,0.85), 0 0 24px rgba(168,85,247,0.55); }
  95% { transform: translate(-1px, 0); text-shadow: -2px 0 0 rgba(255,0,90,0.7), 2px 0 0 rgba(0,225,255,0.7), 0 0 24px rgba(168,85,247,0.55); }
  96% { transform: none; }
}
`;

const WORDMARK = { font: "900 44px 'Orbitron',sans-serif", color: '#fff', letterSpacing: '0.03em', lineHeight: 1.18 };

function FireSparks() {
  const sparks = Array.from({ length: 8 }, (_, i) => ({
    left: `${8 + Math.random() * 84}%`,
    size: 3 + Math.random() * 2,
    duration: 3.0 + Math.random() * 1.5,
    delay: Math.random() * 1.6,
    drift: `${(Math.random() - 0.5) * 26}px`,
    color: i % 2 === 0 ? '#ff8a3a' : '#ffd27a',
  }));

  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 200, zIndex: 2, pointerEvents: 'none', overflow: 'hidden' }}>
      {sparks.map((s, i) => (
        <div key={i} style={{
          position: 'absolute', bottom: 0, left: s.left,
          width: s.size, height: s.size, borderRadius: '50%',
          background: `radial-gradient(circle, ${s.color} 0%, transparent 70%)`,
          boxShadow: `0 0 8px #ff6b00`,
          '--drift': s.drift,
          animation: `spark-rise ${s.duration}s ease-in ${s.delay}s infinite`,
          opacity: 0,
        }}/>
      ))}
    </div>
  );
}

function CornerBrackets() {
  const style = { position: 'absolute', width: 22, height: 22, zIndex: 5 };
  const border = '2px solid #b06aff';
  return (
    <>
      <div style={{ ...style, top: 20, left: 20, borderTop: border, borderLeft: border }}/>
      <div style={{ ...style, top: 20, right: 20, borderTop: border, borderRight: border }}/>
      <div style={{ ...style, bottom: 22, left: 20, borderBottom: border, borderLeft: border }}/>
      <div style={{ ...style, bottom: 22, right: 20, borderBottom: border, borderRight: border }}/>
    </>
  );
}

export default function SplashScreen({ onStart }) {
  // The boot glitch (shared/BootGlitch, the owner's design D, 2026-12-10)
  // plays over the splash for 1.2 s, the finished splash holds 1.5 s more (HOLD_MS)
  // so the eye can take it in, then a glitch hand-over (playHandOver) takes it to the app: Home, or the welcome pages for a new athlete (goAfterSplash).
  // There is no "tap to enter": with no boot (reduced motion, a quick re-open,
  // a second splash in the same page) it goes in at once. A tap during the
  // boot skips the rest of it and goes in. Nothing here waits on the athlete,
  // and the tap held no hidden work (the coach's voice and sounds start with
  // each workout's own START).
  const boot = useBootGlitch();
  const markRef = useRef(null);
  const entered = useRef(false);
  const rootRef = useRef(null);
  useEffect(() => {
    if (!boot.done || entered.current) return;
    entered.current = true;
    // After a whole boot the hand-over plays and the app goes in under it;
    // otherwise (a tap, reduced motion, a quick re-open) straight in.
    if (boot.handOver && playHandOver({ from: rootRef.current, markRef, onCovered: onStart })) return;
    onStart();
  }, [boot.done, boot.handOver, onStart]);

  return (
    <div
      ref={rootRef}
      onClick={boot.skip}
      data-splash=""
      style={{
        position: 'relative', width: '100%', maxWidth: 440,
        minHeight: '100dvh', margin: '0 auto',
        // Beta AN-02 — hidden overflow clipped the splash in landscape with no
        // way to scroll ("MODE" and the footer fell below the fold). Only
        // HORIZONTAL overflow is clipped (the glitch animations need it);
        // vertical content extends.
        overflowX: 'hidden',
        background: '#08010f',
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: splashCSS }}/>

      {/* Hero background */}
      <SafeImage
        src="/static/hero-enter.webp"
        alt=""
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%',
          objectFit: 'cover', objectPosition: 'center 20%', zIndex: 0,
        }}
      />
      {/* Dark gradient overlay (24a) */}
      <div style={{
        position: 'absolute', inset: 0, zIndex: 1,
        background: 'linear-gradient(180deg, rgba(8,1,15,0.45) 0%, rgba(8,1,15,0.3) 30%, rgba(8,1,15,0.45) 55%, rgba(8,1,15,0.72) 78%, rgba(8,1,15,0.95) 100%)',
      }}/>

      <FireSparks/>
      <CornerBrackets/>

      {/* Content — matches the original splash layout: tagline pinned at the
          top on ONE line, breathing room, then logo + wordmark, then the
          lower cluster spread down the page. */}
      <div style={{
        // minHeight (not height) — AN-02: in landscape the content stack is
        // taller than the viewport; a hard height pinned it at 100dvh so the
        // overflow was unreachable. minHeight keeps portrait full-bleed and
        // lets landscape grow + scroll.
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column',
        alignItems: 'center', minHeight: '100dvh', boxSizing: 'border-box',
        padding: '30px 26px 26px', textAlign: 'center',
      }}>
        {/* Upper spacer — pushes the tagline+logo+wordmark group down onto the
            dark part of the fighter's back (per designer reference line) */}
        <div style={{ flex: 1.5, minHeight: 48 }}/>

        {/* System tagline — single line, directly above the logo (as in the original) */}
        <div style={{ font: "700 11px 'Orbitron',sans-serif", color: '#f5b301', letterSpacing: '0.28em', whiteSpace: 'nowrap', textShadow: '0 0 12px rgba(245,179,1,0.5)', marginBottom: 16 }}>
          TACTICAL COMBAT FITNESS SYSTEM
        </div>

        {/* Logo mark — larger, clear of the text */}
        <SafeImage src="/static/logo-mark.png" alt="" style={{ width: 96, height: 'auto', marginBottom: 22, filter: 'drop-shadow(0 0 18px rgba(245,179,1,0.6))' }}/>

        {/* Wordmark — brief glitch burst every few seconds */}
        {/* (while the boot runs: its torn slices, RGB ghosts and jolt instead) */}
        <div ref={markRef} style={{ position: 'relative', animation: boot.on ? BOOT_WORDMARK_ANIMATION : undefined }}>
          <div style={{ ...WORDMARK, textShadow: '0 0 24px rgba(168,85,247,0.55)', clipPath: boot.on ? BOOT_WORDMARK_CLIP : undefined, animation: boot.on ? undefined : 'wmGlitch 3.4s steps(1,end) infinite' }}>
            TRAINING<br/>MODE
          </div>
          {boot.on && <BootWordmark text={WORDMARK}>TRAINING<br/>MODE</BootWordmark>}
        </div>

        {/* Remaining gap before the lower cluster (bottom text stays put) */}
        <div style={{ flex: 1.1, minHeight: 26 }}/>

        {/* Disciplines */}
        <div style={{ font: "700 10px 'Orbitron',sans-serif", color: '#b06aff', letterSpacing: '0.18em', lineHeight: 1.7, marginBottom: 18 }}>
          BOXING &middot; KICKBOXING<br/>MUAY THAI &middot; MMA
        </div>

        {/* Train like a fighter */}
        <div style={{ font: "900 18px 'Orbitron',sans-serif", color: '#fff', letterSpacing: '0.08em', marginBottom: 20, textShadow: '0 0 16px rgba(168,85,247,0.6)' }}>
          TRAIN LIKE A FIGHTER
        </div>

        {/* Divider — full width, meeting the bottom corner brackets */}
        <div style={{ width: '100%', height: 2, background: 'linear-gradient(90deg,transparent,#b06aff,transparent)', marginBottom: 14 }}/>

        {/* Train · Fight · Win */}
        <div style={{ font: "800 11px 'Orbitron',sans-serif", color: '#c9a6ff', letterSpacing: '0.3em' }}>
          TRAIN &middot; FIGHT &middot; WIN
        </div>
      </div>

      {boot.on && <BootScreen markRef={markRef}/>}
    </div>
  );
}
