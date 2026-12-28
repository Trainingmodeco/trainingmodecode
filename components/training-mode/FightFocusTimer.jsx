import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import useBackGuard from './hooks/useBackGuard';
import SafeImage from './SafeImage';
import PhoneFrame from './PhoneFrame';
import { ChevronLeft } from 'lucide-react';
import { generateFightFocusSession } from './data/sessionGenerator';
import { speakAsync, speakOrDelay, cancelSpeech, primeSpeech, stopVoiceSession, delay, preloadCoachLines, isSpeechBusy } from './voiceCoach';
import useSurpriseRush from './hooks/useSurpriseRush';
import { burstHold, inBurstHold as inHold } from './data/surpriseRush';
import useWakeLock from './hooks/useWakeLock';
import useLater from './hooks/useLater';
import { readCarry, carrySeconds } from './data/fightResume';
import useIntegritySession from './hooks/useIntegritySession';
import PlayerTransport from './shared/PlayerTransport';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import usePaceBeat from './hooks/usePaceBeat';
import { beatOn } from './data/paceBeat';
import Emoji from './shared/Emoji';
import { playBell, playBeep, playRiser, playExtraLife, unlockAudio } from './data/audioEngine';
import { newRushTally, judgeRush, tallyRush, rushSummary } from './data/rushVerdict';
import { cleanRoundXp } from './data/xpStakes';
import { judgeRoundIntensity } from './data/roundIntensity';
import { pickXpBanner, preloadXpBanners } from './data/xpBanners';
import XpVerdictPlate, { useVerdictFlash } from './shared/XpVerdictPlate';
import { nextCueDelaySec, RUSH_ACTIVATION, RUSH_COMPLETE } from './data/rushVoice';
import { createRushCaller } from './data/rushMoves';
import { BossHpBar } from './shared/BossFinale';
import { BossSlam } from './shared/AnswerTheBell';
import { packOpts, packLine } from './data/voicePacks';
import { recordGhostFromSession, finishGhostBattle, ghostCountAtTime } from './data/ghostBattles';
import { markRaceStarted, fightRaceBegun } from './data/ghostChallenges';
import VoiceMixer from './shared/VoiceMixer';
import useMiniPlayer from './hooks/useMiniPlayer';
import FloatOnLeave from './shared/FloatOnLeave';
import useStrikeCounter from './hooks/useStrikeCounter';
import StrikeHud from './shared/StrikeHud';
import StrikeCounterSheet from './shared/StrikeCounterSheet';
import { C } from './Styles';
import { getCoachCopy } from './data/coachCopy';
import { RushOverlay, RushPersistentEffects, RushTimerAura, RushGlowBurst } from './RushEffects';
import { isRushAt, rushPatternLabel } from './shared/rushSchedule';
import { scheduleEncouragements, pickEncouragement, encouragementLines } from './data/coachEncouragement';
import { nextSwitchCall, switchGapSec, SWITCH_CALLS } from './data/multiOpponent';
import { formatCall } from './data/strikeNumbering';
import { loadProfile as loadUserProfile } from './data/userProfile';
import CoachCaption from './CoachCaption';
import { PLAYER_LANE, PLAYER_FIT_CSS } from './shared/playerFit';

// The switch calls render big and teal, not as a gold combo line.
const SWITCH_DISPLAYS = new Set(SWITCH_CALLS.map(c => c.display));

const GOLD = C.gold;
const RING_SIZE = 394;
// Radius tuned so the progress arc sits on the outer edge of ring-fight.png.
const RING_R = 162;
const RING_STROKE = 12;
// Under 700px tall the column's gaps, PAUSE and the button row tighten, so the
// ring keeps most of its size (it takes up the rest: shared/playerFit).
const FF_FIT_CSS = `${PLAYER_FIT_CSS}
@media (max-height: 700px) { .ff-col { --ff-gap: 4px; --ff-chip-pad: 5px; --ff-ctl-gap: 7px; --ff-cta: 48px; --ff-btn: 40px; } }
`;

function getPhaseColor(remaining, phase, rush) {
  if (phase === 'rest') return '#4f8cff';
  if (remaining <= 30) return '#ef4444';
  if (rush) return C.rush;
  if (remaining > 60) return '#a855f7';
  return '#f59e0b';
}

function getTipPosition(offset, circ, R, cx, cy) {
  const angle = ((circ - offset) / circ) * 2 * Math.PI - Math.PI / 2;
  return { x: cx + R * Math.cos(angle), y: cy + R * Math.sin(angle) };
}

