import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import StageChrome from './shared/StageChrome';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import useWakeLock from './hooks/useWakeLock';
import { StageClearFlash } from './shared/BattleHUD';
import { Play, Pause, SkipForward, CircleCheck as CheckCircle, Clock } from 'lucide-react';
import { C } from './Styles';
import { markBlockComplete, completeStage, getSeriesProgress } from './data/arcadeProgress';
import { getStarsForTime } from './data/trainingArcadeData';
import { addFitModeSession, addFightFocusSession } from './data/userStats';
import { latestBaseline, scaleFitTasks } from './data/benchmarkLog';
import { IntegritySession, MODE_RULES, isStageFullyValid } from './utils/missionIntegrity';
import { blockCredit, failedStageReason, restoreFromSave } from './data/arcadeBank';
import CardioProtocolSelector from './CardioProtocolSelector';
import { CARDIO_METHODS } from './data/cardioProtocolData';
import ArcadeStageIntroOverlay from './ArcadeStageIntroOverlay';
import ArcadeBenchmarkPlayer from './ArcadeBenchmarkPlayer';
import ArcadeStageClearOverlay from './ArcadeStageClearOverlay';
import { normalClearResult, stageClockStart, stageClockResume, savedStageElapsedMs, stageElapsedSeconds, STAGE_CLOCK_RETRY } from './data/arcadeOutcome';
import { retentionOn } from './data/retentionFlags';
import { classicNearMiss, noteAttempt } from './data/nearMissStore';
import ArcadeCadenceRepPlayer from './ArcadeCadenceRepPlayer';
import ArcadeBackBalanceChooser from './ArcadeBackBalanceChooser';
import ArcadeCardioPlayer from './ArcadeCardioPlayer';
import CardioSummary from './CardioSummary';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function buildTaskList(stage, blockKey, arcadeSettings, series) {
  const block = blockKey === 'fit' ? stage.fitBlock : stage.fightBlock;
  if (!block) return [];

  let tasks = [];

  if (block.tasks) {
    tasks = [...block.tasks];
  } else if (block.tasksPerRound && block.rounds) {
    const isBoss = stage.stageType === 'bossCircuit';
    const isVariation = block.variationByRound;

    for (let r = 0; r < block.rounds; r++) {
      let roundTasks;
      if (isVariation) {
        roundTasks = block.tasksPerRound.filter(t => t.roundNumber === r + 1);
      } else {
        roundTasks = block.tasksPerRound;
      }

      roundTasks.forEach((t, idx) => {
        let cadenceMs = t.cadenceMs;
        if (isBoss && block.cadenceByRound) {
          const cadenceRule = block.cadenceByRound.find(cr => cr.rounds.includes(r + 1));
          if (cadenceRule) cadenceMs = cadenceRule.cadenceMs;
        }
        tasks.push({
          ...t,
          id: `${t.id}-r${r + 1}`,
          title: `${t.title}${block.rounds > 1 && !isVariation ? ` (Round ${r + 1})` : ''}`,
          cadenceMs,
          _round: r + 1,
        });
      });

      if (isBoss && block.backBalanceInsertAfterRounds?.includes(r + 1)) {
        const bbOptions = block.backBalanceInsert?.chooseOne || [];
        if (bbOptions.length > 0) {
          tasks.push({
            id: `bb-insert-r${r + 1}`,
            type: 'backBalance',
            title: 'Back-Balance Work',
            instructions: 'Choose one pulling or posterior-chain option to balance the push-up volume.',
            reps: bbOptions[0].reps || 0,
            durationSeconds: bbOptions[0].durationSeconds || 0,
            equipment: 'Pull-up bar optional',
            category: 'back',
            options: bbOptions,
            _round: r + 1,
          });
        }
      }
    }
  }

  // OP-1 — baseline-driven progression: once the athlete has run the stage-1
  // max-out tester, stages 2–9 interpolate their rep totals from that baseline
  // toward the campaign's 100. One Punch only until playtested; no baseline
  // (or another saga) leaves the authored numbers untouched. Applied here —
  // where the fit tasks resolve reps — so every player downstream just works.
  if (blockKey === 'fit' && series?.id === 'one-punch-protocol' && stage.stageType === 'cadenceCircuit') {
    tasks = scaleFitTasks(tasks, latestBaseline(series.id), stage.stageNumber);
  }

  // Add back-balance block if defined at stage level and not already integrated
  if (stage.backBalanceBlock && stage.backBalanceBlock.type !== 'integrated') {
    const bbOpts = stage.backBalanceBlock.options || [];
    if (bbOpts.length > 0) {
      tasks.push({
        id: `bb-stage-${stage.id}`,
        type: 'backBalance',
        title: 'Back-Balance Work',
        instructions: 'Choose one pulling or posterior-chain option to balance the push-up volume.',
        reps: 0,
        equipment: 'Pull-up bar optional',
        category: 'back',
        options: bbOpts,
      });
    }
  }

  // Add integrated back-balance (insert after last fit task)
  if (stage.backBalanceBlock && stage.backBalanceBlock.type === 'integrated') {
    const bbOpts = stage.backBalanceBlock.options || [];
    if (bbOpts.length > 0) {
      tasks.push({
        id: `bb-integrated-${stage.id}`,
        type: 'backBalance',
        title: 'Back-Balance Work',
        instructions: 'Choose one pulling or posterior-chain option to balance the push-up volume.',
        reps: 0,
        equipment: 'Pull-up bar optional',
        category: 'back',
        options: bbOpts,
      });
    }
  }

  // Add cardio block if defined at stage level. Stage 1 has no cardioBlock (benchmark
  // only), so cardio never appears there. For stages where cardio is optional
  // (Stage 2-3), respect the Cardio Finisher toggle; required stages (Stage 4+) always include it.
  if (stage.cardioBlock && blockKey === 'fit') {
    const cardioRequired = stage.cardioBlock.cardioRequired === true;
    const cardioEnabled = cardioRequired || arcadeSettings?.cardioFinisher !== false;
    if (cardioEnabled) {
      const cardioOpts = stage.cardioBlock.options || [];
      const duration = (stage.cardioBlock.durationMinutes || 15) * 60;
      tasks.push({
        id: `cardio-stage-${stage.id}`,
        type: 'cardio',
        title: 'Cardio Protocol',
        instructions: stage.cardioBlock.distanceEquivalent
          ? `Complete cardio equivalent to ${stage.cardioBlock.distanceEquivalent}`
          : `Complete ${stage.cardioBlock.durationMinutes || 15} minutes of cardio`,
        durationSeconds: duration,
        distanceLabel: stage.cardioBlock.distanceEquivalent || null,
        cardioAllowedIds: cardioOpts.length ? cardioOpts.map(o => o.id) : null,
        cardioFormat: 'steady',
        category: 'cardio',
      });
    }
  }

  return tasks;
}

