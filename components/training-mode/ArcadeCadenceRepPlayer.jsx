import { useState, useEffect, useRef, useCallback } from 'react';
import useBackGuard from './hooks/useBackGuard';
import { C } from './Styles';
import StageChrome from './shared/StageChrome';
import BattleHUD from './shared/BattleHUD';
import { FastForward, Rewind } from 'lucide-react';
import { speakAsync, cancelSpeech, delay, preloadCoachLines } from './voiceCoach';
import { playBeep } from './data/audioEngine';
import { createBeatClock, waitBeat } from './shared/pausableWait';
import { CADENCE_MIN_MS as MIN_CADENCE_MS, CADENCE_MAX_MS as MAX_CADENCE_MS, CADENCE_STEP_MS as CADENCE_STEP, snapCadenceMs } from './shared/cadenceGrid';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import { leaveWithoutCredit } from './data/arcadeLeave';

const CADENCE_STYLES = `
@keyframes cadence-ring-pulse {
  0%, 100% { filter: drop-shadow(0 0 8px rgba(253,224,71,0.25)); }
  50% { filter: drop-shadow(0 0 18px rgba(253,224,71,0.5)); }
}
@keyframes cadence-rep-pop {
  0% { transform: scale(1); }
  50% { transform: scale(1.12); }
  100% { transform: scale(1); }
}
@keyframes cadence-rest-glow {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}
@keyframes cadence-fade-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
`;

const GOLD = C.yellow;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCadenceCount(num) {
  const ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const teens = {
    10: "ten", 11: "eleven", 12: "twelve", 13: "thirteen", 14: "fourteen",
    15: "fifteen", 16: "sixteen", 17: "seventeen", 18: "eighteen", 19: "nineteen"
  };
  const tens = {
    20: "twenty", 30: "thirty", 40: "forty", 50: "fifty",
    60: "sixty", 70: "seventy", 80: "eighty", 90: "ninety"
  };

  function twoDigit(n) {
    if (n < 10) return ones[n];
    if (n < 20) return teens[n];
    const t = Math.floor(n / 10) * 10;
    const o = n % 10;
    return o === 0 ? tens[t] : `${tens[t]} ${ones[o]}`;
  }

  if (num < 100) return twoDigit(num);

  const h = Math.floor(num / 100);
  const rest = num % 100;

  if (rest === 0) return `${ones[h]} hundred`;
  if (rest < 10) return `${ones[h]} oh ${ones[rest]}`;
  return `${ones[h]} ${twoDigit(rest)}`;
}

function CircularProgress({ progress, size = 200, strokeWidth = 10, color, bgColor, children }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(progress, 1));

  return (
    <div style={{ position: 'relative', width: size, height: size, margin: '0 auto' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', animation: 'cadence-ring-pulse 3s ease-in-out infinite' }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={bgColor || 'rgba(253,224,71,0.08)'} strokeWidth={strokeWidth}/>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={color || GOLD} strokeWidth={strokeWidth}
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round" style={{ transition: 'stroke-dashoffset 0.3s ease', filter: `drop-shadow(0 0 6px ${color || GOLD})` }}/>
      </svg>
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
      }}>{children}</div>
    </div>
  );
}

