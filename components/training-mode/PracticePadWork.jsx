import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import PhoneFrame from './PhoneFrame';
import { xpFor } from './data/practiceRound';
import { addPracticeSession, loadStats } from './data/userStats';
import { gameLevel } from './data/gameLevel';
import { notePracticed } from './data/practiceInvite';
import { recordKind } from './data/lastKind';
import { validateResult, computeAward, awardsToday, noteAward, padWorkSrc, padWorkHint, readNext } from './data/padworkResult';
import useWakeLock from './hooks/useWakeLock';
import useBackGuard from './hooks/useBackGuard';
import { loadProfile } from './data/userProfile';
import DisciplineTabs from './shared/DisciplineTabs';

// Fight Mode › Practice › PAD WORK (held: PAD_WORK in PracticeMode.jsx, owner preview only until the camera has been
// tested on real phones). The pad holder game is its own page under public/pad-work, shown in a frame of the same
// origin: TOUCH TEST needs no permission, CAMERA ROUND asks in the page (its own consent sheet first) and tracks the
// athlete's joints on the phone. Nothing is recorded or uploaded. When a round ends the page posts its counts; the
// app checks them (data/padworkResult.js) and logs a Practice session with XP it works out itself.
// The frame ends above the app's tab bar (the Ladder's bottom lane), and the page is told so with ?bottom=16.
// The page's result card hands off with padwork_next: COMBO COACH opens Combo Coach, BACK TO PRACTICE comes back.
// While a round runs (the page's <html data-phase="round">), the back arrow and the phone's Back button ask
// "End this round?" first, as the app's other players do. END ROUND presses the page's own STOP, so an early end is
// logged exactly as when the athlete stops it in the page.
// The discipline tabs (owner, 2026-12-19: "the tabs for all the disciplines like with most of Practice mode") are
// Practice Mode's own (shared/DisciplineTabs, the profile's pick through onDiscipline), under the header. A pick opens
// a fresh frame on that discipline's round; nothing is logged for the frame it replaces. While a round runs they are
// locked (dimmed, taps ignored), so a tap cannot end a round: only END ROUND or STOP does.

const GOLD = '#F2BE45';
const SOFT = '#A9B4D6';
const FAINT = '#9a90b8';
// The Ladder's bottom lane: clears the tab bar and the BETA chip that floats just above it.
const BOTTOM_LANE = 'calc(max(108px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';
// The tabs are 30 px high (as Fight Rounds' tabs on a tight screen), 28 px on a short one. On a short screen (360x640)
// they cost the page's menu its last row, so the header and the line above the frame give that room back.
const TABS_CSS = '@media (max-height: 699px){'
  + '[data-testid="pad-work"]{padding-top:4px!important}'
  + '[data-testid="pad-work-head"],[data-testid="pad-work-head"]>button{height:38px!important}'
  + '[data-testid="pad-work-tabs"]{padding-bottom:5px!important}'
  + '[data-testid="pad-work-tabs"] [role="tablist"]{height:28px!important}'
  + '[data-testid="pad-work-section"]{margin-top:5px!important}[data-testid="pad-work-section"] .ftb{height:30px!important}'
  + '[data-testid="pad-work-line"]{padding-bottom:5px!important;font-size:11px!important;line-height:1.2!important}}';