export default function FightFocusTimer({ discipline, cfg, onEnd, initialPaused, onStateChange, initialResumeData }) {
  // End-of-session lines and the hand-off to the summary are cleared if the
  // screen is left before they fire.
  const later = useLater();
  useWakeLock(true);
  // 2.4b — a camp block injects its own per-round titles/prompts (real skill or
  // conditioning goals). When present they drive the session instead of the
  // generated fight combos; the normal Fight Focus path is untouched.
  // A restored session keeps the drills it was dealt: dealing again would
  // hand out different rounds mid-session and move the repeat-avoidance
  // history on a second time.
  const rounds = useMemo(
    () => (cfg.blockRounds && cfg.blockRounds.length
      ? cfg.blockRounds
      : Array.isArray(initialResumeData?.rounds) && initialResumeData.rounds.length === cfg.rounds
        ? initialResumeData.rounds
        : generateFightFocusSession({ discipline, difficulty: cfg.difficulty, rounds: cfg.rounds })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [discipline, cfg.difficulty, cfg.rounds, cfg.blockRounds],
  );
  const baseRoundSec = cfg.roundMin * 60;

  // The setup screen stores display casing ('Easy' | 'Normal' | 'Hard'), so any
  // comparison has to lowercase at the boundary. Derived once here because the
  // combo-gap test below silently matched nothing when it compared 'hard'
  // against 'Hard' — Easy and Hard both fell through to the Normal spacing.
  const diff = String(cfg.difficulty || 'normal').toLowerCase();

  // What an OS-kill restore brings back (rounds banked, strikes, clean rounds).
  const carryRef = useRef(null);
  if (!carryRef.current) carryRef.current = readCarry(initialResumeData?.carry, cfg.rounds);
  const carry = carryRef.current;
  const integrity = useIntegritySession('fightFocus', cfg.rounds, undefined, carry.valid);
  const integrityStartedRef = useRef(false);
  const [rapidWarning, setRapidWarning] = useState(null);

  const [phase, setPhase] = useState(initialResumeData?.phase ?? 'round');
  const [roundIdx, setRoundIdx] = useState(initialResumeData?.roundIdx ?? 0);
  // Boss finale — a block round may carry its own length (3-min fight-focus
  // rounds into 5-min MMA rounds); everything downstream reads THIS round's
  // length, so mixed-length sessions just work.
  const roundSec = rounds[Math.min(roundIdx, rounds.length - 1)]?.length_sec || baseRoundSec;
  const restSecOf = (i) => rounds[Math.min(i, rounds.length - 1)]?.rest_sec ?? cfg.restSec;
  const [remaining, setRemaining] = useState(initialResumeData?.remaining ?? roundSec);
  const [paused, setPaused] = useState(!!initialPaused);
  // Seconds since the session started, counting the countdown and the
  // round call as well as the rounds and rests. A resume restores it; an
  // older snapshot without it falls back to the rounds-and-rests sum.
  const [sessionElapsed, setSessionElapsed] = useState(() => (
    initialResumeData?.sessionElapsed
    ?? ((initialResumeData?.roundIdx ?? 0) * (roundSec + cfg.restSec) + (initialResumeData?.remaining != null ? roundSec - initialResumeData.remaining : 0))
  ));
  const [rush, setRush] = useState(false);
  const [done, setDone] = useState(false);
  // SURPRISE RUSH (switch simplify.surpriseRush): the session's one burst call,
  // planned at START. Off: no plan, nothing below runs.
  const burst = useSurpriseRush({ cfg, discipline, roundSecs: rounds.map(r => r?.length_sec || baseRoundSec), initialResumeData });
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
  const [confirmEnd, setConfirmEnd] = useState(false);
  // "End session?" holds the clock (and the voice) while it asks; CANCEL
  // hands both back exactly as they were.
  const confirmPausedRef = useRef(false);
  const openConfirmEnd = () => { if (!paused) { confirmPausedRef.current = true; setPaused(true); } setConfirmEnd(true); };
  const closeConfirmEnd = () => { setConfirmEnd(false); if (confirmPausedRef.current) { confirmPausedRef.current = false; setPaused(false); } };
  useBackGuard(() => (confirmEnd ? closeConfirmEnd() : openConfirmEnd()));
  // 49c — the boss slam. Fires ONCE per session on the reveal round's first
  // WORK call (round 10 on a 12-round finale; the final circuit on the
  // 9-round gauntlet) and HOLDS THE ROUND CLOCK while it plays, so the
  // cutscene never costs the athlete reps.
  const [bossRevealDone, setBossRevealDone] = useState(false);
  const [slamOpen, setSlamOpen] = useState(false);
  const bossRevealIdx = cfg.rounds >= 12 ? 9 : cfg.rounds - 1;
  useEffect(() => {
    if (!cfg.bossFinale || bossRevealDone) return;
    if (phase !== 'round' || countdown !== null) return;   // never mid-rest
    if (roundIdx !== bossRevealIdx) return;
    setBossRevealDone(true);
    setSlamOpen(true);
  }, [cfg.bossFinale, bossRevealDone, phase, countdown, roundIdx, bossRevealIdx]);
  const [showRushOverlay, setShowRushOverlay] = useState(false);
  // The pace beat (tones only), by the session's level (Easy / Normal / Hard here), while the round runs:
  // all round with Fight Rounds' PACE BEAT (cfg.paceBeat), during a surge with Rush's. One beat, never two.
  usePaceBeat({ active: beatOn(cfg, rush) && phase === 'round' && countdown === null && !paused && !done && !confirmEnd && !slamOpen, level: cfg.difficulty });
  const [captionText, setCaptionText] = useState('');
  // 1.4 — motion-verified thrown strikes, counted only during a live work round.
  const [strikeSheetOpen, setStrikeSheetOpen] = useState(false);
  const rushSpoken = useRef(false);
  // 46b — the surge caller: explosive movements / strikes / both per the
  // athlete's CALL MIX, with a hype line every third call.
  const rushVoice = useRef(createRushCaller({ mix: cfg.rushMix, discipline }));
  const rushCueIn = useRef(0);
  const lastRushCountdownSecond = useRef(null);
  const lastBeepSecondRef = useRef(null);
  const roundStartBellPlayedRef = useRef(false);
  const roundEndBellPlayedRef = useRef(false);
  const roundVersion = useRef(0);
  const encourageSchedule = useRef([]);
  const encourageUsedIds = useRef(new Set());
  const encourageFiredSet = useRef(new Set());
  const skipInitialIntro = useRef(!!initialPaused);
  // Same guard as ComboCoachActive: a resumed session restored `remaining` from
  // initialResumeData, and the round-start effect below resets the clock on
  // every roundIdx change — its mount pass included — which threw the restored
  // time away and put the athlete back at a full round. Consumed once.
  const keepRestoredClock = useRef(initialResumeData?.remaining != null);

  const phaseRef     = useRef('round');
  const roundIdxRef  = useRef(0);
  const rushRef      = useRef(false);
  const supIdxRef    = useRef(0);
  const doneRef      = useRef(false);

  useEffect(() => { phaseRef.current    = phase;    }, [phase]);
  useEffect(() => { roundIdxRef.current = roundIdx; }, [roundIdx]);
  useEffect(() => { rushRef.current     = rush;     }, [rush]);
  useEffect(() => { doneRef.current     = done;     }, [done]);

  // 1.4 — accelerometer strike counter, live only during a work round.
  const roundActive = phase === 'round' && countdown === null && !paused && !done;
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
  // Rounds cut short: SKIP ROUND or FINISH tapped while a round still ran (the
  // camp's third star asks for none; data/campStars). A count, nothing more.
  const cutRoundsRef = useRef(carry.cut);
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
      if (cfg.voiceOn) speakAsync(`Rush held. Plus ${xp} X P.`, { priority: 2 });
    }
  };
  const cleanLineRef = useRef(false);
  const takeCleanLine = () => { const on = cleanLineRef.current; cleanLineRef.current = false; return on ? 'Clean round. Plus five. ' : ''; };
  const closeRound = (isFinal) => {
    verdictRoundStrikesRef.current.push(thrownRef.current - verdictRoundStartRef.current);
    verdictRoundStartRef.current = thrownRef.current;
    if (pausesThisRoundRef.current === 0) {
      cleanRoundsRef.current += 1;
      // Said with the rest line (or on its own when no rest line follows):
      // a priority-1 line spoken here was cut off by the rest line's priority 2.
      if (!isFinal && cfg.voiceOn) cleanLineRef.current = true;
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
    cut: cutRoundsRef.current,
  });

  useEffect(() => {
    if (typeof onStateChange === 'function') {
      onStateChange({
        phase, roundIdx, remaining, sessionElapsed, rounds: cfg.blockRounds?.length ? undefined : rounds,
        ...(burst.plan ? { burst: burst.snapshot() } : {}),
        carry: {
          valid: integrity.validCount(), thrown: thrownRef.current, roundStart: verdictRoundStartRef.current,
          clean: cleanRoundsRef.current, perRound: verdictRoundStrikesRef.current, cut: cutRoundsRef.current,
        },
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIdx, remaining, sessionElapsed, onStateChange]);

  // The session clock: one tick a second whenever the session is live —
  // through the countdown, the rounds and the rests — held while paused.
  useEffect(() => {
    if (paused || done) return undefined;
    const id = setInterval(() => setSessionElapsed(s => s + 1), 1000);
    return () => clearInterval(id);
  }, [paused, done]);

  // Spec 22 — voice pack (per campaign via cfg.voicePack): flavors tone +
  // greeting/rest/done phrasing. 'coach' keeps the original neutral lines;
  // counts, movement names, and safety wording stay literal regardless.
  const packId = cfg.voicePack || 'coach';
  const vOpts = useMemo(() => packOpts(packId), [packId]);
  const flavored = packId !== 'coach';
  const halfwayRef = useRef(null);

  // Specs/27 B1.5 — arcade combo calling. When a round entry carries
  // pre-rendered combo calls (cfg.blockRounds[i].combos, seeded from the
  // stage's combo_spec), voice them on a cadence during the round — Combo
  // Coach style. Normal Fight Focus rounds (no combos field) are untouched.
  const [curCombo, setCurCombo] = useState(null);
  const comboIdxRef = useRef(0);
  const comboRoundRef = useRef(-1);
  const lastComboAtRef = useRef(-999);
  const switchRoundRef = useRef(-1);
  const lastSwitchAtRef = useRef(0);

  // Ghost Battles — record this session's pace (strike timestamps in WORK
  // seconds + per-round totals) so a verified run becomes a ghost; when
  // cfg.ghost is set, race its replay live and resolve at the final bell.
  const ghost = cfg.ghost || null;
  const workElapsedRef = useRef(0);
  const strikeTimesRef = useRef([]);
  const lastThrownAtTickRef = useRef(0);
  const roundStartThrownRef = useRef(0);
  const perRoundStrikesRef = useRef([]);
  const [ghostVerdict, setGhostVerdict] = useState(null);
  // Ghost stakes: a race against the live challenge counts as started only
  // after real fighting — a minute into round 1 after the countdown, or
  // round 1 done. The VS screen, the warm-up and the countdown are not a
  // start (a no-op unless this ghost is the challenge and stakes are on).
  const raceMarkedRef = useRef(false);
  useEffect(() => {
    if (!ghost || raceMarkedRef.current) return;
    if (!fightRaceBegun({ roundIdx, phase, countdown, roundSec, remaining })) return;
    raceMarkedRef.current = true;
    markRaceStarted('fight', ghost);
  }, [ghost, roundIdx, phase, countdown, remaining, roundSec]);

  // Spec 27 B2 — bodyweight FINISHER at session end (cfg.finishers, difficulty-
  // scaled from the fight module). After the final bell, run each capped burst
  // (movement + work_sec) with voice, then hand off to the normal end sequence.
  const [finisher, setFinisher] = useState(null); // { idx, remaining } | null
  const endArgsRef = useRef(null);
  const finishers = cfg.finishers || [];

  // Everything this session can say, fetched at START (preloadCoachLines), so
  // a line drawn later from a pool (a cue, a surge call, a rest line) plays
  // on time from the recorded voice instead of being dropped.
  useEffect(() => {
    if (!cfg.voiceOn) return;
    const lines = ['3', '2', '1', 'Go!', 'Halfway.', RUSH_ACTIVATION, RUSH_COMPLETE, getCoachCopy('fightComplete')];
    for (let n = 10; n >= 1; n--) lines.push(String(n));
    rounds.forEach((r, i) => {
      const nxt = rounds[i + 1];
      lines.push(`Round ${i + 1}.`, `Round ${i + 1}. ${r?.round_title || 'Free flow'}.${r?.coach_prompt ? ` ${r.coach_prompt}` : ''}`);
      lines.push(`Rest.${nxt?.round_title ? ` Up next: ${nxt.round_title}.` : ''}`, `Clean round. Plus five. Rest.${nxt?.round_title ? ` Up next: ${nxt.round_title}.` : ''}`);
    });
    if (cfg.encouragement !== 'off') lines.push(...encouragementLines(discipline));
    if (cfg.rushMode) { const caller = createRushCaller({ mix: cfg.rushMix, discipline }); for (let i = 0; i < 30; i++) lines.push(caller.nextLine()); }
    for (const f of finishers) lines.push(`Finisher. ${f.movement}. ${f.work_sec} seconds. Go!`, `${f.movement}. ${f.work_sec} seconds. Go!`);
    lines.push(...burst.lines);
    preloadCoachLines(lines);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runIntro = useCallback(async (rIdx) => {
    cancelSpeech();
    const version = ++roundVersion.current;
    const aborted = () => version !== roundVersion.current;
    const voice = cfg.voiceOn;

    const cur = rounds[rIdx];
    const focus = cur?.round_title || 'Free flow';

    setCountdownSub(`ROUND ${rIdx + 1}`);

    setCountdown('3');
    await speakOrDelay('3', 1000, { voice, ...vOpts });
    if (aborted()) return;

    setCountdown('2');
    await speakOrDelay('2', 1000, { voice, ...vOpts });
    if (aborted()) return;

    setCountdown('1');
    await speakOrDelay('1', 1000, { voice, ...vOpts });
    if (aborted()) return;

    playBell(1);
    roundStartBellPlayedRef.current = true;
    await delay(400);
    if (aborted()) return;

    setCountdown(`ROUND ${rIdx + 1}`);
    setCountdownSub(focus);
    // A short round (Tabata, 30 s work) gets the bell and GO, not a briefing
    // that runs a third as long as the round itself.
    const shortRound = (rounds[rIdx]?.length_sec || baseRoundSec) <= 45;
    const startLine = rIdx === 0 && flavored ? packLine(packId, 'start') : null;
    if (shortRound) {
      await speakOrDelay(`Round ${rIdx + 1}.`, 500, { voice, ...vOpts });
    } else {
      await speakOrDelay(`${startLine ? `${startLine} ` : ''}Round ${rIdx + 1}. ${focus}.${cur?.coach_prompt ? ` ${cur.coach_prompt}` : ''}`, 1200, { voice, ...vOpts });
    }
    if (aborted()) return;

    setCountdown('GO');
    setCountdownSub('');
    await speakOrDelay('Go!', 600, { voice, ...vOpts });
    if (aborted()) return;

    setCountdown(null);
    setCountdownSub('');
  }, [rounds, cfg.voiceOn, packId, vOpts, flavored, baseRoundSec]);

  // Close out the session: resolve a ghost battle (if racing), speak the closing
  // line, then hand back to the host via onEnd. Called either straight after the
  // final bell, or after the end-of-session finisher (spec 27 B2) completes.
  const endNow = useCallback((integrityResult) => {
    let ghostDelay = 1500;
    if (ghost) {
      // A race fought to the final bell has started, however short its rounds.
      markRaceStarted('fight', ghost);
      const { result, headline } = finishGhostBattle(ghost, {
        totalStrikes: thrownRef.current,
        bestRound: Math.max(0, ...perRoundStrikesRef.current),
        completionSec: workElapsedRef.current,
        // Item 11c — the result screen shows your round breakdown, so bank it
        // with the battle. The ghost has no per-round data (GhostRecord keeps
        // 10s buckets, not rounds), which is why the screen compares totals and
        // best round rather than inventing a round-for-round matchup.
        perRoundStrikes: [...perRoundStrikesRef.current],
      });
      setGhostVerdict({ outcome: result.outcome, headline });
      ghostDelay = 3600;
      // Queued behind the closing line (priority 3, no pre-empt) so both are heard.
      if (cfg.voiceOn) later(() => speakAsync(result.outcome === 'victory' ? 'Ghost defeated.' : result.outcome === 'defeat' ? 'The ghost takes this one. Run it back.' : 'Dead heat. A draw.', { ...vOpts, priority: 3 }), 1400);
    }
    // The closing line queues behind a "Rush held" verdict at the final bell
    // instead of cutting it, and the graceful stop lets it run on into the
    // summary rather than cutting it at 1.5 s (voice audit FIGHT-05).
    later(() => { if (cfg.voiceOn) speakAsync((flavored && packLine(packId, 'done')) || getCoachCopy('fightComplete'), { ...vOpts, priority: 3 }); }, 400);
    later(() => { stopVoiceSession({ graceful: true }); onEnd(rounds, cfg, cfg.rounds, integrityResult, { thrown: thrownRef.current, motionUsed: motionRef.current, ...verdictStats(), ...(ghost ? { ghostBattled: true } : {}) }); }, ghostDelay);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ghost, cfg, vOpts, flavored, packId, rounds, onEnd]);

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
      return;
    }

    let cancelled = false;
    const start = async () => {
      unlockAudio();
      if (cfg.voiceOn) await primeSpeech();
      if (!cancelled) runIntro(roundIdx);
    };
    start();
    // On unmount after the final bell the closing line is still being said:
    // leave it (endNow stopped the session gracefully).
    return () => { cancelled = true; if (!doneRef.current) cancelSpeech(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundIdx]);

  useEffect(() => {
    // slamOpen holds the clock: the 49c cutscene must not burn round time.
    if (paused || done || countdown !== null || slamOpen) return;
    const id = setInterval(() => setRemaining(r => Math.max(0, r - 1)), 1000);
    return () => clearInterval(id);
  }, [paused, done, countdown, slamOpen]);

  useEffect(() => {
    if (phase !== 'round' || paused || done || countdown !== null) return;
    if (cfg.encouragement === 'off' || !cfg.voiceOn) return;
    const elapsed = roundSec - remaining;
    if (inBurstHold(elapsed)) return;
    const schedule = encourageSchedule.current;
    for (const t of schedule) {
      if (elapsed === t && !encourageFiredSet.current.has(t)) {
        encourageFiredSet.current.add(t);
        const quote = pickEncouragement(discipline, elapsed, roundSec, encourageUsedIds.current);
        if (quote) {
          encourageUsedIds.current.add(quote.id);
          setCaptionText(quote.text);
          speakAsync(quote.text, { rate: 0.95, priority: 1, dropIfBusy: true });
        }
        break;
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, phase, paused, done, countdown]);

  useEffect(() => {
    if (doneRef.current || remaining > 0) {
      // Ghost recording tick: advance the WORK clock and timestamp new strikes.
      if (phaseRef.current === 'round' && !doneRef.current) {
        workElapsedRef.current += 1;
        const delta = thrownRef.current - lastThrownAtTickRef.current;
        if (delta > 0) for (let i = 0; i < delta; i++) strikeTimesRef.current.push(workElapsedRef.current);
        lastThrownAtTickRef.current = thrownRef.current;
      }
      if (phaseRef.current === 'round' && !doneRef.current) {
        if (!rushRef.current) {
          baseSecRef.current += 1;
          baseStrikesRef.current += thrownRef.current - lastVerdictThrownRef.current;
        }
        lastVerdictThrownRef.current = thrownRef.current;
      }
      // Boss finale — a block round can carry its own rush spec; it activates
      // the surge even when the athlete didn't toggle Rush Mode on.
      const roundRush = rounds[roundIdxRef.current]?.rush;
      const rushPatternNow = roundRush?.pattern || cfg.rushPattern || 'endRound';
      if (phaseRef.current === 'round' && (cfg.rushMode || roundRush)) {
        const elapsed = roundSec - remaining;
        const wantRush = isRushAt(rushPatternNow, elapsed, remaining, roundSec, roundIdxRef.current);
        if (wantRush && !rushRef.current) {
          setRush(true);
          setShowRushOverlay(true);
          rushWinRef.current = { startCount: thrownRef.current, startSec: elapsed };
          if (cfg.voiceOn && !rushSpoken.current) {
            rushSpoken.current = true;
            playRiser();
            // A SUPER (concept rounds) names itself and calls its one combo.
            const sup = rounds[roundIdxRef.current]?.super;
            speakAsync(sup ? `Super! ${sup.name}!` : RUSH_ACTIVATION, { priority: 3, preempt: true });
            rushVoice.current.reset();
            rushCueIn.current = sup ? 2 : nextCueDelaySec();
          }
        } else if (!wantRush && rushRef.current) {
          setRush(false);
          setShowRushOverlay(false);
          rushSpoken.current = false;
          closeRush(elapsed);
          // "Rush mode complete" only makes sense if there's session left — at
          // the final bell the bell itself is the closing statement.
          const moreToCome = remaining > 3 || roundIdxRef.current + 1 < cfg.rounds;
          if (cfg.voiceOn && moreToCome) speakAsync(RUSH_COMPLETE, { priority: 2 });
        }

        // Push cues while the surge runs, spaced 8-10s, never during the
        // final-10s number countdown.
        if (rushRef.current && cfg.voiceOn) {
          rushCueIn.current -= 1;
          const inFinalCountdown = rushPatternNow.startsWith('end') && remaining <= 10;
          if (rushCueIn.current <= 0) {
            const sup = rounds[roundIdxRef.current]?.super;
            if (sup && remaining > 3) {
              // Supers keep calling through the final count — the combo IS the finish.
              const styled = formatCall(sup.calls[supIdxRef.current % sup.calls.length], loadUserProfile()?.callStyle);
              supIdxRef.current += 1;
              setCurCombo(styled.display);
              speakAsync(styled.speech, { priority: 2, dropIfBusy: true });
              rushCueIn.current = sup.every || 5;
            } else if (!inFinalCountdown && remaining > 3) {
              speakAsync(rushVoice.current.nextLine(), { priority: 1, dropIfBusy: true });
              rushCueIn.current = nextCueDelaySec();
            } else {
              rushCueIn.current = 1;
            }
          }
        }
      }
      // SURPRISE RUSH: the burst call, once, in its round's safe window, only
      // while no other line is being said and no surge runs (else it waits a
      // second and asks again). Said as its one recorded take.
      // Its Rush look ends with its hold (the card closes itself after 1.3 s).
      if (burstRush && !inBurstHold(roundSec - remaining)) setBurstRush(false);
      if (burst.plan && phaseRef.current === 'round' && !doneRef.current) {
        const elapsed = roundSec - remaining;
        const d = burst.decide({
          roundIdx: roundIdxRef.current, elapsedSec: elapsed,
          inRound: countdown === null && !paused && !slamOpen,
          busy: isSpeechBusy(), rushActive: rushRef.current,
        });
        if (d === 'fire') {
          burst.markFired();
          burstHoldRef.current = burstHold(roundIdxRef.current, elapsed);
          setBurstRush(true); setShowRushOverlay(true); playRiser();
          setCaptionText(burst.plan.line);
          setBurstCalling(true);
          Promise.resolve(speakAsync(burst.plan.line, { priority: 2 })).finally(() => setBurstCalling(false));
        }
      }
      // The closing count: ten seconds on a real round, three on a short one
      // (a 20 s Tabata round was half counting).
      const countFrom = roundSec >= 60 ? 10 : 3;
      if (
        phaseRef.current === 'round' && (cfg.rushMode || roundRush) && rushRef.current &&
        rushPatternNow.startsWith('end') &&
        remaining >= 1 && remaining <= countFrom &&
        cfg.voiceOn && !rounds[roundIdxRef.current]?.super && lastRushCountdownSecond.current !== remaining
      ) {
        lastRushCountdownSecond.current = remaining;
        speakAsync(String(remaining), { priority: 3, preempt: true });
      }
      // Spec 22 — halfway call on longer rounds (skipped in rush countdowns).
      if (
        phaseRef.current === 'round' && cfg.voiceOn && roundSec >= 90 &&
        remaining === Math.ceil(roundSec / 2) && !rushRef.current &&
        halfwayRef.current !== roundIdxRef.current && !inBurstHold(roundSec - remaining)
      ) {
        halfwayRef.current = roundIdxRef.current;
        speakAsync('Halfway.', { ...vOpts, priority: 2, dropIfBusy: true });
      }
      // Specs/27 B1.5 — cadence-called combos while an arcade round runs.
      if (phaseRef.current === 'round' && countdown === null) {
        const curR = rounds[roundIdxRef.current];
        if (curR?.combos?.length) {
          if (comboRoundRef.current !== roundIdxRef.current) {
            comboRoundRef.current = roundIdxRef.current;
            comboIdxRef.current = 0;
            lastComboAtRef.current = -999;
            setCurCombo(null);
          }
          const comboElapsed = roundSec - remaining;
          const gap = diff === 'hard' ? 7 : diff === 'easy' ? 11 : 9;
          if (comboElapsed >= 2 && remaining > 6 && !rushRef.current &&
              comboElapsed - lastComboAtRef.current >= gap) {
            lastComboAtRef.current = comboElapsed;
            const call = curR.combos[comboIdxRef.current % curR.combos.length];
            comboIdxRef.current += 1;
            // PROMPT N — campaign combos stay words in the data; the athlete's
            // CALL STYLE converts them here (covers Arcade AND Camp).
            const styled = formatCall(call, loadUserProfile()?.callStyle);
            setCurCombo(styled.display);
            if (cfg.voiceOn) speakAsync(styled.speech, { ...vOpts, priority: 2 });
          }
        }
        // Multiple opponents: on a cadence, pivot to the next bag / opponent.
        if (curR?.multi) {
          if (switchRoundRef.current !== roundIdxRef.current) {
            switchRoundRef.current = roundIdxRef.current;
            lastSwitchAtRef.current = 0;
          }
          const el = roundSec - remaining;
          if (el >= 6 && remaining > 5 && !rushRef.current && el - lastSwitchAtRef.current >= switchGapSec(diff) && el !== lastComboAtRef.current) {
            lastSwitchAtRef.current = el;
            const sw = nextSwitchCall();
            setCurCombo(sw.display);
            later(() => setCurCombo(c => (c === sw.display ? null : c)), 2500);
            if (cfg.voiceOn) speakAsync(sw.speech, { ...vOpts, priority: 2, preempt: true });
          }
        }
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
      closeRound(roundIdxRef.current + 1 >= cfg.rounds);
      lastRushCountdownSecond.current = null;
      if (roundIdxRef.current + 1 >= cfg.rounds) {
        if (!roundEndBellPlayedRef.current) {
          roundEndBellPlayedRef.current = true;
          playBell(3);
        }
        setDone(true);
        const integrityResult = integrity.finalize({ thrown: thrownRef.current, motionUsed: motionRef.current });
        // Ghost Battles — close the last round, save this run as a ghost when
        // it's verified, and (if racing) resolve the battle at the final bell.
        perRoundStrikesRef.current.push(thrownRef.current - roundStartThrownRef.current);
        // A restored run has lost its strike times, so it would save a thin ghost: skip it.
        const ghostVerified = (!integrityResult || integrityResult.isFullyValid) && thrownRef.current > 0 && initialResumeData?.carry == null;
        recordGhostFromSession({
          mode: cfg.mode === 'Just Train' ? 'just_train' : 'fight_focus', discipline, difficulty: diff,
          roundsConfig: { rounds: cfg.rounds, roundSec, restSec: cfg.restSec },
          strikeTimesSec: strikeTimesRef.current, totalSec: Math.max(1, workElapsedRef.current),
          perRoundStrikes: perRoundStrikesRef.current, completionSec: workElapsedRef.current,
          verified: ghostVerified,
        });
        // Spec 27 B2 — run the bodyweight finisher (if any) before the close.
        if (finishers.length) {
          endArgsRef.current = integrityResult;
          const f0 = finishers[0];
          setFinisher({ idx: 0, remaining: f0.work_sec });
          if (cfg.voiceOn) later(() => speakAsync(`Finisher. ${f0.movement}. ${f0.work_sec} seconds. Go!`, { ...vOpts, priority: 3, preempt: true }), 300);
        } else {
          endNow(integrityResult);
        }
      } else {
        if (!roundEndBellPlayedRef.current) {
          roundEndBellPlayedRef.current = true;
          playBell(2);
        }
        // Ghost recording — bank this round's strikes before the rest phase.
        perRoundStrikesRef.current.push(thrownRef.current - roundStartThrownRef.current);
        roundStartThrownRef.current = thrownRef.current;
        const restNow = restSecOf(roundIdxRef.current);
        if (restNow <= 0) {
          // ROUND REST 0: straight into the next round's count-in. A 0 s rest
          // used to set a clock that was already at 0, so nothing ticked and
          // the ring sat at REST 00:00 for ever (voice audit FIGHT-07).
          const cl = takeCleanLine();
          if (cl && cfg.voiceOn) speakAsync(cl.trim(), { priority: 2 });
          setPhase('round');
          integrity.startUnit('rounds');
          setRoundIdx(i => i + 1);
        } else {
          const cleanLine = takeCleanLine();
          setPhase('rest');
          setRemaining(restNow);
          // Rest + next-up (spec 22): name the coming round so nothing needs reading.
          const nxt = rounds[roundIdxRef.current + 1];
          later(() => { if (cfg.voiceOn) speakAsync(`${cleanLine}${(flavored && packLine(packId, 'rest')) || 'Rest.'}${nxt?.round_title ? ` Up next: ${nxt.round_title}.` : ''}`, { ...vOpts, priority: 2 }); }, 400);
        }
      }
    } else {
      setPhase('round');
      integrity.startUnit('rounds');
      setRoundIdx(i => i + 1);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining]);

  // Spec 27 B2 — finisher countdown: each burst runs its work_sec, then advances
  // to the next finisher or closes the session via endNow.
  useEffect(() => {
    if (!finisher || paused) return;
    if (finisher.remaining <= 0) {
      const next = finisher.idx + 1;
      if (next < finishers.length) {
        const fn = finishers[next];
        playBell(1);
        setFinisher({ idx: next, remaining: fn.work_sec });
        if (cfg.voiceOn) speakAsync(`${fn.movement}. ${fn.work_sec} seconds. Go!`, { ...vOpts, priority: 3, preempt: true });
      } else {
        playBell(2);
        setFinisher(null);
        endNow(endArgsRef.current);
      }
      return;
    }
    if (finisher.remaining <= 3) playBeep();
    const id = setTimeout(() => setFinisher(f => (f ? { ...f, remaining: f.remaining - 1 } : f)), 1000);
    return () => clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finisher, paused]);

  const handleRewind = () => {
    cancelSpeech();
    roundVersion.current++;
    setRush(false);
    lastRushCountdownSecond.current = null;
    lastBeepSecondRef.current = null;
    roundStartBellPlayedRef.current = false;
    roundEndBellPlayedRef.current = false;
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
    if (phase === 'round' && remaining > 0) cutRoundsRef.current += 1;
    roundVersion.current++;
    const actionResult = integrity.recordAction('next');
    if (actionResult.suspicious) {
      setRapidWarning(actionResult.message);
      later(() => setRapidWarning(null), 2500);
    }
    if (roundIdx + 1 < cfg.rounds) {
      integrity.completeUnit();
      setRush(false);
      closeRush(roundSec - remaining);
      closeRound(false);
      { const cl = takeCleanLine(); if (cl && cfg.voiceOn) speakAsync(cl.trim(), { priority: 1, dropIfBusy: true }); }
      roundStartBellPlayedRef.current = false;
      roundEndBellPlayedRef.current = false;
      setPhase('round');
      integrity.startUnit('rounds');
      setRoundIdx(i => i + 1);
    } else {
      // FINISH on the last round: still run the end-of-session finisher (spec 27
      // B2) before closing, so tapping FINISH doesn't skip it.
      setDone(true);
      const integrityResult = integrity.finalize({ thrown: thrownRef.current, motionUsed: motionRef.current });
      if (finishers.length) {
        endArgsRef.current = integrityResult;
        const f0 = finishers[0];
        setFinisher({ idx: 0, remaining: f0.work_sec });
        if (cfg.voiceOn) later(() => speakAsync(`Finisher. ${f0.movement}. ${f0.work_sec} seconds. Go!`, vOpts), 300);
      } else {
        endNow(integrityResult);
      }
    }
  };

  // A session restored after a reload or a tab switch opens paused and has
  // never claimed this document's audio or speech engine; its first RESUME is
  // the tap that can (voice audit A6).
  const coldResumeRef = useRef(!!initialPaused);
  const handlePause = () => {
    if (!paused) {
      cancelSpeech();
      integrity.pause();
      if (phaseRef.current === 'round') pausesThisRoundRef.current += 1;
    } else {
      integrity.resume();
      unlockAudio();
      if (cfg.voiceOn) {
        const cold = coldResumeRef.current;
        coldResumeRef.current = false;
        primeSpeech().then(() => {
          if (!cold || doneRef.current) return;
          const cur = rounds[Math.min(roundIdxRef.current, rounds.length - 1)];
          const line = phaseRef.current === 'rest' ? 'Rest.' : `Round ${roundIdxRef.current + 1}. ${cur?.round_title || 'Free flow'}.`;
          speakAsync(line, { ...vOpts, priority: 2 });
        }).catch(() => {});
      }
    }
    setPaused(p => !p);
  };

  // Auto-pause when the app is backgrounded (honest pause, not a cheat flag).
  useAutoPauseOnHidden(!paused && !done && countdown === null && !finisher, handlePause, integrity);

  const handleEndConfirm = () => {
    stopVoiceSession();
    roundVersion.current++;
    const completed = Math.min(phase === 'rest' ? roundIdx + 1 : roundIdx, cfg.rounds);
    const integrityResult = integrity.finalize({ thrown: thrownRef.current, motionUsed: motionRef.current });
    onEnd(rounds, cfg, completed, integrityResult, { thrown: thrownRef.current, motionUsed: motionRef.current, ...verdictStats() });
  };

  // Floating mini-player — same painted window as Combo Coach.
  const miniFrame = useCallback(() => {
    const resting = phase === 'rest';
    const total = resting ? (cfg.restSec || 60) : roundSec;
    return {
      phase: paused ? 'paused' : resting ? 'rest' : 'work',
      clock: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`,
      progress: total ? 1 - remaining / total : 0,
      exIdx: roundIdx + 1,
      exTotal: cfg.rounds,
      name: resting ? 'REST' : (curCombo || discipline),
      prescription: `${discipline} · ${cfg.difficulty || ''}`.trim(),
      nextName: resting ? `ROUND ${roundIdx + 2}` : null,
      segments: Array.from({ length: cfg.rounds }, (_, i) => (
        i < roundIdx ? 'done' : i === roundIdx ? 'current' : 'todo'
      )),
    };
  }, [remaining, roundIdx, cfg.rounds, cfg.restSec, cfg.difficulty, roundSec, phase, curCombo, paused, discipline]);
  const mini = useMiniPlayer(miniFrame, !done);

  const isFinalRound = roundIdx + 1 >= cfg.rounds;
  const maxTime = phase === 'rest' ? restSecOf(roundIdx) : roundSec;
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
  const cur = rounds[roundIdx];
  const tip = getTipPosition(offset, circ, RING_R, cx, cy);
  const dangerPulse = phase === 'round' && remaining <= 30 && remaining > 0;
  const last10 = phase === 'round' && remaining <= 10 && remaining > 0;
  const stripeClass = dangerPulse ? 'danger-stripes' : rushLook ? 'rush-stripes' : '';

  // Wall time in the session, intros included — the derived sum of rounds
  // and rests left the 3-2-1 and the round call off the ELAPSED line, so it
  // read 0:30 after almost a minute.
  const totalElapsed = sessionElapsed;
  const elapsedMins = Math.floor(totalElapsed / 60);
  const elapsedSecs = totalElapsed % 60;
  const roundsLeft = cfg.rounds - roundIdx - (phase === 'rest' ? 1 : 0);

  return (
    <PhoneFrame useBrandBg extraClass={stripeClass}>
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
            color: countdown === 'GO' ? '#22c55e' : GOLD,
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

      {/* Spec 27 B2 — end-of-session finisher overlay */}
      {finisher && finishers[finisher.idx] && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 130, background: 'rgba(10,0,20,0.94)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 20px' }}>
          <div style={{ fontFamily: "'Press Start 2P',monospace", fontSize: 10, color: '#f59e0b', letterSpacing: '0.1em', marginBottom: 16 }}><Emoji>🔥</Emoji> FINISHER {finisher.idx + 1}/{finishers.length}</div>
          <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 24, color: '#fff', textAlign: 'center', marginBottom: 12, letterSpacing: '0.04em' }}>{String(finishers[finisher.idx].movement).toUpperCase()}</div>
          <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 76, color: '#f59e0b', lineHeight: 1, textShadow: '0 0 34px rgba(245,158,11,0.7)' }}>{finisher.remaining}</div>
          <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 12, fontWeight: 700, color: '#c4a4d8', letterSpacing: '0.14em', marginTop: 10 }}>SECONDS · GO!</div>
        </div>
      )}

      {/* Danger pulse overlay */}
      {dangerPulse && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none',
          background: 'radial-gradient(ellipse at center, rgba(239,68,68,0.08) 0%, transparent 70%)',
          animation: 'danger-pulse 2s ease-in-out infinite',
        }} />
      )}

      <RushPersistentEffects active={rushLook} remaining={remaining} />
      {showRushOverlay && <RushOverlay onDone={() => setShowRushOverlay(false)} {...(burstRush && !rush ? { subtitle: burst.plan?.line, holdOpen: burstCalling } : {})} />}
      <XpVerdictPlate flash={verdictFlash} />
      {slamOpen && (
        <BossSlam
          bossName={cfg.bossName} round={bossRevealIdx + 1} total={cfg.rounds}
          skippable={!!cfg.bossCleared} onDone={() => setSlamOpen(false)}
        />
      )}

      <style dangerouslySetInnerHTML={{ __html: FF_FIT_CSS }}/>
      {/* One screen (owner, 2026-12-09): the column is the screen's height and
          stops above the BETA row over the tab bar (the locked router adds no
          padding of its own); the ring gives way on a short phone. */}
      <div className="ff-col" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column',
        alignItems: 'center', height: '100dvh', padding: `12px 14px ${PLAYER_LANE}`,
      }}>

        {/* Ghost Battles — live VS strip: you vs the ghost's replay at the same
            point in WORK time. Green when you lead, red when the ghost does. */}
        {ghost && !ghostVerdict && (() => {
          const gCount = Math.round(ghostCountAtTime(ghost, workElapsedRef.current));
          const lead = thrownRef.current - gCount;
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderRadius: 10, padding: '6px 12px', marginBottom: 6, background: 'rgba(20,6,40,0.85)', border: '1px solid rgba(176,106,255,0.5)' }}>
              <span style={{ font: "900 10px 'Orbitron',sans-serif", color: '#fff' }}>YOU {thrownRef.current}</span>
              <span style={{ font: "800 8px 'Orbitron',sans-serif", color: '#9a90b8' }}>VS</span>
              <span style={{ font: "900 10px 'Orbitron',sans-serif", color: '#c9a6ff' }}>👻 {gCount}</span>
              <span style={{ marginLeft: 'auto', font: "900 9px 'Orbitron',sans-serif", color: lead >= 0 ? '#22c55e' : '#ef4444' }}>{lead >= 0 ? `▲ +${lead}` : `▼ ${lead}`}</span>
            </div>
          );
        })()}

        {/* Ghost verdict — the final-bell beat before the summary screen */}
        {ghostVerdict && (
          <div style={{ position: 'absolute', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(6,0,14,0.82)' }}>
            <div style={{ textAlign: 'center', padding: '22px 26px', borderRadius: 16, border: `1.5px solid ${ghostVerdict.outcome === 'victory' ? 'rgba(34,197,94,0.7)' : ghostVerdict.outcome === 'defeat' ? 'rgba(239,68,68,0.7)' : 'rgba(253,224,71,0.6)'}`, background: 'rgba(14,4,28,0.96)', boxShadow: '0 18px 50px rgba(0,0,0,0.7)' }}>
              <div style={{ fontSize: 34, marginBottom: 6 }}>{ghostVerdict.outcome === 'victory' ? '🏆' : ghostVerdict.outcome === 'defeat' ? '👻' : '🤝'}</div>
              <div style={{ font: "900 15px 'Orbitron',sans-serif", color: ghostVerdict.outcome === 'victory' ? '#22c55e' : ghostVerdict.outcome === 'defeat' ? '#fca5a5' : '#fde047', letterSpacing: '0.06em' }}>
                {ghostVerdict.outcome === 'victory' ? 'GHOST DEFEATED' : ghostVerdict.outcome === 'defeat' ? 'GHOST WINS' : 'DEAD HEAT'}
              </div>
              <div style={{ font: "700 10px 'Rajdhani',sans-serif", color: '#c4a4d8', marginTop: 6 }}>{ghostVerdict.headline}</div>
              {ghostVerdict.outcome === 'victory' && <div style={{ font: "800 9px 'Orbitron',sans-serif", color: '#fde047', marginTop: 8 }}>+75 BONUS XP</div>}
            </div>
          </div>
        )}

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
            color: GOLD, letterSpacing: '0.12em',
            textShadow: '0 0 10px rgba(253,224,71,0.3)',
          }}>{cfg.mode === 'Just Train' ? 'JUST TRAIN' : 'FIGHT FOCUS'}</div>
          <div style={{ width: 30 }}/>
        </div>

        {/* Boss finale — the persisting boss HP bar; every cleared round chips it. */}
        {cfg.bossFinale && (
          <div style={{ width: '100%', marginBottom: 7 }}>
            <BossHpBar bossName={cfg.bossName} total={cfg.rounds} cleared={done ? cfg.rounds : roundIdx + (phase === 'rest' ? 1 : 0)}/>
          </div>
        )}

        {/* Status chips (design 13a) */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginBottom: 'var(--ff-gap, 7px)' }}>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#facc15', border: '1px solid rgba(253,224,71,0.5)', borderRadius: 6, padding: '4px 9px', letterSpacing: '0.04em' }}>
            ROUND {roundIdx + 1}/{cfg.rounds}
          </span>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#c4a4d8', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 6, padding: '4px 9px', letterSpacing: '0.04em' }}>
            {String(discipline).toUpperCase()}
          </span>
          {/* Just Train has no difficulty — it's a plain timer — so no chip. */}
          {cfg.mode !== 'Just Train' && (
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#c4a4d8', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 6, padding: '4px 9px', letterSpacing: '0.04em' }}>
              {String(cfg.difficulty).toUpperCase()}
            </span>
          )}
        </div>

        {/* 1.4 — live motion strike counter */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--ff-gap, 6px)', minHeight: 22 }}>
          <StrikeHud supported={strike.supported} permission={strike.permission} count={thrownNow} onOpen={() => setStrikeSheetOpen(true)}/>
        </div>

        {/* Ring Timer with dimmed art background — responsive so it never clips on
            narrow screens; the SVG viewBox keeps all ring coordinates valid. */}
        <div className="pf-ring-box" style={{ height: 'min(62vw, 250px)', marginBottom: 'var(--ff-gap, 8px)' }}>
        <div className="pf-ring">
          {/* Dimmed ring art behind */}
          <SafeImage
            src="/static/ring-fight.png"
            alt=""
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: 'cover', borderRadius: '50%',
              opacity: 0.2,
              pointerEvents: 'none',
            }}
          />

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
                filter: last10
                  ? `drop-shadow(0 0 18px ${ringColor}) drop-shadow(0 0 36px ${ringColor})`
                  : dangerPulse
                    ? `drop-shadow(0 0 14px ${ringColor}) drop-shadow(0 0 28px ${ringColor})`
                    : `drop-shadow(0 0 8px ${ringColor})`,
                transition: 'stroke-dashoffset 0.9s linear, stroke 0.8s ease, filter 0.8s ease',
                animation: last10 ? 'ring-flash 0.5s ease-in-out infinite alternate' : 'none',
              }} />
            {pct > 0 && pct < 100 && (
              <circle cx={tip.x} cy={tip.y} r={5} fill="#fff"
                stroke={ringColor} strokeWidth="2"
                style={{ filter: `drop-shadow(0 0 10px ${ringColor})` }} />
            )}
          </svg>

          {/* Center content */}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{
              fontFamily: "'Press Start 2P',monospace", fontSize: 9,
              color: phase === 'rest' ? '#7fb0ff' : rushLook ? '#ef4444' : '#facc15',
              letterSpacing: '0.12em', marginBottom: 8, transition: 'color 0.8s ease',
            }}>
              {phase === 'rest' ? '☕ REST' : rushLook ? '⚡ RUSH' : '🔔 WORK'}
            </div>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 'clamp(32px, 18.4cqmin, 46px)',
              color: '#fff', lineHeight: 1, letterSpacing: '0.02em',
              textShadow: `0 0 20px ${ringColor}`,
              transition: 'text-shadow 0.8s ease',
            }}>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </div>
            <div style={{
              fontFamily: "'Orbitron',sans-serif", fontSize: 10, fontWeight: 700,
              color: '#8b83a8', letterSpacing: '0.1em', marginTop: 8,
            }}>
              OF {Math.floor(maxTime / 60)}:{String(maxTime % 60).padStart(2, '0')}
            </div>
            {phase === 'rest' && (
              <div style={{
                fontFamily: "'Rajdhani',sans-serif", fontSize: 12, fontWeight: 600,
                color: '#4f8cff', letterSpacing: '0.1em', marginTop: 4, opacity: 0.9,
              }}>
                NEXT: ROUND {roundIdx + 2}
              </div>
            )}
            {dangerPulse && phase !== 'rest' && roundSec > 45 && (
              <div style={{
                fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 600,
                color: '#ef4444', letterSpacing: '0.2em', marginTop: 4, opacity: 0.85,
              }}>FINAL 30</div>
            )}
          </div>
        </div>
        </div>

        {/* Elapsed / rounds-left line (design 13a) */}
        <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#8b83a8', letterSpacing: '0.05em', marginBottom: 'var(--ff-gap, 7px)', textAlign: 'center' }}>
          ⏱️ {String(elapsedMins).padStart(2, '0')}:{String(elapsedSecs).padStart(2, '0')} ELAPSED · {roundsLeft} ROUND{roundsLeft === 1 ? '' : 'S'} LEFT{cfg.rushMode ? ` · ⚡ ${rushPatternLabel(cfg.rushPattern)}` : ''}
        </div>

        {/* Round indicator dots */}
        <div style={{ display: 'flex', gap: cfg.rounds > 6 ? 4 : 6, justifyContent: 'center', marginBottom: 'var(--ff-gap, 7px)', flexWrap: 'wrap' }}>
          {Array.from({ length: cfg.rounds }, (_, i) => {
            const isCompleted = i < roundIdx;
            const isCurrent = i === roundIdx;
            const compact = cfg.rounds > 6;
            return (
              <div key={i} style={{
                width: compact ? 20 : 24, height: compact ? 20 : 24, borderRadius: compact ? 4 : 5,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: compact ? 8 : 9,
                background: isCurrent ? 'rgba(253,224,71,0.15)' : isCompleted ? 'rgba(253,224,71,0.06)' : 'rgba(255,255,255,0.03)',
                border: isCurrent ? '1.5px solid rgba(253,224,71,0.7)' : isCompleted ? '1px solid rgba(253,224,71,0.25)' : '1px solid rgba(255,255,255,0.08)',
                color: isCurrent ? GOLD : isCompleted ? 'rgba(253,224,71,0.5)' : 'rgba(255,255,255,0.2)',
                boxShadow: isCurrent ? '0 0 8px rgba(253,224,71,0.3)' : 'none',
              }}>
                {i + 1}
              </div>
            );
          })}
        </div>

        {/* Up next chip (design 13a) — during rest the UP NEXT card below says it in full. */}
        {!(phase === 'rest' && rounds[roundIdx + 1]) && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--ff-gap, 7px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(79,140,255,0.1)', border: '1px solid rgba(79,140,255,0.35)', borderRadius: 99, padding: 'var(--ff-chip-pad, 7px) 15px' }}>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: '#7fb0ff', letterSpacing: '0.08em' }}>UP NEXT</span>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 11, fontWeight: 800, color: '#fff' }}>
              {phase === 'rest'
                ? `ROUND ${roundIdx + 2}`
                : roundIdx + 1 < cfg.rounds
                  ? `REST · ${Math.floor(cfg.restSec / 60)}:${String(cfg.restSec % 60).padStart(2, '0')}`
                  : 'FINAL ROUND'}
            </span>
          </div>
        </div>}

        {/* Rest: the next round's focus, so the fighter can read what the
            coach just announced (it was voice-only before). */}
        {phase === 'rest' && rounds[roundIdx + 1] && (
          <div className="anim-fade-up" style={{
            textAlign: 'center', marginBottom: 6, padding: '10px 16px', borderRadius: 10,
            background: 'rgba(10,0,20,0.7)', border: '1px solid rgba(79,140,255,0.4)',
            width: '100%', maxWidth: 340,
          }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 700, color: '#7fb0ff', letterSpacing: '0.14em' }}>UP NEXT · ROUND {roundIdx + 2}</div>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, color: '#fff', fontSize: 15, letterSpacing: '0.08em', marginTop: 5 }}>
              {(rounds[roundIdx + 1].round_title || 'Free flow').toUpperCase()}
            </div>
            {(rounds[roundIdx + 1].coach_prompt || rounds[roundIdx + 1].description) && (
              <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 13, fontWeight: 500, color: C.faint, marginTop: 5 }}>
                {rounds[roundIdx + 1].description && rounds[roundIdx + 1].description !== rounds[roundIdx + 1].coach_prompt ? `${rounds[roundIdx + 1].description} ` : ''}{rounds[roundIdx + 1].coach_prompt || ''}
              </div>
            )}
          </div>
        )}

        {/* Focus command card */}
        {cur && phase === 'round' && countdown === null && (
          <div className="anim-fade-up" style={{
            textAlign: 'center', marginBottom: 6, padding: '8px 16px', borderRadius: 10,
            background: 'rgba(10,0,20,0.7)', border: `1px solid ${ringColor}33`,
            width: '100%', maxWidth: 340,
          }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 700, color: '#fff', fontSize: 12, letterSpacing: '0.1em' }}>
              {cur.round_title.toUpperCase()}
            </div>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 12, fontWeight: 500, color: C.faint, marginTop: 4 }}>
              {cur.coach_prompt}
            </div>
            {curCombo && (
              <div className="anim-fade-up" key={curCombo} style={SWITCH_DISPLAYS.has(curCombo)
                ? { fontFamily: "'Orbitron',sans-serif", fontWeight: 900, color: '#5eead4', fontSize: 22, marginTop: 8, letterSpacing: '0.04em', textShadow: '0 0 18px rgba(94,234,212,0.6)' }
                : { fontFamily: "'Orbitron',sans-serif", fontWeight: 800, color: '#ffd75e', fontSize: 14, marginTop: 6, letterSpacing: '0.06em' }}>
                {curCombo.toUpperCase()}
              </div>
            )}
          </div>
        )}

        {/* Controls (design 13a) */}
        <div style={{ width: '100%', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--ff-ctl-gap, 10px)' }}>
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
