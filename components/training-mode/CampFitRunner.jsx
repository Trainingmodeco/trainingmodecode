import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import useBackGuard from './hooks/useBackGuard';
import PhoneFrame from './PhoneFrame';
import { Square, SkipForward } from 'lucide-react';
import useWakeLock from './hooks/useWakeLock';
import useLater from './hooks/useLater';
import useIntegritySession from './hooks/useIntegritySession';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import useMiniPlayer from './hooks/useMiniPlayer';
import FloatOnLeave from './shared/FloatOnLeave';
import Emoji from './shared/Emoji';
import { playBell, playBeep, unlockAudio } from './data/audioEngine';
import { speakOrDelay, speakAsync, cancelSpeech, primeSpeech, stopVoiceSession, delay, preloadCoachLines } from './voiceCoach';
import { packOpts, packLine } from './data/voicePacks';
import VoiceMixer from './shared/VoiceMixer';
import { BossHpBar } from './shared/BossFinale';
import { BossSlam } from './shared/AnswerTheBell';

// Phase 2 · 2.4b — CONDITIONING runner for the camp's S2 (PM) block. Same round
// engine shape as Fight Focus (drives cfg.blockRounds, produces the identical
// onEnd(rounds, cfg, completed, integrityResult) so 1.6 anti-cheat still gates)
// but presented as conditioning: teal palette, exercise goal front-and-centre,
// no strike counter, no fight framing. Distinct from the striking ring timer.
const TEAL = '#2dd4bf';
const GREEN = '#22c55e';
const BLUE = '#4f8cff';
const RING_SIZE = 264;
const RING_R = 113;
const RING_STROKE = 12;