// In the tabbed Practice Mode (owner preview, see PracticeMode.jsx) the screen is its PAD WORK tab: `title` is
// PRACTICE MODE, `tabs` (its PRACTICE | PAD WORK row) sits under the discipline tabs and is locked with them mid-round,
// and the back arrow calls `onLeave` (out of Practice Mode) while the page's BACK TO PRACTICE still calls onBack.
// Without `onComboCoach` the page hides its TAKE IT TO COMBO COACH (the Combo Coach timer is on hold there).
export default function PracticePadWork({ discipline, tier = 0, onBack, onLeave, onComboCoach, onDiscipline, title = 'PAD WORK', tabs = null }) {
  // Nobody touches the screen during a camera round: keep the phone awake while this screen is open.
  // (The page asks for the lock too, so it also holds when it is opened on its own.)
  useWakeLock(true);
  // The trainer is read once: the frame must not reload (and lose a round) if the profile is saved again while it is
  // open. Only a discipline tab (locked mid-round) changes the address.
  const [sex] = useState(() => loadProfile()?.sex);
  const [voice] = useState(() => loadProfile()?.voiceCoach);
  // Read once, like the trainer: a level earned mid-visit applies the next time the screen opens.
  const [level] = useState(() => gameLevel(loadStats(), 'fight'));
  const src = padWorkSrc(discipline, sex, { combo: !!onComboCoach, level, voice });
  const frameRef = useRef(null);
  const seen = useRef(new Set());
  const [last, setLast] = useState(null);
  // Where the page is: 'setup' (its menu), 'round', 'result' or 'library', read from its <html data-phase>.
  const [phase, setPhase] = useState('setup');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const running = phase === 'round';
  const nav = useRef({ onBack, onComboCoach });
  nav.current = { onBack, onComboCoach };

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

  // The round ended under the prompt (its minute ran out, or STOP in the page): nothing left to ask.
  useEffect(() => { if (!running) setConfirmEnd(false); }, [running]);
  // The phone's Back button mid-round opens the prompt (a second Back closes it), as in the app's players.
  useBackGuard(() => setConfirmEnd((c) => !c), running);

  const leave = () => (running ? setConfirmEnd(true) : (onLeave || onBack)?.());
  // A discipline tab: never mid-round. The screen starts over on the new round (the frame is a new one, see key).
  const pick = (d) => {
    if (running || d === discipline || !onDiscipline) return;
    setLast(null);
    setPhase('setup');
    setConfirmEnd(false);
    onDiscipline(d);
  };
  // END ROUND: the page's own STOP, so the round ends (and is logged) exactly as if the athlete had stopped it there.
  const endRound = useCallback(() => {
    setConfirmEnd(false);
    let stop = null;
    try { stop = frameRef.current?.contentDocument?.getElementById('stop'); } catch { /* not readable */ }
    if (stop) stop.click(); else nav.current.onBack?.();
  }, []);

  useEffect(() => {
    const onMessage = (event) => {
      const frame = frameRef.current;
      if (!frame) return;
      // The result card's hand-off. The page shows a hint if nothing happens, so the answer is to go there.
      const to = readNext(event, { expectedOrigin: window.location.origin, expectedSource: frame.contentWindow });
      if (to === 'combo') { if (nav.current.onComboCoach) nav.current.onComboCoach(); return; }
      if (to === 'back') { nav.current.onBack?.(); return; }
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

  const line = !last ? padWorkHint(discipline)
    : last.xp > 0 ? `+${last.xp} XP · ${last.strikesLanded} of ${last.strikesCalled} landed`
      : last.capped ? `Logged · ${last.strikesLanded} of ${last.strikesCalled} landed · today's Pad Work XP is used up`
        : `Logged · ${last.strikesLanded} of ${last.strikesCalled} landed · 30 seconds earns XP`;

  return (
    <PhoneFrame useBrandBg>
      <div data-testid="pad-work" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box',
        padding: '10px 0 0', paddingBottom: BOTTOM_LANE, color: '#fff', fontFamily: 'Barlow, system-ui, sans-serif',
      }}>
        <header data-testid="pad-work-head" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 48, flexShrink: 0, padding: '0 16px' }}>
          <button type="button" aria-label={onLeave ? 'Back to Fight Mode' : 'Back to Practice Mode'} onClick={leave} style={{
            width: 40, height: 44, marginLeft: -10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'none', border: 'none', color: '#fff', cursor: 'pointer',
          }}><ChevronLeft size={22}/></button>
          <div style={{ flexGrow: 1, minWidth: 0, font: "700 clamp(15px, 4.8vw, 20px) 'Chakra Petch',sans-serif", letterSpacing: '0.06em', lineHeight: 1, whiteSpace: 'nowrap' }}>{title}</div>
          <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.14em', color: GOLD, border: `1px solid ${GOLD}`, borderRadius: 6, padding: '4px 7px', flexShrink: 0 }}>PREVIEW</span>
        </header>
        <style>{TABS_CSS}</style>
        <div data-testid="pad-work-tabs" aria-disabled={running ? 'true' : undefined} style={{
          flexShrink: 0, padding: '0 16px 8px', transition: 'opacity .18s ease',
          ...(running ? { opacity: 0.45, pointerEvents: 'none' } : null),
        }}>
          <DisciplineTabs value={discipline} onChange={pick} style={{ height: 30 }}/>
          {tabs && <div data-testid="pad-work-section" style={{ marginTop: 10 }}>{tabs}</div>}
        </div>
        <div role="status" data-testid="pad-work-line" style={{ flexShrink: 0, padding: '0 16px 8px', fontSize: 12, lineHeight: 1.3, color: last && last.xp > 0 ? GOLD : SOFT, overflowWrap: 'anywhere' }}>{line}</div>
        <iframe
          // A new frame per address: changing src on the same frame would add a history entry for the phone's Back.
          key={src} ref={frameRef} title="Pad Work" data-testid="pad-work-frame" src={src} allow="camera; screen-wake-lock"
          style={{ flex: '1 1 auto', minHeight: 0, width: '100%', border: 0, display: 'block', background: '#080012' }}
        />
      </div>

      {/* End confirm, in the app players' pattern (ComboCoachActive / FightFocusTimer). */}
      {confirmEnd && (
        <div data-testid="pad-work-confirm" role="dialog" aria-modal="true" aria-label="End this round?" style={{
          position: 'absolute', inset: 0, zIndex: 200,
          background: 'rgba(5,0,15,0.88)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(6px)',
        }}>
          <div style={{
            background: 'rgba(12,2,24,0.95)',
            border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 16, padding: '28px 24px', textAlign: 'center',
            maxWidth: 300, width: '85%',
            boxShadow: '0 0 40px rgba(239,68,68,0.1)',
          }}>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14,
              color: '#fff', letterSpacing: '0.12em', marginBottom: 10,
            }}>END THIS ROUND?</div>
            <div style={{
              fontFamily: "'Rajdhani',sans-serif", fontSize: 13, fontWeight: 500,
              color: FAINT, lineHeight: 1.5, marginBottom: 20,
            }}>
              Are you sure you want to end this round?
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" data-testid="pad-work-confirm-cancel" onClick={() => setConfirmEnd(false)} style={{
                flex: 1, padding: '11px 0', borderRadius: 10, minHeight: 44,
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff', fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer',
              }}>CANCEL</button>
              <button type="button" data-testid="pad-work-confirm-end" onClick={endRound} style={{
                flex: 1, padding: '11px 0', borderRadius: 10, minHeight: 44,
                background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)',
                color: '#ef4444', fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer',
              }}>END ROUND</button>
            </div>
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}
