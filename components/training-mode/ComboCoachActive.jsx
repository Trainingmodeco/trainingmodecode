import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import useBackGuard from './hooks/useBackGuard';
import SafeImage from './SafeImage';
import PhoneFrame from './PhoneFrame';
import { ChevronLeft } from 'lucide-react';
import { generateComboCoachSession, generateComboCoachRoundPlans } from './data/sessionGenerator';
import { moveLabCallStrings } from './data/customCombos';
import { speakAsync, speakOrDelay, cancelSpeech, primeSpeech, stopVoiceSession, setVoiceGender, delay, preloadCoachLines, TIMED_WAIT_MS, lineMs, isSpeechBusy } from './voiceCoach';
import useSurpriseRush from './hooks/useSurpriseRush';
import { BURST, burstHold, inBurstHold as inHold } from './data/surpriseRush';
import useWakeLock from './hooks/useWakeLock';
import useLater from './hooks/useLater';
import { readCarry, carrySeconds } from './data/fightResume';
import useIntegritySession from './hooks/useIntegritySession';
import PlayerTransport from './shared/PlayerTransport';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import usePaceBeat from './hooks/usePaceBeat';
import { beatOn } from './data/paceBeat';
import { playExtraLife, playBell, playBeep, playRiser, unlockAudio } from './data/audioEngine';
import { newRushTally, judgeRush, tallyRush, rushSummary } from './data/rushVerdict';
import { cleanRoundXp } from './data/xpStakes';
import { judgeRoundIntensity } from './data/roundIntensity';
import { pickXpBanner, preloadXpBanners } from './data/xpBanners';
import XpVerdictPlate, { useVerdictFlash } from './shared/XpVerdictPlate';
import { nextCueDelaySec, RUSH_ACTIVATION, RUSH_COMPLETE } from './data/rushVoice';
import { createRushCaller } from './data/rushMoves';
import VoiceMixer from './shared/VoiceMixer';
import useMiniPlayer from './hooks/useMiniPlayer';
import FloatOnLeave from './shared/FloatOnLeave';
import useStrikeCounter from './hooks/useStrikeCounter';
import StrikeHud from './shared/StrikeHud';
import StrikeCounterSheet from './shared/StrikeCounterSheet';
import { C } from './Styles';
import { getCoachCopy } from './data/coachCopy';
import { RushOverlay, RushPersistentEffects, RushTimerAura, RushGlowBurst } from './RushEffects';
import { isRushAt } from './shared/rushSchedule';
import { scheduleEncouragements, pickEncouragement, encouragementLines } from './data/coachEncouragement';
import CoachCaption from './CoachCaption';
import { PLAYER_LANE, PLAYER_FIT_CSS } from './shared/playerFit';
import { disciplineSlug, countStrikes } from './data/arsenal';
import { formatCall, callStyleOf } from './data/strikeNumbering';
import { loadProfile } from './data/userProfile';
import { comboCoachMultiRound, switchEveryCombos, nextSwitchCall, MULTI_ANNOUNCE, SWITCH_CALLS } from './data/multiOpponent';


// Encouragement between combo calls: a slot's line may wait this many seconds
// for a gap it fits in, and ends this long before the next call. The next call
// comes at most NEXT_CALL_LEAD_MS after the loop's wait (its 300/500 ms lead-in).
const ENCOURAGE_WINDOW_S = 6;
const ENCOURAGE_MARGIN_MS = 150;
const NEXT_CALL_LEAD_MS = 300;

// 1.3 — defense calls mixed between combos (shown in violet). Check is a
// kick-sport defense; Sprawl is MMA's takedown answer.
const DEFENSE_CALLS = {
  boxing: ['Slip', 'Roll', 'Pivot'],
  kickboxing: ['Slip', 'Roll', 'Check', 'Pivot'],
  'muay-thai': ['Slip', 'Roll', 'Check', 'Pivot'],
  mma: ['Slip', 'Roll', 'Check', 'Pivot', 'Sprawl'],
};

// Defense is embedded automatically — no toggle. Technical drills the most
// defense; Combo tapers with difficulty until Advanced, where the defense
// already lives inside the combo text (Slip/Roll/Check are called there).
// Returns [min, max] combos between calls, or null for none.
function defenseCadenceFor(mode, difficulty) {
  if (String(mode).toLowerCase() === 'technical') return [2, 3];
  const d = String(difficulty).toLowerCase();
  if (d === 'easy') return [2, 4];
  if (d === 'normal') return [3, 5];
  if (d === 'hard') return [4, 6];
  return null; // advanced
}
const rollCadence = ([min, max]) => min + Math.floor(Math.random() * (max - min + 1));

const VIOLET = C.violet;
const RING_SIZE = 394;
// Radius tuned so the progress arc sits on the outer edge of ring-combo.webp.
const RING_R = 174;
const RING_STROKE = 12;
// Under 700px tall the column's gaps, PAUSE and the button row tighten, so the
// orb keeps most of its size (it takes up the rest: shared/playerFit).
const CC_FIT_CSS = `${PLAYER_FIT_CSS}
@media (max-height: 700px) { .cca-col { --cca-gap: 4px; --cca-ctl-gap: 7px; --cca-cta: 48px; --cca-btn: 40px; } }
`;

function getPhaseColor(remaining, phase, rush) {
  if (phase === 'rest') return '#4f8cff';
  if (rush) return '#f97316';
  if (remaining <= 30) return '#ef4444';
  if (remaining > 60) return '#a855f7';
  return '#f59e0b';
}

function getTipPosition(offset, circ, R, cx, cy) {
  const angle = ((circ - offset) / circ) * 2 * Math.PI - Math.PI / 2;
  return { x: cx + R * Math.cos(angle), y: cy + R * Math.sin(angle) };
}

const activeCSS = `
@keyframes combo-pulse {
  0%, 100% { transform: scale(1); opacity: 0.6; }
  50% { transform: scale(1.15); opacity: 1; }
}
@keyframes combo-pulse-fast {
  0%, 100% { transform: scale(1); opacity: 0.7; }
  50% { transform: scale(1.2); opacity: 1; }
}
.combo-orb {
  border-radius: 50%;
  position: absolute;
  pointer-events: none;
}
@keyframes combo-beat {
  0%, 100% { transform: scale(0.85); opacity: 0.35; }
  50% { transform: scale(1.15); opacity: 1; }
}
.combo-beat-dot {
  animation-name: combo-beat;
  animation-iteration-count: infinite;
  animation-timing-function: ease-in-out;
}
`;

