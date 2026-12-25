import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import PhoneFrame from './PhoneFrame';
import { addNightShiftSession, loadStats } from './data/userStats';
import { gameLevel } from './data/gameLevel';
import { recordKind } from './data/lastKind';
import { validateNightResult, computeNightAward, nightAwardsToday, noteNightAward, nightSrc } from './data/nightShiftResult';
import useWakeLock from './hooks/useWakeLock';
import useBackGuard from './hooks/useBackGuard';
import { loadProfile } from './data/userProfile';

// Fit Mode > NIGHT SHIFT (held: NIGHT_SHIFT below, owner preview only until the camera has been tested on real
// phones). The camera rep game from the Motion Arcade: squats, lunges and push-ups in six game modes, counted on the
// phone. It is its own page under public/pad-work/night, shown in a frame of the same origin: it asks for the camera
// in the page, tracks the athlete's joints on the phone, and nothing is recorded or uploaded. When a camera round ends
// the page posts its counts; the app checks them (data/nightShiftResult.js) and logs a Fit Mode session with XP it
// works out itself. A preview (no camera) is never logged.
// While a round runs (the page's <html data-phase="round">), the back arrow and the phone's Back button ask
// "End this round?" first, as the app's other players do. END ROUND presses the page's own End round.
export const NIGHT_SHIFT = false;

const GOLD = '#F2BE45';
const SOFT = '#A9B4D6';
const FAINT = '#9a90b8';
// The hub's bottom lane: clears the tab bar and the BETA chip that floats just above it.
const BOTTOM_LANE = 'calc(max(108px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';
const GAME_NAMES = { tempo: 'Tempo Challenge', practice: 'Practice', rush: 'Rep Rush', survival: 'Survival', circuit: 'Circuit', boss: 'Boss Battle' };

export default function FitNightShift({ onBack }) {
  // Nobody touches the screen during a camera round: keep the phone awake while this screen is open.
  useWakeLock(true);
  // Read once: the frame must not reload (and lose a round) if the profile is saved again while it is open.
  const [src] = useState(() => nightSrc(loadProfile()?.sex, gameLevel(loadStats(), 'fit')));
  const frameRef = useRef(null);
  const seen = useRef(new Set());
  const [last, setLast] = useState(null);
  const [phase, setPhase] = useState('setup');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const running = phase === 'round';

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    let watch = null;
    const attach = () => {
      watch?.disconnect();
      watch = null;
      try {
        const root = frame.contentDocument?.documentElement;
        if (!root) return;
        const read = () => setPhase(root.getAttribute('data-phase') || 'setup');
        read();
        watch = new MutationObserver(read);
        watch.observe(root, { attributes: true, attributeFilter: ['data-phase'] });
      } catch { /* not readable: no prompt, Back leaves as before */ }
    };
    frame.addEventListener('load', attach);
    attach();
    return () => { frame.removeEventListener('load', attach); watch?.disconnect(); };
  }, [src]);

  useEffect(() => { if (!running) setConfirmEnd(false); }, [running]);
  useBackGuard(() => setConfirmEnd((c) => !c), running);

  const leave = () => (running ? setConfirmEnd(true) : onBack?.());
  const endRound = useCallback(() => {
    setConfirmEnd(false);
    let end = null;
    try { end = frameRef.current?.contentDocument?.getElementById('end'); } catch { /* not readable */ }
    if (end) end.click(); else onBack?.();
  }, [onBack]);

  useEffect(() => {
    const onMessage = (event) => {
      const frame = frameRef.current;
      if (!frame) return;
      const v = validateNightResult(event, { expectedOrigin: window.location.origin, expectedSource: frame.contentWindow, seenIds: seen.current });
      if (!v.ok) return;
      seen.current.add(v.result.id);
      const award = computeNightAward(v.result, { awardsToday: nightAwardsToday() });
      addNightShiftSession(award.xp, v.result);
      recordKind('fit', 'build');
      if (award.xp > 0) noteNightAward();
      // Tell the page what the app awarded, so its result card shows the real XP.
      try {
        frame.contentWindow.postMessage({ v: 1, type: 'nightshift_award', id: v.result.id, xp: award.xp, reason: award.capped ? 'capped' : award.tooShort ? 'short' : '' }, window.location.origin);
      } catch { /* the frame was closed */ }
      setLast({ ...v.result, ...award });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const what = last ? `${GAME_NAMES[last.game] || 'Round'} · ${last.reps} reps` : '';
  const line = !last ? 'Squats, lunges and push-ups, counted by the camera on this phone.'
    : last.xp > 0 ? `+${last.xp} XP · ${what}`
      : last.capped ? `Logged · ${what} · today's Night Shift XP is used up`
        : `Logged · ${what} · 5 counted reps earn XP`;

  return (
    <PhoneFrame useBrandBg>
      <div data-testid="night-shift" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box',
        padding: '10px 0 0', paddingBottom: BOTTOM_LANE, color: '#fff', fontFamily: 'Barlow, system-ui, sans-serif',
      }}>
        <header data-testid="night-shift-head" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 48, flexShrink: 0, padding: '0 16px' }}>
          <button type="button" aria-label="Back to Fit Mode" onClick={leave} style={{
            width: 40, height: 44, marginLeft: -10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'none', border: 'none', color: '#fff', cursor: 'pointer',
          }}><ChevronLeft size={22}/></button>
          <div style={{ flexGrow: 1, minWidth: 0, font: "700 clamp(15px, 4.8vw, 20px) 'Chakra Petch',sans-serif", letterSpacing: '0.06em', lineHeight: 1, whiteSpace: 'nowrap' }}>NIGHT SHIFT</div>
          <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.14em', color: GOLD, border: `1px solid ${GOLD}`, borderRadius: 6, padding: '4px 7px', flexShrink: 0 }}>PREVIEW</span>
        </header>
        <div role="status" data-testid="night-shift-line" style={{ flexShrink: 0, padding: '0 16px 8px', fontSize: 12, lineHeight: 1.3, color: last && last.xp > 0 ? GOLD : SOFT, overflowWrap: 'anywhere' }}>{line}</div>
        <iframe
          ref={frameRef} title="Night Shift" data-testid="night-shift-frame" src={src} allow="camera; screen-wake-lock"
          style={{ flex: '1 1 auto', minHeight: 0, width: '100%', border: 0, display: 'block', background: '#080012' }}
        />
      </div>

      {confirmEnd && (
        <div data-testid="night-shift-confirm" role="dialog" aria-modal="true" aria-label="End this round?" style={{
          position: 'absolute', inset: 0, zIndex: 200, background: 'rgba(5,0,15,0.88)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)',
        }}>
          <div style={{
            background: 'rgba(12,2,24,0.95)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 16, padding: '28px 24px',
            textAlign: 'center', maxWidth: 300, width: '85%', boxShadow: '0 0 40px rgba(239,68,68,0.1)',
          }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14, color: '#fff', letterSpacing: '0.12em', marginBottom: 10 }}>END THIS ROUND?</div>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 13, fontWeight: 500, color: FAINT, lineHeight: 1.5, marginBottom: 20 }}>
              Are you sure you want to end this round?
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" data-testid="night-shift-confirm-cancel" onClick={() => setConfirmEnd(false)} style={{
                flex: 1, padding: '11px 0', borderRadius: 10, minHeight: 44, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff', fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer',
              }}>CANCEL</button>
              <button type="button" data-testid="night-shift-confirm-end" onClick={endRound} style={{
                flex: 1, padding: '11px 0', borderRadius: 10, minHeight: 44, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)',
                color: '#ef4444', fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer',
              }}>END ROUND</button>
            </div>
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}
