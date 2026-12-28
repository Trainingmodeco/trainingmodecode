import { useState, useEffect, useRef, useCallback } from 'react';
import useBackGuard from './hooks/useBackGuard';
import SafeImage from './SafeImage';
import PhoneFrame from './PhoneFrame';
import { ChevronLeft, Pause, Play, FastForward, Square, Rewind } from 'lucide-react';
import { C } from './Styles';
import useWakeLock from './hooks/useWakeLock';
import useIntegritySession from './hooks/useIntegritySession';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import { cleanRoundXp } from './data/xpStakes';
import useMiniPlayer from './hooks/useMiniPlayer';
import FloatOnLeave from './shared/FloatOnLeave';
import { createBeatClock, waitBeat } from './shared/pausableWait';
import { snapCadenceMs } from './shared/cadenceGrid';
import { QM_LAST_NUMBER_WAIT_MS } from './data/quickMissionTiming';
import { speakAsync, cancelSpeech, primeSpeech, stopVoiceSession, setVoiceGender, delay } from './voiceCoach';
import { playBell, unlockAudio } from './data/audioEngine';
import CadenceSlider, { CADENCE_PRESETS } from './shared/CadenceSlider';
import VoiceMixer from './shared/VoiceMixer';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES } from './shared/screenGuides';
import { LoopHowToHost } from './shared/loopHowToHost';
import CcDrillTile, { ccDose } from './shared/CcDrillTile';
import { ccRepMs, ccCountsReps } from './data/combatConditioningGenerator';
import { PLAYER_LANE, PLAYER_FIT_CSS } from './shared/playerFit';

const GOLD = C.yellow;
const COMBAT_RED = '#ef4444';