export default function ComboCoachActive({ discipline, cfg, onEnd, initialPaused, onStateChange, initialResumeData }) {
  useWakeLock(true);
  const later = useLater();
  const totalRounds = cfg.rounds || 3;
  const roundSec = (cfg.roundMin || 3) * 60;
  // ?? not ||: the setup lets ROUND REST go down to 0, and 0 is a real answer.
  const restSec = cfg.restSec ?? 60;

  // What an OS-kill restore brings back (rounds banked, strikes, clean rounds).
  const carryRef = useRef(null);
  if (!carryRef.current) carryRef.current = readCarry(initialResumeData?.carry, totalRounds);
  const carry = carryRef.current;
  const integrity = useIntegritySession('comboCoach', totalRounds, undefined, carry.valid);
  const integrityStartedRef = useRef(false);
  const [rapidWarning, setRapidWarning] = useState(null);
  // Per-round call plans. The old build was ONE ordered pool consumed with
  // `pool[i % pool.length]` — a fixed cycle whose period is the pool size, so
  // with ~36 calls per round against 38 eligible combos every round replayed
  // the same combos in the same order. Each round now gets its own shuffled,
  // draw-without-replacement plan (see generateComboCoachRoundPlans).
  const roundPlans = useMemo(() => {
    // Calls a round can fit: cadence plus the ~1.2s the coach spends speaking.
    const perCall = Math.max(2, (cfg.ms || 4000) / 1000 + 1.2);
    const secs = (cfg.roundMin || 3) * 60;
    // A call is spoken INSIDE its cadence window, so a round can use one call per
    // cadence tick (a fast cadence with no defence calls and quick speech):
    // the plan is sized from the cadence alone, so it never runs out and wraps
    // to its start in the middle of a round.
    const perTick = Math.max(1, (cfg.ms || 4000) / 1000);
    const { plans } = generateComboCoachRoundPlans({
      discipline,
      difficulty: cfg.difficulty,
      speed: cfg.speed,
      rounds: Math.max(1, totalRounds),
      roundDuration: cfg.roundMin,
      mode: cfg.mode,
      arsenalOnly: cfg.arsenalOnly,
      arsenal: cfg.arsenal,
      customCombos: cfg.customCombos,
      // The level's mix decides what is dealt (data/comboMix).
      byLevel: true,
      // A margin over the most a round can use so a fast round never runs dry.
      callsPerRound: Math.ceil(secs / perTick) + 8,
      secondsPerCall: perCall,
    });
    return plans;
  }, [discipline, cfg.difficulty, cfg.speed, totalRounds, cfg.roundMin, cfg.mode, cfg.arsenalOnly, cfg.arsenal, cfg.customCombos, cfg.ms]);

  const pool = useMemo(() => {
    const base = generateComboCoachSession({
      discipline,
      difficulty: cfg.difficulty,
      speed: cfg.speed,
      rounds: totalRounds,
      roundDuration: cfg.roundMin,
      mode: cfg.mode,
      arsenalOnly: cfg.arsenalOnly,
      arsenal: cfg.arsenal,
      customCombos: cfg.customCombos,
      byLevel: true,
    });
    // Move Lab (43a): the athlete's rotation-flagged moves join the call pool
    // alongside stock combos. Signature specials are spoken by name. Skipped
    // when the athlete explicitly chose a fixed custom set.
    if (Array.isArray(cfg.customCombos) && cfg.customCombos.length) return base;
    const rot = moveLabCallStrings(discipline);
    if (!rot.length) return base;
    const out = [...base];
    rot.forEach((s, i) => out.splice(Math.min(out.length, (i + 1) * 5), 0, s));
    return out.length ? out : rot;
  }, [discipline, cfg.difficulty, cfg.speed, totalRounds, cfg.roundMin, cfg.mode, cfg.arsenalOnly, cfg.arsenal, cfg.customCombos]);
  // The calls for the CURRENT round: this round's plan, with any Move Lab
  // rotation strings spliced in. Recomputed per round, so round 2 is a
  // different sequence rather than the next lap of one fixed cycle.
  const moveLabCalls = useMemo(
    () => (Array.isArray(cfg.customCombos) && cfg.customCombos.length ? [] : moveLabCallStrings(discipline)),
    [discipline, cfg.customCombos],
  );
  const comboIndexRef = useRef(0);
  const switchInRef = useRef(switchEveryCombos(cfg.difficulty));

  const [phase, setPhase] = useState(initialResumeData?.phase ?? 'round');
  const [roundIdx, setRoundIdx] = useState(initialResumeData?.roundIdx ?? 0);
  const roundCalls = useMemo(() => {
    const plan = roundPlans[Math.min(roundIdx, roundPlans.length - 1)];
    const base = plan && plan.length ? plan : pool;
    if (!moveLabCalls.length) return base;
    const out = [...base];
    moveLabCalls.forEach((str, i) => out.splice(Math.min(out.length, (i + 1) * 5), 0, str));
    return out;
  }, [roundPlans, roundIdx, moveLabCalls, pool]);
  // Each round starts its own plan from the top.
  useEffect(() => { comboIndexRef.current = 0; switchInRef.current = switchEveryCombos(cfg.difficulty); }, [roundIdx, cfg.difficulty]);
  const [remaining, setRemaining] = useState(initialResumeData?.remaining ?? roundSec);
  const [paused, setPaused] = useState(!!initialPaused);
  const [rush, setRush] = useState(false);
  const [done, setDone] = useState(false);
  // SURPRISE RUSH (switch simplify.surpriseRush): the session's one burst call,
  // planned at START, said by the combo loop in place of a call. Off: no plan.
  const burst = useSurpriseRush({ cfg, discipline, roundSecs: Array.from({ length: totalRounds }, () => roundSec), initialResumeData });
  // While the burst's call and flurry run, no other line is said over them.
  const burstHoldRef = useRef(null);
  const inBurstHold = (elapsed) => inHold(burstHoldRef.current, roundIdxRef.current, elapsed);
  // The burst wears the Rush Mode look (owner: "it should BE Rush Mode"): its
  // own flag, so the visuals are a real surge's while Rush Mode's state, its
  // strike window and its XP verdict stay untouched.
  const [burstRush, setBurstRush] = useState(false);
  // True while the burst's call is being said: its RUSH MODE card stays up
  // until the call ends (then GO! GO!, then the flurry's Rush look).
  const [burstCalling, setBurstCalling] = useState(false);
  const [countdown, setCountdown] = useState(initialPaused ? null : '3');
  const [countdownSub, setCountdownSub] = useState('');
  // PROMPT N — CALL STYLE: stored combos stay words; conversion happens here
  // at display/speech time. currentCombo holds formatCall() output.
  const callStyle = callStyleOf(loadProfile()?.callStyle).id;
  const [currentCombo, setCurrentCombo] = useState(() => formatCall(roundPlans[0]?.[0] || pool[0], callStyle));
  const [comboStreak, setComboStreak] = useState(0);
  // 1.3 — defense-call state: violet display + a countdown of combos until the
  // next call. Cadence comes from mode+difficulty (null = no standalone calls).
  const [isDefense, setIsDefense] = useState(false);
  const [callTick, setCallTick] = useState(0);
  const defenseCadence = defenseCadenceFor(cfg.mode, cfg.difficulty);
  const defenseInRef = useRef(defenseCadence ? rollCadence(defenseCadence) : Infinity);
  const defensePool = DEFENSE_CALLS[disciplineSlug(discipline)] || DEFENSE_CALLS.boxing;
  // Multiple opponents (Hard/Advanced, 3+ rounds): one round where every few
  // combos the coach calls SWITCH — pivot to the other bag / next opponent.
  const multiRound = comboCoachMultiRound(cfg.difficulty, totalRounds);
  const [isSwitch, setIsSwitch] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  // "End session?" holds the clock and the calls while it asks; CANCEL hands
  // them back as they were.
  const confirmPausedRef = useRef(false);
  const openConfirmEnd = () => { if (!paused) { confirmPausedRef.current = true; setPaused(true); } setConfirmEnd(true); };
  const closeConfirmEnd = () => { setConfirmEnd(false); if (confirmPausedRef.current) { confirmPausedRef.current = false; setPaused(false); } };
  useBackGuard(() => (confirmEnd ? closeConfirmEnd() : openConfirmEnd()));
  const [showRushOverlay, setShowRushOverlay] = useState(false);
  const [captionText, setCaptionText] = useState('');
  const rushSpoken = useRef(false);
  // 46b — the surge caller: explosive movements / strikes / both per the
  // athlete's CALL MIX. The session's own combo pool feeds the
  // discipline-specific half so rush calls match what's being drilled.
  const rushVoice = useRef(createRushCaller({ mix: cfg.rushMix, discipline, strikePool: pool }));
  const rushCueIn = useRef(0);
  const lastRushCountdownSecond = useRef(null);
  const lastBeepSecondRef = useRef(null);
  const roundStartBellPlayedRef = useRef(false);
  const roundEndBellPlayedRef = useRef(false);
  const roundVersion = useRef(0);
  const comboLoopRef = useRef(null);
  const pausedRef = useRef(false);
  const rushRef = useRef(false);
  const remainingRef = useRef(remaining);
  const encourageSchedule = useRef([]);
  const encourageUsedIds = useRef(new Set());
  const encourageFiredSet = useRef(new Set());
  // When the combo loop's next call is due (ms clock): an encouragement line
  // starts only if it is said by then.
  const nextCallAtRef = useRef(0);
  const isSpeakingCombo = useRef(false);
  const skipInitialIntro = useRef(!!initialPaused);
  // A resumed session already restored `remaining` from initialResumeData. The
  // round-start effect below resets the clock to a full round on every roundIdx
  // change — including its mount pass — which silently threw that away and put
  // the athlete back at 3:00. Consume this once so only the FIRST pass is
  // skipped; later rounds still reset normally.
  const keepRestoredClock = useRef(initialResumeData?.remaining != null);
  const streakRef = useRef(0);
  // 1.5 — session tallies: total strikes called across all combos delivered,
  // and the best streak reached. Refs so they survive re-renders; snapshotted
  // into the summary at session end.
  const totalStrikesRef = useRef(carry.called);
  const peakStreakRef = useRef(carry.peak);
  // 1.4 — motion-verified thrown strikes (accelerometer). Counts only during a
  // live work round. Snapshotted via refs so end-of-session closures aren't stale.
  const [strikeSheetOpen, setStrikeSheetOpen] = useState(false);
  const roundActive = phase === 'round' && countdown === null && !paused && !done;
  // The pace beat (tones only), by the session's level, while the round runs: all round with
  // Fight Rounds' PACE BEAT (cfg.paceBeat), during a surge with Rush's. One beat, never two.
  usePaceBeat({ active: beatOn(cfg, rush) && roundActive && !confirmEnd, level: cfg.difficulty });
  const strike = useStrikeCounter({ active: roundActive });
  const thrownRef = useRef(0);
  const motionRef = useRef(false);
  const thrownNow = strike.count + carry.thrown;
  thrownRef.current = thrownNow;
  motionRef.current = strike.motionSeen || carry.thrown > 0;

  // Live verdicts — each rush judged against the athlete's own pre-rush strike
  // rate (data/rushVerdict: blind when the phone cannot see them, so nobody
  // loses XP to a phone on the floor), and clean rounds: bell to bell with no
  // pause (data/xpStakes). Both ride the settled session XP.
  const rushTallyRef = useRef(newRushTally());
  const rushWinRef = useRef(null);
  const baseSecRef = useRef(0);
  const baseStrikesRef = useRef(0);
  const lastVerdictThrownRef = useRef(0);
  const pausesThisRoundRef = useRef(0);
  const cleanRoundsRef = useRef(carry.clean);
  const verdictRoundStrikesRef = useRef([...carry.perRound]);
  const verdictRoundStartRef = useRef(carry.roundStart);
  // The restored round keeps the strike mark it started from; later rounds reset.
  const keepRestoredMark = useRef(initialResumeData?.carry != null);
  const strongFinishRef = useRef(null);
  const [verdictFlash, fireVerdict] = useVerdictFlash();
  useEffect(() => { preloadXpBanners(); }, []);
  const verdictTier = cfg.difficulty;
  const closeRush = (elapsedNow) => {
    const w = rushWinRef.current;
    if (!w) return;
    rushWinRef.current = null;
    const judged = judgeRush({
      motionSeen: motionRef.current, baselineStrikes: baseStrikesRef.current, baselineSec: baseSecRef.current,
      rushStrikes: thrownRef.current - w.startCount, rushSec: elapsedNow - w.startSec,
    });
    const xp = tallyRush(rushTallyRef.current, judged, verdictTier, { round: roundIdxRef.current + 1 });
    if (judged.verdict === 'pass') {
      playExtraLife();
      fireVerdict({ pass: true, xp, banner: pickXpBanner('gain', { mode: 'fight', tier: verdictTier }) });
      // Said after the phase flip's effect cleanups have run (they cancel
      // speech), queued behind "Rest." (voice audit CC-3).
      if (cfg.voiceOn !== false) later(() => speakAsync(`Rush held. Plus ${xp} X P.`, { priority: 2 }), 450);
    }
  };
  const closeRound = (isFinal) => {
    verdictRoundStrikesRef.current.push(thrownRef.current - verdictRoundStartRef.current);
    verdictRoundStartRef.current = thrownRef.current;
    if (pausesThisRoundRef.current === 0) {
      cleanRoundsRef.current += 1;
      if (!isFinal && cfg.voiceOn !== false) later(() => speakAsync('Clean round. Plus five.', { priority: 1 }), 450);
    }
    if (isFinal) {
      // Strong finish — the last round against the first two (data/roundIntensity).
      const sf = judgeRoundIntensity({ perRoundStrikes: verdictRoundStrikesRef.current, roundSec, motionSeen: motionRef.current, tier: verdictTier });
      strongFinishRef.current = sf;
      if (sf.verdict === 'pass') {
        playExtraLife();
        fireVerdict({ pass: true, xp: sf.xp, banner: pickXpBanner('gain', { mode: 'fight', tier: verdictTier }) });
      }
    }
  };
  const verdictStats = () => ({
    rush: rushSummary(rushTallyRef.current, verdictTier),
    cleanRounds: cleanRoundsRef.current, cleanRoundXp: cleanRoundXp(cleanRoundsRef.current),
    strongFinish: strongFinishRef.current,
  });
  const sessionStats = () => ({
    strikes: totalStrikesRef.current, peakStreak: peakStreakRef.current,
    thrown: thrownRef.current, motionUsed: motionRef.current,
    ...verdictStats(),
  });

  const phaseRef     = useRef('round');
  const roundIdxRef  = useRef(0);
  const doneRef      = useRef(false);
  // Set at the final bell: the effect cleanups then leave the closing line alone.
  const finishedRef  = useRef(false);

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { rushRef.current = rush; }, [rush]);
  useEffect(() => { remainingRef.current = remaining; }, [remaining]);
  useEffect(() => { phaseRef.current    = phase;    }, [phase]);
  useEffect(() => { roundIdxRef.current = roundIdx; }, [roundIdx]);
  useEffect(() => { doneRef.current     = done;     }, [done]);

  useEffect(() => {
    if (typeof onStateChange === 'function') {
      onStateChange({
        phase, roundIdx, remaining,
        ...(burst.plan ? { burst: burst.snapshot() } : {}),
        carry: {
          valid: integrity.validCount(), thrown: thrownRef.current, roundStart: verdictRoundStartRef.current,
          clean: cleanRoundsRef.current, perRound: verdictRoundStrikesRef.current,
          called: totalStrikesRef.current, peak: peakStreakRef.current,
        },
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIdx, remaining, onStateChange]);

  const voiceRate = cfg.speed === 'slow' ? 0.85 : cfg.speed === 'turbo' ? 1.1 : 1.0;
  const speedLabel = cfg.speedLabel || cfg.speed?.toUpperCase() || 'MEDIUM';
  const cadenceMs = cfg.ms || 4000;


  const nextCombo = roundCalls[(comboIndexRef.current) % roundCalls.length];

  // Floating mini-player: the clock stays visible over other apps when the
  // athlete steps away mid-round. Painted, not laid out — see shared/miniPlayer.
  const miniFrame = useCallback(() => {
    // A round timer has no exercises or sets, so it maps onto the same content
    // model one level up: the ROUND is the position, and the live call is the
    // name. Nothing is invented to fill fields that do not exist here.
    const resting = phase === 'rest';
    const total = resting ? restSec : roundSec;
    return {
      phase: paused ? 'paused' : resting ? 'rest' : 'work',
      clock: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`,
      progress: total ? 1 - remaining / total : 0,
      exIdx: roundIdx + 1,
      exTotal: totalRounds,
      name: resting ? 'REST' : (currentCombo?.display || discipline),
      prescription: `${discipline} · ${(cfg.ms || 4000) / 1000}s cadence`,
      nextName: resting ? `ROUND ${roundIdx + 2}` : nextCombo,
      segments: Array.from({ length: totalRounds }, (_, i) => (
        i < roundIdx ? 'done' : i === roundIdx ? 'current' : 'todo'
      )),
    };
  }, [remaining, roundIdx, totalRounds, phase, currentCombo, paused, restSec, roundSec, discipline, cfg.ms, nextCombo]);
  const mini = useMiniPlayer(miniFrame, !done);

  const runIntro = useCallback(async (rIdx) => {
    cancelSpeech();
    const version = ++roundVersion.current;
    const aborted = () => version !== roundVersion.current;
    const voice = cfg.voiceOn !== false;

    // With ROUND REST 0 there is no rest cue ("Up next: multiple opponents"),
    // so the count-in itself says what is coming.
    setCountdownSub(rIdx === multiRound ? `ROUND ${rIdx + 1} \u2022 MULTIPLE OPPONENTS` : `ROUND ${rIdx + 1}`);

    setCountdown('3');
    await speakOrDelay('3', 1000, { voice });
    if (aborted()) return;

    setCountdown('2');
    await speakOrDelay('2', 1000, { voice });
    if (aborted()) return;

    setCountdown('1');
    await speakOrDelay('1', 1000, { voice });
    if (aborted()) return;

    playBell(1);
    roundStartBellPlayedRef.current = true;
    await delay(400);
    if (aborted()) return;

    setCountdown(`ROUND ${rIdx + 1}`);
    const multi = rIdx === multiRound;
    setCountdownSub(multi ? 'MULTIPLE OPPONENTS' : `${discipline} \u2022 ${speedLabel}`);
    // "3.5s" is a label, not a sentence — the coach says the cadence in words.
    const speedSpoken = /^\d/.test(String(speedLabel)) ? `${parseFloat(speedLabel)} second cadence` : `${speedLabel} speed`;
    await speakOrDelay(multi ? `Round ${rIdx + 1}. ${MULTI_ANNOUNCE}` : `Round ${rIdx + 1}. ${discipline}. ${speedSpoken}.`, 1200, { voice });
    if (aborted()) return;

    setCountdown('GO');
    setCountdownSub('');
    await speakOrDelay('Go!', 600, { voice });
    if (aborted()) return;

    setCountdown(null);
    setCountdownSub('');
  }, [discipline, speedLabel, cfg.voiceOn, multiRound]);

  useEffect(() => {
    rushSpoken.current = false;
    lastRushCountdownSecond.current = null;
    lastBeepSecondRef.current = null;
    roundStartBellPlayedRef.current = false;
    roundEndBellPlayedRef.current = false;
    baseSecRef.current = 0;
    baseStrikesRef.current = 0;
    lastVerdictThrownRef.current = thrownRef.current;
    pausesThisRoundRef.current = 0;
    rushWinRef.current = null;
    verdictRoundStartRef.current = keepRestoredMark.current ? carry.roundStart : thrownRef.current;
    keepRestoredMark.current = false;
    encourageSchedule.current = scheduleEncouragements(roundSec, cfg.encouragement || 'normal');
    encourageFiredSet.current = new Set();
    if (keepRestoredClock.current) keepRestoredClock.current = false;
    else setRemaining(roundSec);

    if (!integrityStartedRef.current) {
      integrityStartedRef.current = true;
      // A restore during a rest has no round open; the next round opens its own.
      if (initialResumeData?.phase !== 'rest') integrity.startUnit('rounds', carrySeconds(initialResumeData, roundSec));
    }

    if (skipInitialIntro.current) {
      skipInitialIntro.current = false;
      // A restored session skipped the setup screen's voice pick (CC-8).
      setVoiceGender(loadProfile()?.voiceCoach || 'FEMALE');
      return;
    }

    // Gate the combo loop and the clock NOW: they both read `countdown`, and
    // the primer below takes time, during which round 2+ used to deal (and
    // half-speak) its first combo before the 3-2-1 (voice audit CC-2).
    setCountdown('3');
    setCountdownSub(`ROUND ${roundIdx + 1}`);

    let cancelled = false;
    const start = async () => {
      unlockAudio();
      if (cfg.voiceOn !== false) await primeSpeech();
      if (!cancelled) runIntro(roundIdx);
    };
    start();
    // The session's closing line must outlive this cleanup (it runs on unmount).
    return () => { cancelled = true; if (!finishedRef.current) cancelSpeech(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundIdx]);

  useEffect(() => {
    if (paused || done || countdown !== null) return;
    const id = setInterval(() => setRemaining(r => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [paused, done, countdown]);

  useEffect(() => {
    if (phase !== 'round' || paused || done || countdown !== null) return;
    if (cfg.encouragement === 'off' || cfg.voiceOn === false) return;
    if (isSpeakingCombo.current) return;
    const elapsed = roundSec - remaining;
    if (inBurstHold(elapsed)) return;
    const schedule = encourageSchedule.current;
    for (const t of schedule) {
      // A slot's line waits (up to ENCOURAGE_WINDOW_S) for a gap between
      // combo calls it fits in: a call is priority 2 and used to cut the
      // line's second sentence nearly every time (voice probe, 2026-12-09).
      if (elapsed >= t && elapsed <= t + ENCOURAGE_WINDOW_S && !encourageFiredSet.current.has(t)) {
        const room = nextCallAtRef.current - Date.now() - ENCOURAGE_MARGIN_MS;
        const quote = pickEncouragement(discipline, elapsed, roundSec, encourageUsedIds.current, (q) => lineMs(q.text, 0.95) <= room);
        if (!quote) { if (elapsed === t + ENCOURAGE_WINDOW_S) encourageFiredSet.current.add(t); break; }
        encourageFiredSet.current.add(t);
        if (quote) {
          encourageUsedIds.current.add(quote.id);
          setCaptionText(quote.text);
          // Motivational quotes are background flavour — never interrupt a
          // combo call, and never queue up to fire two seconds late. If
          // the mic is busy right now, this one's window has passed and
          // we drop it.
          speakAsync(quote.text, { rate: 0.95, priority: 1, dropIfBusy: true });
        }
        break;
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, phase, paused, done, countdown]);

  useEffect(() => {
    if (doneRef.current || remaining > 0) {
      // The Surprise burst's Rush look ends with its hold (the card closes itself after 1.3 s).
      if (burstRush && !inBurstHold(roundSec - remaining)) setBurstRush(false);
      if (phaseRef.current === 'round' && !doneRef.current) {
        if (!rushRef.current) {
          baseSecRef.current += 1;
          baseStrikesRef.current += thrownRef.current - lastVerdictThrownRef.current;
        }
        lastVerdictThrownRef.current = thrownRef.current;
      }
      if (phaseRef.current === 'round' && cfg.rushMode) {
        const elapsed = roundSec - remaining;
        const wantRush = isRushAt(cfg.rushPattern || 'endRound', elapsed, remaining, roundSec, roundIdxRef.current);
        if (wantRush && !rushRef.current) {
          setRush(true);
          setShowRushOverlay(true);
          rushWinRef.current = { startCount: thrownRef.current, startSec: elapsed };
          // Rush activation takes the mic even over a combo call (priority 3,
          // pre-empt). It used to wait for a gap and "retry next tick", but the
          // branch never re-entered once rush was on, so two in five rushes
          // started silently (voice audit CC-1).
          if (cfg.voiceOn !== false && !rushSpoken.current) {
            rushSpoken.current = true;
            playRiser();
            // Rush activation is THE mic-defining moment of the round —
            // pre-empt whatever is playing and take over.
            speakAsync(RUSH_ACTIVATION, { priority: 3, preempt: true });
            rushVoice.current.reset();
            rushCueIn.current = nextCueDelaySec();
          }
        } else if (!wantRush && rushRef.current) {
          setRush(false);
          setShowRushOverlay(false);
          rushSpoken.current = false;
          closeRush(elapsed);
          // "Rush mode complete" only makes sense if there's session left —
          // at the final bell the bell itself is the closing statement.
          const moreToCome = remaining > 3 || roundIdxRef.current + 1 < totalRounds;
          if (cfg.voiceOn !== false && moreToCome && !isSpeakingCombo.current) {
            speakAsync(RUSH_COMPLETE, { priority: 2 });
          }
        }

        // Push cues while the surge runs — never over a combo call-out, and
        // never during the final-10s number countdown.
        if (rushRef.current && cfg.voiceOn !== false) {
          rushCueIn.current -= 1;
          const inFinalCountdown =
            (cfg.rushPattern || 'endRound') === 'endRound' && remaining <= 10;
          if (rushCueIn.current <= 0) {
            if (!isSpeakingCombo.current && !inFinalCountdown && remaining > 3) {
              // Mid-rush cheerleading — drop rather than queue so the
              // final-countdown numbers are never held up behind it.
              speakAsync(rushVoice.current.nextLine(), { priority: 1, dropIfBusy: true });
              rushCueIn.current = nextCueDelaySec();
            } else {
              rushCueIn.current = 1; // retry next tick
            }
          }
        }
      }
      if (
        phaseRef.current === 'round' && cfg.rushMode && rushRef.current &&
        (cfg.rushPattern || 'endRound') === 'endRound' &&
        remaining >= 1 && remaining <= 10 &&
        cfg.voiceOn !== false && lastRushCountdownSecond.current !== remaining
      ) {
        lastRushCountdownSecond.current = remaining;
        // The countdown numbers HAVE to hit on the second — pre-empt.
        speakAsync(String(remaining), { priority: 3, preempt: true });
      }
      if (
        phaseRef.current === 'round' &&
        remaining >= 1 && remaining <= 3 &&
        lastBeepSecondRef.current !== remaining
      ) {
        lastBeepSecondRef.current = remaining;
        playBeep();
      }
      return;
    }
    if (phaseRef.current === 'round') {
      integrity.completeUnit();
      setRush(false);
      setBurstRush(false);
      closeRush(roundSec);
      closeRound(roundIdxRef.current + 1 >= totalRounds);
      lastRushCountdownSecond.current = null;
      if (roundIdxRef.current + 1 >= totalRounds) {
        if (!roundEndBellPlayedRef.current) {
          roundEndBellPlayedRef.current = true;
          playBell(3);
        }
        setDone(true);
        finishedRef.current = true;
        const integrityResult = integrity.finalize({ thrown: thrownRef.current, motionUsed: motionRef.current });
        later(() => {
          if (cfg.voiceOn !== false) speakAsync(getCoachCopy('fightComplete'), { priority: 3 });
        }, 400);
        // The closing line (and a "Rush held" verdict queued behind it) runs on
        // into the summary instead of being cut at 1.5 s (voice audit CC-4).
        // later(): cleared if the athlete leaves first, so it cannot bank the session from another screen.
        later(() => { stopVoiceSession({ graceful: true }); onEnd(roundIdxRef.current + 1, totalRounds, integrityResult, sessionStats()); }, 1500);
      } else {
        if (!roundEndBellPlayedRef.current) {
          roundEndBellPlayedRef.current = true;
          playBell(2);
        }
        if (restSec <= 0) {
          // ROUND REST 0: straight into the next round's count-in, as Fight
          // Focus does. A clock already at 0 would never tick.
          setPhase('round');
          integrity.startUnit('rounds');
          setRoundIdx(i => i + 1);
          return;
        }
        setPhase('rest');
        setRemaining(restSec);
        const nextMulti = roundIdxRef.current + 1 === multiRound;
        later(() => { if (cfg.voiceOn !== false) speakAsync(nextMulti ? 'Rest. Up next: multiple opponents.' : 'Rest.', { priority: 2 }); }, 400);
      }
    } else {
      setPhase('round');
      integrity.startUnit('rounds');
      setRoundIdx(i => i + 1);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // Everything this session can say, fetched at START (preloadCoachLines): the
  // calls of every round's plan first, then the pools a line is drawn from
  // later (cues, surge calls, defence and switch calls), so each plays on
  // time from the recorded voice instead of being dropped.
  useEffect(() => {
    if (cfg.voiceOn === false) return;
    const speedSpoken = /^\d/.test(String(speedLabel)) ? `${parseFloat(speedLabel)} second cadence` : `${speedLabel} speed`;
    const lines = ['3', '2', '1', 'Go!', 'Rest.', 'Rest. Up next: multiple opponents.', 'Clean round. Plus five.', RUSH_ACTIVATION, RUSH_COMPLETE, getCoachCopy('fightComplete')];
    for (let n = 10; n >= 1; n--) lines.push(String(n));
    for (let i = 0; i < totalRounds; i++) lines.push(i === multiRound ? `Round ${i + 1}. ${MULTI_ANNOUNCE}` : `Round ${i + 1}. ${discipline}. ${speedSpoken}.`);
    const first = new Set();
    for (const plan of roundPlans) for (const c of (plan || []).slice(0, 12)) first.add(c);
    for (const c of [...first, ...moveLabCalls, ...pool]) lines.push(formatCall(c, callStyle).speech);
    lines.push(...defensePool, ...SWITCH_CALLS.map((c) => c.speech));
    if (cfg.encouragement !== 'off') lines.push(...encouragementLines(discipline));
    if (cfg.rushMode) { const caller = createRushCaller({ mix: cfg.rushMix, discipline, strikePool: pool }); for (let i = 0; i < 30; i++) lines.push(caller.nextLine()); }
    lines.push(...burst.lines);
    preloadCoachLines(lines);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Combo prompt loop
  useEffect(() => {
    if (phase !== 'round' || paused || countdown !== null || done) {
      if (comboLoopRef.current) { comboLoopRef.current = null; }
      return;
    }

    let active = true;
    comboLoopRef.current = active;

    const loop = async () => {
      while (active && comboLoopRef.current && !pausedRef.current) {
        // SURPRISE RUSH: in its round's safe window, the burst call takes this
        // call's turn (the mic is free: the last call has been said), then the
        // flurry runs with no call over it. Once a session.
        if (burst.plan && cfg.voiceOn !== false) {
          const elapsed = roundSec - remainingRef.current;
          const d = burst.decide({
            roundIdx: roundIdxRef.current, elapsedSec: elapsed,
            inRound: phaseRef.current === 'round' && !doneRef.current && !pausedRef.current,
            busy: isSpeechBusy(), rushActive: rushRef.current,
          });
          if (d === 'fire') {
            burst.markFired();
            burstHoldRef.current = burstHold(roundIdxRef.current, elapsed);
            setBurstRush(true); setShowRushOverlay(true); playRiser();
            setCaptionText(burst.plan.line);
            isSpeakingCombo.current = true;
            setBurstCalling(true);
            const t0 = Date.now();
            try { await speakAsync(burst.plan.line, { priority: 2 }); } finally { setBurstCalling(false); }
            const saidMs = Date.now() - t0;
            isSpeakingCombo.current = false;
            if (!active || pausedRef.current) break;
            const holdMs = BURST.flurrySec * 1000 + Math.max(0, BURST.lineSec * 1000 - saidMs);
            nextCallAtRef.current = Date.now() + holdMs + NEXT_CALL_LEAD_MS;
            await delay(holdMs);
            continue;
          }
        }
        if (roundIdxRef.current === multiRound && !rushRef.current && switchInRef.current <= 0) {
          const sw = nextSwitchCall();
          switchInRef.current = switchEveryCombos(cfg.difficulty);
          setIsDefense(false); setIsSwitch(true);
          setCurrentCombo({ display: sw.display, speech: sw.speech, segments: null });
          setCallTick(t => t + 1);
          await delay(300);
          if (!active || pausedRef.current) break;
          let swMs = 0;
          if (cfg.voiceOn !== false && remainingRef.current > 3) {
            isSpeakingCombo.current = true;
            const t0 = Date.now();
            await speakAsync(sw.speech, { rate: Math.min(voiceRate + 0.1, 1.3), priority: 2, maxWaitMs: TIMED_WAIT_MS });
            swMs = Date.now() - t0;
            isSpeakingCombo.current = false;
          }
          if (!active || pausedRef.current) break;
          // Time to turn and square up before the next combo.
          const swWait = Math.max(cadenceMs * 0.6 - swMs, 700);
          nextCallAtRef.current = Date.now() + swWait + NEXT_CALL_LEAD_MS;
          await delay(swWait);
          continue;
        }
        // 1.3 — on cadence, a defense call fires instead (violet, quick).
        const defenseNow = defenseCadence && !rushRef.current && defenseInRef.current <= 0;
        if (defenseNow) {
          const call = defensePool[Math.floor(Math.random() * defensePool.length)];
          defenseInRef.current = rollCadence(defenseCadence);
          setIsDefense(true); setIsSwitch(false);
          setCurrentCombo({ display: `${call.toUpperCase()}!`, speech: call, segments: null });
          setCallTick(t => t + 1);
          await delay(300);
          if (!active || pausedRef.current) break;
          // Defense call: fire only when rush is NOT active. During rush,
          // the athlete's whole attention is on the countdown / rush cues —
          // no defense flashes competing for the same mic.
          let defSpokenMs = 0;
          if (cfg.voiceOn !== false && remainingRef.current > 3 && !rushRef.current) {
            isSpeakingCombo.current = true;
            const t0 = Date.now();
            await speakAsync(call, { rate: Math.min(voiceRate + 0.15, 1.3), priority: 2, maxWaitMs: TIMED_WAIT_MS });
            defSpokenMs = Date.now() - t0;
            isSpeakingCombo.current = false;
          }
          if (!active || pausedRef.current) break;
          // Defense reactions are snappier than a full combo window.
          const defWait = Math.max(cadenceMs * 0.55 - defSpokenMs, 500);
          nextCallAtRef.current = Date.now() + defWait + NEXT_CALL_LEAD_MS;
          await delay(defWait);
          continue;
        }

        const idx = comboIndexRef.current % roundCalls.length;
        comboIndexRef.current++;
        defenseInRef.current--;
        switchInRef.current--;
        const next = roundCalls[idx];
        const styled = formatCall(next, callStyle);
        setIsDefense(false); setIsSwitch(false);
        setCurrentCombo(styled);
        setCallTick(t => t + 1);
        streakRef.current++;
        peakStreakRef.current = Math.max(peakStreakRef.current, streakRef.current);
        totalStrikesRef.current += countStrikes(next);
        setComboStreak(streakRef.current);
        await delay(500);
        if (!active || pausedRef.current) break;
        // Combo call: suppressed for the entire rush window (any rush
        // pattern, not just the final-10s countdown). That matches the
        // fighter's ask — when the rush is on, everything except the rush
        // audio itself goes silent.
        // The call is spoken INSIDE the cadence window, not before it: a
        // "3.5 s" cadence was landing every 5.5–6 s because the wait only
        // started once the voice had finished.
        let spokenMs = 0;
        if (cfg.voiceOn !== false && remainingRef.current > 3 && !rushRef.current) {
          isSpeakingCombo.current = true;
          const t0 = Date.now();
          // On the beat: a call whose clips are late is dropped, not said late.
          await speakAsync(styled.speech, { rate: voiceRate, priority: 2, maxWaitMs: TIMED_WAIT_MS });
          spokenMs = Date.now() - t0;
          isSpeakingCombo.current = false;
        }
        if (!active || pausedRef.current) break;
        const rushSpeedUp = rushRef.current ? 0.7 : 1;
        const waitMs = Math.max((cadenceMs - 500 - spokenMs) * rushSpeedUp, 600);
        nextCallAtRef.current = Date.now() + waitMs + NEXT_CALL_LEAD_MS;
        await delay(waitMs);
      }
    };

    loop();

    return () => {
      active = false;
      comboLoopRef.current = null;
      cancelSpeech();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, countdown, done, cadenceMs, voiceRate, roundCalls, multiRound]);

  // Reset streak on pause
  useEffect(() => {
    if (paused) {
      streakRef.current = 0;
      setComboStreak(0);
    }
  }, [paused]);

  const handleRewind = () => {
    cancelSpeech();
    roundVersion.current++;
    setRush(false);
    lastRushCountdownSecond.current = null;
    lastBeepSecondRef.current = null;
    roundStartBellPlayedRef.current = false;
    roundEndBellPlayedRef.current = false;
    streakRef.current = 0;
    setComboStreak(0);
    setPhase('round');
    if (roundIdx > 0) {
      setRoundIdx(i => i - 1);
    } else {
      setRemaining(roundSec);
      setCountdown('3');
      runIntro(0);
    }
  };

  const handleNext = () => {
    cancelSpeech();
    roundVersion.current++;
    const actionResult = integrity.recordAction('next');
    if (actionResult.suspicious) {
      setRapidWarning(actionResult.message);
      later(() => setRapidWarning(null), 2500);
    }
    if (roundIdx + 1 < totalRounds) {
      integrity.completeUnit();
      setRush(false);
      closeRush(roundSec - remainingRef.current);
      closeRound(false);
      setPhase('round');
      integrity.startUnit('rounds');
      setRoundIdx(i => i + 1);
    } else {
      const integrityResult = integrity.finalize({ thrown: thrownRef.current, motionUsed: motionRef.current });
      onEnd(roundIdx + 1, totalRounds, integrityResult, sessionStats());
    }
  };

  const handlePause = () => {
    if (!paused) {
      cancelSpeech();
      integrity.pause();
      if (phaseRef.current === 'round') pausesThisRoundRef.current += 1;
    } else {
      integrity.resume();
      // RESUME is a tap: the right moment to (re)claim audio and the speech
      // engine, which a session restored after a reload never had (CC-8).
      unlockAudio();
      if (cfg.voiceOn !== false) primeSpeech().catch(() => {});
    }
    setPaused(p => !p);
  };

  // Auto-pause when the app is backgrounded (honest pause, not a cheat flag).
  useAutoPauseOnHidden(!paused && !done && countdown === null, handlePause, integrity);

  const handleEndConfirm = () => {
    stopVoiceSession();
    roundVersion.current++;
    const completed = Math.min(phase === 'rest' ? roundIdx + 1 : roundIdx, totalRounds);
    const integrityResult = integrity.finalize({ thrown: thrownRef.current, motionUsed: motionRef.current });
    onEnd(completed, totalRounds, integrityResult, sessionStats());
  };

  const isFinalRound = roundIdx + 1 >= totalRounds;
  const maxTime = phase === 'rest' ? restSec : roundSec;
  const pct = (remaining / maxTime) * 100;
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  const cx = RING_SIZE / 2;
  const cy = RING_SIZE / 2;
  const circ = 2 * Math.PI * RING_R;
  const offset = circ - (pct / 100) * circ;
  // Rush visuals: a real surge or the Surprise burst's look.
  const rushLook = rush || burstRush;
  const ringColor = getPhaseColor(remaining, phase, rushLook);
  const tip = getTipPosition(offset, circ, RING_R, cx, cy);
  const dangerPulse = phase === 'round' && remaining <= 30 && remaining > 0;
  const stripeClass = dangerPulse ? 'danger-stripes' : rushLook ? 'rush-stripes' : '';

  const pulseDuration = rushLook ? `${(cadenceMs * 0.7) / 1000}s` : `${cadenceMs / 1000}s`;

  return (
    <PhoneFrame useBrandBg extraClass={stripeClass}>
      <style dangerouslySetInnerHTML={{ __html: activeCSS }}/>

      {/* Countdown overlay */}
      {countdown !== null && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 100,
          background: 'rgba(10,0,20,0.92)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}>
          <div className="anim-fade-up" key={countdown} style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900,
            fontSize: /^\d$/.test(countdown) ? 180 : countdown === 'GO' ? 120 : 42,
            color: countdown === 'GO' ? '#22c55e' : C.gold,
            lineHeight: 1, textAlign: 'center', padding: '0 20px',
            textShadow: countdown === 'GO'
              ? '0 0 60px rgba(34,197,94,0.8)'
              : '0 0 60px rgba(253,224,71,0.8)',
          }}>{countdown}</div>
          {countdownSub && (
            <div style={{
              fontFamily: "'Rajdhani',sans-serif", fontSize: 22, fontWeight: 600,
              color: '#fff', letterSpacing: '0.1em', marginTop: 14, textAlign: 'center',
              opacity: 0.85,
            }}>{countdownSub}</div>
          )}
        </div>
      )}

      {dangerPulse && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none',
          background: 'radial-gradient(ellipse at center, rgba(249,115,22,0.08) 0%, transparent 70%)',
          animation: 'danger-pulse 2s ease-in-out infinite',
        }} />
      )}

      <RushPersistentEffects active={rushLook} remaining={remaining} />
      {showRushOverlay && <RushOverlay onDone={() => setShowRushOverlay(false)} {...(burstRush && !rush ? { subtitle: burst.plan?.line, holdOpen: burstCalling } : {})} />}
      <XpVerdictPlate flash={verdictFlash} />

      <style dangerouslySetInnerHTML={{ __html: CC_FIT_CSS }}/>
      {/* One screen (owner, 2026-12-09): the column is the screen's height and
          stops above the BETA row over the tab bar (the locked router adds no
          padding of its own); the orb gives way on a short phone. */}
      <div className="cca-col" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column',
        alignItems: 'center', height: '100dvh', padding: `14px 14px ${PLAYER_LANE}`,
      }}>

        {/* LT-1 — cue level, adjustable mid-round without pausing. */}
        <VoiceMixer top={10} right={10}/>
        <FloatOnLeave {...mini}/>

        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 6 }}>
          <button aria-label="End session" onClick={openConfirmEnd} style={{ background: 'none', border: 'none', color: '#fff', padding: 4 }}>
            <ChevronLeft size={22} />
          </button>
          <div style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14,
            color: VIOLET, letterSpacing: '0.12em',
            textShadow: '0 0 10px rgba(168,85,247,0.3)',
          }}>COMBO COACH</div>
          <div style={{ width: 30 }}/>
        </div>

        {/* Status chips (design 13b) */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginBottom: 'var(--cca-gap, 8px)' }}>
          {[`ROUND ${roundIdx + 1}/${totalRounds}`, String(discipline).toUpperCase(), String(speedLabel).toUpperCase()].map((t, i) => (
            <span key={i} style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#c9a6ff', border: '1px solid rgba(168,85,247,0.5)', borderRadius: 6, padding: '4px 9px', letterSpacing: '0.04em' }}>{t}</span>
          ))}
        </div>

        {/* 1.4 — live motion strike counter */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--cca-gap, 10px)', minHeight: 26 }}>
          <StrikeHud supported={strike.supported} permission={strike.permission} count={thrownNow} onOpen={() => setStrikeSheetOpen(true)}/>
        </div>

        {/* Pulsing beat-orb (design 13b) — responsive so it never clips on narrow
            screens; the SVG viewBox keeps ring coordinates valid. */}
        <div className="pf-ring-box" style={{ height: 'min(58vw, 224px)', marginBottom: 'var(--cca-gap, 8px)' }}>
        <div className="pf-ring">
          {/* Dimmed art background */}
          <SafeImage
            src="/static/ring-combo.webp"
            alt=""
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover', borderRadius: '50%',
              opacity: 0.2,
              pointerEvents: 'none',
            }}
          />

          {/* Pulsing orb - synced to cadence */}
          {phase === 'round' && countdown === null && !paused && (
            <div className="combo-orb" style={{
              inset: 20,
              background: `radial-gradient(circle, ${rushLook ? 'rgba(249,115,22,0.15)' : 'rgba(168,85,247,0.12)'} 0%, transparent 70%)`,
              animation: `${rushLook ? 'combo-pulse-fast' : 'combo-pulse'} ${pulseDuration} ease-in-out infinite`,
            }}/>
          )}

          {rushLook && <RushTimerAura intenseFinal={remaining <= 10} />}
          {rushLook && <RushGlowBurst intenseFinal={remaining <= 10} />}

          <svg width="100%" height="100%" viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`} style={{ display: 'block', overflow: 'visible' }}>
            <circle cx={cx} cy={cy} r={RING_R} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={RING_STROKE} />
            <circle cx={cx} cy={cy} r={RING_R + 14} fill="none"
              stroke={ringColor} opacity="0.15" strokeWidth="1"
              strokeDasharray="3 7"
              className="anim-slow-rotate"
              style={{ transformOrigin: `${cx}px ${cy}px` }} />
            <circle cx={cx} cy={cy} r={RING_R} fill="none"
              stroke={ringColor} strokeWidth={RING_STROKE} strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={offset}
              transform={`rotate(-90 ${cx} ${cy})`}
              style={{
                filter: rushLook
                  ? `drop-shadow(0 0 16px ${ringColor}) drop-shadow(0 0 32px ${ringColor})`
                  : dangerPulse
                    ? `drop-shadow(0 0 14px ${ringColor}) drop-shadow(0 0 28px ${ringColor})`
                    : `drop-shadow(0 0 8px ${ringColor})`,
                transition: 'stroke-dashoffset 0.9s linear, stroke 0.8s ease, filter 0.8s ease',
              }} />
            {pct > 0 && pct < 100 && (
              <circle cx={tip.x} cy={tip.y} r={5} fill="#fff"
                stroke={ringColor} strokeWidth="2"
                style={{ filter: `drop-shadow(0 0 10px ${ringColor})` }} />
            )}
          </svg>

          {/* Center content */}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 20px' }}>
            {phase === 'round' && countdown === null ? (
              <>
                {/* Streak / rhythm cue */}
                <div style={{
                  fontFamily: "'Press Start 2P',monospace", fontSize: 8,
                  color: rushLook ? '#f97316' : '#c9a6ff', letterSpacing: '0.08em', marginBottom: 8,
                }}>
                  {comboStreak > 0 ? `STREAK ×${comboStreak}` : 'STAY IN RHYTHM'}
                </div>
                {/* Current call — combos gold, defense calls violet (1.3) */}
                <div className="anim-fade-up" data-testid="cc-call" key={callTick} style={{
                  fontFamily: "'Orbitron',sans-serif", fontWeight: 900,
                  fontSize: isDefense ? 'clamp(20px, 15.2cqmin, 34px)' : (currentCombo?.display || '').length > 20 ? 'clamp(15px, 9.8cqmin, 22px)' : 'clamp(18px, 12.5cqmin, 28px)',
                  color: isSwitch ? '#5eead4' : isDefense ? '#a855f7' : '#fde047', lineHeight: 1.2, textAlign: 'center',
                  textShadow: isSwitch ? '0 0 22px rgba(94,234,212,0.6)' : isDefense ? '0 0 22px rgba(168,85,247,0.65)' : '0 0 18px rgba(253,224,71,0.4)',
                  maxWidth: 280,
                }}>
                  {/* NUMBERS style renders an all-numeric call (formatCall only
                      returns numeric:true when every strike is a numbered
                      punch), so this branch is pure gold digits with " - "
                      separators — never a number/word hybrid. */}
                  {currentCombo?.numeric && !isDefense && currentCombo?.segments ? (
                    currentCombo.segments.map((seg, i, arr) => {
                      const sep = i === 0 ? '' : seg.kind === 'num' && arr[i - 1].kind === 'num' ? ' - ' : ' · ';
                      return (
                        <span key={i}>
                          <span style={{ color: '#8b83a8' }}>{sep}</span>
                          <span style={seg.kind === 'num' ? undefined : { color: '#c9a6ff', fontSize: '0.72em' }}>
                            {seg.kind === 'num' ? seg.num : seg.text.toUpperCase()}
                          </span>
                        </span>
                      );
                    })
                  ) : (
                    currentCombo?.display
                  )}
                </div>
                {/* Timer below combo */}
                <div style={{
                  fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 16,
                  color: '#8b83a8', marginTop: 12, letterSpacing: '0.05em',
                }}>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </div>
                {rushLook && (
                  <div style={{
                    fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 700,
                    color: '#f97316', letterSpacing: '0.2em', marginTop: 4,
                  }}>RUSH MODE</div>
                )}
              </>
            ) : phase === 'rest' ? (
              <>
                <div style={{
                  fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 'clamp(26px, 17cqmin, 38px)',
                  color: '#fff', lineHeight: 1,
                  textShadow: '0 0 20px #4f8cff',
                }}>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </div>
                <div style={{
                  fontFamily: "'Orbitron',sans-serif", fontSize: 11, fontWeight: 700,
                  color: '#4f8cff', letterSpacing: '0.2em', marginTop: 8,
                }}>REST</div>
                <div style={{
                  fontFamily: "'Rajdhani',sans-serif", fontSize: 12, fontWeight: 600,
                  color: '#4f8cff', letterSpacing: '0.1em', marginTop: 4, opacity: 0.9,
                }}>NEXT: ROUND {roundIdx + 2}</div>
              </>
            ) : (
              <div style={{
                fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 'clamp(30px, 21.4cqmin, 48px)',
                color: '#fff', lineHeight: 1,
                textShadow: `0 0 20px ${ringColor}`,
              }}>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </div>
            )}
          </div>
        </div>
        </div>

        {/* Cadence beat indicator (design 13b) */}
        {phase === 'round' && countdown === null && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 'var(--cca-gap, 10px)' }}>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#8b83a8', letterSpacing: '0.08em' }}>CADENCE {(cadenceMs / 1000).toFixed(1)}s</span>
            {[0, 1, 2].map(i => (
              <span key={i} className="combo-beat-dot" style={{ width: 9, height: 9, borderRadius: '50%', background: rushLook ? '#f97316' : '#b06aff', animationDelay: `${i * (cadenceMs / 3000)}s`, animationDuration: pulseDuration }}/>
            ))}
          </div>
        )}

        {/* Next combo preview */}
        {phase === 'round' && countdown === null && (
          <div style={{
            textAlign: 'center', marginBottom: 'var(--cca-gap, 8px)', padding: '6px 14px', borderRadius: 8,
            background: 'rgba(10,0,20,0.5)', border: '1px solid rgba(168,85,247,0.12)',
            maxWidth: 300,
          }}>
            <span style={{
              fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700,
              color: C.faint, letterSpacing: '0.12em',
            }}>NEXT: </span>
            <span style={{
              fontFamily: "'Orbitron',sans-serif", fontSize: 10, fontWeight: 700,
              color: 'rgba(168,85,247,0.7)', letterSpacing: '0.04em',
            }}>{nextCombo}</span>
          </div>
        )}

        {/* Round indicator dots */}
        <div style={{ display: 'flex', gap: totalRounds > 6 ? 4 : 6, justifyContent: 'center', marginBottom: 'var(--cca-gap, 10px)', flexWrap: 'wrap' }}>
          {Array.from({ length: totalRounds }, (_, i) => {
            const isCompleted = i < roundIdx;
            const isCurrent = i === roundIdx;
            const compact = totalRounds > 6;
            return (
              <div key={i} style={{
                width: compact ? 20 : 24, height: compact ? 20 : 24, borderRadius: compact ? 4 : 5,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: compact ? 8 : 9,
                background: isCurrent ? 'rgba(168,85,247,0.15)' : isCompleted ? 'rgba(253,224,71,0.06)' : 'rgba(255,255,255,0.03)',
                border: isCurrent ? '1.5px solid rgba(168,85,247,0.7)' : isCompleted ? '1px solid rgba(253,224,71,0.25)' : '1px solid rgba(255,255,255,0.08)',
                color: isCurrent ? VIOLET : isCompleted ? 'rgba(253,224,71,0.5)' : 'rgba(255,255,255,0.2)',
                boxShadow: isCurrent ? '0 0 8px rgba(168,85,247,0.3)' : 'none',
              }}>
                {i + 1}
              </div>
            );
          })}
        </div>

        {/* Controls (design 13b) */}
        <div style={{ width: '100%', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--cca-ctl-gap, 10px)' }}>
          <PlayerTransport
            paused={paused} onToggle={handlePause} onRewind={handleRewind} onForward={handleNext} onStop={openConfirmEnd}
            finish={isFinalRound} rewindLabel={roundIdx > 0 ? 'Previous round' : 'Restart round'} forwardLabel="Skip round"
          />
        </div>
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

      {/* End confirm modal */}
      {confirmEnd && (
        <div style={{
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
            }}>END SESSION?</div>
            <div style={{
              fontFamily: "'Rajdhani',sans-serif", fontSize: 13, fontWeight: 500,
              color: C.faint, lineHeight: 1.5, marginBottom: 20,
            }}>
              Are you sure you want to end this training session?
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={closeConfirmEnd} style={{
                flex: 1, padding: '11px 0', borderRadius: 10,
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
                color: '#fff', fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer',
              }}>CANCEL</button>
              <button onClick={handleEndConfirm} style={{
                flex: 1, padding: '11px 0', borderRadius: 10,
                background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)',
                color: '#ef4444', fontFamily: "'Orbitron',sans-serif", fontWeight: 700,
                fontSize: 10, letterSpacing: '0.1em', cursor: 'pointer',
              }}>END SESSION</button>
            </div>
          </div>
        </div>
      )}

      <CoachCaption text={captionText} />
      {strikeSheetOpen && (
        <StrikeCounterSheet
          supported={strike.supported}
          permission={strike.permission}
          onEnable={strike.requestPermission}
          onClose={() => setStrikeSheetOpen(false)}
        />
      )}
    </PhoneFrame>
  );
}