export default function ArcadeSessionPlayer({ series, stage, selectedMode, modeOrder, arcadeSettings, onComplete, onExit, onHome, onDoneForToday, initialPaused, onStateChange, initialResumeData, onRunEnded }) {
  const firstBlock = selectedMode === 'both'
    ? (modeOrder === 'fight-first' ? 'fight' : 'fit')
    : selectedMode;
  const secondBlock = selectedMode === 'both'
    ? (firstBlock === 'fit' ? 'fight' : 'fit')
    : null;

  // A stage is a live workout from mount to exit: keep the screen awake so the
  // benchmark clock and cardio blocks don't stall when the phone would sleep.
  useWakeLock(true);
  const [currentBlock, setCurrentBlock] = useState(initialResumeData?.currentBlock ?? firstBlock);
  const [taskIdx, setTaskIdx] = useState(initialResumeData?.taskIdx ?? 0);
  const [timer, setTimer] = useState(initialResumeData?.timer ?? 0);
  const [timerActive, setTimerActive] = useState(false);
  const [currentSet, setCurrentSet] = useState(initialResumeData?.currentSet ?? 1);
  const [resting, setResting] = useState(false);
  const [, setBlockComplete] = useState(false);
  const [promptNextBlock, setPromptNextBlock] = useState(false);
  const [cardioPhase, setCardioPhase] = useState('select');
  const [cardioMethod, setCardioMethod] = useState(null);
  const [cardioResult, setCardioResult] = useState(null);
  const [backBalancePhase, setBackBalancePhase] = useState('choose');
  const [rapidWarning, setRapidWarning] = useState(null);
  const [benchmarkTimer, setBenchmarkTimer] = useState(0);
  const [benchmarkActive, setBenchmarkActive] = useState(false);
  // The verdict of each task finished so far this run (block 1 then block 2),
  // saved with the autosave so a restore mid-stage seeds them back (below).
  const [doneStatuses, setDoneStatuses] = useState([]);

  // Auto-pause a running timer/benchmark task when the app is backgrounded — the
  // user returns to the paused Play button. Un-flag it with the integrity
  // session so an honest pause isn't a cheat signal.
  // The cadence-rep players own their clocks, so they get this same handle and
  // pause themselves when the app is backgrounded. Cardio keeps running instead
  // (owner's rule) and works its clock out from the wall time.
  const honestPause = useRef({ noteHonestPause: () => integrityRef.current?.noteHonestPause?.() }).current;
  useAutoPauseOnHidden(
    timerActive || benchmarkActive,
    () => { setTimerActive(false); setBenchmarkActive(false); },
    honestPause,
  );
  const [sessionPhase, setSessionPhase] = useState(() => {
    if (initialPaused || initialResumeData) return 'active';
    // All stages (benchmark included) open with the shared briefing intro.
    return 'intro';
  });
  const [stageResult, setStageResult] = useState(null);
  const timerRef = useRef(null);
  const benchmarkRef = useRef(null);
  const integrityRef = useRef(null);
  // What the blocks of this run banked (data/arcadeBank), for the not-cleared screen.
  const bankedRef = useRef({ valid: 0, total: 0, xp: 0 });
  // Set when a block banks, so a second call in the same frame (a double tap on
  // the last task) cannot bank it again; cleared when the next task starts.
  const blockBankedRef = useRef(false);
  // The autosave a restore came from, read once when the first integrity
  // session is built (a retry starts clean).
  const restoreRef = useRef(initialResumeData || null);
  // Wall-clock start of the active session — used for best-time / star tracking.
  // A restore resumes the clock from the elapsed time its autosave kept
  // (data/arcadeOutcome stageClockResume; an old save starts it at the restore).
  const sessionStartedAtRef = useRef(initialResumeData
    ? stageClockResume(savedStageElapsedMs(initialResumeData), Date.now())
    : initialPaused ? Date.now() : null);

  const progress = getSeriesProgress(series?.id);
  const currentStageNum = progress?.currentStage || stage?.stageNumber || 1;
  const completedStageIds = Object.keys(progress?.completedStages || {}).filter(
    id => progress.completedStages[id]?.completed
  );
  const totalXpBefore = progress?.xpEarned || 0;

  const handleIntroComplete = useCallback(() => {
    sessionStartedAtRef.current = stageClockStart(sessionStartedAtRef.current, Date.now());
    setSessionPhase('active');
  }, []);

  const handleBenchmarkComplete = useCallback((result) => {
    onRunEnded?.(true);
    setStageResult(result);
    setSessionPhase('clear');
  }, [onRunEnded]);

  // Every task of every block this stage runs: a clear did all of them, and
  // the clear screen judges the run from these counts (data/arcadeOutcome).
  const stageTaskCount = useMemo(() => (
    buildTaskList(stage, firstBlock, arcadeSettings, series).length
      + (secondBlock ? buildTaskList(stage, secondBlock, arcadeSettings, series).length : 0)
  ), [stage, firstBlock, secondBlock, arcadeSettings, series]);

  const handleNormalStageComplete = useCallback((extra = {}) => {
    setStageResult(normalClearResult({
      xp: stage?.rewards?.xp || 0,
      statRewards: stage?.rewards?.statRewards || null,
      taskCount: stageTaskCount,
      ...extra, // elapsedSeconds / stars / newBest from the timed run
    }));
    setSessionPhase('clear');
  }, [stage, stageTaskCount]);

  // Retention feature 3 (switch `nearMiss`): the clear screen's near-miss
  // panel, settled once per result (the stage counts as one try today).
  const [nearMissOn] = useState(() => retentionOn('nearMiss'));
  const nearMiss = useMemo(() => (nearMissOn && sessionPhase === 'clear' && stageResult ? classicNearMiss(series, stage, stageResult) : null), [nearMissOn, sessionPhase, stageResult, series, stage]);
  useEffect(() => { if (nearMiss) noteAttempt(nearMiss); }, [nearMiss]);

  const handleRetryStage = useCallback(() => {
    // A retry is timed from its own start: the stars are a time, and the
    // first run's minutes must not count against it (for everyone).
    sessionStartedAtRef.current = STAGE_CLOCK_RETRY;
    setStageResult(null);
    setSessionPhase('intro');
    setTaskIdx(0);
    setTimer(0);
    setTimerActive(false);
    setCurrentSet(1);
    setResting(false);
    setBlockComplete(false);
    setPromptNextBlock(false);
    setCardioPhase('select');
    setCardioMethod(null);
    setCardioResult(null);
    setBackBalancePhase('choose');
    setRapidWarning(null);
    setCurrentBlock(firstBlock);
    integrityRef.current?.destroy();
    integrityRef.current = null;
    bankedRef.current = { valid: 0, total: 0, xp: 0 };
    blockBankedRef.current = false;
    setDoneStatuses([]);
    // The run is live again: the app may save it for a restore.
    onRunEnded?.(false);
  }, [firstBlock, onRunEnded]);

  const tasks = useMemo(() => buildTaskList(stage, currentBlock, arcadeSettings, series), [stage, currentBlock, arcadeSettings, series]);

  if (!integrityRef.current) {
    integrityRef.current = new IntegritySession('trainingArcade', stageTaskCount, MODE_RULES.trainingArcade);
    // A restore mid-stage: the tasks finished before it come back with their
    // own saved verdicts, so the block's credit and the stage verdict see the
    // whole stage. Only when the save holds exactly one verdict per task before
    // this one; an older save without them restores nothing (those tasks pay 0).
    const saved = restoreRef.current;
    restoreRef.current = null;
    if (saved) {
      const inSecondBlock = currentBlock !== firstBlock;
      const before = (inSecondBlock ? buildTaskList(stage, firstBlock, arcadeSettings, series).length : 0) + taskIdx;
      const back = restoreFromSave(saved, before, inSecondBlock);
      if (back.statuses && integrityRef.current.seedStatuses(back.statuses) === back.statuses.length && back.banked) {
        bankedRef.current = back.banked;
      }
    }
    integrityRef.current.startUnit('hybrid');
  }

  const task = tasks[taskIdx];
  const isTimerTask = task?.type === 'timer' || task?.type === 'rounds' || task?.type === 'cardioTimer';
  const isCardioTask = task?.type === 'cardio' || task?.type === 'cardioTimer';
  const isMainCardio = task?.type === 'cardio';
  const isBenchmark = stage.stageType === 'benchmark';
  const isCadenceTask = task?.type === 'cadenceReps';
  const isBackBalance = task?.type === 'backBalance';
  const stageBg = `/static/series/stage-bg/stage-${Math.min(Math.max(stage?.stageNumber || 1, 1), 10)}.webp`;

  useEffect(() => {
    if (!timerActive) { clearInterval(timerRef.current); return; }
    timerRef.current = setInterval(() => setTimer(t => t + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [timerActive]);

  useEffect(() => {
    if (!benchmarkActive) { clearInterval(benchmarkRef.current); return; }
    benchmarkRef.current = setInterval(() => setBenchmarkTimer(t => t + 1), 1000);
    return () => clearInterval(benchmarkRef.current);
  }, [benchmarkActive]);

  useEffect(() => {
    if (isBenchmark && !benchmarkActive && taskIdx === 0) {
      setBenchmarkActive(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBenchmark]);

  useEffect(() => {
    // A restore's seeded verdicts (or none) are what the next autosave keeps.
    setDoneStatuses(integrityRef.current?.finishedStatuses() || []);
    return () => { integrityRef.current?.destroy(); };
  }, []);

  useEffect(() => {
    if (typeof onStateChange === 'function') {
      // Between the blocks of a "both" run, block 1 has banked: a restore
      // starts block 2 instead of replaying (and re-banking) block 1's last task.
      const between = promptNextBlock && !!secondBlock;
      onStateChange({
        currentBlock: between ? secondBlock : currentBlock,
        taskIdx: between ? 0 : taskIdx,
        timer: between ? 0 : timer,
        currentSet: between ? 1 : currentSet,
        doneStatuses,
        banked: bankedRef.current,
        // The stage clock's start: App stamps each stash with savedAt, so a restore resumes the clock from
        // the elapsed time at the stash (not from the last report, and not counting the time the app was dead).
        clockStartedAt: typeof sessionStartedAtRef.current === 'number' ? sessionStartedAtRef.current : null,
      });
    }
  // sessionPhase is a dependency so the report is made again when the briefing ends and the stage clock starts:
  // otherwise a kill inside the FIRST task stashes clockStartedAt null and the restore starts the clock at 0.
  }, [currentBlock, taskIdx, timer, currentSet, onStateChange, promptNextBlock, secondBlock, doneStatuses, sessionPhase]);

  function handleCompleteTask() {
    // The block already banked (a second tap in the same frame): nothing more.
    if (blockBankedRef.current) return;
    setTimerActive(false);
    setTimer(0);
    setResting(false);
    setCurrentSet(1);
    setCardioPhase('select');
    setCardioMethod(null);
    setCardioResult(null);
    setBackBalancePhase('choose');

    const actionResult = integrityRef.current?.recordAction('complete');
    if (actionResult?.suspicious) {
      setRapidWarning(actionResult.message);
      setTimeout(() => setRapidWarning(null), 2500);
    }
    // The main cardio was judged by its own player (60% of the stage target);
    // that verdict, not the wall-time window, decides its unit.
    const cardioVerdict = isMainCardio && typeof cardioResult?.valid === 'boolean' ? cardioResult.valid : undefined;
    integrityRef.current?.completeUnit({ verdict: cardioVerdict });
    setDoneStatuses(integrityRef.current?.finishedStatuses() || []);

    if (taskIdx + 1 >= tasks.length) {
      if (isBenchmark) setBenchmarkActive(false);
      blockBankedRef.current = true;
      // Partial credit: the block banks its valid tasks only, and nothing when none is.
      const credit = blockCredit(integrityRef.current?.units, tasks.length);
      if (credit.all) markBlockComplete(series.id, stage.id, currentBlock);
      let blockXp = 0;
      if (credit.valid > 0) {
        blockXp = currentBlock === 'fit'
          ? addFitModeSession(credit.valid, credit.total, undefined, { arcade: true })
          : addFightFocusSession(credit.valid, credit.total, { arcade: true });
      }
      const banked = bankedRef.current;
      bankedRef.current = { valid: banked.valid + credit.valid, total: banked.total + credit.total, xp: banked.xp + (blockXp || 0) };

      if (secondBlock && currentBlock === firstBlock) {
        setBlockComplete(true);
        setPromptNextBlock(true);
      } else {
        // The stage is over and banked: the app must not restore it (a replay
        // of its last task would bank it again).
        onRunEnded?.(true);
        setDoneStatuses([]);
        const stageValid = integrityRef.current ? isStageFullyValid(integrityRef.current) : true;
        if (stageValid) {
          const elapsedSec = stageElapsedSeconds(sessionStartedAtRef.current, Date.now());
          // Snapshot the previous best BEFORE completeStage writes the new one.
          const prevBest = progress?.completedStages?.[stage.id]?.bestTimeSeconds;
          const stars = getStarsForTime(stage, elapsedSec);
          const newBest = Number.isFinite(elapsedSec) && (!Number.isFinite(prevBest) || elapsedSec < prevBest);
          completeStage(series.id, stage.id, stage.rewards.xp, stage.rewards?.badge, stage.rewards?.title, stage.rewards?.statRewards,
            { timeSeconds: elapsedSec, stars });
          // 31a stage-finish moment: flash STAGE CLEAR before the results.
          setSessionPhase('finish');
          setTimeout(() => handleNormalStageComplete({ elapsedSeconds: elapsedSec, stars, newBest }), 2100);
        } else {
          // Not cleared: no stage XP, stars or unlock. xpEarned is what the
          // blocks really banked for their valid tasks (0 when none counted).
          setStageResult({
            invalid: true,
            reason: failedStageReason(bankedRef.current),
            points: 0,
            xpEarned: bankedRef.current.xp,
            statRewards: null,
          });
          setSessionPhase('clear');
        }
      }
    } else {
      blockBankedRef.current = false;
      integrityRef.current?.startUnit('hybrid');
      setTaskIdx(taskIdx + 1);
    }
  }

  function handleNextSet() {
    if (currentSet < (task.sets || 1)) {
      setCurrentSet(currentSet + 1);
      setResting(true);
      setTimer(0);
      setTimerActive(true);
    } else {
      handleCompleteTask();
    }
  }

  function handleStartSecondBlock() {
    setCurrentBlock(secondBlock);
    setTaskIdx(0);
    setTimer(0);
    setTimerActive(false);
    setCurrentSet(1);
    setResting(false);
    setBlockComplete(false);
    setPromptNextBlock(false);
    blockBankedRef.current = false;
    integrityRef.current?.startUnit('hybrid');
  }

  function handleSaveForLater() {
    onExit();
  }

  // Stage intro overlay
  if (sessionPhase === 'intro') {
    return (
      <ArcadeStageIntroOverlay
        series={series}
        stage={stage}
        currentStage={currentStageNum}
        completedStageIds={completedStageIds}
        potentialXp={stage?.rewards?.xp}
        voiceEnabled={arcadeSettings?.voiceCoach !== false && arcadeSettings?.sound !== 'off'}
        onComplete={handleIntroComplete}
      />
    );
  }

  // Dedicated benchmark player for benchmark stages
  if (isBenchmark && sessionPhase === 'active') {
    return (
      <ArcadeBenchmarkPlayer
        series={series}
        stage={stage}
        arcadeSettings={arcadeSettings}
        skipIntro
        onHome={onHome}
        onComplete={handleBenchmarkComplete}
        onExit={onExit}
        onStateChange={onStateChange}
      />
    );
  }

  // Cadence sets (stages 2-10) render full-screen through the Battle HUD too.
  // Keyed per task: without a fresh mount the player keeps its old phase
  // ('rest', interval already cleared) and the session stalls at 0 seconds.
  if (isCadenceTask && sessionPhase === 'active') {
    return (
      <ArcadeCadenceRepPlayer
        integrity={honestPause}
        key={`${currentBlock}-${task?.id || taskIdx}`}
        task={task}
        taskIdx={taskIdx}
        totalTasks={tasks.length}
        stage={stage}
        series={series}
        arcadeSettings={arcadeSettings}
        nextTaskTitle={taskIdx + 1 < tasks.length ? tasks[taskIdx + 1]?.title : null}
        onComplete={() => handleCompleteTask()}
        onSkip={() => { integrityRef.current?.skipUnit(); handleCompleteTask(); }}
        onExit={handleSaveForLater}
        onHome={onHome}
      />
    );
  }

  // Stage Clear overlay
  // 31a stage-finish moment — brief K.O. flash before the clear screen.
  if (sessionPhase === 'finish') {
    return <StageClearFlash stageNumber={stage?.stageNumber} />;
  }

  if (sessionPhase === 'clear' && stageResult) {
    return (
      <ArcadeStageClearOverlay
        series={series}
        stage={stage}
        result={stageResult}
        pointsEarned={stageResult.points || stageResult.xpEarned || 0}
        xpEarned={stageResult.xpEarned || 0}
        statRewards={stageResult.statRewards}
        totalArcadeXpBefore={totalXpBefore}
        completedStageIds={completedStageIds}
        onContinue={onComplete}
        onRetry={handleRetryStage}
        onReturnToArcade={onExit}
        onNextStage={!stageResult.invalid ? onComplete : null}
        nearMiss={nearMiss}
        onDoneForToday={onDoneForToday || onExit}
      />
    );
  }

  // Prompt to start second block
  if (promptNextBlock) {
    const completedMode = firstBlock === 'fit' ? 'Fit Mode' : 'Fight Mode';
    const nextMode = secondBlock === 'fit' ? 'Fit Mode' : 'Fight Mode';
    return (
      <StageChrome
        title={(series?.title || '').toUpperCase()}
        subtitle={`${stage.isFinalRound ? 'Final Boss' : `Stage ${stage.stageNumber}`}`}
        onHome={onHome}
        onBack={handleSaveForLater}
        bgImage={stageBg}
      >
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          flex: 1, minHeight: 0, padding: 24, textAlign: 'center',
        }}>
          <CheckCircle size={40} color="#22c55e" style={{ marginBottom: 12 }}/>
          <h2 style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 14, color: C.text, margin: '0 0 8px' }}>
            Stage complete. Ready for {nextMode}?
          </h2>
          <p style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 12, color: C.muted, margin: '0 0 20px' }}>
            {completedMode} portion finished.
          </p>
          <div style={{ display: 'flex', gap: 10, flexDirection: 'column', width: '100%', maxWidth: 240 }}>
            <button onClick={handleStartSecondBlock} style={{
              padding: '12px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: `linear-gradient(135deg, ${C.yellow}, #facc15)`,
              fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, color: '#0a0014',
            }}>START {nextMode.toUpperCase()}</button>
            <button onClick={handleSaveForLater} style={{
              padding: '12px', borderRadius: 8, border: `1px solid ${C.muted}40`, cursor: 'pointer',
              background: 'rgba(255,255,255,0.04)',
              fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 12, color: C.muted,
            }}>Save for Later</button>
          </div>
        </div>
      </StageChrome>
    );
  }

  // Active session
  const progressPct = ((taskIdx) / tasks.length) * 100;
  const restTarget = resting ? (task?.restSeconds || 30) : 0;
  const timerTarget = isTimerTask ? (task?.durationSeconds || 60) : 0;

  return (
    <StageChrome
      title={(series?.title || '').toUpperCase()}
      subtitle={`${stage.isFinalRound ? 'Final Boss' : `Stage ${stage.stageNumber}`} · ${isBenchmark ? 'Benchmark' : currentBlock === 'fit' ? 'Fit Mode' : 'Fight Mode'}`}
      onHome={onHome}
      onBack={handleSaveForLater}
      rightSlot={(
        <span style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 11, color: C.muted, fontWeight: 600 }}>
          {taskIdx + 1}/{tasks.length}
        </span>
      )}
      bgImage={stageBg}
      scroll
    >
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
      <div style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column',
        flex: 1, minHeight: 0, padding: '14px 16px 20px',
      }}>
        {/* Benchmark running timer */}
        {isBenchmark && benchmarkActive && (
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 6, background: 'rgba(253,224,71,0.06)', border: '1px solid rgba(253,224,71,0.15)' }}>
              <Clock size={10} color={C.yellow}/>
              <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 11, color: C.yellow, fontWeight: 700 }}>
                {formatTime(benchmarkTimer)}
              </span>
            </div>
          </div>
        )}

        {/* Progress Bar */}
        <div style={{ height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.06)', marginBottom: 10, overflow: 'hidden' }}>
          <div style={{ height: '100%', background: C.yellow, width: `${progressPct}%`, transition: 'width 0.3s', borderRadius: 2 }}/>
        </div>

        {/* Session Settings Badges */}
        {arcadeSettings && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 12, justifyContent: 'center' }}>
            {arcadeSettings.difficulty && (
              <span style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 4, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.3)', color: '#3b82f6' }}>
                {arcadeSettings.difficulty.toUpperCase()}
              </span>
            )}
            {arcadeSettings.cadence && (
              <span style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 4, background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.3)', color: '#a855f7' }}>
                {arcadeSettings.cadence.toUpperCase()}
              </span>
            )}
            {arcadeSettings.rest && (
              <span style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 4, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: '#22c55e' }}>
                REST: {arcadeSettings.rest.toUpperCase()}
              </span>
            )}
          </div>
        )}

        {/* Task Display */}
        <div style={{
          flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}>
          {resting ? (
            <div style={{ textAlign: 'center' }}>
              <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 10, color: C.neon, fontWeight: 700, letterSpacing: '0.15em' }}>REST</span>
              <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 48, color: C.text, fontWeight: 900, margin: '10px 0' }}>
                {formatTime(Math.max(0, restTarget - timer))}
              </div>
              {timer >= restTarget && (
                <button onClick={() => { setResting(false); setTimer(0); setTimerActive(false); }} style={{
                  padding: '10px 24px', borderRadius: 8, border: 'none', cursor: 'pointer',
                  background: C.neon, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, color: '#fff',
                }}>NEXT SET</button>
              )}
            </div>
          ) : isCadenceTask ? (
            <ArcadeCadenceRepPlayer
              integrity={honestPause}
              task={task}
              taskIdx={taskIdx}
              totalTasks={tasks.length}
              stage={stage}
              arcadeSettings={arcadeSettings}
              nextTaskTitle={taskIdx + 1 < tasks.length ? tasks[taskIdx + 1]?.title : null}
              onComplete={() => handleCompleteTask()}
              onSkip={() => {
                integrityRef.current?.skipUnit();
                handleCompleteTask();
              }}
              onExit={handleSaveForLater}
            />
          ) : isBackBalance && backBalancePhase === 'choose' ? (
            <ArcadeBackBalanceChooser
              options={task.options || []}
              noPullUpBarAlternatives={stage?.backBalanceBlock?.noPullUpBarAlternatives}
              onSelect={(option) => {
                setBackBalancePhase('active');
                // Mutate task in place for display
                if (option) {
                  task._selectedOption = option;
                }
              }}
            />
          ) : isCardioTask && cardioPhase === 'select' ? (
            <CardioProtocolSelector
              selectedMethod={cardioMethod}
              allowedMethods={task?.cardioAllowedIds || undefined}
              onSelectMethod={(method) => { setCardioMethod(method); setCardioPhase('play'); }}
              subtitle={task?.distanceLabel || stage?.cardioBlock?.distanceEquivalent || null}
            />
          ) : isCardioTask && cardioPhase === 'play' ? (
            <ArcadeCardioPlayer
              method={cardioMethod}
              methodLabel={cardioMethod ? (CARDIO_METHODS.find(m => m.id === cardioMethod)?.label || cardioMethod) : null}
              durationSeconds={task?.durationSeconds || (stage?.cardioBlock?.durationMinutes ? stage.cardioBlock.durationMinutes * 60 : 300)}
              distanceLabel={task?.distanceLabel || stage?.cardioBlock?.distanceEquivalent}
              speedBoosts={stage?.cardioBlock?.speedBoosts || { enabled: true, minBoosts: 3, maxBoosts: 6, minDurationSeconds: 20, maxDurationSeconds: 60 }}
              onComplete={(result) => {
                if (isMainCardio) {
                  setCardioResult(result || null);
                  setCardioPhase('log');
                } else {
                  handleCompleteTask();
                }
              }}
              onSkip={() => {
                integrityRef.current?.skipUnit();
                handleCompleteTask();
              }}
              onExit={handleSaveForLater}
            />
          ) : isMainCardio && cardioPhase === 'log' ? (
            <CardioSummary
              sourceMode="trainingArcade"
              method={cardioMethod || 'custom-cardio'}
              methodLabel={cardioMethod ? (CARDIO_METHODS.find(m => m.id === cardioMethod)?.label || cardioMethod) : 'Cardio'}
              cardioType={cardioMethod || 'custom-cardio'}
              targetType={(task?.distanceLabel || stage?.cardioBlock?.distanceEquivalent) ? 'distance' : 'time'}
              targetTimeSeconds={task?.durationSeconds || null}
              targetDistance={task?.distanceLabel || stage?.cardioBlock?.distanceEquivalent || null}
              initialTimeSeconds={cardioResult?.elapsed || 0}
              awardXp={false}
              onDone={() => handleCompleteTask()}
            />
          ) : isBackBalance && backBalancePhase === 'active' && task?._selectedOption ? (
            <ArcadeCadenceRepPlayer
              integrity={honestPause}
              key={`bb-${taskIdx}-${task._selectedOption.id || task._selectedOption.label}`}
              task={{
                ...task,
                title: task._selectedOption.label,
                reps: task._selectedOption.reps || 0,
                durationSeconds: task._selectedOption.durationSeconds || 0,
                cadenceMs: task._selectedOption.cadenceMs || 2500,
                restSeconds: task.restSeconds || 15,
                instructions: task._selectedOption.equipment ? `Equipment: ${task._selectedOption.equipment}` : 'Complete with good form.',
              }}
              taskIdx={taskIdx}
              totalTasks={tasks.length}
              stage={stage}
              arcadeSettings={arcadeSettings}
              nextTaskTitle={taskIdx + 1 < tasks.length ? tasks[taskIdx + 1]?.title : null}
              onComplete={() => handleCompleteTask()}
              onSkip={() => {
                integrityRef.current?.skipUnit();
                handleCompleteTask();
              }}
              onExit={handleSaveForLater}
            />
          ) : (
            <div style={{ textAlign: 'center', width: '100%' }}>
              <h3 style={{
                fontFamily: "'Orbitron',sans-serif", fontSize: 14, fontWeight: 700, color: C.text, margin: '0 0 8px',
              }}>{isBackBalance && task?._selectedOption ? task._selectedOption.label : task?.title}</h3>
              <p style={{
                fontFamily: "'Rajdhani',sans-serif", fontSize: 12, color: C.muted, margin: '0 0 16px', lineHeight: 1.5,
              }}>{task?.instructions}</p>

              {/* Task details */}
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
                {(isBackBalance && task?._selectedOption?.reps || task?.reps > 0) && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 22, color: C.yellow, fontWeight: 900 }}>
                      {isBackBalance && task?._selectedOption?.reps ? task._selectedOption.reps : task.reps}
                    </div>
                    <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted }}>REPS</div>
                  </div>
                )}
                {(isBackBalance && task?._selectedOption?.durationSeconds || task?.durationSeconds > 0) && !task?.reps && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 22, color: C.neon, fontWeight: 900 }}>
                      {isBackBalance && task?._selectedOption?.durationSeconds ? task._selectedOption.durationSeconds : task.durationSeconds}s
                    </div>
                    <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted }}>HOLD</div>
                  </div>
                )}
                {task?.sets > 1 && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 22, color: C.neon, fontWeight: 900 }}>{currentSet}/{task.sets}</div>
                    <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted }}>SET</div>
                  </div>
                )}
                {task?.rounds > 0 && (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 22, color: '#ef4444', fontWeight: 900 }}>{task.rounds}</div>
                    <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted }}>ROUNDS</div>
                  </div>
                )}
              </div>

              {/* Timer for timed tasks */}
              {isTimerTask && !isCardioTask && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 40, color: C.text, fontWeight: 900, marginBottom: 8 }}>
                    {formatTime(timerActive ? timer : 0)}
                  </div>
                  <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted, marginBottom: 10 }}>
                    Target: {formatTime(timerTarget)}
                  </div>
                  <button aria-label={timerActive ? 'Pause timer' : 'Start timer'} onClick={() => setTimerActive(!timerActive)} style={{
                    width: 48, height: 48, borderRadius: '50%', border: 'none', cursor: 'pointer',
                    background: timerActive ? 'rgba(239,68,68,0.2)' : `${C.yellow}20`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto',
                  }}>
                    {timerActive ? <Pause size={20} color="#ef4444"/> : <Play size={20} color={C.yellow}/>}
                  </button>
                </div>
              )}

              {/* Action buttons */}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                {task?.sets > 1 && currentSet < task.sets ? (
                  <button onClick={handleNextSet} style={{
                    padding: '12px 24px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    background: C.neon, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, color: '#fff',
                  }}>COMPLETE SET {currentSet}</button>
                ) : (
                  <button onClick={handleCompleteTask} style={{
                    padding: '12px 24px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    background: `linear-gradient(135deg, ${C.yellow}, #facc15)`,
                    fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 11, color: '#0a0014',
                  }}>
                    {taskIdx + 1 >= tasks.length ? 'COMPLETE STAGE' : 'DONE'}
                  </button>
                )}
                <button onClick={() => { integrityRef.current?.skipUnit(); handleCompleteTask(); }} style={{
                  padding: '12px 16px', borderRadius: 8, border: `1px solid rgba(255,255,255,0.1)`, cursor: 'pointer',
                  background: 'transparent', display: 'flex', alignItems: 'center', gap: 4,
                  fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 11, color: C.muted,
                }}>
                  <SkipForward size={12}/> Skip
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Next task preview */}
        {!resting && taskIdx + 1 < tasks.length && (
          <div style={{
            marginTop: 16, padding: '10px 14px', borderRadius: 8,
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)',
          }}>
            <span style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 9, color: C.muted, fontWeight: 600, letterSpacing: '0.1em' }}>NEXT:</span>
            <span style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 12, color: C.text, fontWeight: 600, marginLeft: 8 }}>
              {tasks[taskIdx + 1]?.title}
            </span>
          </div>
        )}
      </div>
    </StageChrome>
  );
}