// The top of the drill card: the drill's looping demo on the left, as large as the card allows beside the name
// (122 px on a 360 px phone, 132 px from 390 up), or a designed tile for the kind of drill while it has no loop yet
// (shared/CcDrillTile), so the card looks the same from drill to drill. Its label and name sit beside it,
// left-aligned. The description and the warning stay below at the card's full width (`last`: nothing follows, as on
// the UP NEXT card, whose reps or seconds sit by the name). A long name wraps inside its column and never runs under
// the tile.
const TILE_BOX = 'var(--cca-tile, min(34vw, 132px))';
// One screen (owner, 2026-12-09). The ring takes up what the column leaves
// (shared/playerFit); a phone under 760px tall tightens the column's gaps and
// the drill card's padding, and under 700px the drill's loop drops to 96px.
const CCA_FIT_CSS = `${PLAYER_FIT_CSS}
@media (max-height: 760px) { .cca-col { --cca-gap: 6px; --cca-card-pad: 10px 14px; --cca-ring-gap: 8px; } }
@media (max-height: 700px) { .cca-col { --cca-gap: 4px; --cca-tile: 96px; --cca-ctl: 48px; --cca-ctl-main: 56px; } }
`;
function DrillHead({ drill, children, last = false }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', marginBottom: last ? 0 : 6 }}>
      <div data-cc-drill-tile="true" style={{ width: TILE_BOX, flex: 'none' }}>
        <CcDrillTile drill={drill} size="fill" radius={16} glow/>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getEquipmentPrep(drill) {
  const name = (drill.name || '').toLowerCase();
  if (/bag|heavy bag|speed bag/i.test(name)) return 'Prepare your bag.';
  if (/dumbbell|kettlebell|barbell|weight|cable|landmine|plate|trap bar/i.test(drill.name || ''))
    return 'Grab your weight and prepare.';
  return 'Get in position.';
}

export default function CombatConditioningActive({ mission, profile, onEnd, initialPaused, onStateChange, initialResumeData }) {
  useWakeLock(true);
  const {
    missionName, style, difficulty, totalRounds, drills,
    voiceOn,
  } = mission;

  const integrity = useIntegritySession('combatConditioning', totalRounds);
  const integrityStartedRef = useRef(false);
  const [rapidWarning, setRapidWarning] = useState(null);

  const [phase, setPhase] = useState(initialResumeData?.phase ?? (initialPaused ? 'working' : 'ready'));
  const [drillIdx, setDrillIdx] = useState(initialResumeData?.drillIdx ?? 0);
  const [round, setRound] = useState(initialResumeData?.round ?? 1);
  const [remaining, setRemaining] = useState(() => {
    if (initialResumeData?.remaining != null) return initialResumeData.remaining;
    if (initialPaused && drills[0]?.workType === 'timed') return drills[0].workSeconds || 30;
    return 0;
  });
  // A drill restored mid-count goes on from the rep it had reached (onStateChange reports it).
  const [repCount, setRepCount] = useState(initialResumeData?.repCount ?? 0);
  const [paused, setPaused] = useState(!!initialPaused);
  const [done, setDone] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  // Back is armed only where the End prompt is drawn (a hidden prompt would pop up later, unasked).
  useBackGuard(() => setConfirmEnd((c) => !c), phase !== 'complete' && !helpOpen);
  const [drillsCompleted, setDrillsCompleted] = useState(initialResumeData?.drillsCompleted ?? 0);
  const [roundsCompleted, setRoundsCompleted] = useState(initialResumeData?.roundsCompleted ?? 0);
  const [cadenceMs, setCadenceMs] = useState(snapCadenceMs(mission.cadenceMs || CADENCE_PRESETS.moderate));
  const [cadencePreset, setCadencePreset] = useState(mission.cadencePreset || 'moderate');

  const phaseRef = useRef('ready');
  const drillIdxRef = useRef(0);
  const roundRef = useRef(1);
  const roundsCompletedRef = useRef(0);
  const drillsCompletedRef = useRef(0);
  const doneRef = useRef(false);
  const pausedRef = useRef(false);
  // Clean rounds — a circuit round with no pause in it pays a flat bonus
  // (data/xpStakes). Counted here, settled by the host with the session XP.
  const pausesThisRoundRef = useRef(0);
  // The hand-off to the summary: the result is built the moment the circuit ends, and handed over once,
  // after the closing line (1.8 s), or at once if the page is hidden first or this is a finished run
  // restored from a snapshot. See handOff below.
  const finishedResultRef = useRef(null);
  const handedOffRef = useRef(false);
  const finishTimerRef = useRef(null);
  const handOffRef = useRef(() => {});
  // True while startDrill is announcing, so a RESUME can tell "restored mid-announcement, nothing is running".
  const announcingRef = useRef(false);
  const cleanRoundsRef = useRef(0);
  const cadenceVersionRef = useRef(0);
  const cadenceRepRef = useRef(initialResumeData?.repCount ?? 0);
  const cadenceMsRef = useRef(cadenceMs);
  useEffect(() => { cadenceMsRef.current = cadenceMs; }, [cadenceMs]);
  const [, setCadenceActive] = useState(false);
  const versionRef = useRef(0);
  const completeDrillRef = useRef(null);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { drillIdxRef.current = drillIdx; }, [drillIdx]);
  useEffect(() => { roundRef.current = round; }, [round]);
  useEffect(() => { roundsCompletedRef.current = roundsCompleted; }, [roundsCompleted]);
  useEffect(() => { drillsCompletedRef.current = drillsCompleted; }, [drillsCompleted]);
  useEffect(() => { doneRef.current = done; }, [done]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { completeDrillRef.current = completeDrill; });

  useEffect(() => {
    if (typeof onStateChange === 'function') {
      onStateChange({ drillIdx, round, roundsCompleted, drillsCompleted, phase, remaining, repCount });
    }
  }, [drillIdx, round, roundsCompleted, drillsCompleted, phase, remaining, repCount, onStateChange]);

  const currentDrill = drills[drillIdx] || drills[0];
  const isTimed = currentDrill.workType === 'timed';
  const isReps = currentDrill.workType === 'reps';

  // Floating mini-player (shared/miniPlayer): the round is the position, the
  // drill is the name. Declared AFTER every const it reads - a dependency
  // array that names a later const throws during render and the only symptom
  // is that no video element ever appears.
  const miniFrame = useCallback(() => {
    const resting = phase === 'resting';
    const working = phase === 'working';
    const total = resting ? (currentDrill?.restSeconds ?? 30) : (currentDrill?.workSeconds || 30);
    const secs = Math.max(0, Number(remaining) || 0);
    const nextDrill = drills[(drillIdx + 1) % Math.max(1, drills.length)];
    return {
      phase: paused ? 'paused' : working ? 'work' : 'rest',
      clock: isTimed || resting ? (Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')) : String(repCount),
      reps: working && isReps ? repCount : null,
      repsLabel: 'REPS',
      progress: isTimed || resting ? (total ? 1 - secs / total : 0) : 0,
      exIdx: round,
      exTotal: totalRounds,
      setIdx: drillIdx + 1,
      setTotal: drills.length,
      name: resting ? 'REST' : (currentDrill?.name || missionName),
      prescription: String(missionName || style || 'COMBAT CONDITIONING'),
      nextName: resting ? (nextDrill?.name || null) : (nextDrill && nextDrill !== currentDrill ? nextDrill.name : null),
      segments: Array.from({ length: totalRounds }, (_, i) => (i + 1 < round ? 'done' : i + 1 === round ? 'current' : 'todo')),
    };
  }, [phase, paused, remaining, repCount, round, totalRounds, drillIdx, drills, currentDrill, isTimed, isReps, missionName, style]);
  const mini = useMiniPlayer(miniFrame, !done);

  // Every rep drill is counted aloud and ends by itself (data/combatConditioningGenerator ccCountsReps): a drill
  // that is not cadence-safe is counted at its own safe pace (ccRepMs). DONE stays as an optional early finish.
  const cadenceEnabled = ccCountsReps;

  // --- Voice helper ---
  const speak = (text) => {
    if (!voiceOn || doneRef.current) return Promise.resolve();
    return speakAsync(text);
  };

  // --- Init: voice + auto-start ---
  useEffect(() => {
    const version = ++versionRef.current;
    if (initialResumeData?.phase === 'complete') {
      // The circuit had finished when the page was stashed (it was in the 1.8 s hand-off): bank it now
      // instead of showing a finished circuit that can never end.
      setDone(true);
      finishedResultRef.current = {
        roundsCompleted: initialResumeData.roundsCompleted ?? totalRounds,
        totalRounds,
        drillsCompleted: initialResumeData.drillsCompleted ?? drills.length * totalRounds,
        totalDrills: drills.length * totalRounds,
        completed: true,
        integrityResult: null,
        cleanRounds: 0,
        cleanRoundXp: 0,
      };
      handOffRef.current();
      return;
    }
    if (initialPaused) {
      setVoiceGender(profile?.voiceCoach || 'FEMALE');
      return;
    }
    (async () => {
      setVoiceGender(profile?.voiceCoach || 'FEMALE');
      // Prime the bell audio graph on the same gesture that started the
      // session — mobile browsers won't play a bell later without it.
      try { unlockAudio(); } catch { /* best effort */ }
      if (voiceOn) await primeSpeech();
      if (version !== versionRef.current) return;

      await speak(`Combat Conditioning started. ${style} conditioning. Round 1.`);
      if (version !== versionRef.current) return;
      await delay(300);
      if (version !== versionRef.current) return;

      startDrill(true);
    })();

    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      versionRef.current++;
      // eslint-disable-next-line react-hooks/exhaustive-deps
      cadenceVersionRef.current++;
      // A finished session's closing line runs on; anything else is cut.
      if (doneRef.current) stopVoiceSession({ graceful: true });
      else { cancelSpeech(); stopVoiceSession(); }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Timer logic for timed drills and rest ---
  useEffect(() => {
    if (paused || done) return;
    if (phase === 'ready' || phase === 'complete') return;
    if (phase === 'working' && !isTimed) return;

    const id = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) return 0;
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [paused, done, phase, isTimed, drillIdx]);

  // --- Phase transitions when timer hits 0 ---
  useEffect(() => {
    if (remaining > 0 || doneRef.current) return;
    if (phaseRef.current === 'ready' || phaseRef.current === 'complete') return;

    if (phaseRef.current === 'working') {
      const drill = drills[drillIdxRef.current];
      if (drill && drill.workType === 'timed') {
        completeDrill();
      }
    } else if (phaseRef.current === 'resting') {
      advanceToNextDrill();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // --- Cadence: async loop functions (pause-safe) ---
  const stopCadence = () => {
    cadenceVersionRef.current++;
    setCadenceActive(false);
  };

  // One count on the beat. Never queued: a number that cannot start on time is
  // dropped. The last one is given a short window to finish so the drill can end
  // right after it.
  const speakCadenceCount = async (i, last) => {
    const said = speakAsync(String(i), { dropIfBusy: true });
    if (i >= last) await Promise.race([said, delay(QM_LAST_NUMBER_WAIT_MS)]);
  };

  const startCadence = (drill) => {
    const version = ++cadenceVersionRef.current;
    setCadenceActive(true);
    setRepCount(0);
    cadenceRepRef.current = 0;
    const targetReps = drill.reps || 10;

    const stale = () => cadenceVersionRef.current !== version;
    const isPaused = () => pausedRef.current;

    (async () => {
      // The beat is on an absolute clock: the voice never moves it, and a
      // number that cannot start on time is dropped (see createBeatClock). A
      // pause restarts the beat a full interval from RESUME.
      const clock = createBeatClock();
      for (let i = 1; i <= targetReps; i++) {
        if (stale()) return;
        if (!await waitBeat(clock, ccRepMs(drill, cadenceMsRef.current), { isPaused, isStale: stale })) return;

        cadenceRepRef.current = i;
        setRepCount(i);
        if (voiceOn && !doneRef.current) await speakCadenceCount(i, targetReps);
        if (cadenceVersionRef.current !== version) return;
      }
      if (cadenceVersionRef.current !== version) return;
      setCadenceActive(false);
      await delay(600);
      if (cadenceVersionRef.current !== version || doneRef.current) return;
      completeDrillRef.current?.();
    })();
  };

  const resumeCadence = () => {
    const version = ++cadenceVersionRef.current;
    setCadenceActive(true);
    const startFrom = cadenceRepRef.current;
    const drill = drills[drillIdxRef.current];
    const targetReps = drill.reps || 10;

    const stale = () => cadenceVersionRef.current !== version;
    const isPaused = () => pausedRef.current;

    // Paused (or stashed) after the last count, before the drill closed: close it now rather than sit on it.
    if (startFrom >= targetReps) {
      setCadenceActive(false);
      (async () => {
        await delay(600);
        if (stale() || doneRef.current) return;
        completeDrillRef.current?.();
      })();
      return;
    }

    (async () => {
      const clock = createBeatClock();
      for (let i = startFrom + 1; i <= targetReps; i++) {
        if (stale()) return;
        if (!await waitBeat(clock, ccRepMs(drill, cadenceMsRef.current), { isPaused, isStale: stale })) return;

        cadenceRepRef.current = i;
        setRepCount(i);
        if (voiceOn && !doneRef.current) await speakCadenceCount(i, targetReps);
        if (cadenceVersionRef.current !== version) return;
      }
      if (cadenceVersionRef.current !== version) return;
      setCadenceActive(false);
      await delay(600);
      if (cadenceVersionRef.current !== version || doneRef.current) return;
      completeDrillRef.current?.();
    })();
  };

  const startDrill = async (isFirst) => {
    announcingRef.current = true;
    try { await startDrillInner(isFirst); } finally { announcingRef.current = false; }
  };

  const startDrillInner = async (isFirst) => {
    const drill = drills[drillIdxRef.current];
    // Hold the clock while the coach announces the drill. What was
    // happening before: setPhase('working') + setRemaining(40) fired
    // BEFORE the intro was spoken, so a 40-second work window lost 5-7
    // seconds to the announcement while the counter was already ticking.
    // The ring's rule is announce, bell, THEN punch — do the same.
    setPhase('ready');
    setRepCount(0);
    cadenceRepRef.current = 0;
    if (drill.workType === 'timed') {
      setRemaining(drill.workSeconds || 30);
    }

    if (isFirst && !integrityStartedRef.current) {
      integrityStartedRef.current = true;
      integrity.startUnit('circuit');
    }

    const d = isFirst ? drills[0] : drill;
    const version = versionRef.current;
    const stale = () => version !== versionRef.current || doneRef.current;

    if (d.workType === 'timed') {
      await speak(`${d.name}. ${d.workSeconds || 30} seconds. Ready. Begin.`);
      if (stale()) return;
      playBell(1);
      await delay(320);
      if (stale()) return;
      setPhase('working');
    } else {
      // A rep drill: the coach counts it, whatever the drill (ccCountsReps).
      await speak(`${d.name}. ${d.reps || 10} reps. On my count. Begin.`);
      if (stale()) return;
      playBell(1);
      await delay(320);
      if (stale()) return;
      setPhase('working');
      startCadence(d);
    }
  };

  const completeDrill = () => {
    cadenceVersionRef.current++;
    setCadenceActive(false);
    const completedSoFar = drillsCompletedRef.current + 1;
    setDrillsCompleted(completedSoFar);
    drillsCompletedRef.current = completedSoFar;
    integrity.recordAction('complete');

    const idx = drillIdxRef.current;
    const drill = drills[idx];
    const nextIdx = idx + 1;

    if (nextIdx >= drills.length) {
      integrity.completeUnit();
      const newRoundsCompleted = roundsCompletedRef.current + 1;
      setRoundsCompleted(newRoundsCompleted);
      roundsCompletedRef.current = newRoundsCompleted;
      // Read the round's pauses BEFORE resetting them: the line below used to see the reset 0 and
      // call every round clean, even one the athlete paused.
      const cleanRound = pausesThisRoundRef.current === 0;
      if (cleanRound) cleanRoundsRef.current += 1;
      pausesThisRoundRef.current = 0;

      if (roundRef.current >= totalRounds) {
        finishMission(newRoundsCompleted, completedSoFar);
        return;
      }
      integrity.startUnit('circuit');
      // End-of-round is the loudest cue in a fight — two bells before the
      // corner voice, so an athlete on the far side of the bag knows the
      // work window closed even if they missed the announcement.
      playBell(2);
      speak(`Round ${roundRef.current} complete.${cleanRound ? ' Clean round. Plus five.' : ''} Prepare for Round ${roundRef.current + 1}.`);
      setPhase('resting');
      setRemaining(drill.restSeconds ?? 30);
      setDrillIdx(0);
      drillIdxRef.current = 0;
      setRound(r => r + 1);
      roundRef.current = roundRef.current + 1;
    } else {
      const nextDrill = drills[nextIdx];
      const prep = getEquipmentPrep(nextDrill);
      // Single bell to close a drill inside a round; the next drill's
      // own start bell will follow after "Ready. Begin." lands.
      playBell(1);
      const restSec = drill.restSeconds ?? 15;
      speak(`${restSec > 0 ? `Rest. ${restSec} seconds. ` : ''}Up next: ${nextDrill.name}. ${prep}`);
      setPhase('resting');
      setRemaining(restSec);
      setDrillIdx(nextIdx);
      drillIdxRef.current = nextIdx;
    }
  };

  const advanceToNextDrill = () => {
    startDrill(false);
  };

  const handleManualDone = () => {
    if (phaseRef.current === 'working') {
      const drill = drills[drillIdxRef.current];
      if (drill && drill.workType === 'reps') {
        completeDrill();
      }
    }
  };

  const handleSkip = () => {
    stopCadence();
    cancelSpeech();
    const actionResult = integrity.recordAction('skip');
    if (actionResult.suspicious) {
      setRapidWarning(actionResult.message);
      setTimeout(() => setRapidWarning(null), 2500);
    }
    if (phaseRef.current === 'resting') {
      advanceToNextDrill();
    } else {
      const idx = drillIdxRef.current;
      const drill = drills[idx];
      const nextIdx = idx + 1;

      if (nextIdx >= drills.length) {
        const newRoundsCompleted = roundsCompletedRef.current + 1;
        setRoundsCompleted(newRoundsCompleted);
        roundsCompletedRef.current = newRoundsCompleted;
        if (pausesThisRoundRef.current === 0) cleanRoundsRef.current += 1;
        pausesThisRoundRef.current = 0;
        if (roundRef.current >= totalRounds) {
          finishMission(newRoundsCompleted, drillsCompletedRef.current);
          return;
        }
        setDrillIdx(0);
        drillIdxRef.current = 0;
        setRound(r => r + 1);
        roundRef.current = roundRef.current + 1;
        setPhase('resting');
        setRemaining(drill.restSeconds ?? 15);
      } else {
        setDrillIdx(nextIdx);
        drillIdxRef.current = nextIdx;
        setPhase('resting');
        setRemaining(drill.restSeconds ?? 10);
      }
    }
  };

  // REWIND — mirror of SKIP (same control set as Quick Mission / the Builder):
  // step BACK to the previous drill, or the last drill of the previous round,
  // and run it again. The completed counter steps back with it so a rewound-
  // then-finished drill counts once, never twice.
  const handleRewind = () => {
    stopCadence();
    cancelSpeech();
    integrity.recordAction('rewind');

    const idx = drillIdxRef.current;
    if (idx > 0) {
      const prev = idx - 1;
      setDrillIdx(prev);
      drillIdxRef.current = prev;
    } else if (roundRef.current > 1) {
      const last = drills.length - 1;
      setRound(r => r - 1);
      roundRef.current = roundRef.current - 1;
      setDrillIdx(last);
      drillIdxRef.current = last;
      const rc = Math.max(0, roundsCompletedRef.current - 1);
      setRoundsCompleted(rc);
      roundsCompletedRef.current = rc;
    }
    // else: already on the very first drill — just restart it.

    const dc = Math.max(0, drillsCompletedRef.current - 1);
    setDrillsCompleted(dc);
    drillsCompletedRef.current = dc;
    startDrill(false);
  };

  const handlePauseToggle = () => {
    if (paused) {
      setPaused(false);
      integrity.resume();
      const drill = drills[drillIdxRef.current];
      // A pause inside the first cadence interval (rep 0) used to leave the
      // drill with no count and no DONE button; resume from wherever it was.
      if (phaseRef.current === 'working' && cadenceEnabled(drill)
        && cadenceRepRef.current >= 0 && cadenceRepRef.current < (drill.reps || 10)) {
        resumeCadence();
      }
      // A session restored during a drill announcement has nothing running: the phase stays 'ready'
      // ("PREPARING...") for good. Announce the drill again.
      if (phaseRef.current === 'ready' && !announcingRef.current && !doneRef.current) {
        versionRef.current++; // the opening flow that is still waiting sees a stale version and stops
        startDrill(drillIdxRef.current === 0 && roundRef.current === 1 && drillsCompletedRef.current === 0);
      }
    } else {
      stopCadence();
      cancelSpeech();
      setPaused(true);
      integrity.pause();
      pausesThisRoundRef.current += 1;
    }
  };

  // Auto-pause when the app is backgrounded (honest pause, not a cheat flag).
  useAutoPauseOnHidden(!paused && !done, handlePauseToggle, integrity);

  const finishMission = (finalRounds, finalDrills) => {
    cadenceVersionRef.current++;
    versionRef.current++;
    setDone(true);
    setPhase('complete');
    // Triple bell for mission complete — the closing statement, spoken
    // before the coach voice.
    playBell(3);
    speak('Conditioning complete. Good work.');
    const integrityResult = integrity.finalize();
    finishedResultRef.current = {
      roundsCompleted: finalRounds,
      totalRounds,
      drillsCompleted: finalDrills,
      totalDrills: drills.length * totalRounds,
      completed: true,
      integrityResult,
      cleanRounds: cleanRoundsRef.current,
      cleanRoundXp: cleanRoundXp(cleanRoundsRef.current),
    };
    // Let the closing line finish into the summary (voice audit CCA-4), unless the page is hidden first.
    clearTimeout(finishTimerRef.current);
    finishTimerRef.current = setTimeout(() => handOffRef.current(), 1800);
  };

  // Bank the finished run, once. A run stashed while the closing line played used to come back as a
  // dead "complete" screen that never banked anything.
  const handOff = () => {
    if (handedOffRef.current || !finishedResultRef.current) return;
    handedOffRef.current = true;
    clearTimeout(finishTimerRef.current);
    stopVoiceSession({ graceful: true });
    onEnd(finishedResultRef.current);
  };
  handOffRef.current = handOff;

  // The page is hidden or closing (phone locked, app switched) before the 1.8 s timer: browsers freeze
  // timers in a hidden page, so bank the run now.
  useEffect(() => {
    const onHidden = () => { if (typeof document === 'undefined' || document.visibilityState === 'hidden') handOffRef.current(); };
    const onPageHide = () => handOffRef.current();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', onPageHide);
      clearTimeout(finishTimerRef.current);
      // Left (the tab bar) inside the 1.8 s hand-off: the run is finished, so it is banked, once.
      if (finishedResultRef.current && !handedOffRef.current) handOffRef.current();
    };
  }, []);

  const handleEndConfirm = () => {
    cadenceVersionRef.current++;
    versionRef.current++;
    setDone(true);
    cancelSpeech();
    stopVoiceSession();
    const integrityResult = integrity.finalize();
    onEnd({
      roundsCompleted: roundsCompletedRef.current,
      totalRounds,
      drillsCompleted: drillsCompletedRef.current,
      totalDrills: drills.length * totalRounds,
      completed: false,
      integrityResult,
      cleanRounds: cleanRoundsRef.current,
      cleanRoundXp: cleanRoundXp(cleanRoundsRef.current),
    });
  };

  // --- Ring display calc ---
  const ringSize = 394; // SVG viewBox coordinate system (kept fixed)
  // Radius tuned so the progress arc sits on the outer edge of the ring-conditioning.png band.
  const ringR = ringSize * 0.395;
  const ringBox = 'min(58vw, 224px)'; // responsive rendered size so it fits + leaves room for the text/timer
  const maxTime = phase === 'resting'
    ? (currentDrill?.restSeconds ?? 30)
    : (currentDrill?.workSeconds || 30);
  const pct = maxTime > 0 ? remaining / maxTime : 0;
  const ringColor = phase === 'resting' ? '#4f8cff' : COMBAT_RED;

  const upNextDrill = phase === 'resting' ? drills[drillIdxRef.current] : null;

  const diffColor = difficulty === 'Advanced' ? COMBAT_RED
    : difficulty === 'Hard' ? '#f97316'
    : difficulty === 'Normal' ? GOLD
    : '#22c55e';

  // An open loop how-to covers the ring: this strip keeps the same clock (or rep count) in view (shared/loopHowToHost.js).
  const howToHost = {
    strip: {
      label: paused ? 'PAUSED' : phase === 'resting' ? 'REST' : phase === 'working' ? 'WORK' : '',
      value: (phase === 'working' && isTimed) || phase === 'resting' ? formatTime(remaining)
        : phase === 'working' && isReps ? `${repCount}/${currentDrill?.reps || '?'}` : '',
      right: `ROUND ${round}/${totalRounds}`,
    },
  };

  return (
    <LoopHowToHost.Provider value={howToHost}>
    <PhoneFrame useBrandBg>
      <style dangerouslySetInnerHTML={{ __html: CCA_FIT_CSS }}/>
      {/* The column is the screen's height and stops above the BETA row over the
          tab bar: the locked router adds no padding of its own. */}
      <div className="cca-col" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column',
        alignItems: 'center', height: '100dvh',
        padding: `16px 16px ${PLAYER_LANE}`,
        overflowX: 'hidden',
      }}>

        {/* Universal layout: How-to (O) sits top-right in the header row below;
            Volume sits directly under it so the two never overlap. */}
        <VoiceMixer top={58} right={12} dataGuide="cca-volume"/>
        <FloatOnLeave {...mini}/>

        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 'var(--cca-gap, 12px)' }}>
          <button aria-label="End workout" data-guide="cca-back" onClick={() => setConfirmEnd(true)} style={{ background: 'none', border: 'none', color: C.text, padding: 4 }}>
            <ChevronLeft size={24}/>
          </button>
          <div data-guide="cca-title" style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14,
            color: GOLD, letterSpacing: '0.12em',
            textShadow: '0 0 12px rgba(253,224,71,0.4), 0 0 20px rgba(239,68,68,0.15)',
          }}>COMBAT CONDITIONING</div>
          <HelpButton onClick={() => setHelpOpen(true)} size={18}/>
        </div>

        {/* Mission name */}
        <div style={{
          fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 12,
          color: C.text, letterSpacing: '0.1em', marginBottom: 4, textAlign: 'center',
        }}>{missionName}</div>

        {/* Status strip */}
        <div data-guide="cca-status" style={{
          display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 'var(--cca-ring-gap, 16px)',
          padding: 'var(--cca-gap, 7px) 14px', borderRadius: 8, flexWrap: 'wrap',
          background: 'rgba(15,0,0,0.7)', border: '1px solid rgba(239,68,68,0.15)',
        }}>
          <span style={{
            fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 700,
            color: C.neon, letterSpacing: '0.08em', padding: '2px 8px', borderRadius: 4,
            background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)',
          }}>
            {style.toUpperCase()}
          </span>
          <span style={{
            fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 700,
            color: diffColor, letterSpacing: '0.08em', padding: '2px 8px', borderRadius: 4,
            background: `${diffColor}15`, border: `1px solid ${diffColor}44`,
          }}>
            {difficulty.toUpperCase()}
          </span>
          <span style={{
            fontFamily: "'Orbitron',sans-serif", fontSize: 11, fontWeight: 700,
            color: GOLD, letterSpacing: '0.1em',
          }}>
            ROUND {round} / {totalRounds}
          </span>
        </div>

        {/* Main display area — 17c conditioning ring (dimmed) + live progress + content */}
        <div className="pf-ring-box" style={{ height: ringBox, marginBottom: 'var(--cca-ring-gap, 18px)', '--pf-min': '120px' }}>
        <div data-guide="cca-ring" className="pf-ring" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* Design 17c decorative conditioning ring, dimmed down */}
          <SafeImage
            src="/static/ring-conditioning.png"
            alt=""
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: 0.28, pointerEvents: 'none' }}
          />

          {/* Live progress arc over the ring for timed / rest phases */}
          {((phase === 'working' && isTimed) || phase === 'resting') && (
            <svg width="100%" height="100%" viewBox={`0 0 ${ringSize} ${ringSize}`} style={{ position: 'absolute', inset: 0, display: 'block' }}>
              <circle cx={ringSize / 2} cy={ringSize / 2} r={ringR} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={10}/>
              <circle
                cx={ringSize / 2} cy={ringSize / 2} r={ringR} fill="none"
                stroke={ringColor} strokeWidth={10} strokeLinecap="round"
                strokeDasharray={2 * Math.PI * ringR}
                strokeDashoffset={(1 - pct) * 2 * Math.PI * ringR}
                transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
                style={{ transition: 'stroke-dashoffset 0.9s linear', filter: `drop-shadow(0 0 10px ${ringColor})` }}
              />
            </svg>
          )}

          {/* Centered content per phase */}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 14%' }}>
            {phase === 'ready' ? (
              /* Beta ND-08 — pulse + reason, so a long coach intro never reads
                 as a hang. */
              <>
                <style>{'@keyframes cc-prep{0%,100%{opacity:.4}50%{opacity:1}}'}</style>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 22, color: COMBAT_RED, letterSpacing: '0.1em', animation: 'cc-prep 1.2s ease-in-out infinite' }}>PREPARING...</div>
                <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: C.muted, marginTop: 6 }}>Your coach is setting up the circuit</div>
              </>
            ) : phase === 'complete' ? (
              <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 22, color: GOLD, letterSpacing: '0.12em', textShadow: '0 0 20px rgba(253,224,71,0.4)' }}>COMPLETE</div>
            ) : (phase === 'working' && isTimed) || phase === 'resting' ? (
              <>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 'clamp(26px, 17.9cqmin, 40px)', color: '#fff', textShadow: `0 0 20px ${ringColor}` }}>{formatTime(remaining)}</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 12, fontWeight: 700, color: ringColor, letterSpacing: '0.2em', marginTop: 8 }}>{phase === 'resting' ? 'REST' : 'WORK'}</div>
              </>
            ) : phase === 'working' && isReps && cadenceEnabled(currentDrill) ? (
              <>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 'clamp(30px, 20.5cqmin, 46px)', color: COMBAT_RED, textShadow: '0 0 20px rgba(239,68,68,0.5)' }}>{repCount}</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 12, fontWeight: 700, color: C.muted, letterSpacing: '0.15em', marginTop: 8 }}>REP {repCount} / {currentDrill.reps || '?'}</div>
              </>
            ) : (
              <>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 'clamp(26px, 17.9cqmin, 40px)', color: COMBAT_RED }}>{currentDrill.reps || '--'}</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 13, fontWeight: 700, color: C.muted, letterSpacing: '0.15em', marginTop: 8 }}>REPS</div>
              </>
            )}
          </div>
        </div>
        </div>

        {/* Current drill / Up Next card */}
        {phase !== 'ready' && phase !== 'complete' && (
          <div data-guide="cca-drillcard" style={{
            width: '100%', maxWidth: 360, padding: 'var(--cca-card-pad, 16px 18px)', borderRadius: 12,
            background: 'rgba(15,0,0,0.8)', border: `1px solid ${ringColor}33`,
            textAlign: 'center', marginBottom: 'var(--cca-gap, 10px)', flexShrink: 0,
          }}>
            {phase === 'resting' && upNextDrill ? (
              <>
                <DrillHead drill={upNextDrill} last>
                  <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: '#4f8cff', letterSpacing: '0.15em', marginBottom: 6 }}>
                    UP NEXT
                  </div>
                  <div style={{
                    fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 20,
                    color: '#fff', letterSpacing: '0.06em', overflowWrap: 'anywhere', textWrap: 'balance',
                  }}>
                    {upNextDrill.name}
                  </div>
                  <div style={{
                    fontFamily: "'Orbitron',sans-serif", fontSize: 13, fontWeight: 700,
                    color: '#9CC0FF', marginTop: 8, letterSpacing: '0.08em',
                  }}>
                    {ccDose(upNextDrill)}
                  </div>
                </DrillHead>
              </>
            ) : (
              <>
                <DrillHead drill={currentDrill}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 7, color: C.muted, letterSpacing: '0.15em' }}>
                      DRILL {drillIdx + 1}/{drills.length}
                    </span>
                  </div>
                  <div style={{
                    fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 20,
                    color: GOLD, letterSpacing: '0.06em', overflowWrap: 'anywhere', textWrap: 'balance',
                    textShadow: '0 0 12px rgba(253,224,71,0.4)',
                  }}>
                    {currentDrill.name}
                  </div>
                  <div data-cc-dose="true" style={{
                    fontFamily: "'Orbitron',sans-serif", fontSize: 13, fontWeight: 700,
                    color: '#fff', marginTop: 6, letterSpacing: '0.08em',
                  }}>
                    {ccDose(currentDrill)}
                  </div>
                </DrillHead>
                {currentDrill.coachingCue && (
                  <div style={{
                    fontFamily: "'Rajdhani',sans-serif", fontSize: 12, fontWeight: 500,
                    color: C.muted, marginTop: 8, lineHeight: 1.4,
                    fontStyle: 'italic',
                  }}>
                    {currentDrill.coachingCue}
                  </div>
                )}
                {currentDrill.safetyNote && (
                  <div style={{
                    fontFamily: "'Rajdhani',sans-serif", fontSize: 11, fontWeight: 600,
                    color: COMBAT_RED, marginTop: 6,
                  }}>
                    {currentDrill.safetyNote}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Controls */}
        {phase !== 'complete' && (
          // Five buttons on a rep drill (DONE joins them): a tighter gap keeps the row inside a 360 px phone.
          <div data-howto-keep="bottom" style={{ display: 'flex', gap: phase === 'working' && isReps ? 8 : 14, alignItems: 'center', marginTop: 4 }}>
            {/* DONE: an optional "I finished early". The coach counts every rep drill and ends it by itself. */}
            {phase === 'working' && isReps && (
              <button data-guide="cca-done" onClick={handleManualDone} aria-label="Finished early" style={{
                width: 'var(--cca-ctl, 56px)', height: 'var(--cca-ctl, 56px)', borderRadius: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.4)',
                color: '#22c55e', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 10,
                letterSpacing: '0.05em', cursor: 'pointer',
              }}>
                DONE
              </button>
            )}

            {/* REWIND — previous drill (symmetric to SKIP), same as the other players */}
            <button data-guide="cca-rewind" onClick={handleRewind} aria-label="Previous drill" style={{
              width: 'var(--cca-ctl, 56px)', height: 'var(--cca-ctl, 56px)', borderRadius: 14,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(20,5,40,0.8)', border: '1px solid rgba(168,85,247,0.3)',
              color: C.neon, cursor: 'pointer',
            }}>
              <Rewind size={22} fill="currentColor" strokeWidth={0}/>
            </button>

            <button aria-label={paused ? 'Resume' : 'Pause'} data-guide="cca-pause" onClick={handlePauseToggle} style={{
              width: 'var(--cca-ctl-main, 70px)', height: 'var(--cca-ctl-main, 70px)', borderRadius: 18,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: paused ? 'linear-gradient(180deg,#ffe574,#eaa62a)' : 'linear-gradient(180deg,#d8bcff,#a855f7)',
              border: `1.5px solid ${paused ? 'rgba(255,238,150,0.9)' : 'rgba(224,196,255,0.75)'}`,
              color: paused ? '#2a1400' : '#2a0a45', cursor: 'pointer',
              boxShadow: paused ? '0 0 18px rgba(253,224,71,0.4)' : '0 0 18px rgba(176,106,255,0.45)',
            }}>
              {paused ? <Play size={28} fill="#2a1400"/> : <Pause size={28} fill="#2a0a45"/>}
            </button>

            <button aria-label="Skip" data-guide="cca-skip" onClick={handleSkip} style={{
              width: 'var(--cca-ctl, 56px)', height: 'var(--cca-ctl, 56px)', borderRadius: 14,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(20,5,40,0.8)', border: '1px solid rgba(168,85,247,0.3)',
              color: C.neon, cursor: 'pointer',
            }}>
              <FastForward size={22} fill="currentColor" strokeWidth={0}/>
            </button>

            <button aria-label="Stop" data-guide="cca-stop" onClick={() => setConfirmEnd(true)} style={{
              width: 'var(--cca-ctl, 56px)', height: 'var(--cca-ctl, 56px)', borderRadius: 14,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)',
              color: COMBAT_RED, cursor: 'pointer',
            }}>
              <Square size={19} fill="currentColor" strokeWidth={0}/>
            </button>
          </div>
        )}

        {/* Cadence speed control — only during rep/cadence drills */}
        {phase === 'working' && cadenceEnabled(currentDrill) && (
          <div style={{ width: '100%', maxWidth: 360, marginTop: 'var(--cca-ring-gap, 16px)' }}>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 700, color: GOLD,
              fontSize: 9, letterSpacing: '0.2em', marginBottom: 6, textAlign: 'center',
            }}>CADENCE SPEED</div>
            {/* A drill with a safe pace of its own (jumps, slams, pull-ups, heavy lifts) is never counted faster. */}
            {ccRepMs(currentDrill, cadenceMs) > Math.max(250, cadenceMs) && (
              <div data-cc-safe-pace="true" style={{
                fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 12, color: C.muted,
                textAlign: 'center', marginBottom: 6,
              }}>This drill counts at its own safe pace: {Math.round(ccRepMs(currentDrill, cadenceMs) / 100) / 10} s a rep.</div>
            )}
            <CadenceSlider
              value={cadenceMs}
              onChange={setCadenceMs}
              preset={cadencePreset}
              onPresetChange={setCadencePreset}
            />
          </div>
        )}
      </div>

      {/* Rapid action warning */}
      {rapidWarning && (
        <div style={{
          position: 'absolute', top: 80, left: '50%', transform: 'translateX(-50%)',
          zIndex: 150, padding: '10px 18px', borderRadius: 10,
          background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.4)',
          backdropFilter: 'blur(6px)',
        }}>
          <div style={{
            fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 700,
            color: '#f59e0b', letterSpacing: '0.1em', textAlign: 'center',
          }}>{rapidWarning}</div>
        </div>
      )}

      {/* Confirm End Modal */}
      {confirmEnd && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 200,
          background: 'rgba(10,0,0,0.9)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(6px)',
        }}>
          <div style={{
            background: 'rgba(20,0,5,0.95)',
            border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 16, padding: '32px 28px', textAlign: 'center',
            maxWidth: 300, width: '85%',
          }}>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 16,
              color: '#fff', letterSpacing: '0.12em', marginBottom: 12,
            }}>End Session?</div>
            <div style={{
              fontFamily: "'Rajdhani',sans-serif", fontSize: 14, fontWeight: 500,
              color: C.muted, lineHeight: 1.5, marginBottom: 24,
            }}>Only completed drills will count toward your stats.</div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setConfirmEnd(false)} style={{
                flex: 1, padding: '12px 0', borderRadius: 10,
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                color: C.text, fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 11, letterSpacing: '0.1em', cursor: 'pointer',
              }}>CANCEL</button>
              <button onClick={handleEndConfirm} style={{
                flex: 1, padding: '12px 0', borderRadius: 10,
                background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.5)',
                color: COMBAT_RED, fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 11, letterSpacing: '0.1em', cursor: 'pointer',
              }}>END SESSION</button>
            </div>
          </div>
        </div>
      )}
      {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.combat_conditioning_active} onClose={() => setHelpOpen(false)}/>}
    </PhoneFrame>
    </LoopHowToHost.Provider>
  );
}
