import { useState, useEffect, useRef, useCallback, useMemo, Fragment } from 'react';
import useBackGuard from './hooks/useBackGuard';
import PhoneFrame from './PhoneFrame';
import CornerHUD from './CornerHUD';
import VoiceMixer from './shared/VoiceMixer';
import { ChevronLeft, Pause, Play, FastForward, Square, Rewind } from 'lucide-react';
import { C } from './Styles';
import useWakeLock from './hooks/useWakeLock';
import useIntegritySession from './hooks/useIntegritySession';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import useMiniPlayer from './hooks/useMiniPlayer';
import FloatOnLeave from './shared/FloatOnLeave';
import { waitUnpaused, awaitResume, createBeatClock, waitBeat } from './shared/pausableWait';
import { snapCadenceMs } from './shared/cadenceGrid';
import { speakAsync, cancelSpeech, primeSpeech, stopVoiceSession, delay, setVoiceGender, preloadCoachLines } from './voiceCoach';
import { playBell, playBeep, unlockAudio } from './data/audioEngine';
import { generateQuickMission } from './fit-mode/quickMissionGenerator';
import { getCoachCopy } from './data/coachCopy';
import CadenceSlider, { CADENCE_PRESETS } from './shared/CadenceSlider';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES } from './shared/screenGuides';
import { HEAD, BODY, GOLD as KIT_GOLD, MUTED as KIT_MUTED } from './shared/FitSetupKit';
import { qmV2Enabled } from './data/qmV2';
import { levelWord } from './data/quickMissionConfig';
import { missionRunsAtYourPace, isGeneratedMission } from './data/soloFromGenerated';
import MaxRepsSheet from './shared/MaxRepsSheet';
// One look with AT YOUR PACE (owner, 2026-11-25, docs/quick-mission/UNIFIED-LOOK.md):
// the same ring (with its very dim bolt), the Training Mode T behind, raised buttons.
import RunRing from './shared/RunRing';
import { LoopHowToHost } from './shared/loopHowToHost';
import ExerciseLoop from './shared/ExerciseLoop';
import { hasLoop } from './data/exerciseLoops';
import { RunWatermark } from './shared/RunBar';
import { QmStyle, QmTicks, qmRaised } from './shared/QmButtons';
import { PLAYER_LANE, PLAYER_FIT_CSS } from './shared/playerFit';
// The runner's timing numbers and which moves it counts live in one pure module,
// so the generator's minutes are these same minutes (data/quickMissionTiming).
import {
  isCadenceEligible, manualRestSeconds, QM_LAST_NUMBER_WAIT_MS, QM_WEIGHT_BRIEF, QM_WEIGHT_BRIEF_HOLD_MS, QM_INTRO_HOLD_MS, QM_INTRO_BELL_MS, QM_FINISH_BELL_MS,
} from './data/quickMissionTiming';
import {
  qmTotalUnits, qmIntegrityRules, isUntilDown, downScore, downCapReached, downCopy, downCount, downCheckEvery, paysByTime,
  isMaxReps, maxRepsScore, maxRepsLimit, maxCapReached, MIN_SET_SEC,
} from './data/missionSolo';
import {
  secondsPhrase, legacyDose, slotDose, isCatalogSlot, isCounted, spokenMove, speechSeconds,
  leadLine, shortRestLine, restScript, getReadySeconds, workStartLine, skipRestTarget,
  countBeats, paceBeats, nearEndUpNextAt, windowRest, swappedInLine, switchLine, roundLine, mmss,
  maxCues, isLoadedMove, maxStopLine, maxFinishLine, repCapFor, maxCapCallSec, MAX_CAP_CALL,
} from './data/missionMoves';

const GOLD = C.yellow;

// The guided look's sizes: the move in hand large and bright (20px at the least,
// readable from a couple of feet), smaller on a short phone.
const GUIDED_CSS = `
.qma-name { font-size: clamp(22px, 7vw, 28px); }
.qma-nextname { font-size: 20px; }
/* The move's looping demo on the card: 76px in the move in hand, 104px on the UP NEXT card of a rest. */
.qma-card { --qma-loop: 76px; }
.qma-card[data-rest] { --qma-loop: 104px; }
/* Short phones (360x640, 320x568): a smaller ring and a tighter card, so the
   controls stay above the tab bar's shelf with no scroll. */
@media (max-height: 700px) {
  .qma-name { font-size: 22px; }
  .qma-topbar { margin-bottom: 6px !important; }
  .qma-status { margin-bottom: 8px !important; }
  .qma-ringbox { height: min(38vw, 132px) !important; margin-bottom: 8px !important; --qma-time: 32px; }
  .qma-card { padding: 8px 12px !important; margin-bottom: 8px !important; --qma-loop: 56px; }
  .qma-card[data-rest] { --qma-loop: 76px; }
  .qma-upnext { margin-bottom: 8px !important; }
}
@media (max-height: 600px) {
  .qma-ringbox { height: min(34vw, 112px) !important; --qma-time: 26px; }
  .qma-ready { display: none; }
}
`;

// MAX REPS on a short phone (under about 780px tall: 360 x 740, 375 x 667): the ring, the card and
// the DONE button pack tighter and the first cue steps aside (the stop line stays), so DONE and
// the controls stay above the tab bar and the BETA chip with no scrolling mid-set. A phone of
// 781 to 830px (412 x 811) only trims the ring, enough to clear the BETA chip in the rest and the
// set; a taller one keeps the full layout. Under 700px (375 x 667) the rest card also drops its
// generic ready line and tightens the safety card.
const MAX_COMPACT_CSS = `
@media (min-height: 781px) and (max-height: 830px) {
  .qma-mx-ring { height: min(46vw, 172px) !important; margin-bottom: 10px !important; }
}
@media (max-height: 780px) {
  .qma-mx-top { margin-bottom: 4px !important; }
  .qma-mx-strip { margin-bottom: 8px !important; padding-top: 5px !important; padding-bottom: 5px !important; }
  .qma-mx-ring { height: min(36vw, 132px) !important; margin-bottom: 8px !important; }
  .qma-mx-ring-big { font-size: 28px !important; }
  .qma-mx-ring-sub { font-size: 9px !important; letter-spacing: 0.1em !important; margin-top: 2px !important; }
  .qma-mx-card { padding: 10px 14px !important; margin-bottom: 8px !important; }
  .qma-mx-cue { display: none !important; }
  .qma-mx-next { margin-bottom: 8px !important; }
  .qma-mx-safety { margin-bottom: 8px !important; padding: 6px 10px !important; font-size: 12px !important; }
  .qma-mx-done { height: 50px !important; margin-bottom: 8px !important; }
}
@media (max-height: 700px) {
  .qma-mx-ready { display: none !important; }
  .qma-mx-card { padding: 8px 12px !important; margin-bottom: 6px !important; }
  .qma-mx-safety { margin-bottom: 6px !important; padding: 5px 8px !important; font-size: 11px !important; line-height: 1.3 !important; }
}
/* 320 x 568: a smaller ring and tighter rows, so PAUSE and STOP stay above the
   tab bar's shelf mid-set (the stop line stays). */
@media (max-height: 600px) {
  .qma-ringbox.qma-mx-ring { height: min(30vw, 96px) !important; margin-bottom: 6px !important; }
  .qma-mx-ring-big { font-size: 22px !important; }
  .qma-mx-ring-sub { font-size: 8px !important; }
  .qma-mx-top { margin-bottom: 2px !important; }
  .qma-mx-strip { margin-bottom: 6px !important; }
  .qma-card.qma-mx-card { padding: 6px 10px !important; margin-bottom: 4px !important; }
  .qma-mx-stop { font-size: 12px !important; line-height: 1.3 !important; }
  .qma-mx-next { margin-bottom: 4px !important; }
  .qma-mx-done { height: 44px !important; margin-bottom: 6px !important; }
}
`;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getNextExerciseInfo(allExercises, exIdx, round, totalRounds) {
  const nextIdx = exIdx + 1;
  if (nextIdx < allExercises.length) {
    return { exercise: allExercises[nextIdx], isNewRound: false, nextRound: round };
  }
  if (round < totalRounds) {
    return { exercise: allExercises[0], isNewRound: true, nextRound: round + 1 };
  }
  return null;
}

// What the coach says the target is: "40 seconds", "12 reps", or a named
// workout's own unit ("1 mile").
function spokenTarget(ex) {
  if (ex.mode === 'timed') return secondsPhrase(ex.work);
  if (ex.unit) return `${ex.reps} ${String(ex.unit).toLowerCase()}`;
  return `${ex.reps} reps`;
}

function getPrepMessage(workoutType) {
  if (workoutType === 'Weighted') return 'Grab your weight and prepare.';
  if (workoutType === 'Hybrid') return 'Prepare your setup.';
  return 'Get in position.';
}

