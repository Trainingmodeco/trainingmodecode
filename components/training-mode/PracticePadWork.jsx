import { useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import PhoneFrame from './PhoneFrame';
import { xpFor } from './data/practiceRound';
import { addPracticeSession } from './data/userStats';
import { notePracticed } from './data/practiceInvite';
import { recordKind } from './data/lastKind';
import { validateResult, computeAward, awardsToday, noteAward, padWorkSrc } from './data/padworkResult';
import useWakeLock from './hooks/useWakeLock';
import { loadProfile } from './data/userProfile';

// Fight Mode › Practice › PAD WORK (held: PAD_WORK in PracticeMode.jsx, owner preview only until the camera has been
// tested on real phones). The pad holder game is its own page under public/pad-work, shown in a frame of the same
// origin: TOUCH TEST needs no permission, CAMERA ROUND asks in the page (its own consent sheet first) and tracks the
// athlete's joints on the phone. Nothing is recorded or uploaded. When a round ends the page posts its counts; the
// app checks them (data/padworkResult.js) and logs a Practice session with XP it works out itself.

const GOLD = '#F2BE45';
const SOFT = '#A9B4D6';

export default function PracticePadWork({ discipline, tier = 0, onBack }) {
  // Nobody touches the screen during a camera round: keep the phone awake while this screen is open.
  // (The page asks for the lock too, so it also holds when it is opened on its own.)
  useWakeLock(true);
  // Read once: the frame must not reload (and lose a round) if the profile is saved again while it is open.
  const [src] = useState(() => padWorkSrc(discipline, loadProfile()?.sex));
  const frameRef = useRef(null);
  const seen = useRef(new Set());
  const [last, setLast] = useState(null);

  useEffect(() => {
    const onMessage = (event) => {
      const frame = frameRef.current;
      if (!frame) return;
      const v = validateResult(event, { expectedOrigin: window.location.origin, expectedSource: frame.contentWindow, seenIds: seen.current });
      if (!v.ok) return;
      seen.current.add(v.result.id);
      const award = computeAward(v.result, { tier, xpFor, awardsToday: awardsToday() });
      const done = v.result.endedEarly ? 0 : 1;
      addPracticeSession('Pad Work', done, 1, award.xp);
      notePracticed();
      recordKind('fight', 'prac');
      if (award.xp > 0) noteAward();
      // Tell the page what the app awarded, so its result card shows the real XP (the page's own number is only a prototype figure).
      try {
        frame.contentWindow.postMessage({ v: 1, type: 'padwork_award', id: v.result.id, xp: award.xp, reason: award.capped ? 'capped' : award.tooShort ? 'short' : '' }, window.location.origin);
      } catch { /* the frame was closed */ }
      setLast({ ...v.result, ...award });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [tier]);

  const line = !last ? 'Tap the mitt, or use the camera and throw the punch.'
    : last.xp > 0 ? `+${last.xp} XP · ${last.strikesLanded} of ${last.strikesCalled} landed`
      : last.capped ? `Logged · ${last.strikesLanded} of ${last.strikesCalled} landed · today's Pad Work XP is used up`
        : `Logged · ${last.strikesLanded} of ${last.strikesCalled} landed · 30 seconds earns XP`;

  return (
    <PhoneFrame useBrandBg>
      <div data-testid="pad-work" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box',
        padding: '10px 0 0', color: '#fff', fontFamily: 'Barlow, system-ui, sans-serif',
      }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 8, height: 48, flexShrink: 0, padding: '0 16px' }}>
          <button type="button" aria-label="Back to Practice Mode" onClick={onBack} style={{
            width: 40, height: 44, marginLeft: -10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'none', border: 'none', color: '#fff', cursor: 'pointer',
          }}><ChevronLeft size={22}/></button>
          <div style={{ flexGrow: 1, minWidth: 0, font: "700 clamp(15px, 4.8vw, 20px) 'Chakra Petch',sans-serif", letterSpacing: '0.06em', lineHeight: 1, whiteSpace: 'nowrap' }}>PAD WORK</div>
          <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.14em', color: GOLD, border: `1px solid ${GOLD}`, borderRadius: 6, padding: '4px 7px', flexShrink: 0 }}>PREVIEW</span>
        </header>
        <div role="status" data-testid="pad-work-line" style={{ flexShrink: 0, padding: '0 16px 8px', fontSize: 12, lineHeight: 1.3, color: last && last.xp > 0 ? GOLD : SOFT, overflowWrap: 'anywhere' }}>{line}</div>
        <iframe
          ref={frameRef} title="Pad Work" data-testid="pad-work-frame" src={src} allow="camera; screen-wake-lock"
          style={{ flex: '1 1 auto', minHeight: 0, width: '100%', border: 0, display: 'block', background: '#080012' }}
        />
      </div>
    </PhoneFrame>
  );
}