export default function ArcadeCadenceRepPlayer({
  task, taskIdx, totalTasks, stage, series, arcadeSettings, nextTaskTitle, onComplete, onSkip, onExit, onHome, integrity,
}) {
  const targetReps = task?.reps || 10;
  // The task's own pace first: the series screen always hands down a default
  // cadenceMs of 2000, which used to override every fast and slow task. Snapped
  // to the slider grid so the slider and the beat agree.
  const baseCadenceMs = snapCadenceMs(task?.cadenceMs || arcadeSettings?.cadenceMs || 2000);
  const restSeconds = task?.restSeconds || 20;

  const [cadenceMs, setCadenceMs] = useState(baseCadenceMs);
  const [currentRep, setCurrentRep] = useState(0);
  const [phase, setPhase] = useState('countdown'); // countdown | active | rest | paused | done
  const [countdownVal, setCountdownVal] = useState(3);
  const [paused, setPaused] = useState(false);
  const [restTimer, setRestTimer] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [announcerText, setAnnouncerText] = useState('Get ready...');
  const [confirmStop, setConfirmStop] = useState(false);
  // Back is armed only where the End prompt is drawn (a hidden prompt would pop up later, unasked).
  useBackGuard(() => setConfirmStop((c) => !c), phase !== 'countdown' && phase !== 'rest');

  const cadenceVersionRef = useRef(0);
  const elapsedRef = useRef(null);
  const restRef = useRef(null);
  const repRef = useRef(0);
  const pausedRef = useRef(false);
  const phaseRef = useRef('countdown');
  const cadenceMsRef = useRef(cadenceMs);
  const voiceEnabledRef = useRef(arcadeSettings?.voiceCoach !== false && arcadeSettings?.sound !== 'off');
  const cadenceCountEnabledRef = useRef(arcadeSettings?.cadenceCount !== false);

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { cadenceMsRef.current = cadenceMs; }, [cadenceMs]);
  useEffect(() => {
    voiceEnabledRef.current =
      arcadeSettings?.voiceCoach !== false &&
      arcadeSettings?.sound !== 'off';
  }, [arcadeSettings?.voiceCoach, arcadeSettings?.sound]);
  useEffect(() => {
    cadenceCountEnabledRef.current = arcadeSettings?.cadenceCount !== false;
  }, [arcadeSettings?.cadenceCount]);

  // Elapsed time tracker
  useEffect(() => {
    if (phase === 'countdown' || phase === 'done') return;
    if (paused) { clearInterval(elapsedRef.current); return; }
    elapsedRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(elapsedRef.current);
  }, [phase, paused]);

  // This task's lines, fetched when it opens (preloadCoachLines), so each plays
  // on time from the recorded voice instead of being dropped.
  useEffect(() => {
    if (!voiceEnabledRef.current) return;
    const lines = [`${task?.title || 'Exercise'}. ${targetReps} reps. On my count.`, 'Done. Rest.', `Rest for ${restSeconds} seconds. Up next: ${nextTaskTitle || 'the next exercise'}. If you need more rest, pause before the next session.`];
    for (let n = 1; n <= targetReps && n <= 50; n++) lines.push(String(n));
    preloadCoachLines(lines);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task]);

  // Countdown phase
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdownVal <= 0) {
      setPhase('active');
      startCadenceLoop();
      return;
    }
    const t = setTimeout(() => {
      setCountdownVal(v => v - 1);
      if (countdownVal === 3) {
        const introText = `${task?.title || 'Exercise'}. ${targetReps} reps. On my count.`;
        setAnnouncerText(introText);
        if (voiceEnabledRef.current) speakAsync(introText);
      }
    }, 900);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, countdownVal]);

  // Rest countdown
  useEffect(() => {
    if (phase !== 'rest') { clearInterval(restRef.current); return; }
    setRestTimer(0);
    const nextLabel = nextTaskTitle || 'the next exercise';
    setAnnouncerText(`Rest ${restSeconds}s. Next: ${nextLabel}`);
    if (voiceEnabledRef.current) speakAsync(`Rest for ${restSeconds} seconds. Up next: ${nextLabel}. If you need more rest, pause before the next session.`);
    restRef.current = setInterval(() => {
      if (pausedRef.current) return; // rest can be paused too
      setRestTimer(t => {
        const next = t + 1;
        if (next >= restSeconds) {
          clearInterval(restRef.current);
          // Defer the parent advance out of the state updater.
          setTimeout(() => onComplete({ valid: true, elapsed }), 0);
          return restSeconds;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(restRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, restSeconds]);

  // ONE cadence loop, shared by the initial start and the post-rewind resume.
  // These were two near-identical copies, and the pause fix landed on the start
  // copy only — so rewinding mid-set installed a loop that counted, beeped and
  // spoke reps straight through a pause. A single body makes that impossible.
  const runCadenceFrom = useCallback((startFrom, { intro }) => {
    const version = ++cadenceVersionRef.current;
    if (intro) {
      repRef.current = 0;
      setCurrentRep(0);
      setAnnouncerText('Begin!');
    }

    const stale = () => cadenceVersionRef.current !== version;
    const pausedNow = () => pausedRef.current;

    const runLoop = async () => {
      if (intro) {
        await delay(400);
        if (stale()) return;
      }

      const clock = createBeatClock();
      for (let i = startFrom + 1; i <= targetReps; i++) {
        if (stale()) return;

        // Absolute beat clock: the voice never moves it, and a pause restarts
        // the beat a full interval from RESUME (a pause must not let the next
        // rep fire the instant the athlete resumes).
        if (!await waitBeat(clock, cadenceMsRef.current, { isPaused: pausedNow, isStale: stale })) return;

        repRef.current = i;
        setCurrentRep(i);
        const countText = formatCadenceCount(i);
        setAnnouncerText(countText);
        playBeep();
        if (cadenceCountEnabledRef.current && voiceEnabledRef.current) {
          // The bank holds the count as digits ("9", "21"); the words past
          // "eight" have no clip and would fall to the phone's speech engine.
          // The first counts outrank the stage announcer's line, which runs on into
          // the player (its intro is ~8 s): with drop-if-busy they were eaten by it.
          speakAsync(String(i), i <= 2 ? { rate: 1.45, priority: 2 } : { rate: 1.45, dropIfBusy: true });
        }

        if (cadenceVersionRef.current !== version) return;
      }

      if (cadenceVersionRef.current !== version) return;
      setAnnouncerText('Set complete!');
      if (voiceEnabledRef.current) speakAsync('Done. Rest.');
      await delay(600);
      if (cadenceVersionRef.current !== version) return;
      setPhase('rest');
    };

    runLoop();
  }, [targetReps]);

  const startCadenceLoop = useCallback(
    () => runCadenceFrom(0, { intro: true }),
    [runCadenceFrom],
  );

  const resumeCadenceLoop = useCallback(
    () => runCadenceFrom(repRef.current, { intro: false }),
    [runCadenceFrom],
  );

  const handlePause = useCallback(() => {
    cancelSpeech();
    setPaused(true);
    setAnnouncerText('Paused');
  }, []);

  const handleResume = useCallback(() => {
    setPaused(false);
    setAnnouncerText('Resume!');
  }, []);

  // Backgrounding pauses the set (and rest) the way PAUSE does; ticks and the
  // rep clock would otherwise stall or drift while the app is hidden.
  useAutoPauseOnHidden(
    (phase === 'active' || phase === 'rest') && !paused,
    handlePause,
    integrity,
  );

  const handlePauseToggle = useCallback(() => {
    if (paused) handleResume();
    else handlePause();
  }, [paused, handlePause, handleResume]);

  const handleRewind = useCallback(() => {
    cancelSpeech();
    const newRep = Math.max(0, repRef.current - 5);
    repRef.current = newRep;
    setCurrentRep(newRep);
    setAnnouncerText(newRep === 0 ? 'Restarting...' : `Back to rep ${newRep}`);
    // Restart cadence from new position. Bumping the version ends the running
    // loop, so a new one must start even while paused: it waits out the pause
    // (waitBeat) and carries on a full interval after RESUME. Skipping the restart
    // while paused left a set that never advanced again.
    cadenceVersionRef.current++;
    if (phase === 'active') {
      resumeCadenceLoop();
    }
  }, [phase, resumeCadenceLoop]);

  const handleReset = useCallback(() => {
    cancelSpeech();
    cadenceVersionRef.current++;
    repRef.current = 0;
    setCurrentRep(0);
    setElapsed(0);
    setPaused(false);
    setPhase('countdown');
    setCountdownVal(3);
    setAnnouncerText('Resetting...');
  }, []);

  const handleStop = useCallback(() => {
    setConfirmStop(true);
  }, []);

  const handleStopConfirm = useCallback(() => {
    cadenceVersionRef.current++;
    cancelSpeech();
    clearInterval(restRef.current);
    clearInterval(elapsedRef.current);
    leaveWithoutCredit({ onExit, onSkip });
  }, [onExit, onSkip]);

  const handleSkip = useCallback(() => {
    cadenceVersionRef.current++;
    cancelSpeech();
    clearInterval(restRef.current);
    onSkip();
  }, [onSkip]);

  // Battle HUD "SET COMPLETE": finished the movement ahead of the count —
  // jump to target and drop into this exercise's rest.
  const handleSetComplete = useCallback(() => {
    if (phaseRef.current !== 'active') return;
    cadenceVersionRef.current++;
    cancelSpeech();
    repRef.current = targetReps;
    setCurrentRep(targetReps);
    setAnnouncerText('Set complete!');
    setTimeout(() => { if (phaseRef.current === 'active') setPhase('rest'); }, 500);
  }, [targetReps]);

  const handleCadenceChange = useCallback((e) => {
    setCadenceMs(snapCadenceMs(e.target.value));
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      cadenceVersionRef.current++;
      cancelSpeech();
      clearInterval(elapsedRef.current);
      clearInterval(restRef.current);
    };
  }, []);

  const cadenceLabel = cadenceMs <= 1000 ? 'FAST' : cadenceMs <= 1500 ? 'QUICK' : cadenceMs <= 2500 ? 'MODERATE' : 'SLOW';
  const chromeTitle = (series?.title || 'ONE HUNDRED').toUpperCase();
  const chromeSub = `Stage ${stage?.stageNumber || ''} · ${stage?.title || ''}`;
  const stageBg = `/static/series/stage-bg/stage-${Math.min(Math.max(stage?.stageNumber || 1, 1), 10)}.webp`;

  // Countdown phase
  if (phase === 'countdown') {
    return (
      <StageChrome title={chromeTitle} subtitle={chromeSub} onHome={onHome} onBack={handleStop} bgImage={stageBg}>
        <style dangerouslySetInnerHTML={{ __html: CADENCE_STYLES }}/>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '16px', animation: 'cadence-fade-in 0.3s ease' }}>
          <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 700, color: GOLD, letterSpacing: '0.15em', marginBottom: 8 }}>
            EXERCISE {taskIdx + 1}/{totalTasks}{task?._round ? ` · ROUND ${task._round}` : ''}
          </div>
          <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 14, fontWeight: 900, color: C.text, marginBottom: 14 }}>{task?.title}</div>
          <CircularProgress progress={0} size={180} color="rgba(253,224,71,0.4)" bgColor="rgba(253,224,71,0.06)">
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontSize: 52, fontWeight: 900,
              color: GOLD, animation: 'cadence-rep-pop 0.6s ease-in-out',
              textShadow: '0 0 16px rgba(253,224,71,0.5)',
            }}>{countdownVal || 'GO'}</div>
          </CircularProgress>
          <div style={{
            marginTop: 16, padding: '8px 14px', borderRadius: 8,
            background: 'rgba(10,0,20,0.7)', border: '1px solid rgba(253,224,71,0.15)',
          }}>
            <p style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 12, color: C.muted, margin: 0 }}>
              {announcerText}
            </p>
          </div>
        </div>
      </StageChrome>
    );
  }

  const stageHp = Math.max(0, 1 - (taskIdx + Math.min(currentRep / targetReps, 1)) / Math.max(totalTasks, 1));

  // Rest phase — 31a rest state inside the Battle HUD (HP frozen, blue
  // countdown centre, SKIP REST as the primary button).
  if (phase === 'rest') {
    return (
      <StageChrome title={chromeTitle} subtitle={chromeSub} onHome={onHome} onBack={handleStop} bgImage={stageBg}>
        <style dangerouslySetInnerHTML={{ __html: CADENCE_STYLES }}/>
        <BattleHUD
          stageNumber={stage?.stageNumber || ''}
          stageTitle={stage?.title}
          hp={stageHp}
          move={task?.title}
          rep={currentRep}
          target={targetReps}
          combo={currentRep}
          paceLabel="REST"
          elapsedLabel={formatTime(elapsed)}
          targetLabel={null}
          barFrac={restSeconds > 0 ? restTimer / restSeconds : 0}
          ahead
          paceStatusLabel="RECOVER & BREATHE"
          starsInReach={null}
          nextLabel={nextTaskTitle ? nextTaskTitle.toUpperCase() : 'NEXT ROUND'}
          nextSub={`in ${Math.max(0, restSeconds - restTimer)}s`}
          announcerText={announcerText}
          paused={paused}
          rest={{ seconds: Math.max(0, restSeconds - restTimer), onSkip: () => onComplete({ valid: true, elapsed }) }}
          onPauseToggle={handlePauseToggle}
          onStop={handleStop}
        />
      </StageChrome>
    );
  }

  // Active phase — Battle HUD (stage-as-boss)
  const hudExtras = (
    <div style={{ flexShrink: 0 }}>
      <div style={{ padding: '0 4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 7, fontWeight: 700, color: C.muted, letterSpacing: '0.14em' }}>CADENCE · {cadenceLabel}</span>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8.5, fontWeight: 700, color: GOLD }}>{`${(cadenceMs / 1000).toFixed(2)}s / rep`}</span>
        </div>
        <input aria-label="Rep pace" type="range" min={MIN_CADENCE_MS} max={MAX_CADENCE_MS} step={CADENCE_STEP} value={cadenceMs} onChange={handleCadenceChange}
          style={{ width: '100%', height: 5, borderRadius: 999, outline: 'none', background: `linear-gradient(90deg, #a855f7 0%, ${GOLD} ${((cadenceMs - MIN_CADENCE_MS) / (MAX_CADENCE_MS - MIN_CADENCE_MS)) * 100}%, rgba(255,255,255,0.08) ${((cadenceMs - MIN_CADENCE_MS) / (MAX_CADENCE_MS - MIN_CADENCE_MS)) * 100}%, rgba(255,255,255,0.08) 100%)`, cursor: 'pointer' }} />
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
        <button onClick={handleRewind} style={{ flex: 1, padding: '7px 0', borderRadius: 6, border: '1px solid rgba(168,85,247,0.3)', cursor: 'pointer', background: 'rgba(10,0,20,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8, color: C.neon }}><Rewind size={11} color={C.neon} fill="currentColor" strokeWidth={0}/> -5</button>
        <button onClick={handleSkip} style={{ flex: 1, padding: '7px 0', borderRadius: 6, border: '1px solid rgba(168,85,247,0.3)', cursor: 'pointer', background: 'rgba(10,0,20,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8, color: C.neon }}><FastForward size={11} color={C.neon} fill="currentColor" strokeWidth={0}/> SKIP</button>
        <button onClick={handleReset} style={{ flex: 1, padding: '7px 0', borderRadius: 6, border: '1px solid rgba(245,158,11,0.3)', cursor: 'pointer', background: 'rgba(10,0,20,0.7)', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 8, color: '#f59e0b' }}>RST</button>
      </div>
    </div>
  );

  return (
    <StageChrome title={chromeTitle} subtitle={chromeSub} onHome={onHome} onBack={handleStop} bgImage={stageBg}>
      <style dangerouslySetInnerHTML={{ __html: CADENCE_STYLES }}/>
      <BattleHUD
        stageNumber={stage?.stageNumber || ''}
        stageTitle={stage?.title}
        hp={stageHp}
        move={task?.title}
        rep={currentRep}
        target={targetReps}
        combo={currentRep}
        paceLabel={`${cadenceLabel} PACE`}
        elapsedLabel={formatTime(elapsed)}
        targetLabel={null}
        barFrac={currentRep / targetReps}
        ahead
        paceStatusLabel={task?._round ? `ROUND ${task._round}` : 'KEEP THE BEAT'}
        starsInReach={null}
        nextLabel={nextTaskTitle ? nextTaskTitle.toUpperCase() : 'STAGE CLEAR'}
        nextSub={nextTaskTitle ? `after ${restSeconds}s rest` : null}
        announcerText={announcerText}
        paused={paused}
        onSetComplete={handleSetComplete}
        onPauseToggle={handlePauseToggle}
        onStop={handleStop}
        extras={hudExtras}
      />
      {confirmStop && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(5,0,15,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)' }}>
          <div style={{ background: 'rgba(15,5,30,0.95)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 16, padding: '28px 24px', textAlign: 'center', maxWidth: 280, width: '85%' }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14, color: '#fff', letterSpacing: '0.1em', marginBottom: 10 }}>End Exercise?</div>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 13, fontWeight: 500, color: C.muted, lineHeight: 1.5, marginBottom: 20 }}>Progress on this exercise will not be saved.</div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setConfirmStop(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: C.text, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer' }}>CANCEL</button>
              <button onClick={handleStopConfirm} style={{ flex: 1, padding: '11px 0', borderRadius: 10, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.5)', color: '#ef4444', fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer' }}>END</button>
            </div>
          </div>
        </div>
      )}
    </StageChrome>
  );
}