export default function QuickMissionActive({ missionCfg, profile, onEnd, onSwitchRun, initialPaused, onStateChange, initialResumeData }) {
  useWakeLock(true);
  // Quick Mission v2 (owner preview until it ships): lead lines and a spoken
  // 3-2-1 before every move, per-move counting, up-next calls and minute
  // windows. Read once per mount. With it off, every path below is today's.
  const v2 = useState(() => qmV2Enabled())[0];
  // The mission is generated ONCE and travels with the session: a resume used
  // to regenerate from the config and come back as a different workout at the
  // old position. The setup screen may also hand over the exact mission it
  // previewed, so what you saw is what you run.
  const [mission] = useState(() => initialResumeData?.mission || missionCfg.mission || generateQuickMission(missionCfg));
  const allExercises = useMemo(() => [...mission.exercises, ...mission.finisherExercises], [mission]);
  // v2 · until the bell is down (NO CONTINUES, mission.untilDown): the
  // blocks cycle with no set length until the athlete taps I PUT IT DOWN,
  // which FINISHES the run with the sets done; the mission's capSec ends it
  // the same way. A run clock counts its unpaused time. Every untilDown
  // branch below is off for every other mission.
  const untilDown = v2 && isUntilDown(mission);
  // The words it uses: NO CONTINUES' SETS and I PUT IT DOWN, or ROUNDS and
  // I'M DONE (UPPER LOWER DIPS, downUnit 'round', which calls each round).
  const dc = downCopy(mission);
  const roundsDown = untilDown && mission.downUnit === 'round';
  // v2 · MAX OUT (format 'maxReps'): one set at each station, clean reps until
  // the form breaks, then DONE and the reps entered (the HOW MANY REPS? sheet).
  // The run has a clock like an until-down run (it counts up to the cap) and
  // the same skip / stash fields. Every maxReps branch below is off for every
  // other mission.
  const maxReps = v2 && isMaxReps(mission);
  const clocked = untilDown || maxReps;
  // The reps saved for each position ('round:idx' -> { reps, sec }). It travels
  // in the stash, and a REWIND takes its slot's entry back like its outcome. A
  // stash from before it (or from any other mission) loads empty.
  const repsRef = useRef(initialResumeData?.reps && typeof initialResumeData.reps === 'object' ? { ...initialResumeData.reps } : {});
  // A skipped block is no set, and it drops the finish bonus (sent with the
  // result as `skipped`). Every `checkEvery` sets (the level's elite mark)
  // the count holds and asks STILL GOING?, so a phone left running never
  // counts to the cap on its own.
  const skippedRef = useRef(Math.max(0, Math.floor(Number(initialResumeData?.skipped) || 0)));
  // How each position (`${round}:${idx}`) was left, 'done' or 'skip', so a
  // REWIND takes back only what that slot really counted. It travels in the
  // stash; a stash from before it has none, and its earlier slots read as done.
  const outcomesRef = useRef(initialResumeData?.outcomes && typeof initialResumeData.outcomes === 'object' ? { ...initialResumeData.outcomes } : {});
  const outcomesKnown = !initialResumeData || !!initialResumeData.outcomes;
  const checkEvery = untilDown ? downCheckEvery(mission) : 0;
  // v2 · XP by time: a mission on a clock (EMOM, AMRAP, intervals) pays the
  // minutes worked (data/missionSolo settleGuidedXp). The work of every slot
  // done adds up here: an EMOM window, an AMRAP block, an interval. A
  // REWIND takes its slot's work back, as it takes back its count.
  const byTime = v2 && paysByTime(mission);
  const workedRef = useRef(Math.max(0, Number(initialResumeData?.workedSec) || 0));
  const clockWorkOf = (ex) => (!ex ? 0 : mission.format === 'emom' ? (ex.window || 60) : ex.mode === 'timed' ? (ex.work || 0) : 0);
  const runClockRef = useRef({ ms: Math.max(0, Number(initialResumeData?.runMs) || 0), at: null });
  const runStartedRef = useRef((Number(initialResumeData?.runMs) || 0) > 0);
  const [runSec, setRunSec] = useState(() => Math.floor(runClockRef.current.ms / 1000));
  const runMsNow = () => { const c = runClockRef.current; return c.ms + (c.at != null ? Date.now() - c.at : 0); };
  const runClockStart = () => { const c = runClockRef.current; if (c.at == null) c.at = Date.now(); };
  const runClockStop = () => { const c = runClockRef.current; if (c.at != null) { c.ms += Date.now() - c.at; c.at = null; } };

  // Sized to the mission, not the config (which never set rounds): one unit a
  // round, and a time limit from the unit-aware estimate, so a 55-minute Murph
  // is not VALIDATION FAILED. A resume never reopens the current round's unit,
  // so it expects one fewer. A v2 intro restored from the stash still opens
  // the first unit when it goes on to GET READY, so it counts as fresh. The
  // legacy runner mounted paused with nothing stashed (a new run started
  // while another Quick Mission waited paused) skips its intro, so round 1's
  // unit never opens: it is sized like a resume of round 1.
  const integrityResume = v2
    ? (initialResumeData?.phase === 'intro' ? null : initialResumeData)
    : (initialResumeData || (initialPaused ? { round: 1 } : null));
  const integrity = useIntegritySession('quickMission', qmTotalUnits(mission, integrityResume), qmIntegrityRules(mission));
  const integrityStartedRef = useRef(false);
  const [rapidWarning, setRapidWarning] = useState(null);

  // v2: a restored intro, or a start stashed before its first report, comes
  // back as a paused intro. RESUME then goes straight to GET READY.
  const [phase, setPhase] = useState(initialResumeData?.phase ?? (initialPaused ? (v2 ? 'intro' : 'work') : 'intro'));
  const [round, setRound] = useState(initialResumeData?.round ?? 1);
  const [exIdx, setExIdx] = useState(initialResumeData?.exIdx ?? 0);
  const [remaining, setRemaining] = useState(() => {
    if (initialResumeData?.remaining != null) return initialResumeData.remaining;
    if (initialPaused && !v2) {
      const firstEx = [...mission.exercises, ...mission.finisherExercises][0];
      if (firstEx && firstEx.mode === 'timed') return firstEx.work || 0;
    }
    return 0;
  });
  const [paused, setPaused] = useState(!!initialPaused);
  const [done, setDone] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  useBackGuard(() => setConfirmEnd((c) => !c));
  // One id per run, on every result: App banks a run once, however many ends
  // reach it (a STOP inside the finish bell used to bank it twice).
  const runId = useState(() => `${Date.now()}_${Math.random().toString(36).slice(2)}`)[0];
  const [exercisesCompleted, setExercisesCompleted] = useState(initialResumeData?.exercisesCompleted ?? 0);
  const [roundsCompleted, setRoundsCompleted] = useState(initialResumeData?.roundsCompleted ?? 0);
  const [cadenceRep, setCadenceRep] = useState(0);
  const cadenceRepRef = useRef(0);
  useEffect(() => { cadenceRepRef.current = cadenceRep; }, [cadenceRep]);
  const [cadenceActive, setCadenceActive] = useState(false);
  const [cadenceMs, setCadenceMs] = useState(snapCadenceMs(missionCfg.cadenceMs || CADENCE_PRESETS.moderate));
  const [cadencePreset, setCadencePreset] = useState(missionCfg.cadencePreset || 'moderate');
  const [helpOpen, setHelpOpen] = useState(false);
  // The rest on screen: its full length (the ring and the mini-player) and
  // whether it is the intro's GET READY. Both travel in the resume stash.
  const [restTotal, setRestTotal] = useState(initialResumeData?.restTotal ?? initialResumeData?.remaining ?? 0);
  const [restKind, setRestKind] = useState(initialResumeData?.restKind ?? 'rest');
  // v2: the list step the count is on (a complex lights its current step).
  const [cadenceStep, setCadenceStep] = useState(null);
  // v2: bumped whenever a rest or a work clock (re)starts, so the 1 s tick
  // restarts with it. Otherwise a SKIP or REWIND that lands mid-second keeps
  // the old tick, the next second comes early and the spoken "3" cuts the
  // short line. Never changes in today's runner.
  const [tickEpoch, setTickEpoch] = useState(0);
  // MAX REPS: DONE wakes after MIN_SET_SEC of the set, and HOW MANY REPS?
  // (repsAsk: the set it was opened on, with its seconds) holds the run.
  const [setReady, setSetReady] = useState(false);
  const [repsAsk, setRepsAsk] = useState(null);
  // The same ask, read synchronously: a second tap on SAVE inside one render
  // must not save (and advance) twice.
  const repsAskRef = useRef(null);
  const repsWasPausedRef = useRef(false);
  // A hinge or swing set has no count and no stop but the athlete's: the coach calls the cap once.
  const capCallRef = useRef(false);

  const versionRef = useRef(0);
  const cadenceVersionRef = useRef(0);
  const restWarningRef = useRef(false);
  // v2 timing state. moveVersionRef guards a work start against a SKIP,
  // REWIND or STOP that lands first; introRunRef is the version of the intro
  // that is still running (0 = none); restScriptRef is the current rest's
  // script and announcedByRef the line that named the next move during it
  // ('lead' | 'short' | null). The work clock (minute windows) counts
  // unpaused time from workStartRef.
  const moveVersionRef = useRef(0);
  const introRunRef = useRef(0);
  const restScriptRef = useRef(null);
  const announcedByRef = useRef(null);
  const workStartRef = useRef(null);
  const workPausedMsRef = useRef(0);
  const pauseStartRef = useRef(null);
  const cadenceMsRef = useRef(cadenceMs);
  useEffect(() => { cadenceMsRef.current = cadenceMs; }, [cadenceMs]);

  // Refs to keep state fresh for async callbacks (Fix 2)
  const exIdxRef = useRef(0);
  const roundRef = useRef(1);
  const roundsCompletedRef = useRef(0);
  const phaseRef = useRef('intro');
  const doneRef = useRef(false);
  const exercisesCompletedRef = useRef(0);
  const pausedRef = useRef(false);

  useEffect(() => { exIdxRef.current = exIdx; }, [exIdx]);
  useEffect(() => { roundRef.current = round; }, [round]);
  useEffect(() => { roundsCompletedRef.current = roundsCompleted; }, [roundsCompleted]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { doneRef.current = done; }, [done]);
  useEffect(() => { exercisesCompletedRef.current = exercisesCompleted; }, [exercisesCompleted]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  useEffect(() => {
    if (typeof onStateChange === 'function') {
      // runMs: only an untilDown or MAX REPS run has a run clock to bring back.
      onStateChange({ phase, exIdx, round, remaining, exercisesCompleted, roundsCompleted, mission, restTotal, restKind, outcomes: { ...outcomesRef.current }, ...(clocked ? { runMs: Math.round(runMsNow()), skipped: skippedRef.current } : {}), ...(maxReps ? { reps: { ...repsRef.current } } : {}), ...(byTime ? { workedSec: workedRef.current } : {}) });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, exIdx, round, remaining, exercisesCompleted, roundsCompleted, onStateChange, mission, restTotal, restKind, runSec]);

  // Fix 4: voice from config, not profile
  const voiceOn = missionCfg.voiceOn !== false;
  const currentEx = allExercises[exIdx] || allExercises[0];
  // A named classic carries its own workoutType (CHAOS ENGINE is Weighted): the
  // safe-weight brief, the prep lines and the strip follow it. The count keeps
  // today's inputs through countType, so what is counted never changes.
  const workoutType = mission.workoutType || missionCfg.workoutType || 'Bodyweight';
  const countCfg = missionCfg.countType ? { ...missionCfg, workoutType: missionCfg.countType } : missionCfg;
  const isWeighted = workoutType === 'Weighted' || workoutType === 'Hybrid';
  const currentCadenceEligible = isCadenceEligible(currentEx, countCfg);
  // v2: a catalog move is counted when it has beats (a manual move has none);
  // anything else keeps today's whitelist.
  const currentCounted = v2 && isCatalogSlot(currentEx) ? isCounted(currentEx) : currentCadenceEligible;

  // Floating mini-player (shared/miniPlayer). Declared AFTER every const it
  // reads - see the trap noted in PROMPT MP-2.
  const miniFrame = useCallback(() => {
    const resting = phase === 'rest';
    const working = phase === 'work';
    const timed = currentEx?.mode === 'timed';
    const secs = Math.max(0, Number(remaining) || 0);
    const total = resting ? (v2 ? restTotal : (currentEx?.rest || 0)) : (currentEx?.work || 0);
    const next = allExercises[exIdx + 1] || (round < (mission.rounds || 1) ? allExercises[0] : null);
    return {
      phase: paused ? 'paused' : working ? 'work' : 'rest',
      clock: timed || resting ? (Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')) : String(cadenceRep),
      reps: working && !timed ? cadenceRep : null,
      repsLabel: 'REPS',
      progress: total ? 1 - secs / total : 0,
      exIdx: exIdx + 1,
      exTotal: allExercises.length,
      // untilDown has no round count to show: the set it is on.
      setIdx: untilDown ? null : round,
      setTotal: untilDown ? null : mission.rounds || 1,
      name: resting ? (v2 && restKind === 'lead' ? 'GET READY' : 'REST') : (currentEx?.name || 'QUICK MISSION'),
      prescription: untilDown ? `${dc.ONE} ${exercisesCompleted + 1}` : 'ROUND ' + round + '/' + (mission.rounds || 1),
      nextName: next?.name || null,
      segments: allExercises.map((_, i) => (i < exIdx ? 'done' : i === exIdx ? 'current' : 'todo')),
    };
  }, [phase, paused, remaining, cadenceRep, exIdx, round, allExercises, currentEx, mission.rounds, v2, restTotal, restKind, untilDown, exercisesCompleted, dc.ONE]);
  const mini = useMiniPlayer(miniFrame, !done);

  // Fix 1: Refs for action functions to prevent stale closures in cadence loops
  const completeExerciseRef = useRef(null);
  const moveToNextRef = useRef(null);
  const skipExerciseRef = useRef(null);

  const stopCadence = () => {
    cadenceVersionRef.current++;
    setCadenceActive(false);
  };

  const startRestWithUpNext = (restDuration, completedRound, isRoundEnd, nextExIdx) => {
    // At least 1 s: a rest of 0 never changed `remaining`, so nothing moved on
    // until SKIP.
    const restSec = Math.max(1, Number(restDuration) || 0);
    restWarningRef.current = false;
    setPhase('rest');
    setRemaining(restSec);
    setRestTotal(restSec);
    setRestKind('rest');

    if (!voiceOn) return;

    if (isRoundEnd) {
      // Fix 5: use allExercises.length - 1 so getNextExerciseInfo finds round+1's first exercise
      const nextExInfo = getNextExerciseInfo(allExercises, allExercises.length - 1, completedRound, mission.rounds);
      if (nextExInfo) {
        const prep = getPrepMessage(workoutType);
        speakAsync(`Round ${completedRound} complete. Rest. ${secondsPhrase(restSec)}. Up next: Round ${completedRound + 1}. ${nextExInfo.exercise.name}. ${prep}`);
      } else {
        speakAsync(`Round ${completedRound} complete. Rest.`);
      }
    } else {
      const nextEx = allExercises[nextExIdx];
      if (nextEx) {
        const prep = getPrepMessage(workoutType);
        speakAsync(`Rest. ${secondsPhrase(restSec)}. Up next: ${nextEx.name}. ${prep}`);
      } else {
        speakAsync('Rest.');
      }
    }
  };

  // ── v2: the rest and lead-in timeline ──────────────────────────────────────
  // Every rest follows one script from data/missionMoves (restScript): a long
  // rest speaks its opener, then the next move's lead line at leadAt, then a
  // spoken 3-2-1; a short rest says "Next: …" at once; a 1-2 s rest is silent.
  // The remaining-second effect further down plays the script. All the timing
  // lives in the data helpers; this file only runs them.
  const nextSlotOf = (idx, r) => getNextExerciseInfo(allExercises, idx, r, mission.rounds)?.exercise || null;
  // The whitelist count, for slots that are not catalog moves.
  const legacyCountedFor = (ex) => !!ex && !isCatalogSlot(ex) && isCadenceEligible(ex, countCfg);

  // Everything this mission can say, fetched at START (preloadCoachLines): the
  // lead, count, switch and up-next lines of every move, so each plays on time
  // from the recorded voice instead of being dropped.
  useEffect(() => {
    if (!voiceOn) return;
    const lines = [getCoachCopy('sessionStart'), mission.introSay, mission.safety, 'Go.', 'Time.', '10 seconds. Get ready.', 'Rest.', 'Still going?', MAX_CAP_CALL, getCoachCopy('sessionComplete')];
    for (let n = 1; n <= 30; n++) lines.push(String(n));
    const tryPush = (fn) => { try { const v = fn(); if (Array.isArray(v)) lines.push(...v); else if (v) lines.push(v); } catch { /* a line this mission does not use */ } };
    const rounds = Math.max(1, Math.min(3, Number(mission.rounds) || 1));
    for (let r = 1; r <= rounds; r++) {
      lines.push(roundLine(r), `Round ${r} complete. Rest.`);
      allExercises.forEach((slot, idx) => tryPush(() => leadLine(slot, { round: r, idx, rounds: mission.rounds, slotsPerRound: allExercises.length, format: mission.format, legacyCounted: legacyCountedFor(slot) })));
    }
    allExercises.forEach((slot, idx) => {
      const next = allExercises[idx + 1] || null;
      tryPush(() => shortRestLine(slot));
      tryPush(() => switchLine(slot));
      tryPush(() => workStartLine(slot, { legacyCounted: legacyCountedFor(slot) }));
      tryPush(() => `Up next: ${spokenMove(slot)}.`);
      tryPush(() => (countBeats(slot, { next }) || []).map((b) => b.say));
    });
    preloadCoachLines([...new Set(lines.filter((l) => typeof l === 'string' && l.trim()))]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build the script for a rest before slot `nextIdx` of round `nextRound`,
  // without speaking. kind 'lead' is the intro's GET READY, sized to its lead.
  const planRest = (restSec, { kind = 'rest', roundEnd = false, completedRound = 0, nextIdx, nextRound }) => {
    const next = allExercises[nextIdx];
    const lead = leadLine(next, {
      // untilDown: the blocks just cycle; there is no 'Round 4.' to call,
      // unless the run counts rounds (UPPER LOWER DIPS: 'Round 1.').
      round: nextRound, idx: nextIdx, rounds: untilDown && !roundsDown ? 1 : mission.rounds, slotsPerRound: allExercises.length,
      format: mission.format, legacyCounted: legacyCountedFor(next),
    });
    const sec = kind === 'lead' ? getReadySeconds(lead) : restSec;
    restScriptRef.current = restScript({
      restSec: sec, kind, roundEnd, completedRound, format: mission.format, tips: mission.tips || [],
      lead, short: shortRestLine(next),
    });
    announcedByRef.current = null;
    return { sec, script: restScriptRef.current };
  };

  // opts.afterTime: a minute window just ran out and the coach said "Time.",
  // so the short line queues behind it instead of cutting it.
  const startRestV2 = (restSec, opts) => {
    restWarningRef.current = false;
    const { sec, script } = planRest(restSec, opts);
    phaseRef.current = 'rest';
    setPhase('rest');
    setRemaining(sec);
    setRestTotal(sec);
    setRestKind(opts.kind || 'rest');
    setTickEpoch(e => e + 1);
    // Paused (a SKIP or REWIND mid-pause): RESUME says what is needed.
    if (!voiceOn || pausedRef.current) return;
    if (script.opener) {
      speakAsync(script.opener);
    } else if (script.plan === 'short' && script.short) {
      speakAsync(script.short, opts.afterTime ? { priority: 2 } : { preempt: true, priority: 2 });
      announcedByRef.current = 'short';
    }
  };

  // The intro's last steps: open the run's first integrity unit (once, however
  // the intro ended), then GET READY for slot 1.
  const beginRunV2 = () => {
    if (!integrityStartedRef.current) {
      integrityStartedRef.current = true;
      integrity.startUnit('rounds');
    }
    startRestV2(null, { kind: 'lead', nextIdx: exIdxRef.current, nextRound: roundRef.current });
  };

  // The count for a slot that is starting or resuming: beats for counted reps,
  // a pace count for a timed catalog move, nothing for a manual move (DONE) or
  // a plain clock. fromRep / fromMs: how far the slot already got.
  const startWorkCount = (ex, { fromRep = 0, fromMs = 0 } = {}) => {
    if (!ex) return;
    if (ex.mode === 'reps') {
      if (!isCatalogSlot(ex) && !isCadenceEligible(ex, countCfg)) return;
      // untilDown: the next block starts at once with its own 'Switch: …', so
      // the final beat carries no 'Up next'.
      const beats = countBeats(ex, { next: untilDown ? null : nextSlotOf(exIdxRef.current, roundRef.current) });
      if (beats) runCount(beats, fromRep);
      return;
    }
    const pace = paceBeats(ex);
    if (pace && voiceOn) runPace(pace, fromMs);
  };

  // v2 work start. After a rest the lead or short line already named the
  // move, so this says only "Go." (or nothing: a count, or a call at 0 s);
  // after a chain or a silent rest it says the move.
  const moveToNextV2 = () => {
    const version = ++moveVersionRef.current;
    restWarningRef.current = false;
    const ex = allExercises[exIdxRef.current];
    const announcedBy = announcedByRef.current;
    announcedByRef.current = null;
    restScriptRef.current = null;
    stopCadence();
    phaseRef.current = 'work';
    setPhase('work');
    workStartRef.current = Date.now();
    workPausedMsRef.current = 0;
    pauseStartRef.current = pausedRef.current ? Date.now() : null;
    setCadenceRep(0);
    setCadenceStep(null);
    if (ex.mode === 'timed') setRemaining(ex.work);
    setTickEpoch(e => e + 1);
    if (clocked) runStartedRef.current = true;
    if (maxReps) { setSetReady(false); capCallRef.current = false; } // DONE wakes after MIN_SET_SEC of the set
    // Paused (a SKIP mid-pause chained in): RESUME starts the count.
    if (pausedRef.current) return;
    if (clocked) runClockStart();
    if (voiceOn) {
      // untilDown: a block that chained on from the last one is a switch,
      // or the next round when the run counts rounds.
      const chained = roundsDown ? roundLine(roundRef.current) : switchLine(ex);
      const line = untilDown && !announcedBy ? chained : workStartLine(ex, { announcedBy, legacyCounted: legacyCountedFor(ex) });
      if (line) speakAsync(line);
    }
    if (moveVersionRef.current !== version) return;
    startWorkCount(ex);
  };

  // Unpaused seconds since this slot's work began, or null when unknown (a
  // run restored into work).
  const workElapsedSec = () => {
    if (workStartRef.current == null) return null;
    const pausedNow = pauseStartRef.current != null ? Date.now() - pauseStartRef.current : 0;
    return (Date.now() - workStartRef.current - workPausedMsRef.current - pausedNow) / 1000;
  };

  // v2: leave the current slot, done or skipped. A minute window rests for
  // what is left of its minute (round ends too, so the clock holds); a rest of
  // 0 chains straight into the next move with no rest phase.
  const advanceV2 = (how, { afterTime = false } = {}) => {
    moveVersionRef.current++;
    const idx = exIdxRef.current;
    const currentRound = roundRef.current;
    const ex = allExercises[idx];
    const nextIdx = idx + 1;
    const worked = workElapsedSec();
    // Today's generated mission keeps its minutes at any pace: a set that ends
    // on DONE hands its unused seconds to the rest after it, or takes the
    // seconds it went over from it (data/quickMissionTiming manualRestSeconds).
    const heldToSlot = how === 'complete' && worked != null && isGeneratedMission(mission);
    const rest = ex.window && worked != null ? windowRest(ex, worked)
      : heldToSlot ? manualRestSeconds(ex, worked, { workoutType: countCfg.workoutType || workoutType, cadenceCount: countCfg.cadenceCount })
      : (ex.rest || 0);
    workStartRef.current = null;
    pauseStartRef.current = null;

    const goOn = (opts) => (rest > 0 ? startRestV2(rest, { ...opts, afterTime }) : moveToNextV2());
    if (nextIdx >= allExercises.length) {
      if (how === 'skip') integrity.skipUnit(); else integrity.completeUnit();
      const newRoundsCompleted = roundsCompletedRef.current + 1;
      setRoundsCompleted(newRoundsCompleted);
      if (currentRound >= mission.rounds) {
        finishMission(newRoundsCompleted);
        return;
      }
      roundRef.current = currentRound + 1;
      exIdxRef.current = 0;
      setRound(currentRound + 1);
      setExIdx(0);
      integrity.startUnit('rounds');
      goOn({ roundEnd: true, completedRound: currentRound, nextIdx: 0, nextRound: currentRound + 1 });
    } else {
      exIdxRef.current = nextIdx;
      setExIdx(nextIdx);
      goOn({ roundEnd: false, completedRound: currentRound, nextIdx, nextRound: currentRound });
    }
  };

  // opts (v2 only): { afterTime } from a minute window that ran out.
  const completeExercise = (opts) => {
    // A second DONE (or a late cadence beat) after the last move must not
    // count again or end the run twice.
    if (doneRef.current) return;
    stopCadence();
    const idx = exIdxRef.current;
    const currentRound = roundRef.current;
    const ex = allExercises[idx];
    const nextIdx = idx + 1;

    setExercisesCompleted(c => c + 1);
    if (byTime) workedRef.current += clockWorkOf(ex);
    outcomesRef.current[`${currentRound}:${idx}`] = 'done';
    integrity.recordAction('complete');

    if (v2) {
      const setsNow = exercisesCompletedRef.current + 1;
      advanceV2('complete', opts);
      if (checkEvery > 0 && setsNow % checkEvery === 0 && !doneRef.current) askCheck();
      return;
    }

    if (nextIdx >= allExercises.length) {
      integrity.completeUnit();
      const newRoundsCompleted = roundsCompletedRef.current + 1;
      setRoundsCompleted(newRoundsCompleted);

      if (currentRound >= mission.rounds) {
        finishMission(newRoundsCompleted);
        return;
      }
      setRound(r => r + 1);
      setExIdx(0);
      integrity.startUnit('rounds');
      startRestWithUpNext(ex.rest, currentRound, true, 0);
    } else {
      const restDur = ex.rest;
      setExIdx(nextIdx);
      startRestWithUpNext(restDur, currentRound, false, nextIdx);
    }
  };

  const moveToNext = () => {
    restWarningRef.current = false;
    const idx = exIdxRef.current;
    const ex = allExercises[idx];
    const exCadence = isCadenceEligible(ex, countCfg);
    setPhase('work');

    if (ex.mode === 'timed') {
      setRemaining(ex.work);
    }

    if (voiceOn) {
      const target = spokenTarget(ex);
      const cadenceIntro = exCadence ? ' On my count.' : '';
      // A move with its own calls (Sally Up) starts on the first call, not
      // on "Ready. Begin." — the calls ARE the start.
      const line = ex.calls?.length ? `${ex.name}.` : `${ex.name}. ${target}.${cadenceIntro} Ready. Begin.`;
      speakAsync(line).then(() => {
        // Fix 3: use refs to check current state, not stale closure
        if (exCadence && phaseRef.current === 'work' && !doneRef.current && !pausedRef.current) {
          startCadence(ex);
        }
      });
    } else if (exCadence) {
      startCadence(ex);
    }
  };

  const skipExercise = () => {
    if (doneRef.current) return;
    stopCadence();
    cancelSpeech();
    const actionResult = integrity.recordAction('skip');
    if (actionResult.suspicious) {
      setRapidWarning(actionResult.message);
      setTimeout(() => setRapidWarning(null), 2500);
    }
    outcomesRef.current[`${roundRef.current}:${exIdxRef.current}`] = 'skip';
    if (v2) {
      if (clocked) skippedRef.current += 1;
      advanceV2('skip');
      return;
    }
    const idx = exIdxRef.current;
    const currentRound = roundRef.current;
    const ex = allExercises[idx];
    const nextIdx = idx + 1;

    if (nextIdx >= allExercises.length) {
      integrity.skipUnit();
      const newRoundsCompleted = roundsCompletedRef.current + 1;
      setRoundsCompleted(newRoundsCompleted);
      if (currentRound >= mission.rounds) {
        finishMission(newRoundsCompleted);
        return;
      }
      setRound(r => r + 1);
      setExIdx(0);
      integrity.startUnit('rounds');
      startRestWithUpNext(ex.rest, currentRound, true, 0);
    } else {
      const restDur = ex.rest;
      setExIdx(nextIdx);
      startRestWithUpNext(restDur, currentRound, false, nextIdx);
    }
  };

  // 3b REWIND — the mirror of SKIP: step BACK to the previous exercise (or the
  // last exercise of the previous round) and run it again, re-announced. The
  // completion counter steps back with it so a rewound-then-completed exercise
  // counts once, never twice.
  // v2: disabled during the intro (there is nothing to go back to), and the
  // move restarts after a 5 s rest, so it gets its short line and the 3-2-1.
  const rewindExercise = () => {
    // The finish bell is ringing: the result is already taken.
    if (doneRef.current) return;
    if (v2 && phaseRef.current === 'intro') return;
    cancelSpeech();
    stopCadence();
    restWarningRef.current = false;
    integrity.recordAction('rewind');

    const idx = exIdxRef.current;
    const currentRound = roundRef.current;

    if (idx > 0) {
      const prev = idx - 1;
      exIdxRef.current = prev;
      setExIdx(prev);
    } else if (currentRound > 1) {
      const last = allExercises.length - 1;
      roundRef.current = currentRound - 1;
      exIdxRef.current = last;
      setRound(currentRound - 1);
      setExIdx(last);
      setRoundsCompleted(c => Math.max(0, c - 1));
    }
    // else: already on the very first exercise — just restart it.

    // Take back what the slot gone back to counted: a completion (and its
    // work), or a skip. A slot that only restarts counted nothing yet.
    const key = `${roundRef.current}:${exIdxRef.current}`;
    const moved = idx > 0 || currentRound > 1;
    const was = outcomesRef.current[key] ?? (moved && !outcomesKnown ? 'done' : null);
    delete outcomesRef.current[key];
    if (maxReps) delete repsRef.current[key];
    if (was === 'done') {
      setExercisesCompleted(c => Math.max(0, c - 1));
      if (byTime) workedRef.current = Math.max(0, workedRef.current - clockWorkOf(allExercises[exIdxRef.current]));
    } else if (was === 'skip' && clocked) {
      skippedRef.current = Math.max(0, skippedRef.current - 1);
    }
    if (v2) {
      moveVersionRef.current++;
      workStartRef.current = null;
      startRestV2(5, { kind: 'rest', nextIdx: exIdxRef.current, nextRound: roundRef.current });
      return;
    }
    moveToNextRef.current?.();
  };

  // Keep action refs fresh (Fix 1)
  useEffect(() => { completeExerciseRef.current = completeExercise; });
  useEffect(() => { moveToNextRef.current = v2 ? moveToNextV2 : moveToNext; });
  useEffect(() => { skipExerciseRef.current = skipExercise; });
  const endDownRef = useRef(null);
  useEffect(() => { endDownRef.current = endDown; });

  // One count on the beat. Never queued: a number that cannot start on time is
  // dropped. The last one is given QM_LAST_NUMBER_WAIT_MS to finish so the set
  // can end right after it.
  const speakCadenceCount = async (i, last) => {
    const said = speakAsync(String(i), { dropIfBusy: true });
    if (i >= last) await Promise.race([said, delay(QM_LAST_NUMBER_WAIT_MS)]);
  };

  const startCadence = (exercise) => {
    const version = ++cadenceVersionRef.current;
    setCadenceActive(true);
    setCadenceRep(0);
    const targetReps = exercise.reps;

    const stale = () => cadenceVersionRef.current !== version;
    const isPaused = () => pausedRef.current;

    const runCadenceLoop = async () => {
      // The beat is on an absolute clock (see createBeatClock): the voice never
      // moves it. A number is said on the beat when the coach is free and
      // dropped when it cannot start on time, so a long count at a fast
      // cadence no longer stretches every rep. A paused beat is held at the
      // clock, so a rep can never fire mid-pause.
      const clock = createBeatClock();
      for (let i = 1; i <= targetReps; i++) {
        if (stale()) return;
        if (!await waitBeat(clock, Math.max(250, cadenceMsRef.current), { isPaused, isStale: stale })) return;

        setCadenceRep(i);
        if (voiceOn) await speakCadenceCount(i, targetReps);

        if (cadenceVersionRef.current !== version) return;
      }

      if (cadenceVersionRef.current !== version) return;
      setCadenceActive(false);
      setCadenceRep(0);
      // Fix 1: use ref to get fresh completeExercise
      completeExerciseRef.current?.();
    };

    runCadenceLoop();
  };

  const resumeCadence = () => {
    const version = ++cadenceVersionRef.current;
    setCadenceActive(true);
    const startFrom = cadenceRep;
    const ex = allExercises[exIdxRef.current];
    const targetReps = ex.reps;

    const stale = () => cadenceVersionRef.current !== version;
    const isPaused = () => pausedRef.current;

    const runCadenceLoop = async () => {
      const clock = createBeatClock();
      for (let i = startFrom + 1; i <= targetReps; i++) {
        if (stale()) return;
        if (!await waitBeat(clock, Math.max(250, cadenceMsRef.current), { isPaused, isStale: stale })) return;

        setCadenceRep(i);
        if (voiceOn) await speakCadenceCount(i, targetReps);

        if (cadenceVersionRef.current !== version) return;
      }

      if (cadenceVersionRef.current !== version) return;
      setCadenceActive(false);
      setCadenceRep(0);
      // Fix 1: use ref to get fresh completeExercise
      completeExerciseRef.current?.();
    };

    runCadenceLoop();
  };

  // v2: one count for every counted slot (startCadence + resumeCadence in
  // one). It runs on an absolute clock: each beat is due a fixed time after
  // the one before, measured from the start, so a long line ("8. Two more. Up
  // next: 10 cleans.") never pushes the later numbers back. The screen moves
  // on time; a number that would talk over the coach is dropped. The last
  // number always waits its turn, then the slot completes. beat.ms already
  // holds setupMs (beat 1) and switchMs (the beat after "Switch."); a legacy
  // beat has ms null and follows the slider.
  const runCount = (beats, startFrom = 0) => {
    const version = ++cadenceVersionRef.current;
    const stale = () => cadenceVersionRef.current !== version;
    const isPaused = () => pausedRef.current;
    setCadenceActive(true);
    if (startFrom === 0) { setCadenceRep(0); setCadenceStep(null); }

    const generated = isGeneratedMission(mission);
    const runCountLoop = async () => {
      const clock = createBeatClock();
      for (let i = startFrom; i < beats.length; i += 1) {
        if (stale()) return;
        const beat = beats[i];
        // After a pause the clock restarts a full interval from RESUME; the old
        // fixed due time made the beats after a long pause fire back to back.
        if (!await waitBeat(clock, beat.ms ?? cadenceMsRef.current, { isPaused, isStale: stale })) return;

        setCadenceRep(beat.n);
        setCadenceStep(beat.step ?? null);
        if (!voiceOn) continue;
        if (i < beats.length - 1) {
          // The last two numbers outrank a long "Two more. Up next: ..." line
          // still playing: they used to be dropped behind it and the set ended
          // on silence. Earlier numbers keep the drop-if-busy rule.
          speakAsync(beat.say, i >= beats.length - 2 ? { priority: 2 } : { dropIfBusy: true });
        } else if (generated && /^\d+\.?$/.test(String(beat.say).trim())) {
          // Today's generated mission: the last number is said on the beat when
          // the voice is free (not queued behind a long "Up next" line) and the
          // set ends within QM_LAST_NUMBER_WAIT_MS of it, however slow the
          // voice, so the count never stretches the run.
          await Promise.race([speakAsync(beat.say, { priority: 2 }), delay(QM_LAST_NUMBER_WAIT_MS)]);
          if (stale()) return;
        } else {
          await speakAsync(beat.say);
          if (stale()) return;
        }
      }

      if (stale()) return;
      setCadenceActive(false);
      setCadenceRep(0);
      setCadenceStep(null);
      completeExerciseRef.current?.();
    };

    runCountLoop();
  };

  // v2: the pace count on a timed catalog move. Number i lands at
  // (i - 0.5) x ms into the work, so every number falls inside it and the last
  // one spoken is the score SOLO would prefill. It never ends the slot; the
  // clock does. fromMs: work already done (a resume).
  const runPace = ({ ms, n }, fromMs = 0) => {
    const version = ++cadenceVersionRef.current;
    const stale = () => cadenceVersionRef.current !== version;
    const isPaused = () => pausedRef.current;
    const t0 = Date.now() - fromMs;

    const runPaceLoop = async () => {
      for (let i = 1; i <= n; i += 1) {
        const at = (i - 0.5) * ms;
        if (at < fromMs) continue;
        if (!await waitUnpaused(Math.max(0, t0 + at - Date.now()), { isPaused, isStale: stale })) return;
        if (!await awaitResume({ isPaused, isStale: stale })) return;
        speakAsync(String(i), { dropIfBusy: true });
      }
    };

    runPaceLoop();
  };

  const runIntro = useCallback(async () => {
    const version = ++versionRef.current;
    const aborted = () => version !== versionRef.current;

    unlockAudio();
    setVoiceGender(profile?.voiceCoach || 'FEMALE');
    if (voiceOn) await primeSpeech();
    if (aborted()) return;

    if (isWeighted && voiceOn) {
      await speakAsync(QM_WEIGHT_BRIEF);
      if (aborted()) return;
      await delay(QM_WEIGHT_BRIEF_HOLD_MS);
      if (aborted()) return;
    }

    if (voiceOn) {
      await speakAsync(getCoachCopy('sessionStart'));
      if (aborted()) return;
      await delay(QM_INTRO_HOLD_MS);
      if (aborted()) return;
    }

    playBell(1);
    await delay(QM_INTRO_BELL_MS);
    if (aborted()) return;

    if (!integrityStartedRef.current) {
      integrityStartedRef.current = true;
      integrity.startUnit('rounds');
    }

    setPhase('work');
    const firstEx = allExercises[0];
    const firstCadence = isCadenceEligible(firstEx, countCfg);

    if (firstEx.mode === 'timed') {
      setRemaining(firstEx.work);
    }

    if (voiceOn) {
      const target = spokenTarget(firstEx);
      const cadenceIntro = firstCadence ? ' On my count.' : '';
      const line = firstEx.calls?.length ? `${firstEx.name}.` : `Round 1. ${firstEx.name}. ${target}.${cadenceIntro} Ready. Begin.`;
      await speakAsync(line);
      if (aborted()) return;
    }

    if (firstCadence) {
      startCadence(firstEx);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceOn, isWeighted]);

  // v2 intro: the brief (what was swapped in, the start line, the mission's
  // own line), the bell, then GET READY for slot 1. PAUSE holds it between
  // lines; SKIP (or a version change) ends it, and it never opens a second
  // unit or a second rest.
  const runIntroV2 = async () => {
    const version = ++versionRef.current;
    const aborted = () => version !== versionRef.current;
    const isPaused = () => pausedRef.current;
    // Wait `ms` of unpaused time, then hold while paused. false = aborted.
    const hold = async (ms = 0) => {
      if (ms > 0 && !await waitUnpaused(ms, { isPaused, isStale: aborted })) return false;
      return awaitResume({ isPaused, isStale: aborted });
    };
    const say = async (line) => {
      if (!line) return !aborted();
      await speakAsync(line);
      return !aborted() && hold();
    };
    introRunRef.current = version;
    try {
      unlockAudio();
      setVoiceGender(profile?.voiceCoach || 'FEMALE');
      if (voiceOn) await primeSpeech();
      if (aborted() || !await hold()) return;

      if (isWeighted && voiceOn) {
        if (!await say(QM_WEIGHT_BRIEF)) return;
        if (!await hold(QM_WEIGHT_BRIEF_HOLD_MS)) return;
      }

      if (voiceOn) {
        if (mission.v2 && !await say(swappedInLine(mission))) return;
        if (!await say(getCoachCopy('sessionStart'))) return;
        if (!await say(mission.introSay)) return;
        // MAX REPS: the safety line is said once here and shown in every rest (it is not on the set screen).
        if (maxReps && mission.safety && !await say(mission.safety)) return;
        if (!await hold(QM_INTRO_HOLD_MS)) return;
      }

      playBell(1);
      if (!await hold(QM_INTRO_BELL_MS)) return;
      beginRunV2();
    } finally {
      if (introRunRef.current === version) introRunRef.current = 0;
    }
  };

  // SKIP in the v2 intro: stop the brief and go straight to GET READY (no bell).
  const skipIntroV2 = () => {
    versionRef.current++;
    cancelSpeech();
    unlockAudio();
    setVoiceGender(profile?.voiceCoach || 'FEMALE');
    beginRunV2();
  };

  useEffect(() => {
    // v2: a rest restored from the stash rebuilds its script (nothing is
    // re-spoken; RESUME decides what the athlete still needs to hear).
    if (v2 && initialResumeData?.phase === 'rest') {
      const nextIdx = initialResumeData.exIdx ?? 0;
      const nextRound = initialResumeData.round ?? 1;
      const roundEnd = nextIdx === 0 && nextRound > 1;
      planRest(restTotal, { kind: restKind, roundEnd, completedRound: roundEnd ? nextRound - 1 : nextRound, nextIdx, nextRound });
    }
    if (!initialPaused) (v2 ? runIntroV2 : runIntro)();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => { versionRef.current++; cadenceVersionRef.current++; moveVersionRef.current++; cancelSpeech(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Timer for timed exercises and rest
  useEffect(() => {
    if (paused || done || phase === 'intro') return;
    if (phase === 'work' && currentEx.mode === 'reps') return;

    const id = setInterval(() => {
      setRemaining(r => {
        if (r <= 1) return 0;
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [paused, done, phase, currentEx?.mode, tickEpoch]);

  // Fix 9: Phase transition using refs to avoid stale closures
  useEffect(() => {
    if (remaining > 0 || phaseRef.current === 'intro' || doneRef.current) return;
    const currentPhase = phaseRef.current;
    const idx = exIdxRef.current;
    const ex = allExercises[idx];

    if (currentPhase === 'work' && ex && ex.mode === 'timed') {
      completeExerciseRef.current?.();
    } else if (currentPhase === 'rest') {
      moveToNextRef.current?.();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // Scripted calls on a timed move (Sally Up's DOWN / UP): spoken on the
  // second they are due, and the latest one shown under the clock.
  const [liveCall, setLiveCall] = useState(null);
  useEffect(() => {
    const ex = allExercises[exIdxRef.current];
    if (phase !== 'work' || paused || done || !ex?.calls?.length || ex.mode !== 'timed') { if (phase !== 'work') setLiveCall(null); return; }
    const elapsed = ex.work - remaining;
    const due = ex.calls.find(c => c.t === elapsed);
    if (due) {
      setLiveCall(due.say.replace(/\.\s*Done\.?$/, '').toUpperCase());
      if (voiceOn) speakAsync(due.say, { preempt: true, priority: 3 });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, phase, paused, done]);

  // Beeps at 3, 2, 1
  useEffect(() => {
    if (phase === 'intro' || done || paused) return;
    if (remaining >= 1 && remaining <= 3) {
      playBeep();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // 10-second rest warning (v2: gone, the lead or short line names the move)
  useEffect(() => {
    if (v2 || phase !== 'rest' || done || paused) return;
    if (remaining === 10 && !restWarningRef.current) {
      restWarningRef.current = true;
      if (voiceOn) speakAsync('10 seconds. Get ready.');
    }
  }, [remaining, phase, done, paused, voiceOn, v2]);

  // v2: the rest script and the near-end call, each on the second it is due.
  // The lead and the numbers take the mic (a lead always ends before the "3");
  // near the end of a timed move the coach calls what is next, and the pace
  // count drops the numbers it would talk over.
  useEffect(() => {
    if (!v2 || !voiceOn || paused || done) return;
    if (phase === 'rest') {
      const sc = restScriptRef.current;
      if (!sc) return;
      if (sc.leadAt != null && remaining === sc.leadAt && sc.lead) {
        speakAsync(sc.lead, { preempt: true, priority: 2 });
        announcedByRef.current = 'lead';
      } else if (sc.countdown && remaining >= 1 && remaining <= 3) {
        speakAsync(String(remaining), { preempt: true, priority: 2 });
      }
    } else if (phase === 'work') {
      const ex = allExercises[exIdxRef.current];
      if (ex?.mode !== 'timed' || !(remaining > 0)) return;
      const next = nextSlotOf(exIdxRef.current, roundRef.current);
      if (remaining === nearEndUpNextAt(ex, next)) {
        speakAsync(`Up next: ${spokenMove(next)}.`, { preempt: true, priority: 2 });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // v2 minute windows: a set still going 5 s before the minute is up ends on
  // its own ("Time."), so its 5 s rest still starts the next minute on time.
  useEffect(() => {
    if (!v2 || phase !== 'work' || paused || done) return undefined;
    const ex = allExercises[exIdx];
    if (!ex?.window || ex.mode !== 'reps') return undefined;
    const id = setInterval(() => {
      const worked = workElapsedSec();
      if (worked == null || phaseRef.current !== 'work' || worked < ex.window - 5) return;
      clearInterval(id);
      stopCadence();
      if (voiceOn) speakAsync('Time.', { preempt: true, priority: 2 });
      completeExerciseRef.current?.({ afterTime: true });
    }, 250);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v2, phase, paused, done, exIdx, round]);

  const handleCompleteRep = () => {
    if (phaseRef.current !== 'work' || currentEx.mode !== 'reps') return;
    // A MAX REPS set: DONE opens HOW MANY REPS? (SAVE ends the set).
    if (maxReps && currentEx.max) { askReps(); return; }
    // v2 minute windows keep DONE through the count: finishing early buys rest.
    if (!cadenceActive || (v2 && currentEx.window != null)) {
      completeExerciseRef.current?.();
    }
  };

  // v2 SKIP in a rest jumps to its last seconds rather than cutting it: room
  // for "Next: …" and the 3-2-1. Already that close, it does nothing, so the
  // countdown that is running keeps its voice.
  const skipRestV2 = () => {
    const next = allExercises[exIdxRef.current];
    const target = skipRestTarget(next);
    if (!(remaining > target)) return;
    const short = shortRestLine(next);
    restScriptRef.current = { ...(restScriptRef.current || {}), plan: 'short', opener: null, leadAt: null, lead: null, short, countdown: true };
    setRemaining(target);
    setTickEpoch(e => e + 1);
    announcedByRef.current = null;
    if (voiceOn && !pausedRef.current) {
      speakAsync(short, { preempt: true, priority: 2 });
      announcedByRef.current = 'short';
    }
  };

  const handleSkip = () => {
    if (doneRef.current) return;
    // v2: the intro and rest branches come first, so a SKIP in a rest no
    // longer cancels the countdown that is speaking.
    if (v2 && phaseRef.current === 'intro') { skipIntroV2(); return; }
    if (v2 && phaseRef.current === 'rest') { skipRestV2(); return; }
    cancelSpeech();
    stopCadence();
    if (phaseRef.current === 'rest') {
      moveToNextRef.current?.();
    } else {
      skipExerciseRef.current?.();
    }
  };

  const handlePause = () => {
    cancelSpeech();
    stopCadence();
    setPaused(true);
    integrity.pause();
    if (clocked) runClockStop();
    if (v2) {
      pausedRef.current = true;
      // The minute window counts only unpaused work.
      if (phaseRef.current === 'work' && pauseStartRef.current == null) pauseStartRef.current = Date.now();
    }
  };

  // v2 RESUME in a rest: the athlete hears the next move unless under ~5 s
  // are left. A lead still ahead is left to the script.
  const resumeRestVoice = () => {
    const sc = restScriptRef.current;
    if (!voiceOn || !sc) return;
    if (sc.leadAt != null && remaining > sc.leadAt) return;
    const short = shortRestLine(allExercises[exIdxRef.current]);
    if (remaining >= 3 + speechSeconds(short)) {
      speakAsync(short, { preempt: true, priority: 2 });
      announcedByRef.current = 'short';
    } else {
      // Voice resumed cold: the work start names the move instead.
      announcedByRef.current = null;
    }
  };

  // v2 RESUME of an intro that is not running (restored from the stash, or a
  // start stashed before its first report): the SKIP path, after the audio
  // unlock the intro would have done on this tap.
  const resumeColdIntro = () => {
    const version = ++versionRef.current;
    cancelSpeech();
    unlockAudio();
    setVoiceGender(profile?.voiceCoach || 'FEMALE');
    const go = async () => {
      if (voiceOn) await primeSpeech();
      if (version !== versionRef.current) return;
      beginRunV2();
    };
    go();
  };

  const handleResume = () => {
    setPaused(false);
    integrity.resume();
    if (clocked && runStartedRef.current) runClockStart();
    if (v2) {
      pausedRef.current = false;
      if (pauseStartRef.current != null) {
        if (phaseRef.current === 'work') workPausedMsRef.current += Date.now() - pauseStartRef.current;
        pauseStartRef.current = null;
      }
      const ex = allExercises[exIdxRef.current];
      if (phaseRef.current === 'intro') {
        // A running brief picks up where it held.
        if (!introRunRef.current || introRunRef.current !== versionRef.current) resumeColdIntro();
      } else if (phaseRef.current === 'rest') {
        resumeRestVoice();
      } else if (phaseRef.current === 'work' && ex) {
        // A MAX REPS set brought back from the stash starts over: nobody knows
        // how long it ran, so its seconds count from this tap.
        if (maxReps && workStartRef.current == null) { workStartRef.current = Date.now(); workPausedMsRef.current = 0; }
        // Counted reps restart from the last number shown, even 0 (paused
        // before rep 1 used to leave only a manual DONE); a pace count from
        // the next number still ahead.
        startWorkCount(ex, { fromRep: cadenceRep, fromMs: ex.mode === 'timed' ? Math.max(0, (ex.work - remaining) * 1000) : 0 });
      }
      return;
    }
    const idx = exIdxRef.current;
    const ex = allExercises[idx];
    if (phaseRef.current === 'work' && isCadenceEligible(ex, countCfg) && ex.mode === 'reps' && cadenceRep > 0 && cadenceRep < ex.reps) {
      resumeCadence();
    }
  };

  const handlePauseToggle = () => {
    if (doneRef.current) return;
    if (paused) {
      handleResume();
    } else {
      handlePause();
    }
  };

  // Auto-pause when the app is backgrounded (honest pause, not a cheat flag).
  useAutoPauseOnHidden(!paused && !done, handlePauseToggle, integrity);

  // The end after the 1.8 s finish bell (finishMission, endDown). Leaving the
  // screen inside the bell ends the run there and then, once, rather than
  // from a timer that outlives the screen.
  const endTimerRef = useRef(null);
  const endAfterBell = (fn) => {
    const run = () => { endTimerRef.current = null; fn(); };
    endTimerRef.current = { id: setTimeout(run, QM_FINISH_BELL_MS), run };
  };
  useEffect(() => () => {
    const t = endTimerRef.current;
    if (t) { clearTimeout(t.id); t.run(); }
  }, []);

  const finishMission = (finalRounds) => {
    // untilDown: running out of rounds (the backstop) ends it like the cap.
    if (untilDown) { endDown('cap'); return; }
    // MAX REPS: the last SAVE finishes the run with its score.
    if (maxReps) { endMax('finish', finalRounds); return; }
    // Set at once, not after the next render: a second tap inside the 1.8 s
    // bell used to bank the whole session twice.
    if (doneRef.current) return;
    doneRef.current = true;
    stopCadence();
    setDone(true);
    // An End Mission? left open over the last slot closes: the run finished.
    setConfirmEnd(false);
    setDownAsk(false);
    playBell(3);
    if (voiceOn) {
      setTimeout(() => speakAsync(getCoachCopy('sessionComplete')), 400);
    }
    const integrityResult = integrity.finalize();
    endAfterBell(() => {
      stopVoiceSession({ graceful: true }); // the closing line runs on into the result (voice audit FIT-04)
      onEnd({
        runId,
        completed: true,
        roundsCompleted: finalRounds,
        totalRounds: mission.rounds,
        // Read after the 1.8 s bell: the last completion has rendered and the
        // ref already counts it (a skipped last move was never counted).
        // The old "+ 1" paid every finished run one exercise (15 XP) extra.
        exercisesCompleted: exercisesCompletedRef.current,
        totalExercises: allExercises.length * mission.rounds,
        mission,
        integrityResult,
        ...(byTime ? { workedSec: Math.floor(workedRef.current) } : {}),
      });
    });
  };

  // untilDown: I PUT IT DOWN ('down') or the cap ('cap'). A FINISHED run:
  // completed, every set it ran counted, so the XP is 15 a set plus the
  // finish bonus and the verdict is a pass. Nothing finished yet is a plain
  // END. The score (sets + reps into the next, and the time) travels with
  // the result. The sets are read after the 1.8 s bell, like finishMission,
  // so a block that completed on this same tick is in them.
  const endDown = (why) => {
    if (doneRef.current) return;
    // No set yet: an END with no score, flagged so the screen says to finish
    // one set rather than to tap the button just tapped.
    if (exercisesCompletedRef.current <= 0) { handleEndConfirm({ untilDown: why }); return; }
    doneRef.current = true;
    const reps = phaseRef.current === 'work' ? cadenceRepRef.current : 0;
    runClockStop();
    stopCadence();
    cancelSpeech();
    versionRef.current++;
    moveVersionRef.current++;
    setDone(true);
    setConfirmEnd(false);
    setDownAsk(false);
    playBell(3);
    const n = exercisesCompletedRef.current;
    if (voiceOn) speakAsync(why === 'cap' ? dc.capSay : `${dc.doneSay} ${downCount(mission, n)}.`);
    integrity.getSession()?.endRunHere(exIdxRef.current > 0);
    const integrityResult = integrity.finalize();
    const elapsedSec = Math.floor(runMsNow() / 1000);
    endAfterBell(() => {
      stopVoiceSession({ graceful: true }); // the closing line runs on into the result (voice audit FIT-04)
      const sets = exercisesCompletedRef.current;
      const skipped = skippedRef.current;
      onEnd({
        runId,
        completed: true,
        roundsCompleted: roundsCompletedRef.current,
        totalRounds: mission.rounds,
        exercisesCompleted: sets,
        // A skipped block counts against the finish (settleGuidedXp drops the bonus).
        totalExercises: sets + skipped,
        mission,
        integrityResult,
        untilDown: why,
        elapsedSec,
        skipped,
        score: downScore(mission, { sets, reps, end: why, timeSec: elapsedSec, skipped }),
      });
    });
  };

  // ── MAX REPS ───────────────────────────────────────────────────────────────
  // The saved sets in set order, [{ reps, sec } | null]: a position nobody
  // saved (a skipped set) is null.
  const maxEntries = () => {
    const per = allExercises.length;
    const out = [];
    for (let r = 1; r <= (mission.rounds || 1); r += 1) {
      for (let i = 0; i < per; i += 1) out.push(repsRef.current[`${r}:${i}`] || null);
    }
    while (out.length && out[out.length - 1] == null) out.pop();
    return out;
  };
  const maxScoreNow = (elapsedSec, { capped = false } = {}) => maxRepsScore(mission, maxEntries(), { timeSec: elapsedSec, capped, skipped: skippedRef.current });
  const savedSets = () => maxEntries().filter(Boolean).length;
  // The end of a MAX REPS run: the last SAVE ('finish'), the cap ('cap'). Like
  // an until-down end it is read after the 1.8 s bell, the score travels with
  // the result, and the cap keeps the sets saved (no bonus: App settles it).
  const endMax = (why, finalRounds) => {
    if (doneRef.current) return;
    doneRef.current = true;
    runClockStop();
    stopCadence();
    cancelSpeech();
    versionRef.current++;
    moveVersionRef.current++;
    setDone(true);
    setConfirmEnd(false);
    repsAskRef.current = null;
    setRepsAsk(null);
    playBell(3);
    const elapsedSec = Math.floor(runMsNow() / 1000);
    const capped = why === 'cap';
    const score = maxScoreNow(elapsedSec, { capped });
    if (voiceOn) setTimeout(() => speakAsync(capped ? 'Time.' : maxFinishLine(score.total)), 400);
    if (capped) integrity.getSession()?.endRunHere(exIdxRef.current > 0);
    const integrityResult = integrity.finalize();
    endAfterBell(() => {
      stopVoiceSession({ graceful: true }); // the closing line runs on into the result (voice audit FIT-04)
      onEnd({
        runId,
        completed: !capped,
        capped,
        roundsCompleted: finalRounds ?? roundsCompletedRef.current,
        totalRounds: mission.rounds,
        exercisesCompleted: exercisesCompletedRef.current,
        totalExercises: allExercises.length * mission.rounds,
        mission,
        integrityResult,
        elapsedSec,
        skipped: skippedRef.current,
        ...(score.sets > 0 ? { score } : {}),
      });
    });
  };
  const endMaxRef = useRef(null);
  useEffect(() => { endMaxRef.current = endMax; });

  // DONE: the set ends here. The run holds (the count, the run clock and the
  // set's own clock stop) and HOW MANY REPS? opens; NOT YET picks the set up
  // again only if it was running. The set's seconds are frozen at the tap.
  const askReps = () => {
    if (doneRef.current || phaseRef.current !== 'work') return;
    const ex = allExercises[exIdxRef.current];
    if (!ex?.max) return;
    const sec = Math.max(0, Math.round(workElapsedSec() ?? 0));
    if (repsAskRef.current) return;
    repsWasPausedRef.current = pausedRef.current;
    if (!pausedRef.current) handlePause();
    repsAskRef.current = { sec, round: roundRef.current, idx: exIdxRef.current };
    setRepsAsk(repsAskRef.current);
  };
  const cancelReps = () => {
    if (!repsAskRef.current) return;
    repsAskRef.current = null;
    setRepsAsk(null);
    if (!repsWasPausedRef.current) handleResume();
  };
  // SAVE: the reps go in, the run un-holds, and the set is done: the rest
  // starts (or the run ends on the last set).
  const saveReps = (reps) => {
    const ask = repsAskRef.current;
    repsAskRef.current = null;
    setRepsAsk(null);
    if (!ask || doneRef.current) return;
    repsRef.current[`${ask.round}:${ask.idx}`] = { reps, sec: ask.sec };
    if (!repsWasPausedRef.current && pausedRef.current) handleResume();
    completeExerciseRef.current?.();
  };

  // I PUT IT DOWN holds the run (the count and the run clock stop) and asks.
  // NOT YET picks it up again only if it was running. The check-in ('check',
  // every checkEvery sets) holds it the same way: KEEP GOING calls the block
  // again and counts on; the end button saves the run.
  const [downAsk, setDownAsk] = useState(false); // false | 'down' | 'check'
  const downWasPausedRef = useRef(false);
  const askDown = () => {
    if (doneRef.current) return;
    downWasPausedRef.current = pausedRef.current;
    if (!pausedRef.current) handlePause();
    setDownAsk('down');
  };
  const askCheck = () => {
    if (doneRef.current) return;
    downWasPausedRef.current = false;
    if (!pausedRef.current) handlePause();
    setDownAsk('check');
    if (voiceOn) speakAsync('Still going?');
  };
  const cancelDown = () => {
    const wasCheck = downAsk === 'check';
    setDownAsk(false);
    if (downWasPausedRef.current) return;
    // The hold cut the block's call short: say it again before the count.
    if (wasCheck && voiceOn && phaseRef.current === 'work') speakAsync(roundsDown ? roundLine(roundRef.current) : switchLine(allExercises[exIdxRef.current]));
    handleResume();
  };
  const confirmDown = () => { setDownAsk(false); endDown('down'); };

  // untilDown and MAX REPS: the run clock on screen, and the cap.
  useEffect(() => {
    if (!clocked || done) return undefined;
    const id = setInterval(() => {
      const ms = runMsNow();
      setRunSec(Math.floor(ms / 1000));
      if (maxReps) {
        // The set's own clock: DONE wakes after MIN_SET_SEC. endMax says 'Time.' itself.
        setSetReady(phaseRef.current === 'work' && (workElapsedSec() ?? 0) >= MIN_SET_SEC);
        // A capped hinge or swing set: "Stop. Set it down." once, at the cap's pace for the level.
        const live = allExercises[exIdxRef.current];
        const callAt = live?.max ? maxCapCallSec(live, mission.level) : null;
        if (voiceOn && callAt != null && !capCallRef.current && phaseRef.current === 'work' && !pausedRef.current && (workElapsedSec() ?? 0) >= callAt) {
          capCallRef.current = true;
          speakAsync(MAX_CAP_CALL, { preempt: true, priority: 2 });
        }
        if (maxCapReached(mission, ms / 1000) && !doneRef.current) endMaxRef.current?.('cap');
        return;
      }
      // endDown says 'Time. Park the bell.' itself.
      if (downCapReached(mission, ms / 1000) && !doneRef.current) endDownRef.current?.('cap');
    }, 500);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clocked, done]);

  // extra: fields for the result (endDown's no-set end flags untilDown).
  const handleEndConfirm = (extra) => {
    // Once only, and never after a finish: its bell already took the result.
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    setConfirmEnd(false);
    stopCadence();
    cancelSpeech();
    stopVoiceSession();
    versionRef.current++;
    moveVersionRef.current++;
    const integrityResult = integrity.finalize();
    // Beta ND-05 — ONE authoritative counter. The summary screen reports
    // exercises, the integrity layer counts rounds, and rewinds decrement the
    // exercise tally — so an early exit could show "1/2 ROUNDS" beside
    // "0 EXERCISES" on the same screen. Rounds are now DERIVED from the
    // exercise counter, so the two can never disagree again.
    const exDone = exercisesCompletedRef.current;
    if (clocked) runClockStop();
    // The work of a timed slot cut short counts for the time it ran.
    const exNow = allExercises[exIdxRef.current];
    // Never a slot already counted done (its clock ran out and completed it).
    const counted = outcomesRef.current[`${roundRef.current}:${exIdxRef.current}`] === 'done';
    const partWork = phaseRef.current === 'work' && exNow?.mode === 'timed' && !counted ? Math.max(0, (exNow.work || 0) - (remaining || 0)) : 0;
    onEnd({
      runId,
      completed: false,
      roundsCompleted: Math.min(mission.rounds, Math.floor(exDone / Math.max(1, allExercises.length))),
      totalRounds: mission.rounds,
      exercisesCompleted: exDone,
      // untilDown has no set length: never the hidden backstop (blocks × 30).
      totalExercises: untilDown ? exDone + skippedRef.current : allExercises.length * mission.rounds,
      mission,
      integrityResult,
      ...(byTime ? { workedSec: Math.floor(workedRef.current + partWork) } : {}),
      // untilDown: END is a quit with no score (settleGuidedXp pays 0); the
      // run clock goes with it for the complete screen.
      ...(clocked ? { elapsedSec: Math.floor(runMsNow() / 1000) } : {}),
      // MAX REPS: STOP / END keeps the sets saved so far (a partial, no bonus).
      ...(maxReps ? { skipped: skippedRef.current, ...(savedSets() > 0 ? { score: maxScoreNow(Math.floor(runMsNow() / 1000)) } : {}) } : {}),
      ...(extra && typeof extra === 'object' && !extra.nativeEvent ? extra : {}),
    });
  };

  // The ring (shared RunRing, drawn in its own SVG space) is RENDERED
  // responsively so it never eats the screen on a phone.
  // The ring's box (shared/playerFit): its usual size, and the one piece of the
  // column that gives way when a phone runs out of room; the ring is the largest
  // square in it. The height tiers above set the box's height.
  const ringBox = { height: 'min(54vw, 208px)', marginBottom: 14, '--pf-min': '96px' };
  const maxTime = phase === 'rest' ? (v2 ? (restTotal || 1) : (currentEx?.rest || 60)) : (currentEx?.work || 30);
  const pct = maxTime > 0 ? remaining / maxTime : 0;
  const ringColor = phase === 'rest' ? '#4f8cff' : GOLD;

  const upNextExercise = phase === 'rest' ? allExercises[exIdx] : null;
  // The card's move has a looping demo: it sits on the card's left and the text moves into a column beside it. A move with no
  // loop (most of them today) and a block of several moves (a list slot) keep the card exactly as it was.
  const cardMove = phase === 'rest' && upNextExercise ? upNextExercise : currentEx;
  const cardLoop = phase !== 'intro' && !!cardMove && !Array.isArray(cardMove.list) && hasLoop({ id: cardMove.moveId, name: cardMove.name });
  const CardCol = cardLoop ? 'div' : Fragment;
  const cardRest = phase === 'rest' && !!upNextExercise;
  const showDoneButton = phase === 'work' && currentEx.mode === 'reps' && !cadenceActive && !currentCadenceEligible;
  const showManualDone = phase === 'work' && currentEx.mode === 'reps' && !cadenceActive && currentCadenceEligible && cadenceRep === 0 && !paused;
  // v2: a manual move always shows DONE; a minute window keeps it through the
  // count (done early = more rest); elsewhere it hides once counting starts.
  const showDoneV2 = phase === 'work' && currentEx.mode === 'reps' && (!currentCounted
    || (currentEx.window != null ? !paused : (!cadenceActive && cadenceRep === 0 && !paused)));
  // A MAX REPS set has its own big gold DONE (below), never the small square one.
  const maxSet = maxReps && phase === 'work' && !!currentEx.max;
  const showDone = !done && !maxSet && (v2 ? showDoneV2 : (showDoneButton || showManualDone));
  // The ring on a MAX set says MAX over REPS (CLEAN REPS under a load, STOP 2 SHORT when
  // the station leaves reps in the tank).
  const maxRingLabel = currentEx.leave > 0 ? `STOP ${currentEx.leave} SHORT` : isLoadedMove(currentEx.moveId) ? 'CLEAN REPS' : 'REPS';

  // v2 on-screen extras. A catalog slot prints its card dose ('10 (5/side)',
  // '3:00', '2 + 1 + 3'); anything else today's dose plus its unit.
  const doseOf = (ex) => (isCatalogSlot(ex) ? slotDose(ex) : legacyDose(ex));
  const upNextInWork = v2 && phase === 'work' ? getNextExerciseInfo(allExercises, exIdx, round, mission.rounds)?.exercise || null : null;
  const v2Mission = v2 && !!mission.v2;
  const minuteLabel = v2Mission && mission.format === 'emom'
    ? `MINUTE ${(round - 1) * allExercises.length + exIdx + 1}/${(mission.rounds || 1) * allExercises.length}`
    : null;
  // The finish bell: the run is over, so nothing on the bar works (or looks like it does).
  const offStyle = done ? { opacity: 0.45, cursor: 'default' } : null;
  const rewindOff = done || (v2 && phase === 'intro');
  // An open loop how-to covers the ring: this strip keeps the same clock in view (shared/loopHowToHost.js).
  const timedNow = (phase === 'work' && currentEx?.mode === 'timed') || phase === 'rest';
  const howToHost = {
    strip: {
      label: paused ? 'PAUSED' : phase === 'rest' ? (v2 && restKind === 'lead' ? 'GET READY' : 'REST') : phase === 'work' ? 'WORK' : '',
      value: timedNow ? formatTime(remaining)
        : phase === 'work' && cadenceActive && currentEx?.reps > 0 ? `${cadenceRep}/${currentEx.reps}`
        : clocked ? mmss(runSec) : '',
      right: untilDown ? `${dc.ONE} ${exercisesCompleted + 1}` : (minuteLabel || `ROUND ${round}/${mission.rounds}`),
    },
  };

  return (
    <LoopHowToHost.Provider value={howToHost}>
    <PhoneFrame useBrandBg>
      <CornerHUD color="rgba(253,224,71,0.3)" size={20} inset={10}/>
      {/* Universal layout: How-to (O) sits top-right in the header row below;
          Volume sits directly under it so the two never overlap. */}
      <VoiceMixer top={58} right={14} dataGuide="qma-volume"/>
      <FloatOnLeave {...mini}/>

      {/* The guided sizes first, so MAX REPS' own compact rules win where both apply. */}
      <style dangerouslySetInnerHTML={{ __html: GUIDED_CSS }}/>
      {maxReps && <style dangerouslySetInnerHTML={{ __html: MAX_COMPACT_CSS }}/>}
      <QmStyle/>
      <style dangerouslySetInnerHTML={{ __html: PLAYER_FIT_CSS }}/>
      {/* One screen (owner, 2026-12-09): the column is the screen's height and
          stops above the BETA row over the tab bar (the locked router adds no
          padding of its own); the ring gives way first on a short phone. */}
      <div style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column',
        alignItems: 'center', height: '100dvh',
        padding: `16px 16px ${PLAYER_LANE}`,
        overflowX: 'hidden',
      }}>
        {/* The Training Mode T, large and glowing, behind everything (AT YOUR PACE's). */}
        <RunWatermark/>

        {/* Top bar */}
        <div className={maxReps ? 'qma-topbar qma-mx-top' : 'qma-topbar'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 12 }}>
          <button aria-label="End mission" data-guide="qma-back" onClick={() => { if (!doneRef.current) setConfirmEnd(true); }} aria-disabled={done ? 'true' : undefined} style={{ background: 'none', border: 'none', color: C.text, padding: 4, ...offStyle }}>
            <ChevronLeft size={24}/>
          </button>
          <div data-guide="qma-title" style={{
            fontFamily: HEAD, fontWeight: 700, fontSize: 17,
            color: GOLD, letterSpacing: '0.16em',
            textShadow: '0 0 12px rgba(253,224,71,0.4)',
          }}>QUICK MISSION</div>
          <HelpButton onClick={() => setHelpOpen(true)} size={18}/>
        </div>

        {/* Mission title */}
        {/* Named programs carry long titles ("7-DAY SHADOWBOX MINI · JAB +
            FOOTWORK"); keep them on one line, clear of the floating
            mini-player and voice buttons in the top-right corner. */}
        <div style={{
          fontFamily: HEAD, fontWeight: 700, fontSize: 15,
          color: '#fff', letterSpacing: '0.1em', marginBottom: 4,
          maxWidth: 'calc(100% - 120px)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'center',
        }}>{mission.title}</div>
        {v2Mission && mission.load && (
          <div style={{
            font: `500 11px ${BODY}`, color: KIT_MUTED, letterSpacing: '0.04em', marginBottom: 6,
            maxWidth: 'calc(100% - 120px)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'center',
          }}>LOAD · {mission.load}</div>
        )}

        {/* Status strip. v2 missions: MINUTE m/N for an EMOM, and the level
            in place of the difficulty. */}
        <div data-guide="qma-status" className={maxReps ? 'qma-status qma-mx-strip' : 'qma-status'} style={{
          display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 16,
          padding: '7px 16px', borderRadius: 8,
          background: 'rgba(15,5,30,0.7)', border: '1px solid rgba(253,224,71,0.15)',
        }}>
          <span style={{ fontFamily: HEAD, fontSize: 12, fontWeight: 700, color: GOLD, letterSpacing: '0.12em' }}>
            {untilDown ? `${dc.ONE} ${exercisesCompleted + 1}` : (minuteLabel || <>ROUND {round}/{mission.rounds}</>)}
          </span>
          <span role={clocked ? 'timer' : undefined} style={{ fontFamily: HEAD, fontSize: 11, fontWeight: 600, color: '#CFC7E8', letterSpacing: '0.08em', fontVariantNumeric: 'tabular-nums' }}>
            {clocked ? `${mmss(runSec)} / ${mmss(mission.capSec || 0)}` : workoutType.toUpperCase()}
          </span>
          <span style={{ fontFamily: HEAD, fontSize: 11, fontWeight: 600, color: '#CFC7E8', letterSpacing: '0.08em' }}>
            {v2Mission && mission.levelLabel ? mission.levelLabel : levelWord(missionCfg.difficulty)}
          </span>
        </div>

        {/* Timer ring / Cadence display / Reps display: AT YOUR PACE's ring (RunRing:
            a faint track, the glowing arc, the very dim bolt behind it) in every phase. */}
        <div className={maxReps ? 'pf-ring-box qma-ringbox qma-mx-ring' : 'pf-ring-box qma-ringbox'} style={ringBox}>
        <div data-guide="qma-ring" className="pf-ring">
          {(phase === 'work' && currentEx.mode === 'timed') || phase === 'rest' ? (
            <RunRing fill timer={false} paused={paused} pct={pct} color={ringColor}
              time={formatTime(remaining)} timeSize="var(--qma-time, clamp(26px, min(10vw, 20cqmin), 42px))" arcTransition="stroke-dashoffset 0.9s linear"
              word={phase === 'rest' ? (v2 && restKind === 'lead' ? 'GET READY' : 'REST') : 'WORK'}
              call={phase === 'work' && liveCall ? liveCall : undefined}/>
          ) : phase === 'work' && cadenceActive ? (
            <RunRing fill timer={false} paused={paused} color={GOLD} arcTransition="stroke-dashoffset 0.3s ease"
              pct={currentEx.reps > 0 ? cadenceRep / currentEx.reps : 0}>
              <div style={{
                fontFamily: HEAD, fontWeight: 700, fontSize: 'clamp(28px, min(13vw, 26cqmin), 54px)', lineHeight: 1,
                color: '#fff', textShadow: '0 0 16px rgba(253,224,71,0.7)', fontVariantNumeric: 'tabular-nums',
              }}>{cadenceRep}</div>
              <div style={{ font: `700 12px ${HEAD}`, color: GOLD, letterSpacing: '0.16em', marginTop: 4 }}>REP {cadenceRep} / {currentEx.reps}</div>
            </RunRing>
          ) : (
            <RunRing fill timer={false} paused={paused} color={GOLD} pct={phase === 'intro' ? 0 : 1}>
              {phase === 'intro' ? (
                /* Beta ND-08 — this state can hold 8s+ while the coach reads the
                   brief; a static label read as a hang. Pulse it and say why. */
                <>
                  <style>{'@keyframes qm-prep{0%,100%{opacity:.4}50%{opacity:1}}'}</style>
                  <div style={{
                    fontFamily: HEAD, fontWeight: 700, fontSize: 17,
                    color: GOLD, letterSpacing: '0.12em', animation: 'qm-prep 1.2s ease-in-out infinite',
                  }}>PREPARING...</div>
                  <div style={{
                    font: `600 13px ${BODY}`, lineHeight: 1.3, textAlign: 'center', maxWidth: '78%',
                    color: '#E6E2F5', marginTop: 6,
                  }}>Your coach is reading the mission brief</div>
                </>
              ) : (
                <>
                  <div className={maxSet ? 'qma-mx-ring-big' : undefined} style={{
                    fontFamily: HEAD, fontWeight: 700, fontSize: 'clamp(28px, min(13vw, 25cqmin), 52px)', lineHeight: 1,
                    color: '#fff', textShadow: '0 0 16px rgba(253,224,71,0.7)',
                  }}>{maxSet ? 'MAX' : currentEx.reps}</div>
                  <div className={maxSet ? 'qma-mx-ring-sub' : undefined} style={{
                    font: `700 12px ${HEAD}`, color: GOLD, letterSpacing: '0.16em', marginTop: 4,
                  }}>{maxSet ? maxRingLabel : currentEx.unit || 'REPS'}</div>
                </>
              )}
            </RunRing>
          )}
        </div>
        </div>

        {/* While the coach reads the brief: the same mission AT YOUR PACE
            instead (the moves and a timer, no coach voice). Nothing is banked
            yet, so the restart costs nothing. */}
        {phase === 'intro' && v2 && onSwitchRun && !done && missionRunsAtYourPace(mission) && (
          <button type="button" onClick={() => { cancelSpeech(); stopVoiceSession(); onSwitchRun(mission); }} style={{
            marginTop: 14, marginBottom: 12, minHeight: 44, padding: '0 14px', background: 'transparent', border: 'none', cursor: 'pointer',
            fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: '0.12em', color: C.muted,
            textDecoration: 'underline', textUnderlineOffset: 4,
          }}>AT YOUR PACE INSTEAD</button>
        )}

        {/* Current exercise / Up Next card */}
        {phase !== 'intro' && (
          <div data-guide="qma-exercisecard" data-rest={cardLoop && cardRest ? 'true' : undefined} className={maxReps ? 'qma-card qma-mx-card' : 'qma-card'} style={{
            width: '100%', maxWidth: 380, padding: '14px 16px', borderRadius: 14, boxSizing: 'border-box',
            background: 'linear-gradient(180deg, rgba(24,10,44,0.86) 0%, rgba(10,2,22,0.86) 100%)', border: `1px solid ${ringColor}66`,
            boxShadow: `0 0 18px ${ringColor}22, inset 0 1px 0 rgba(255,255,255,0.06)`,
            textAlign: 'center', marginBottom: 14,
            ...(cardLoop ? { display: 'flex', alignItems: 'center', gap: cardRest ? 14 : 12, padding: cardRest ? 12 : '8px 12px 8px 8px' } : null),
          }}>
            {cardLoop && (
              <ExerciseLoop exercise={{ id: cardMove.moveId, name: cardMove.name }} size={cardRest ? 104 : 76} radius={cardRest ? 16 : 14} glow whenMissing="hide"
                style={{ width: 'var(--qma-loop)', height: 'var(--qma-loop)' }}/>
            )}
            <CardCol {...(cardLoop ? { style: { flex: 1, minWidth: 0 } } : null)}>
            {phase === 'rest' && upNextExercise ? (
              <>
                <div style={{ font: `700 13px ${HEAD}`, color: '#9CC0FF', letterSpacing: '0.16em', marginBottom: 4 }}>
                  {maxReps && upNextExercise.max ? `UP NEXT · STATION ${exIdx + 1}` : 'UP NEXT'}
                </div>
                <div data-guided-move="true" className="qma-name" style={{
                  fontFamily: HEAD, fontWeight: 700, lineHeight: 1.1,
                  color: '#fff', overflowWrap: 'break-word', textShadow: '0 2px 10px rgba(0,0,0,0.6)',
                }}>
                  {upNextExercise.name}
                </div>
                <div style={{
                  fontFamily: HEAD, fontSize: 18, fontWeight: 800,
                  color: '#9CC0FF', marginTop: 4,
                }}>
                  {v2 ? doseOf(upNextExercise) : legacyDose(upNextExercise)}
                </div>
                {(() => {
                  // MAX REPS: only a loaded station says grab your weight (push-ups and dead bugs do not).
                  const ready = workoutType === 'Weighted' && !(maxReps && upNextExercise.max && !isLoadedMove(upNextExercise.moveId)) ? 'Grab your weight.' : workoutType === 'Hybrid' ? 'Prepare your setup.' : 'Get in position.';
                  return (
                    // On the shortest phones the generic line makes way for the stop line (the coach says it).
                    <div className={maxReps && ready === 'Get in position.' ? 'qma-ready qma-mx-ready' : 'qma-ready'} style={{
                      font: `600 14px ${BODY}`,
                      color: workoutType === 'Bodyweight' ? '#9CC0FF' : GOLD,
                      marginTop: 4,
                    }}>{ready}</div>
                  );
                })()}
                {maxReps && upNextExercise.max && (
                  <div role="note" style={{ font: `600 12px ${BODY}`, lineHeight: 1.4, color: '#fff', marginTop: 8 }}>{maxStopLine(upNextExercise, mission.level)}</div>
                )}
              </>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ font: `700 12px ${HEAD}`, color: GOLD, letterSpacing: '0.16em' }}>
                    {untilDown ? (roundsDown ? `${dc.ONE} ${exercisesCompleted + 1}` : `BLOCK ${exIdx + 1}/${allExercises.length}`) : maxSet ? `STATION ${exIdx + 1}` : (minuteLabel || <>EXERCISE {exIdx + 1}/{allExercises.length}</>)}
                  </span>
                  {phase === 'work' && currentEx.mode === 'reps' && (
                    <span style={{
                      font: `700 10px ${HEAD}`,
                      color: cadenceActive ? '#4ade80' : 'rgba(255,255,255,0.75)',
                      letterSpacing: '0.08em',
                      padding: '2px 6px', borderRadius: 4,
                      background: cadenceActive ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.04)',
                      border: `1px solid ${cadenceActive ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.08)'}`,
                    }}>
                      {cadenceActive ? 'CADENCE ON' : v2 ? (currentCounted ? 'CADENCE ON' : 'TAP DONE') : 'MANUAL REPS'}
                    </span>
                  )}
                </div>
                <div data-guided-move="true" className="qma-name" style={{
                  fontFamily: HEAD, fontWeight: 700, lineHeight: 1.1,
                  color: '#fff', overflowWrap: 'break-word', textShadow: '0 2px 10px rgba(0,0,0,0.6)',
                }}>
                  {currentEx.name}
                </div>
                {/* MAX REPS: the first cue, and when to stop the set. */}
                {maxSet && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {maxCues(currentEx.moveId, mission.weightWord)[0] && (
                      <div className="qma-mx-cue" style={{ font: `500 13px ${BODY}`, lineHeight: 1.4, color: C.text }}>{maxCues(currentEx.moveId, mission.weightWord)[0]}</div>
                    )}
                    <div role="note" className="qma-mx-stop" style={{ font: `700 13px ${BODY}`, lineHeight: 1.4, color: '#fff' }}>{maxStopLine(currentEx, mission.level)}</div>
                  </div>
                )}
                {/* v2 list slots: an AMRAP block keeps its moves on screen; a
                    complex lights the step the count is on. */}
                {v2 && Array.isArray(currentEx.list) && (
                  <div style={{ marginTop: 8 }}>
                    {currentEx.list.map((step, i) => {
                      const on = currentEx.mode === 'reps' && cadenceActive && cadenceStep === i;
                      return (
                        <div key={`${step.swapKey || step.name}-${i}`} style={{
                          font: `600 13px ${BODY}`, lineHeight: 1.45, color: on ? KIT_GOLD : C.text,
                        }}>{slotDose(step)} {step.name}</div>
                      );
                    })}
                  </div>
                )}
                {currentEx.isFinisher && (
                  <div style={{
                    display: 'inline-block', marginTop: 6,
                    padding: '2px 8px', borderRadius: 4,
                    background: 'rgba(255,107,0,0.1)', border: '1px solid rgba(255,107,0,0.3)',
                    fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700,
                    color: C.rush, letterSpacing: '0.1em',
                  }}>FINISHER</div>
                )}
              </>
            )}
            </CardCol>
          </div>
        )}

        {/* v2: what comes after this move, under its card */}
        {upNextInWork && (
          <div className={maxReps ? 'qma-upnext qma-mx-next' : 'qma-upnext'} style={{
            width: '100%', maxWidth: 380, marginTop: -4, marginBottom: 14, textAlign: 'center',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.2,
          }}>
            <span style={{ font: `700 12px ${HEAD}`, letterSpacing: '0.16em', color: '#C4A8FF' }}>UP NEXT: </span>
            <span data-guided-move="true" className="qma-nextname" style={{ fontFamily: HEAD, fontWeight: 700, color: '#EDE8FF' }}>{upNextInWork.name}</span>
            <span style={{ font: `700 15px ${HEAD}`, color: GOLD }}> · {doseOf(upNextInWork)}</span>
          </div>
        )}

        {/* untilDown: the safety line, big, through every block and rest. */}
        {/* MAX REPS: the same card, in the rest and the 3-2-1 before each set (the set screen is
            tight and shows the move's own stop line instead). */}
        {(untilDown || (maxReps && phase === 'rest')) && mission.safety && phase !== 'intro' && (
          <div role="note" className={maxReps ? 'qma-mx-safety' : undefined} style={{
            width: '100%', maxWidth: 360, marginBottom: 12, padding: '9px 12px', borderRadius: 12, textAlign: 'center',
            background: 'rgba(253,224,71,0.1)', border: '1.5px solid rgba(253,224,71,0.55)',
            font: `700 14px ${BODY}`, color: '#fff', lineHeight: 1.35,
          }}>{mission.safety}</div>
        )}

        {/* untilDown: the end of the run, above the controls so it is on
            screen. It holds the count and asks first (NOT YET takes it
            back), so a mis-tap never ends a run. */}
        {untilDown && !done && phase !== 'intro' && (
          <button type="button" data-howto-keep="bottom" onClick={askDown} style={{
            ...qmRaised('red', { lift: 5, radius: 14, ticks: true }),
            width: '100%', maxWidth: 360, height: 56, marginBottom: 14, cursor: 'pointer',
            fontFamily: HEAD, fontWeight: 700, fontSize: 16, letterSpacing: '0.14em',
          }} className="qm-raised"><QmTicks skin="red"/>{dc.done}</button>
        )}

        {/* MAX REPS: DONE ends the set and opens HOW MANY REPS?. It is dim for the
            first MIN_SET_SEC of the set, so a stray tap cannot save a set that
            never happened. */}
        {maxSet && !done && (
          <button type="button" data-guide="qma-done" data-howto-keep="bottom" className="qma-mx-done" onClick={handleCompleteRep} disabled={!setReady} aria-label="Done. Enter your reps" style={{
            ...qmRaised('gold', { lift: 5, radius: 14, glow: setReady ? 'rgba(242,190,69,0.4)' : undefined, ticks: true }),
            width: '100%', maxWidth: 360, height: 56, marginBottom: 14,
            cursor: setReady ? 'pointer' : 'default', opacity: setReady ? 1 : 0.4, color: '#1A1204',
            fontFamily: HEAD, fontWeight: 700, fontSize: 19, letterSpacing: '0.2em', transition: 'opacity .25s ease',
          }}><QmTicks skin="gold"/>DONE</button>
        )}

        {/* Controls */}
        <div data-howto-keep="bottom" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          {showDone && (
            <button onClick={handleCompleteRep} className="qm-raised" style={{
              ...qmRaised('teal', { lift: 4, radius: 16, ticks: true }),
              width: 64, height: 64,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: HEAD, fontWeight: 700, fontSize: 13,
              letterSpacing: '0.08em', cursor: 'pointer',
            }}>
              <QmTicks skin="teal"/>
              DONE
            </button>
          )}
          {/* 3b — REWIND: back to the previous exercise (symmetric to SKIP) */}
          <button data-guide="qma-rewind" className="qm-raised" onClick={rewindExercise} aria-label="Previous exercise" disabled={done} aria-disabled={rewindOff ? 'true' : undefined} style={{
            ...qmRaised('slate', { lift: 4, radius: 14 }),
            width: 56, height: 56,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#D9C8FF', cursor: rewindOff ? 'default' : 'pointer',
            ...(rewindOff ? { opacity: 0.45 } : null),
          }}>
            <Rewind size={22} fill="currentColor" strokeWidth={0}/>
          </button>
          <button aria-label={paused ? 'Resume' : 'Pause'} data-guide="qma-pause" className="qm-raised" onClick={handlePauseToggle} disabled={done} style={{
            // PAUSE raised violet; RESUME raised gold and glowing (AT YOUR PACE's bar).
            ...qmRaised(paused ? 'gold' : 'violet', { lift: 5, radius: 18, glow: paused ? 'rgba(242,190,69,0.5)' : undefined, ticks: true }),
            width: 72, height: 70,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
            ...offStyle,
          }}>
            <QmTicks skin={paused ? 'gold' : 'violet'}/>
            {paused ? <Play size={28} fill="currentColor" strokeWidth={0}/> : <Pause size={28} fill="currentColor" strokeWidth={0}/>}
          </button>
          <button aria-label="Skip" data-guide="qma-skip" className="qm-raised" onClick={handleSkip} disabled={done} style={{
            ...qmRaised('slate', { lift: 4, radius: 14 }),
            width: 56, height: 56,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#D9C8FF', cursor: 'pointer',
            ...offStyle,
          }}>
            <FastForward size={22} fill="currentColor" strokeWidth={0}/>
          </button>
          <button aria-label="Stop" data-guide="qma-stop" className="qm-raised" onClick={() => { if (!doneRef.current) setConfirmEnd(true); }} disabled={done} style={{
            ...qmRaised('red', { lift: 4, radius: 14, ticks: true }),
            width: 56, height: 56,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
            ...offStyle,
          }}>
            <QmTicks skin="red"/>
            <Square size={19} fill="currentColor" strokeWidth={0}/>
          </button>
        </div>

        {/* Cadence speed control — only during rep/cadence sections (v2: only
            on a whitelist-counted slot; a catalog move has its own cadence) */}
        {phase === 'work' && currentCadenceEligible && (!v2 || !isCatalogSlot(currentEx)) && (
          <div style={{ width: '100%', maxWidth: 360, marginTop: 16 }}>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 700, color: GOLD,
              fontSize: 9, letterSpacing: '0.2em', marginBottom: 6, textAlign: 'center',
            }}>CADENCE SPEED</div>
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
      {confirmEnd && !done && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 200,
          background: 'rgba(5,0,15,0.88)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(6px)',
        }}>
          <div style={{
            background: 'rgba(15,5,30,0.95)',
            border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 16, padding: '32px 28px', textAlign: 'center',
            maxWidth: 300, width: '85%',
          }}>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 16,
              color: '#fff', letterSpacing: '0.12em', marginBottom: 12,
            }}>End Mission?</div>
            <div style={{
              fontFamily: "'Rajdhani',sans-serif", fontSize: 14, fontWeight: 500,
              color: C.muted, lineHeight: 1.5, marginBottom: 24,
            }}>{untilDown
              ? dc.stopGuided
              : maxReps
                ? (exercisesCompleted > 0 ? 'Your saved sets count.' : 'Save one set to earn XP.')
                : byTime
                ? 'The minutes you worked count toward your XP.'
                : 'Only completed exercises will count toward your stats.'}</div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={() => setConfirmEnd(false)} className="qm-raised" style={{
                ...qmRaised('slate', { lift: 4, radius: 12, ticks: true }),
                flex: 1, padding: '12px 0', minHeight: 46,
                fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 11, letterSpacing: '0.1em', cursor: 'pointer',
              }}><QmTicks skin="slate"/>CANCEL</button>
              <button onClick={() => handleEndConfirm()} className="qm-raised" style={{
                ...qmRaised('red', { lift: 4, radius: 12, ticks: true }),
                flex: 1, padding: '12px 0', minHeight: 46,
                fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 11, letterSpacing: '0.1em', cursor: 'pointer',
              }}><QmTicks skin="red"/>END MISSION</button>
            </div>
          </div>
        </div>
      )}
      {/* untilDown: BELL DOWN? (DONE?) SAVE ends the run as a finish with its sets (rounds). */}
      {downAsk && !done && (
        <div role="dialog" aria-label={dc.askName} style={{
          position: 'absolute', inset: 0, zIndex: 200, background: 'rgba(5,0,15,0.88)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(6px)',
        }}>
          <div style={{ background: 'rgba(15,5,30,0.95)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 16, padding: '28px 24px', textAlign: 'center', maxWidth: 300, width: '85%' }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 16, color: '#fff', letterSpacing: '0.12em', marginBottom: 12 }}>{downAsk === 'check' ? 'STILL GOING?' : dc.ask}</div>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 15, fontWeight: 500, color: C.muted, lineHeight: 1.45, marginBottom: 22 }}>
              {downAsk === 'check'
                ? `${downCount(mission, exercisesCompleted)} done. The count holds until you tap.`
                : exercisesCompleted > 0
                  ? `That ends the run with ${downCount(mission, exercisesCompleted)}${cadenceRep > 0 ? ` + ${cadenceRep}` : ''}.`
                  : `No ${dc.one} is finished yet, so the run ends with no score.`}
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button type="button" onClick={cancelDown} style={{
                flex: 1, minHeight: 44, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)',
                color: C.text, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: '0.1em', cursor: 'pointer',
              }}>{downAsk === 'check' ? 'KEEP GOING' : 'NOT YET'}</button>
              <button type="button" onClick={confirmDown} style={{
                flex: 1, minHeight: 44, borderRadius: 10, background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.5)',
                color: '#ef4444', fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: '0.1em', cursor: 'pointer',
              }}>{downAsk === 'check' ? dc.done : exercisesCompleted > 0 ? 'SAVE' : 'END'}</button>
            </div>
          </div>
        </div>
      )}
      {/* MAX REPS: HOW MANY REPS? opens when DONE ends a set. It starts at last round's
          reps for this station, or the level's first-set number. */}
      {maxReps && repsAsk && !done && (() => {
        const ex = allExercises[repsAsk.idx];
        const last = repsRef.current[`${repsAsk.round - 1}:${repsAsk.idx}`];
        return (
          <MaxRepsSheet moveName={ex?.name} start={last?.reps ?? ex?.reps ?? 10}
            max={maxRepsLimit(ex, repsAsk.sec, mission.level)} cap={repCapFor(ex?.moveId, mission.level)}
            onSave={saveReps} onNotYet={cancelReps}/>
        );
      })()}
      {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.quick_mission_active} onClose={() => setHelpOpen(false)}/>}
    </PhoneFrame>
    </LoopHowToHost.Provider>
  );
}