export default function CampFitRunner({ cfg, onEnd, initialPaused, onStateChange, initialResumeData }) {
  // End-of-session lines and the hand-off to the summary are cleared if the
  // screen is left before they fire.
  const later = useLater();
  useWakeLock(true);
  const total = cfg.rounds || (cfg.blockRounds ? cfg.blockRounds.length : 1);
  const baseRoundSec = Math.round((cfg.roundMin || 1) * 60);
  const baseRestSec = cfg.restSec ?? 45;
  const rounds = useMemo(
    () => (cfg.blockRounds && cfg.blockRounds.length
      ? cfg.blockRounds
      : Array.from({ length: total }, (_, i) => ({ round_title: `Interval ${i + 1}`, coach_prompt: '' }))),
    [cfg.blockRounds, total],
  );
  // Boss finale — block rounds may carry their own work length and a rest
  // scaled to the movement's severity; everything reads per-round.
  const roundSecFor = (i) => rounds[Math.min(i, rounds.length - 1)]?.length_sec || baseRoundSec;
  const restSecFor = (i) => rounds[Math.min(i, rounds.length - 1)]?.rest_sec ?? baseRestSec;

  const integrity = useIntegritySession('combatConditioning', total);
  const startedRef = useRef(false);

  // Spec 22 — voice guidance: the timer speaks the workout (round titles, cues,
  // next-up, halfway, completion) so the session is usable eyes-free. The pack
  // (cfg.voicePack, per campaign) flavors greeting/rest/done phrasing + tone;
  // 'coach' keeps the original neutral lines.
  const packId = cfg.voicePack || 'coach';
  const vOpts = packOpts(packId);
  const flavored = packId !== 'coach';
  const halfwayRef = useRef(null);
  const say = (text) => { if (cfg.voiceOn && text) speakAsync(text, vOpts); };

  // Every block's lines, fetched at START (preloadCoachLines), so each plays on
  // time from the recorded voice instead of being dropped.
  useEffect(() => {
    if (!cfg.voiceOn) return;
    const lines = ['3', '2', '1', 'Halfway.', 'Work done. Recover well.', 'Rest.'];
    rounds.forEach((r, i) => {
      const nxt = rounds[i + 1];
      lines.push(`${r.round_title}.`, r.coach_prompt, `Round ${i + 1}. ${r.round_title || ''}.`, [`Round ${i + 1}. ${r.round_title || ''}.`, r.coach_prompt || null].filter(Boolean).join(' '));
      lines.push(`Rest.${nxt?.round_title ? ` Up next: ${nxt.round_title}.` : ''}`);
    });
    preloadCoachLines(lines.filter(Boolean));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A restored session seeds every clock-bearing value from the stash rather
  // than the top of the block. Without this the athlete came back to the right
  // screen and lost the round they were in.
  const [phase, setPhase] = useState(initialResumeData?.phase ?? 'work');       // 'work' | 'rest'
  const [roundIdx, setRoundIdx] = useState(initialResumeData?.roundIdx ?? 0);
  const [remaining, setRemaining] = useState(
    initialResumeData?.remaining ?? roundSecFor(initialResumeData?.roundIdx ?? 0),
  );
  // 49c — the boss slam: once per session, on the reveal round's WORK phase
  // (round 10 of the 12-round burnout), holding the clock while it plays.
  // Resuming at or past that round means it has already played; replaying a
  // cutscene the athlete has seen is worse than skipping one they have not.
  const [bossRevealDone, setBossRevealDone] = useState(
    !!initialResumeData && (initialResumeData.roundIdx ?? 0) >= (total >= 12 ? 9 : total - 1),
  );
  const [slamOpen, setSlamOpen] = useState(false);
  const bossRevealIdx = total >= 12 ? 9 : total - 1;
  const [paused, setPaused] = useState(!!initialPaused);
  const [countdown, setCountdown] = useState(initialResumeData ? null : '3');
  const [done, setDone] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  useBackGuard(() => { if (!slamOpen) setConfirmEnd((c) => !c); }); // not under the 2 s boss slam
  // Rounds cut short with SKIP while the work still ran (the camp's third star
  // asks for none; data/campStars). Reported with the result, kept on a restore.
  const cutRef = useRef(Math.max(0, Math.floor(Number(initialResumeData?.cut)) || 0));

  // Floating mini-player (shared/miniPlayer): the round is the position. Reads
  // only consts declared above this line - see the trap in PROMPT MP-2.
  const miniFrame = useCallback(() => {
    const resting = phase === 'rest';
    const secs = Math.max(0, Number(remaining) || 0);
    const r = rounds[Math.min(roundIdx, rounds.length - 1)] || {};
    // Read the round's own seconds rather than the helper closures above: those
    // are rebuilt every render and would churn this callback's identity.
    const span = resting ? (r.rest_sec ?? baseRestSec) : (r.length_sec || baseRoundSec);
    const roundName = r.title || r.name || r.focus || ('ROUND ' + (roundIdx + 1));
    return {
      phase: paused || countdown !== null ? 'paused' : resting ? 'rest' : 'work',
      clock: Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'),
      progress: span ? 1 - secs / span : 0,
      exIdx: roundIdx + 1,
      exTotal: total,
      name: resting ? 'REST' : roundName,
      prescription: String(cfg.title || cfg.label || 'TRAINING CAMP'),
      nextName: resting ? ('ROUND ' + (roundIdx + 2)) : null,
      segments: Array.from({ length: total }, (_, i) => (i < roundIdx ? 'done' : i === roundIdx ? 'current' : 'todo')),
    };
  }, [phase, paused, countdown, remaining, roundIdx, rounds, total, cfg.title, cfg.label, baseRoundSec, baseRestSec]);
  const mini = useMiniPlayer(miniFrame, !done);

  const phaseRef = useRef('work');
  const roundIdxRef = useRef(0);
  const doneRef = useRef(false);
  const bellEndRef = useRef(false);
  const beepRef = useRef(null);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { roundIdxRef.current = roundIdx; }, [roundIdx]);
  useEffect(() => { doneRef.current = done; }, [done]);

  // Report the clock upward so App.jsx can stash it. This is what makes the
  // block resumable at all — the snapshot is only as good as what it is told.
  useEffect(() => {
    if (typeof onStateChange === 'function') onStateChange({ phase, roundIdx, remaining, cut: cutRef.current });
  }, [phase, roundIdx, remaining, onStateChange]);

  // Intro: 3-2-1-GO once, then round 1 runs. A restored session is already
  // underway, so it skips the count-in and picks up where it left off.
  useEffect(() => {
    if (!startedRef.current) { startedRef.current = true; integrity.startUnit('circuit'); }
    if (initialResumeData) return undefined;
    let cancelled = false;
    (async () => {
      unlockAudio();
      if (cfg.voiceOn) await primeSpeech();
      for (const n of ['3', '2', '1']) {
        if (cancelled) return;
        setCountdown(n);
        await speakOrDelay(n, 1000, { voice: cfg.voiceOn });
      }
      if (cancelled) return;
      playBell(1);
      setCountdown('GO');
      await delay(500);
      if (cancelled) return;
      setCountdown(null);
      // Speak the opening block by name + cue (eyes-free contract).
      const first = rounds[0] || {};
      const intro = [flavored ? packLine(packId, 'start') : null, first.round_title ? `${first.round_title}.` : null, first.coach_prompt || null]
        .filter(Boolean).join(' ');
      say(intro);
    })();
    return () => { cancelled = true; cancelSpeech(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 49c — fire the slam entering the reveal round's WORK phase, never mid-rest.
  useEffect(() => {
    if (!cfg.bossFinale || bossRevealDone) return;
    if (phase !== 'work' || countdown !== null) return;
    if (roundIdx !== bossRevealIdx) return;
    setBossRevealDone(true);
    setSlamOpen(true);
  }, [cfg.bossFinale, bossRevealDone, phase, countdown, roundIdx, bossRevealIdx]);

  // Per-second tick. slamOpen holds the clock so the cutscene costs no reps.
  useEffect(() => {
    if (paused || done || countdown !== null || slamOpen) return;
    const id = setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [paused, done, countdown, slamOpen]);

  // Phase transitions.
  useEffect(() => {
    if (countdown !== null || paused || doneRef.current) return;
    if (remaining > 0) {
      // Spec 22 — halfway call on longer work blocks.
      const curRoundSec = roundSecFor(roundIdxRef.current);
      if (phaseRef.current === 'work' && cfg.voiceOn && curRoundSec >= 90 &&
          remaining === Math.ceil(curRoundSec / 2) && halfwayRef.current !== roundIdxRef.current) {
        halfwayRef.current = roundIdxRef.current;
        speakAsync('Halfway.', vOpts);
      }
      if (remaining <= 3 && beepRef.current !== remaining) { beepRef.current = remaining; playBeep(); }
      return;
    }
    if (phaseRef.current === 'work') {
      integrity.completeUnit();
      if (roundIdxRef.current + 1 >= total) {
        if (!bellEndRef.current) { bellEndRef.current = true; playBell(3); }
        setDone(true);
        const ir = integrity.finalize({});
        later(() => say(flavored ? packLine(packId, 'done') : 'Work done. Recover well.'), 300);
        later(() => { stopVoiceSession({ graceful: true }); onEnd(rounds, cfg, total, ir, { cut: cutRef.current }); }, 1300); // the closing line runs on (voice audit FIT-05)
      } else {
        playBell(2);
        setPhase('rest');
        setRemaining(restSecFor(roundIdxRef.current));
        // Rest + next-up: name the coming block so nothing needs reading.
        const nxt = rounds[roundIdxRef.current + 1];
        later(() => say(`${(flavored && packLine(packId, 'rest')) || 'Rest.'}${nxt?.round_title ? ` Up next: ${nxt.round_title}.` : ''}`), 300);
      }
    } else {
      setPhase('work');
      integrity.startUnit('circuit');
      setRoundIdx((i) => i + 1);
      setRemaining(roundSecFor(roundIdxRef.current + 1));
      beepRef.current = null;
      playBell(1);
      // Announce the new block by name + cue as it begins.
      const idx = roundIdxRef.current + 1;
      const r = rounds[idx];
      if (r) later(() => say([`Round ${idx + 1}. ${r.round_title || ''}.`, r.coach_prompt || null].filter(Boolean).join(' ')), 350);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  const handlePause = () => {
    if (!paused) { cancelSpeech(); integrity.pause(); } else { integrity.resume(); }
    setPaused((p) => !p);
  };

  // Auto-pause when the app is backgrounded (honest pause, not a cheat flag).
  useAutoPauseOnHidden(!paused && !done && countdown === null, handlePause, integrity);

  const handleSkip = () => {
    cancelSpeech();
    beepRef.current = null;
    if (phase === 'work' && remaining > 0) cutRef.current += 1;
    if (roundIdx + 1 < total) {
      integrity.completeUnit();
      integrity.startUnit('circuit');
      setPhase('work');
      setRoundIdx((i) => i + 1);
      setRemaining(roundSecFor(roundIdx + 1));
    } else {
      const ir = integrity.finalize({});
      stopVoiceSession();
      onEnd(rounds, cfg, total, ir, { cut: cutRef.current });
    }
  };

  const handleEnd = () => {
    stopVoiceSession();
    const completed = Math.min(phase === 'rest' ? roundIdx + 1 : roundIdx, total);
    const ir = integrity.finalize({});
    onEnd(rounds, cfg, completed, ir, { cut: cutRef.current });
  };

  const maxTime = phase === 'rest' ? restSecFor(roundIdx) : roundSecFor(roundIdx);
  const pct = countdown !== null ? 100 : (remaining / maxTime) * 100;
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const resting = phase === 'rest';
  const ringColor = resting ? BLUE : (remaining <= 5 ? '#f59e0b' : TEAL);
  const cx = RING_SIZE / 2, cy = RING_SIZE / 2;
  const circ = 2 * Math.PI * RING_R;
  const offset = circ - (pct / 100) * circ;
  const cur = rounds[Math.min(roundIdx, rounds.length - 1)] || { round_title: '', coach_prompt: '' };

  return (
    <PhoneFrame useBrandBg>
      <VoiceMixer top={10} right={10}/>
      <FloatOnLeave {...mini}/>
      <div style={{ position: 'absolute', inset: 0, zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '14px 16px 0' }}>
        {/* Header */}
        <div style={{ font: "900 17px 'Orbitron',sans-serif", color: TEAL, letterSpacing: '0.08em', textShadow: `0 0 14px ${TEAL}66` }}>CONDITIONING</div>
        {/* Boss finale — the persisting boss HP bar; every cleared round chips it. */}
        {cfg.bossFinale && (
          <BossHpBar bossName={cfg.bossName} total={total} cleared={done ? total : roundIdx + (phase === 'rest' ? 1 : 0)}/>
        )}
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <span style={{ font: "800 9px 'Orbitron',sans-serif", color: '#0a1a17', background: TEAL, borderRadius: 5, padding: '3px 8px', letterSpacing: '0.05em' }}>ROUND {Math.min(roundIdx + 1, total)}/{total}</span>
          <span style={{ font: "800 9px 'Orbitron',sans-serif", color: '#bfe9e1', background: 'rgba(45,212,191,0.12)', border: '1px solid rgba(45,212,191,0.3)', borderRadius: 5, padding: '3px 8px', letterSpacing: '0.05em' }}>{String(cfg.difficulty || '').toUpperCase()}</span>
        </div>

        {/* Ring */}
        <div style={{ position: 'relative', width: 'min(56vw, 216px)', aspectRatio: '1 / 1', marginTop: 10, maxWidth: '100%' }}>
          <svg width="100%" height="100%" viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
            <circle cx={cx} cy={cy} r={RING_R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={RING_STROKE} />
            <circle cx={cx} cy={cy} r={RING_R} fill="none" stroke={ringColor} strokeWidth={RING_STROKE} strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={offset} transform={`rotate(-90 ${cx} ${cy})`}
              style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s', filter: `drop-shadow(0 0 10px ${ringColor}88)` }} />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {countdown !== null ? (
              <div style={{ font: "900 84px 'Orbitron',sans-serif", color: TEAL, textShadow: `0 0 24px ${TEAL}88` }}>{countdown}</div>
            ) : (
              <>
                <div style={{ font: "700 11px 'Press Start 2P',monospace", color: resting ? BLUE : TEAL, letterSpacing: '0.1em', marginBottom: 8 }}>{resting ? <><Emoji>☕</Emoji> REST</> : <><Emoji>🔥</Emoji> WORK</>}</div>
                <div style={{ font: "900 38px 'Orbitron',sans-serif", color: '#fff', letterSpacing: '0.02em' }}>{mins}:{String(secs).padStart(2, '0')}</div>
                <div style={{ font: "600 9px 'Rajdhani',sans-serif", color: '#9a90b8', marginTop: 4 }}>OF {Math.floor(maxTime / 60)}:{String(maxTime % 60).padStart(2, '0')}</div>
              </>
            )}
          </div>
        </div>

        {/* Round pips */}
        <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
          {rounds.map((_, i) => {
            const stt = i < roundIdx || done ? 'done' : i === roundIdx ? 'now' : 'todo';
            return <div key={i} style={{ width: 22, height: 22, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', font: "800 9px 'Orbitron',sans-serif", color: stt === 'now' ? '#0a1a17' : stt === 'done' ? GREEN : '#6f6690', background: stt === 'now' ? TEAL : 'rgba(8,2,18,0.6)', border: `1px solid ${stt === 'done' ? 'rgba(34,197,94,0.5)' : stt === 'now' ? TEAL : 'rgba(168,85,247,0.25)'}` }}>{i + 1}</div>;
          })}
        </div>

        {/* Current exercise / goal */}
        <div style={{ marginTop: 14, width: '100%', maxWidth: 360, background: 'rgba(45,212,191,0.06)', border: '1px solid rgba(45,212,191,0.25)', borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
          <div style={{ font: "900 15px 'Orbitron',sans-serif", color: '#eafffb', letterSpacing: '0.02em' }}>{(cur.round_title || '').toUpperCase()}</div>
          {cur.coach_prompt ? <div style={{ font: "600 11px 'Rajdhani',sans-serif", color: '#9fd8ce', marginTop: 3 }}>{cur.coach_prompt}</div> : null}
        </div>

        {/* Controls */}
        <div style={{ marginTop: 'auto', width: '100%', maxWidth: 360, paddingBottom: 'calc(max(140px, 20dvh) + env(safe-area-inset-bottom, 0px))' }}>
          <button onClick={handlePause} style={{ width: '100%', height: 46, borderRadius: 12, border: paused ? 'none' : `1px solid ${TEAL}55`, background: paused ? `linear-gradient(135deg,${TEAL},${GREEN})` : 'rgba(45,212,191,0.14)', color: paused ? '#04140f' : TEAL, font: "900 14px 'Orbitron',sans-serif", letterSpacing: '0.08em', cursor: 'pointer' }}>
            {paused ? '▶ RESUME' : '❚❚ PAUSE'}
          </button>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button onClick={handleSkip} style={{ flex: 1, height: 38, borderRadius: 10, border: '1px solid rgba(168,85,247,0.35)', background: 'rgba(168,85,247,0.08)', color: '#c9a6ff', font: "700 10px 'Orbitron',sans-serif", letterSpacing: '0.06em', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><SkipForward size={13} /> SKIP</button>
            <button onClick={() => setConfirmEnd(true)} style={{ flex: 1, height: 38, borderRadius: 10, border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.08)', color: '#ff8a8a', font: "700 10px 'Orbitron',sans-serif", letterSpacing: '0.06em', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Square size={12} /> END</button>
          </div>
        </div>
      </div>

      {slamOpen && (
        <BossSlam
          bossName={cfg.bossName} round={bossRevealIdx + 1} total={total}
          skippable={!!cfg.bossCleared} onDone={() => setSlamOpen(false)}
        />
      )}

      {confirmEnd && (
        <div onClick={() => setConfirmEnd(false)} style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(4,0,10,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 280, background: 'rgba(16,7,32,0.96)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 15, padding: 18, textAlign: 'center' }}>
            <div style={{ font: "900 14px 'Orbitron',sans-serif", color: '#fff', marginBottom: 6 }}>END SESSION?</div>
            <div style={{ font: "600 10.5px 'Rajdhani',sans-serif", color: '#c4a4d8', marginBottom: 14 }}>You&apos;ll get credit for the rounds you finished.</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setConfirmEnd(false)} style={{ flex: 1, height: 38, borderRadius: 10, border: '1px solid rgba(168,85,247,0.35)', background: 'transparent', color: '#c9a6ff', font: "800 11px 'Orbitron',sans-serif", cursor: 'pointer' }}>KEEP GOING</button>
              <button onClick={handleEnd} style={{ flex: 1, height: 38, borderRadius: 10, border: 'none', background: '#ef4444', color: '#fff', font: "800 11px 'Orbitron',sans-serif", cursor: 'pointer' }}>END</button>
            </div>
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}
