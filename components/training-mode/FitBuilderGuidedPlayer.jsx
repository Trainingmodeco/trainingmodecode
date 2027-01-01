import { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import useBackGuard from './hooks/useBackGuard';
import { createPortal } from 'react-dom';
import PhoneFrame from './PhoneFrame';
import TrainingHeader from './TrainingHeader';
import Embers from './Embers';
import { Play, Check, Square, ChevronsRight, X } from 'lucide-react';
import PlayerTransport from './shared/PlayerTransport';
import { C, fixedColumnBar, NAV_H } from './Styles';
import { FLOAT_BACKDROP, floatPanel } from './shared/BottomSheet';
import { trackSessionStart } from './data/analytics';
import { speakAsync, cancelSpeech, delay, preloadCoachLines } from './voiceCoach';
import { playBeep } from './data/audioEngine';
import { logSetWeight, getLastWeight, defaultWeight, exerciseWeight, stepFor, logBodyweightSets } from './data/weightLog';
import { rowProgression } from './data/builderProgression';
import ExerciseHistorySheet from './shared/ExerciseHistorySheet';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES } from './shared/screenGuides';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ExerciseInfoSheet from './shared/ExerciseInfoSheet';
import { LoopHowToHost } from './shared/loopHowToHost';
import ExerciseLoop from './shared/ExerciseLoop';
import { hasLoop } from './data/exerciseLoops';
import { sideSuffix } from './fit-mode/sideRule';
import ExerciseEditSheet from './shared/ExerciseEditSheet';
import { loadProfile } from './data/userProfile';
import { XP_PER_FIT_EXERCISE } from './data/userStats';
import VoiceMixer from './shared/VoiceMixer';
import useMiniPlayer from './hooks/useMiniPlayer';
import FloatOnLeave from './shared/FloatOnLeave';
import useAutoPauseOnHidden from './hooks/useAutoPauseOnHidden';
import { waitUnpaused, awaitResume } from './shared/pausableWait';
import { encouragementIntervalSec } from './data/coachEncouragement';
import FinishWorkoutConfirm from './shared/FinishWorkoutConfirm';
import { canFinishEarly } from './data/builderFinish';
import swallowNextClick from './shared/swallowNextClick';
import { pressable } from './shared/press';

// Design 34 — voice-guided Workout Builder player (Quick Mission style).
// Cycles through the generated list one set at a time:
//   • Bodyweight reps  → counted out loud on a cadence (speed adjustable).
//   • Weighted reps    → a completion window ("10 reps, 2 minutes to complete")
//                        with "Get into position … Get ready. Lift." — no count.
//   • Timed holds      → same announcer intro, then a timer with 30-second
//                        call-outs and short motivational lines.
//
// Spec 10 (workout map · free select) adds the navigation layer:
//   • a binder tab pinned above the tab bar opens the WORKOUT MAP and pauses;
//   • the map is a full-height sheet where any non-done exercise can be
//     started with a tap (or press-and-hold, the charge fill), skipped with
//     hold+swipe, and reordered with hold+drag — one status model drives
//     every surface;
//   • closing the map auto-resumes with a 3-2-1 count; finishing an
//     exercise toasts the XP and auto-opens the map with the next one glowing.
const GOLD = C.gold;
const VIOLET = '#a855f7';
// SKIPPED is an open invitation, not an error: amber, never red, and never
// struck through.
const SKIP_TONE = '#fb923c';
// A tap this soon after a phase change was aimed at the button that was
// there before it (see tooSoon).
const TAP_GUARD_MS = 400;

// The exercise's looping demo, the hero above the move name. It takes the free height of the centre area (up to
// HERO_MAX), so a tall phone gets a big one, a short phone a small one, and below HERO_MIN there is none (the area is then
// exactly what it was before loops). HERO_GAP sits under the tile, on top of the column's own 14 px gap.
const HERO_MAX = 230;
const HERO_MIN = 84;
const HERO_GAP = 6;
const COL_GAP = 14;

// Gesture constants (spec 8) — one hold, three outcomes.
// Link-position ramp — same spectrum as the builder list, so A2 is the same
// colour in both places.
const CHAIN_COLORS = ['#8b3dff', '#6366f1', '#3b82f6', '#22d3ee', '#14b8a6', '#22c55e', '#fde047', '#ff8a3a', '#ff5733', '#ef4444'];
const HOLD_MS = 250;      // press this long to start the charge
const CHARGE_MS = 700;    // full charge starts the exercise
const MOVE_SLOP = 8;      // px of movement that picks an axis
const SKIP_FRACTION = 0.4; // horizontal travel (of row width) that commits a skip

const QUOTES = [
  'Stay strong. Control the breath.',
  'Lock in. You own this.',
  'Hold the line.',
  'Strong to the finish.',
];

// Where the workout goes next from `from`: the first exercise after it
// (wrapping round) that is neither done nor skipped. With `orSkipped`, when
// only skipped ones are left, the first of those. null = nowhere left to go.
// One rule for every forward move — an exercise finishing, a skip, a chain
// finishing, START on the list — so nothing ever lands on a DONE row.
export function nextOpenIdx(n, from, isDone, isSkipped, orSkipped = false) {
  for (let d = 1; d <= n; d++) { const i = (from + d) % n; if (!isDone(i) && !isSkipped(i)) return i; }
  if (orSkipped) for (let d = 1; d <= n; d++) { const i = (from + d) % n; if (!isDone(i)) return i; }
  return null;
}

const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const sayWindow = (sec) => (sec % 60 === 0 ? `${sec / 60} minute${sec >= 120 ? 's' : ''}` : `${sec} seconds`);

// Classify a generated exercise into one of the three guided modes.
function classify(ex) {
  const repsStr = String(ex.reps || '');
  const hold = repsStr.match(/^(\d+)\s*s$/i);
  if (hold) return { kind: 'hold', seconds: parseInt(hold[1], 10) };
  const nums = repsStr.match(/\d+/g);
  const reps = nums ? parseInt(nums[nums.length - 1], 10) : 10; // top of "4-8"
  if (String(ex.equipment || '').toLowerCase().includes('bodyweight')) {
    return { kind: 'reps', reps };
  }
  // Weighted: time-to-complete window instead of a count (~12s per rep,
  // rounded up to 30s — 10 reps → 2 minutes, as specced).
  const windowSec = Math.max(60, Math.ceil((reps * 12) / 30) * 30);
  return { kind: 'weighted', reps, windowSec };
}

// Spec 7 — weave a reorder around pinned rows: done/skipped rows keep their
// absolute positions; `from` moves to `slot` within the movable subsequence.
// Returns the full list of OLD indices in their NEW order.
// A chain drags as ONE unit, so the weave works on units rather than rows: a
// chain contributes its whole member run, everything else a run of one. With
// units kept intact a drop can never land inside a bracket and split it.
function weaveOrder(n, isLocked, from, slot, membersOf = () => null) {
  const units = [];
  const taken = new Set();
  for (let i = 0; i < n; i++) {
    if (isLocked(i) || taken.has(i)) continue;
    const m = membersOf(i);
    if (m && m.length > 1) {
      const run = m.filter(x => !isLocked(x));
      run.forEach(x => taken.add(x));
      if (run.length) units.push(run);
    } else units.push([i]);
  }
  const fromUnit = units.findIndex(u => u.includes(from));
  if (fromUnit < 0) return Array.from({ length: n }, (_, i) => i);
  const seq = units.filter((_, u) => u !== fromUnit);
  seq.splice(Math.max(0, Math.min(slot, seq.length)), 0, units[fromUnit]);
  const flat = seq.flat();
  const order = [];
  let p = 0;
  for (let i = 0; i < n; i++) order.push(isLocked(i) ? i : flat[p++]);
  return order;
}

// `initialProgress` ({ set, lifted, weight }) puts a remounted player back
// where a skip took it from — the skip's UNDO. `onSetLifted` reports each set
// actually finished inside a chain, where the parent keeps the tally.
export default function FitBuilderGuidedPlayer({ exercises, exerciseIdx, completed = {}, skipped = {}, onCompleteExercise, onJumpExercise, onMarkSkipped, onReorder, onFinishWorkout, onBack, onStop, onSkipExercise, skipTargetOf, onRewindExercise, voiceOn = true, chainCtx = null, chainRoundsMap = {}, onChainNext, onChainRound, onSetLifted, onEditExercise, initialPaused = false, initialProgress = null }) {
  const ex = exercises[exerciseIdx];
  const plan = useMemo(() => classify(ex), [ex]);
  // In a chain each visit runs ONE round of this move, then hands straight
  // over to the next member — the rest belongs to the end of the round.
  const totalSets = chainCtx ? 1 : (ex?.sets || 3);
  const chainLast = chainCtx ? chainCtx.position === chainCtx.members.length - 1 : false;
  const restMax = ex?.restSeconds || parseInt(ex?.rest) || 60;
  // UP NEXT is the next exercise still to do, not simply the next row — the
  // row below may be finished already.
  const upNextIdx = nextOpenIdx(exercises.length, exerciseIdx, (i) => i === exerciseIdx || !!completed[i], (i) => !!skipped[i]);
  const nextExercise = upNextIdx !== null ? exercises[upNextIdx] : null;

  // An UNDONE skip comes back on the set it left, so a set already lifted is
  // not asked for again (and a weighted lift skips its set-1 get-ready).
  const [set, setSet] = useState(() => Math.min(totalSets, Math.max(1, initialProgress?.set || 1)));
  const [phase, setPhase] = useState('intro'); // intro | position | active | rest | getready | done
  const [display, setDisplay] = useState(0);   // rep count OR seconds remaining OR position countdown
  // A session restored after the app was closed comes back held, and waits
  // for the athlete (App.jsx's lifecycle restore).
  const [announcer, setAnnouncer] = useState(initialPaused ? 'Paused — tap ▶ to carry on' : 'Get ready…');
  const [paused, setPaused] = useState(!!initialPaused);
  const [cadenceSec, setCadenceSec] = useState(2);
  const [confirmEnd, setConfirmEnd] = useState(false); // STOP → shared confirm modal
  const [confirmFinish, setConfirmFinish] = useState(false); // FINISH WORKOUT on the completion map
  // WORKOUT MAP sheet: 'complete' mode is the auto slide-up after an exercise
  // finishes — the just-done row flips ✓ and the next one glows.
  const [mapOpen, setMapOpen] = useState(false);
  const [mapMode, setMapMode] = useState('normal'); // 'normal' | 'complete'
  const [glowIdx, setGlowIdx] = useState(null);
  // Skipping the glowing row on the completion map hands the glow on; this
  // remembers where it was, so the skip's UNDO gives it back (see `glow`).
  const [glowWas, setGlowWas] = useState(null);
  const [justDoneIdx, setJustDoneIdx] = useState(null);
  const [toast, setToast] = useState(null);           // { name, xp }
  const [historyOpen, setHistoryOpen] = useState(false); // spec 12 — history sheet
  const [infoOpen, setInfoOpen] = useState(false);       // spec 13 — "what IS this?"
  const [editOpen, setEditOpen] = useState(false);       // ADJUST — sets / reps / rest for this exercise
  const [helpOpen, setHelpOpen] = useState(false);       // the "?" walkthrough
  // Back is armed only where the End prompt is drawn (a hidden prompt would pop up later, unasked).
  useBackGuard(() => setConfirmEnd((c) => !c), !mapOpen && !historyOpen && !infoOpen && !editOpen && !helpOpen);
  const wasRunningRef = useRef(false);                // resume after map close?
  const flowTimers = useRef([]);

  // One status model for every surface (spec: DONE · SKIPPED · NOW · QUEUED).
  // `done` outranks `now` so the just-finished exercise reads ✓ the moment its
  // last set lands, even while it is still the mounted index.
  const statusOf = useCallback((i) => (
    completed[i] || (i === exerciseIdx && phase === 'done') ? 'done'
      : i === exerciseIdx ? 'now'
      : skipped[i] ? 'skipped'
      : 'todo'
  ), [exerciseIdx, completed, skipped, phase]);
  const doneCount = exercises.reduce((a, _, i) => a + (statusOf(i) === 'done' ? 1 : 0), 0);
  // The glow as drawn, and as started when the completion map closes.
  const glow = glowWas !== null && !skipped[glowWas] && !completed[glowWas] ? glowWas : glowIdx;

  // On the map a chain is ONE thing: one bracket, one hold, one swipe, one
  // drag. This resolves any member index to the run it belongs to.
  const chainByIdx = useMemo(() => {
    const runs = {};
    exercises.forEach((e, i) => {
      const cid = e?._chain;
      if (!cid) return;
      (runs[cid] = runs[cid] || []).push(i);
    });
    const out = {};
    Object.entries(runs).forEach(([cid, members]) => {
      if (members.length < 2) return;
      const circuit = members.length >= 3;
      const info = {
        cid, members, circuit,
        rounds: circuit ? (chainRoundsMap[cid] || 3) : (exercises[members[0]]?.sets || 3),
      };
      members.forEach(i => { out[i] = info; });
    });
    return out;
  }, [exercises, chainRoundsMap]);
  const chainOf = useCallback((i) => chainByIdx[i] || null, [chainByIdx]);
  const chainMembersOf = useCallback((i) => chainByIdx[i]?.members || null, [chainByIdx]);

  // Usage: a guided Fit session actually started (not just generated).
  useEffect(() => { trackSessionStart('fitMode'); }, []);

  // Keep the current card centred in the up-next strip as the workout moves.
  const curCardRef = useRef(null);
  useEffect(() => {
    curCardRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [exerciseIdx]);

  // The loop hero. The tile is sized from what the centre area has left once everything else in it is laid out, so it can
  // never push the count, the cadence slider or the buttons, and the area never has to scroll because of it. The rest of
  // the content does not depend on the tile's size (the tile is a fixed-size block of a column that is already
  // as wide as the area), so measuring "area minus the rest" settles in one step.
  const heroAreaRef = useRef(null);
  const heroBodyRef = useRef(null);
  const heroTileRef = useRef(null);
  const heroOn = hasLoop(ex);
  const [heroPx, setHeroPx] = useState(0);
  useLayoutEffect(() => {
    const area = heroAreaRef.current;
    const body = heroBodyRef.current;
    if (!heroOn || !area || !body) { setHeroPx(0); return undefined; }
    const measure = () => {
      const tile = heroTileRef.current;
      const block = tile ? tile.offsetHeight + HERO_GAP + COL_GAP : 0;
      const free = area.clientHeight - (body.offsetHeight - block) - HERO_GAP - COL_GAP;
      const px = Math.min(HERO_MAX, Math.floor(free));
      setHeroPx(px >= HERO_MIN ? px : 0);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(area);
    ro.observe(body);
    return () => ro.disconnect();
  }, [heroOn]);

  // Rest-time weight logger (design 38a) — weighted exercises only.
  const exId = ex?.id || ex?.name || 'exercise';
  const weightUnit = String(loadProfile()?.weightUnit || 'LBS').toUpperCase() === 'KG' ? 'KG' : 'LB';

  // Floating mini-player (PROMPT MP-D, variant A). This is the screen the
  // window was specified against, so it feeds the full content model:
  // position in the workout, the set, the prescription and weight, the phase,
  // and what is coming next.
  const miniFrame = useCallback(() => {
    const resting = phase === 'rest';
    const chaining = !!chainCtx && phase === 'intro';
    const working = phase === 'active';
    const secs = Math.max(0, Number(display) || 0);
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const total = resting ? restMax : (plan.kind === 'hold' ? plan.seconds : plan.windowSec || plan.reps || 1);
    const wt = exerciseWeight(ex);
    return {
      phase: paused ? 'paused' : chaining ? 'chain' : working ? 'work' : resting ? 'rest' : 'rest',
      clock,
      reps: plan.kind === 'reps' && working ? secs : null,
      repsLabel: 'REPS',
      progress: total ? (resting || plan.kind !== 'reps' ? 1 - secs / total : secs / (plan.reps || 1)) : 0,
      exIdx: exerciseIdx + 1,
      exTotal: exercises.length,
      setIdx: set,
      setTotal: totalSets,
      name: ex?.name,
      prescription: [
        `${ex?.sets || totalSets}×${ex?.reps ?? ''}`.replace(/×$/, ''),
        wt ? `${wt.weight} ${weightUnit}` : null,
      ].filter(Boolean).join(' · '),
      nextName: nextExercise?.name,
      chainLabel: chainCtx ? `${chainCtx.label || 'CHAIN'} · ${chainCtx.position + 1}/${chainCtx.members.length}` : null,
      segments: exercises.map((_, i) => (i === exerciseIdx ? 'current' : statusOf(i) === 'done' ? 'done' : 'todo')),
    };
  }, [phase, paused, display, restMax, plan, ex, exerciseIdx, exercises, set, totalSets, nextExercise, chainCtx, statusOf, weightUnit]);
  const mini = useMiniPlayer(miniFrame, phase !== 'done');
  // Honour the athlete's MID-ROUND ENCOURAGEMENT setting during timed holds.
  const encourageEvery = encouragementIntervalSec(loadProfile()?.encouragement);
  // The working weight carries over an UNDONE skip like the set does.
  const [logWeight, setLogWeight] = useState(initialProgress?.weight || 0);
  const [logSaved, setLogSaved] = useState(false);

  // Design 39 — "get ready" load callout before a weighted exercise's first set.
  const prevWeight = getLastWeight(exId);   // last logged session (the "last time")
  // Spec 11 — the progression suggestion PRE-LOADS the big number (acceptance:
  // "the get-ready number equals the suggested load").
  const progRef = useRef(plan.kind === 'weighted' ? rowProgression(ex) : null);
  const [readyWeight, setReadyWeight] = useState(() => initialProgress?.weight || progRef.current?.suggested || exerciseWeight(ex)?.weight || defaultWeight(weightUnit));
  const [changeWtOpen, setChangeWtOpen] = useState(false);
  const readyWeightRef = useRef(readyWeight);
  const startLiftRef = useRef(null);
  const wStep = stepFor(weightUnit);
  useEffect(() => { readyWeightRef.current = readyWeight; }, [readyWeight]);
  // The working weight is one value shared by get-ready + the rest logger.
  useEffect(() => { if (logWeight > 0) readyWeightRef.current = logWeight; }, [logWeight]);
  const waitForStart = (version) => new Promise(res => { startLiftRef.current = { version, res }; });

  const versionRef = useRef(0);
  // True while the final set's completion sequence is in flight — blocks
  // repeated SET DONE / SKIP taps from re-firing it (see finishSet).
  const finishingRef = useRef(false);
  // Set by a skip: this player is about to be replaced, and its "Skipping to
  // …" line has to outlive it (the unmount would otherwise cancel it 14ms in).
  const handOffRef = useRef(false);
  const pausedRef = useRef(!!initialPaused);
  // Sets of THIS exercise actually finished (counted out, window run, or SET
  // DONE). The last SKIP SET only counts the exercise as done if one was.
  const liftedRef = useRef(initialProgress?.lifted || 0);
  const cadenceRef = useRef(cadenceSec);
  const logWeightRef = useRef(initialProgress?.weight || 0);
  const logSavedRef = useRef(false);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { cadenceRef.current = cadenceSec; }, [cadenceSec]);
  useEffect(() => { logWeightRef.current = logWeight; }, [logWeight]);
  useEffect(() => { logSavedRef.current = logSaved; }, [logSaved]);

  const saveLoggedWeight = useCallback((setIndex) => {
    if (logSavedRef.current || !Number.isFinite(logWeightRef.current) || logWeightRef.current <= 0) return;
    logSetWeight({ exerciseId: exId, setIndex, weight: logWeightRef.current, unit: weightUnit, reps: plan.reps || null });
    setLogSaved(true);
  }, [exId, weightUnit, plan]);

  // Every move's name and the lines around it, fetched at START
  // (preloadCoachLines), so each plays on time from the recorded voice.
  useEffect(() => {
    if (!voiceOn) return;
    const lines = ['3', '2', '1', 'Get ready. Go.', '30 seconds.', 'Set complete.', 'Superset complete.', 'Circuit complete.'];
    for (let n = 1; n <= 30; n++) lines.push(String(n));
    for (const ex of exercises || []) {
      if (!ex || !ex.name) continue;
      lines.push(`${ex.name}.`, `${ex.name} complete.`, `Skipping to ${ex.name}.`, `Back to ${ex.name}.`);
    }
    preloadCoachLines(lines);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const say = useCallback((text, opts) => {
    setAnnouncer(text);
    if (voiceOn) speakAsync(text, opts);
  }, [voiceOn]);

  // 3-2-1 count-in — the map closes into this before the workout resumes or a
  // freely-selected exercise starts (spec 2 + 4).
  const countIn = useCallback(async () => {
    for (const n of ['3', '2', '1']) {
      setAnnouncer(n);
      playBeep();
      if (voiceOn) speakAsync(n, { rate: 1.35 });
      await delay(650);
    }
  }, [voiceOn]);

  // Wait helper that respects pause and version-cancellation.
  const waitSec = useCallback(async (version, seconds, onTick) => {
    let remaining = seconds;
    while (remaining > 0) {
      if (versionRef.current !== version) return false;
      if (pausedRef.current) { await delay(120); continue; }
      onTick?.(remaining);
      await delay(1000);
      remaining -= 1;
    }
    onTick?.(0);
    return versionRef.current === version;
  }, []);

  // Spec 6 — an exercise's LAST set just landed: mark it done (no auto-advance;
  // the map owns navigation now), toast the exact XP the summary will bank,
  // then auto-slide the map up with the next exercise glowing.
  const finishExercise = useCallback(() => {
    versionRef.current += 1;      // stop the runner cleanly
    setPhase('done');
    setDisplay(0);
    // Spec 12 — bodyweight completions log too (weight 0), so the history
    // sheet can chart a reps trend. Weighted sets already log via the rest
    // logger; timed holds have no rep story to tell.
    if (plan.kind === 'reps') logBodyweightSets({ exerciseId: exId, sets: totalSets, reps: plan.reps });
    onCompleteExercise?.();
    setJustDoneIdx(exerciseIdx);
    setToast({ name: ex.name, xp: XP_PER_FIT_EXERCISE });
    // Next glow target: first queued after this one (wrapping); if the only
    // rows left were skipped, offer the first of those. Only DONE is permanent.
    const target = nextOpenIdx(exercises.length, exerciseIdx, (i) => i === exerciseIdx || !!completed[i], (i) => !!skipped[i], true);
    flowTimers.current.forEach(clearTimeout);
    // Nothing open or skipped left: the toast has its beat, then the parent
    // takes the workout to the session summary (not back to the list).
    if (target === null) {
      flowTimers.current = [setTimeout(() => onFinishWorkout?.(), 1600)];
      return;
    }
    flowTimers.current = [
      setTimeout(() => { setGlowIdx(target); setGlowWas(null); setMapMode('complete'); setMapOpen(true); }, 1200),
      setTimeout(() => setToast(null), 2600),
    ];
  }, [exerciseIdx, ex, exercises.length, completed, skipped, onCompleteExercise, onFinishWorkout, plan, exId, totalSets]);

  // Late-tap guard. The controls are pinned to one footer, so nothing jumps,
  // but a slot still changes meaning between phases (SKIP REST → SKIP SET,
  // START — LIFT → SET DONE) and a new exercise mounts a fresh strip. A tap
  // inside TAP_GUARD_MS of that was aimed at the button that was there
  // before, so the controls that throw work away ignore it. START — LIFT is
  // never guarded: it is the deliberate tap that ends the get-ready.
  // Layout effect: stamped before the new buttons are painted, so no tap can
  // beat it.
  const phaseAtRef = useRef(0);
  useLayoutEffect(() => { phaseAtRef.current = performance.now(); }, [phase, exerciseIdx]);
  const tooSoon = () => performance.now() - phaseAtRef.current < TAP_GUARD_MS;

  const finishSet = useCallback(async (version) => {
    if (versionRef.current !== version) return;
    // Beta find: rapid SET DONE taps on the FINAL set each re-entered this
    // path during the 900ms completion delay — every tap wrote another
    // weight-log entry and restarted (so postponed) the completion. Once the
    // final set's finish sequence starts, further taps are ignored.
    if (finishingRef.current) return;
    if (set >= totalSets) finishingRef.current = true;
    liftedRef.current += 1;
    // Each chain member is its own player for one set, so the chain's tally
    // of sets actually lifted lives in the parent.
    if (chainCtx) onSetLifted?.();
    const finishedSet = set;
    // Arm the rest-time weight logger for weighted lifts: auto-fill from the
    // last logged load (this session or a previous one), else a placeholder.
    if (plan.kind === 'weighted') {
      // Prefer the working weight already set (get-ready or a prior set) so it
      // carries across sets; else the last logged load, else a placeholder.
      const w = logWeightRef.current > 0 ? logWeightRef.current : (getLastWeight(exId)?.weight || defaultWeight(weightUnit));
      // Set refs directly too — the last-set path saves before effects flush.
      setLogWeight(w); logWeightRef.current = w;
      setLogSaved(false); logSavedRef.current = false;
    }
    // ── Chain flow ────────────────────────────────────────────────────────
    // Mid-chain there is NO rest: the whole point is going straight in. Rest
    // belongs to the end of a round, and a circuit loops the round.
    if (chainCtx) {
      if (!chainLast) {
        const nextName = exercises[chainCtx.members[chainCtx.position + 1]]?.name;
        setPhase('done');
        setAnnouncer('GO STRAIGHT IN');
        say(nextName ? `Straight into ${nextName}. No rest.` : 'Straight into the next move.');
        await delay(1100);
        if (versionRef.current !== version) return;
        live.current.onChainNext?.();
        return;
      }
      if (chainCtx.round < chainCtx.rounds) {
        setPhase('rest');
        say(`Round ${chainCtx.round} complete. Rest ${sayWindow(restMax)}.`);
        const restOk = await waitSec(version, restMax, (r) => setDisplay(r));
        if (!restOk) return;
        live.current.onChainRound?.();
        return;
      }
      say(`${chainCtx.circuit ? 'Circuit' : 'Superset'} complete.`);
      await delay(900);
      if (versionRef.current !== version) return;
      live.current.onChainRound?.();      // last round → parent marks every member done
      return;
    }

    if (set < totalSets) {
      setPhase('rest');
      say(`Set complete. Rest ${sayWindow(restMax)}.`);
      const ok = await waitSec(version, restMax, (r) => setDisplay(r));
      // Rest ran out without an explicit save → auto-save the shown value.
      if (plan.kind === 'weighted') saveLoggedWeight(finishedSet);
      if (!ok) return;
      setSet(s => s + 1);
      setPhase('intro');
    } else {
      if (plan.kind === 'weighted') saveLoggedWeight(finishedSet);
      say(`${ex.name} complete.`);
      await delay(900);
      if (versionRef.current !== version) return;
      live.current.finishExercise();
    }
  }, [set, totalSets, restMax, ex, plan, exId, weightUnit, say, waitSec, saveLoggedWeight, chainCtx, chainLast, onSetLifted, exercises]);

  // The latest callbacks, for everything the set runner calls after an await.
  // A set runs for seconds at a time (a count, a window, a rest) on closures
  // taken when it started; a skip made on the map meanwhile was invisible to
  // them, so a set that then ended on its own glowed — or, in a chain, landed
  // on — the exercise just skipped. Refreshed after every render.
  const live = useRef({});
  useLayoutEffect(() => { live.current = { finishSet, finishExercise, onChainNext, onChainRound }; });

  // Stable invalidator so effect cleanups don't read the ref directly.
  const invalidate = useCallback(() => { versionRef.current += 1; }, []);

  // Per-set runner — announces the intro, then drives the mode. Keyed on the
  // set/exercise only: `phase` is pure UI state, so mid-set phase changes
  // (intro → active) must NOT restart or invalidate the running loop.
  // A reorder changes `exerciseIdx` (same exercise, new position) while the
  // map holds the player paused — so the runner FIRST waits out the pause,
  // keeping any restart silent until the 3-2-1 releases it.
  useEffect(() => {
    const version = ++versionRef.current;
    finishingRef.current = false; // a new set/exercise re-arms SET DONE

    // In a chain the unit of work is a ROUND of the bracket, not a set of this
    // one move — "set 1 of 1" would sound wrong four rounds in a row.
    const unit = chainCtx ? `Round ${chainCtx.round} of ${chainCtx.rounds}` : `Set ${set} of ${totalSets}`;

    const run = async () => {
      if (pausedRef.current) {
        const ok = await awaitResume({ isPaused: () => pausedRef.current, isStale: () => versionRef.current !== version });
        if (!ok) return;
      }
      setPhase('intro');
      setDisplay(0);
      if (plan.kind === 'reps') {
        say(`${ex.name}. ${unit}. ${plan.reps} reps, on my count.`);
        await delay(2600);
        if (versionRef.current !== version) return;
        setPhase('active');
        setDisplay(0);
        const stale = () => versionRef.current !== version;
        const isPaused = () => pausedRef.current;
        for (let i = 1; i <= plan.reps; i++) {
          // Counts only unpaused time — a wall-clock deadline expires during a
          // pause and fires the rep anyway. See shared/pausableWait.js.
          if (!await waitUnpaused(cadenceRef.current * 1000, { isPaused, isStale: stale })) return;
          if (!await awaitResume({ isPaused, isStale: stale })) return;
          setDisplay(i);
          playBeep();
          // The first count outranks the intro line's tail instead of being dropped behind it.
          if (voiceOn) speakAsync(String(i), i === 1 ? { rate: 1.4, priority: 2 } : { rate: 1.4, dropIfBusy: true });
        }
        await delay(700);
        live.current.finishSet(version);
      } else if (plan.kind === 'weighted') {
        // Design 39 — a "get ready" load callout gates the FIRST set: show the
        // load, let the athlete change it, and wait for START — LIFT. Later sets
        // flow straight through the usual "get into position" countdown.
        if (set === 1) {
          setPhase('getready');
          say(readyWeightRef.current > 0 ? `Load ${readyWeightRef.current}. Get ready. Lift.` : 'Get ready. Lift.');
          const started = await waitForStart(version);
          if (!started || versionRef.current !== version) return;
          // Seed the working weight so the rest logger pre-fills what was lifted.
          setLogWeight(readyWeightRef.current); logWeightRef.current = readyWeightRef.current;
          setPhase('active');
          setDisplay(0);
          let a30 = false;
          const okW = await waitSec(version, plan.windowSec, (r) => { setDisplay(r); if (r === 30 && !a30) { a30 = true; say('30 seconds.'); } });
          if (!okW) return;
          live.current.finishSet(version);
          return;
        }
        say(`${ex.name}. ${unit}. ${plan.reps} reps. ${sayWindow(plan.windowSec)} to complete, with ${sayWindow(restMax)} rest. Get into position.`);
        setPhase('position');
        await delay(2800);
        if (versionRef.current !== version) return;
        const okPos = await waitSec(version, 5, (r) => setDisplay(r));
        if (!okPos) return;
        // Announce the load from the working weight (get-ready / prior set).
        say(readyWeightRef.current > 0 ? `Load ${readyWeightRef.current}. Get ready. Lift.` : 'Get ready. Lift.');
        await delay(1200);
        if (versionRef.current !== version) return;
        setPhase('active');
        let announced30 = false;
        const ok = await waitSec(version, plan.windowSec, (r) => {
          setDisplay(r);
          if (r === 30 && !announced30) { announced30 = true; say('30 seconds.'); }
        });
        if (!ok) return;
        live.current.finishSet(version);
      } else { // hold
        say(`${ex.name}. ${unit}. ${plan.seconds} seconds. Get into position.`);
        setPhase('position');
        await delay(2400);
        if (versionRef.current !== version) return;
        const okPos = await waitSec(version, 5, (r) => setDisplay(r));
        if (!okPos) return;
        say('Get ready. Go.');
        await delay(1000);
        if (versionRef.current !== version) return;
        setPhase('active');
        let quoteIdx = 0;
        const ok = await waitSec(version, plan.seconds, (r) => {
          setDisplay(r);
          const elapsed = plan.seconds - r;
          if (elapsed <= 0 || r <= 5) return;
          // A time call-out is information, so it always fires. Encouragement
          // is the athlete's choice — this hold used to hard-code a line every
          // 60s and ignore the setting completely, so OFF was never silent and
          // EVERY 20s changed nothing here.
          if (elapsed % 30 === 0) { say(`${elapsed} seconds down.`); return; }
          if (encourageEvery > 0 && (elapsed + Math.round(encourageEvery / 2)) % encourageEvery === 0) {
            say(QUOTES[quoteIdx++ % QUOTES.length]);
          }
        });
        if (!ok) return;
        live.current.finishSet(version);
      }
    };

    run();
    return () => {
      invalidate();
      if (!handOffRef.current) cancelSpeech();
      // Release a pending get-ready gate so the async runner can unwind.
      const s = startLiftRef.current;
      if (s) { startLiftRef.current = null; s.res(false); }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, exerciseIdx]);

  useEffect(() => () => flowTimers.current.forEach(clearTimeout), []);

  const handlePauseToggle = () => {
    setPaused(p => {
      const next = !p;
      if (next) { cancelSpeech(); setAnnouncer('Paused — tap ▶ to carry on'); }
      else setAnnouncer('Go!');
      return next;
    });
  };

  // Auto-pause when the app is backgrounded (honest pause). No integrity session
  // in the builder, so nothing to un-flag.
  useAutoPauseOnHidden(!paused, () => { if (!paused) handlePauseToggle(); });

  const handleDoneEarly = () => {
    // Weighted / hold sets can be finished before the window runs out —
    // goes through the normal set-complete path (including the rest).
    // Gate BEFORE the version bump: a repeat tap must be a pure no-op, or it
    // would invalidate the in-flight completion it is impatiently waiting on.
    if (finishingRef.current || tooSoon()) return;
    const version = ++versionRef.current;
    cancelSpeech();
    finishSet(version);
  };

  // Where this exercise stands, handed out with a skip so its UNDO comes back
  // to the same set with the same weight, not to set 1 and the get-ready. A
  // skip during a rest comes back on the set after it.
  const progressNow = useCallback(() => ({
    set: phase === 'rest' ? Math.min(totalSets, set + 1) : set,
    lifted: liftedRef.current,
    weight: plan.kind === 'weighted' ? (logWeightRef.current || readyWeightRef.current || 0) : 0,
  }), [phase, set, totalSets, plan]);

  const handleSkipSet = () => {
    if (finishingRef.current || tooSoon()) return;
    // Jump straight to the next set (also serves as SKIP REST) — no rest replay.
    // Skipping a weighted rest still banks the shown weight (fully skippable
    // means the logger never blocks — not that the number is lost).
    if (phase === 'rest' && plan.kind === 'weighted') saveLoggedWeight(set);
    // Inside a chain a set is one move, so skipping it means "hand over now",
    // not "this exercise is finished" — finishExercise would end the bracket.
    if (chainCtx) {
      // The last round's last SKIP SET with nothing lifted anywhere in the
      // chain is a skipped chain, not a finished one — the same rule as a
      // single exercise below, and the same skip path with its UNDO.
      if (chainLast && chainCtx.round >= chainCtx.rounds && !chainCtx.lifted) { skipExercise(); return; }
      invalidate();
      cancelSpeech();
      if (chainLast) onChainRound?.(); else onChainNext?.();
      return;
    }
    if (set >= totalSets) finishingRef.current = true;
    invalidate();
    cancelSpeech();
    if (set < totalSets) {
      setSet(s => s + 1);
      setPhase('intro');
      setDisplay(0);
    } else if (liftedRef.current > 0) {
      finishExercise();
    } else {
      // Every set was skipped: that is a skipped exercise, not a finished
      // one. It used to read ✓ DONE and bank the XP with nothing lifted, so
      // DONE on the map stopped meaning the work was done.
      skipExercise();
    }
  };

  const handleBack = () => {
    versionRef.current++;
    cancelSpeech();
    onBack();
  };

  // SKIP the whole exercise → the next OPEN one, WITHOUT completing it (never
  // counts as done). The parent decides where that is (skipTargetOf), so the
  // voice names the exercise the player really lands on; the parent also
  // offers the UNDO, and gets progressNow() to undo back to.
  const skipExercise = () => {
    const progress = progressNow();
    versionRef.current++;
    cancelSpeech();
    const dest = skipTargetOf ? skipTargetOf(exerciseIdx) : upNextIdx;
    if (voiceOn) speakAsync(dest != null && exercises[dest] ? `Skipping to ${exercises[dest].name}.` : 'Skipping. That was the last one left.');
    handOffRef.current = true;
    onSkipExercise?.(progress);
  };
  const handleSkipExercise = () => { if (!tooSoon()) skipExercise(); };

  // 3b REWIND — mirror of SKIP: step BACK. Within an exercise it replays the
  // previous SET; on set 1 it goes back to the previous EXERCISE (re-announced
  // on arrival). A rewound exercise that's then finished still counts normally.
  const handleRewind = () => {
    versionRef.current++;
    cancelSpeech();
    if (set > 1) {
      setSet(s => s - 1);
      setPhase('intro');
      setDisplay(0);
      return;
    }
    const prev = exercises[exerciseIdx - 1];
    if (voiceOn && prev) speakAsync(`Back to ${prev.name}.`);
    onRewindExercise?.();
  };

  // STOP → shared "End session?" confirm (matches FightFocusTimer /
  // CampFitSetRunner). Confirm ends the whole workout to the summary; cancel
  // closes and the session keeps running. The summary opens under the finger
  // with RETURN HOME right where END was, so the second tap of a double tap
  // is eaten (shared/swallowNextClick).
  const handleStopConfirm = () => {
    swallowNextClick();
    versionRef.current++;
    cancelSpeech();
    setConfirmEnd(false);
    onStop?.();
  };

  // FINISH WORKOUT on the completion map → "Finish with 6 of 8 done?" →
  // FINISH ends the session to the summary, the same way STOP's END does
  // (onStop). KEEP GOING leaves the map up with the next one still glowing.
  const handleFinishConfirm = () => {
    versionRef.current++;
    cancelSpeech();
    flowTimers.current.forEach(clearTimeout);
    setConfirmFinish(false);
    onStop?.();
  };

  // Design 39 — START — LIFT dismisses the get-ready gate.
  const handleStartLift = () => {
    const s = startLiftRef.current;
    if (s) { startLiftRef.current = null; s.res(true); }
  };
  const bumpReady = (d) => { setChangeWtOpen(true); setReadyWeight(w => Math.max(wStep, w + d)); };

  // ── WORKOUT MAP open / close (spec 2) ─────────────────────────────────────
  const openMap = useCallback(() => {
    if (mapOpen) return;
    // Opening pauses the workout; remember whether it was actually running so
    // closing only auto-resumes what the map itself paused.
    wasRunningRef.current = !pausedRef.current && phase !== 'done';
    if (!pausedRef.current) { cancelSpeech(); setPaused(true); }
    setAnnouncer('Paused — map open');
    setMapMode('normal');
    setMapOpen(true);
  }, [mapOpen, phase]);

  const clearGesture = useCallback(() => {
    const g = gestRef.current;
    if (g) { clearTimeout(g.holdTimer); clearTimeout(g.chargeTimer); }
    gestRef.current = null;
    setGest(null);
  }, []);

  // Closing the sheet. Normal mode: auto-resume with a 3-2-1 count (spec 2).
  // Complete mode: any close starts the glowing exercise — swipe down, ✕ or
  // backdrop all mean "go" (spec 6). The start waits out the count-in, and
  // anything that moved the player on meanwhile (Back to the list, STOP, a
  // skip, the player unmounting) bumps versionRef and calls it off: a late
  // jump would pull the athlete off the list, and its open FINISH confirm,
  // into the next exercise.
  const closeMap = useCallback(async () => {
    setMapOpen(false);
    clearGesture();
    setGlowWas(null);
    if (mapMode === 'complete') {
      const target = glow;
      setMapMode('normal');
      if (target == null) { onFinishWorkout?.(); return; }
      const version = versionRef.current;
      await countIn();
      if (versionRef.current !== version) return;
      onJumpExercise?.(target);
      return;
    }
    if (wasRunningRef.current) {
      wasRunningRef.current = false;
      await countIn();
      setPaused(false);
      setAnnouncer('Go!');
    }
  }, [mapMode, glow, countIn, onJumpExercise, onFinishWorkout, clearGesture]);

  // Start from the map — a tap on a row, its ▶ START, or a full hold-to-start
  // charge (spec 4): haptic, collapse, 3-2-1, start. The CURRENT row is
  // simply "resume here".
  const startFromRow = useCallback(async (rawIdx) => {
    // Holding anywhere on a chain starts the CHAIN, from the top — unless
    // you're already inside it, where the hold just resumes where you are.
    const c = chainOf(rawIdx);
    const idx = !c ? rawIdx : c.members.includes(exerciseIdx) ? exerciseIdx : c.members[0];
    try { navigator.vibrate?.(30); } catch { /* no haptics */ }
    setMapOpen(false);
    setMapMode('normal');
    setGlowWas(null);
    clearGesture();
    // Called off if the player moved on during the count-in (see closeMap).
    const version = versionRef.current;
    await countIn();
    if (versionRef.current !== version) return;
    if (idx === exerciseIdx && phase !== 'done') {
      wasRunningRef.current = false;
      setPaused(false);
      setAnnouncer('Go!');
      return;
    }
    onJumpExercise?.(idx);
  }, [exerciseIdx, phase, countIn, onJumpExercise, clearGesture, chainOf]);

  // ── Row gesture engine (spec 8) — a tap, or one hold with three outcomes ──
  // pointerdown arms a 250ms hold. Released before it fires, without moving =
  // a tap, which starts the row on its click. Movement before it fires =
  // native scroll. Once charging: full 700ms, or letting go without moving =
  // start · horizontal >8px = skip-swipe · vertical >8px = reorder drag.
  // First axis to win owns the gesture.
  const [gest, setGest] = useState(null); // {idx, mode, dx, dy, slot, width}
  const gestRef = useRef(null);
  const tapRef = useRef(null);             // row a clean tap was released on, until its click
  const rowRefs = useRef({});
  const listRef = useRef(null);
  const dragMeta = useRef(null); // {centers:[{idx,cy}], startTop, height, from}

  // Native scroll must keep working when idle, so rows stay `touch-action:
  // pan-y` and we only block scrolling while a gesture is engaged.
  useEffect(() => {
    const el = listRef.current;
    if (!el || !mapOpen) return undefined;
    const h = (e) => { const g = gestRef.current; if (g && g.mode !== 'pending') e.preventDefault(); };
    el.addEventListener('touchmove', h, { passive: false });
    return () => el.removeEventListener('touchmove', h);
  }, [mapOpen]);

  // The completion map opens on the glowing row (a single row or a chain's
  // block). The FINISH WORKOUT footer takes room from the list, so on a small
  // phone the last row could open hidden under it: scroll it into the list's
  // view, and again when a skip on the map hands the glow on. Only the list
  // scrolls, never the page under the sheet.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!mapOpen || mapMode !== 'complete' || !list) return;
    const row = list.querySelector('.wm-glow');
    if (!row) return;
    const l = list.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom + 8;
    else if (r.top < l.top) list.scrollTop -= l.top - r.top + 8;
  }, [mapOpen, mapMode, glow]);

  const engageCharge = useCallback((idx) => {
    const row = rowRefs.current[idx];
    const g = gestRef.current;
    if (!g) return;
    g.mode = 'charge';
    g.chargeTimer = setTimeout(() => {
      const cur = gestRef.current;
      if (cur && cur.idx === idx && cur.mode === 'charge') startFromRow(idx);
    }, CHARGE_MS);
    setGest({ idx, mode: 'charge', dx: 0, dy: 0, width: row?.offsetWidth || 300 });
  }, [startFromRow]);

  const beginDrag = useCallback((idx) => {
    const g = gestRef.current;
    if (!g) return;
    clearTimeout(g.chargeTimer);
    g.mode = 'drag';
    const list = listRef.current;
    const row = rowRefs.current[idx];
    const listTop = list?.getBoundingClientRect().top || 0;
    // Drop slots are counted per UNIT, so a chain offers one landing site
    // rather than one per member.
    const dragging = chainMembersOf(idx) || [idx];
    // The grabbed thing is the whole unit: measure the run, not the finger's row.
    const own = dragging.map(x => rowRefs.current[x]?.getBoundingClientRect()).filter(Boolean);
    const r = own.length
      ? { top: Math.min(...own.map(o => o.top)), height: Math.max(...own.map(o => o.bottom)) - Math.min(...own.map(o => o.top)) }
      : row?.getBoundingClientRect();
    const centers = [];
    const counted = new Set();
    exercises.forEach((_, i) => {
      const st = statusOf(i);
      if (dragging.includes(i) || counted.has(i) || (st !== 'now' && st !== 'todo')) return;
      const unit = chainMembersOf(i) || [i];
      unit.forEach(x => counted.add(x));
      const rects = unit.map(x => rowRefs.current[x]?.getBoundingClientRect()).filter(Boolean);
      if (!rects.length) return;
      const top = Math.min(...rects.map(r2 => r2.top));
      const bottom = Math.max(...rects.map(r2 => r2.bottom));
      centers.push({ idx: i, cy: (top + bottom) / 2 });
    });
    centers.sort((a, b) => a.cy - b.cy);
    dragMeta.current = {
      centers,
      startTop: (r?.top || 0) - listTop + (list?.scrollTop || 0),
      startCenter: (r?.top || 0) + (r?.height || 52) / 2,
      height: r?.height || 52,
      from: idx,
    };
    const initSlot = centers.filter(c => c.cy < (r?.top || 0) + (r?.height || 52) / 2).length;
    g.dy = 0; g.slot = initSlot;
    setGest({ idx, mode: 'drag', dx: 0, dy: 0, slot: initSlot, width: row?.offsetWidth || 300 });
  }, [exercises, statusOf, chainMembersOf]);

  const rowPointerDown = useCallback((e, idx) => {
    tapRef.current = null;
    const st = statusOf(idx);
    if (st === 'done') return;               // finished — nothing to start, skip or move
    if (gestRef.current) clearGesture();
    const g = { idx, mode: 'pending', x0: e.clientX, y0: e.clientY, pointerId: e.pointerId };
    g.holdTimer = setTimeout(() => {
      if (gestRef.current === g && g.mode === 'pending') engageCharge(idx);
    }, HOLD_MS);
    gestRef.current = g;
  }, [statusOf, engageCharge, clearGesture]);

  const rowPointerMove = useCallback((e, idx) => {
    const g = gestRef.current;
    if (!g || g.idx !== idx) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (g.mode === 'pending') {
      // Moved before the hold matured → this is a scroll, not a gesture.
      if (Math.abs(dx) > MOVE_SLOP || Math.abs(dy) > MOVE_SLOP) { clearTimeout(g.holdTimer); gestRef.current = null; }
      return;
    }
    if (g.mode === 'charge') {
      if (Math.abs(dx) > MOVE_SLOP && Math.abs(dx) > Math.abs(dy)) {
        // Horizontal wins → skip-swipe (skipped rows are already skipped).
        clearTimeout(g.chargeTimer);
        if (statusOf(idx) === 'skipped') { clearGesture(); return; }
        g.mode = 'swipe';
        g.dx = dx;
        setGest({ idx, mode: 'swipe', dx, dy: 0, width: rowRefs.current[idx]?.offsetWidth || 300 });
      } else if (Math.abs(dy) > MOVE_SLOP) {
        // Vertical wins → reorder drag; skipped rows are pinned (spec 7).
        const st = statusOf(idx);
        if (st !== 'now' && st !== 'todo') { clearTimeout(g.chargeTimer); clearGesture(); return; }
        beginDrag(idx);
      }
      return;
    }
    if (g.mode === 'swipe') { g.dx = dx; setGest(s => (s ? { ...s, dx } : s)); return; }
    if (g.mode === 'drag') {
      const m = dragMeta.current;
      if (!m) return;
      const cy = m.startCenter + dy;
      const slot = m.centers.filter(c => c.cy < cy).length;
      g.dy = dy; g.slot = slot;
      setGest(s => (s ? { ...s, dy, slot } : s));
    }
  }, [statusOf, beginDrag, clearGesture]);

  const rowPointerUp = useCallback((idx, cancelled = false) => {
    const g = gestRef.current;
    if (!g || g.idx !== idx) return;
    if (g.mode === 'pending') {
      clearTimeout(g.holdTimer);
      gestRef.current = null;
      // A clean tap: down and up inside the slop, before the hold matured. It
      // starts the row — the glowing one, a queued one, or a skipped one.
      // These used to throw the tap away, so ▶ NEXT and every row looked
      // dead until the sheet was closed. The start rides on the browser's own
      // click (the row's onClick), not this pointerup: closing the sheet
      // here let that click land on the player control under the finger
      // (SKIP EXERCISE, REWIND, STOP). The click is the last event of a tap,
      // and none comes after a scroll or a touch that stops a fling. A
      // pointercancel is the browser taking the touch for a scroll.
      if (!cancelled) tapRef.current = idx;
      return;
    }
    if (g.mode === 'charge') {
      clearTimeout(g.chargeTimer);
      gestRef.current = null;
      // Let go before the charge filled, without moving: still a tap, just a
      // deliberate one, so it starts the row. Draining it away read as a dead
      // row. A press this long may not get a click, so this starts on
      // pointerup and eats the click if one follows.
      if (!cancelled) {
        swallowNextClick();
        startFromRow(idx);
        return;
      }
      // The browser took the touch: the charge drains back (spec 4).
      setGest({ idx, mode: 'drain' });
      setTimeout(() => setGest(s => (s?.mode === 'drain' ? null : s)), 260);
      return;
    }
    if (g.mode === 'swipe') {
      const width = rowRefs.current[idx]?.offsetWidth || 300;
      // Commit reads the REF, not state — the state closure can trail the
      // final pointermove by one event.
      const commit = Math.abs(g.dx ?? 0) > width * SKIP_FRACTION;
      clearGesture();
      if (commit) {
        try { navigator.vibrate?.(20); } catch { /* no haptics */ }
        // Skipped the glowing row on the completion map? The glow moves on to
        // the next open one, or there is none and closing ends the workout.
        const group = chainMembersOf(idx) || [idx];
        if (mapMode === 'complete' && group.includes(glow)) {
          setGlowWas(glow);
          setGlowIdx(nextOpenIdx(exercises.length, Math.max(...group), (i) => statusOf(i) === 'done' || group.includes(i), (i) => !!skipped[i]));
        }
        // Skipping any member skips the whole chain (the parent expands it) —
        // half a superset isn't a thing you can do. Skipping the one running
        // hands over where it stands, for the UNDO.
        onMarkSkipped?.(idx, group.includes(exerciseIdx) ? progressNow() : null);
      }
      return;
    }
    if (g.mode === 'drag') {
      const slot = g.slot ?? 0;
      const from = idx;
      clearGesture();
      const order = weaveOrder(exercises.length, (i) => { const st = statusOf(i); return st === 'done' || st === 'skipped'; }, from, slot, chainMembersOf);
      // No-op drops don't round-trip through the parent.
      if (order.some((o, i2) => o !== i2)) onReorder?.(order);
    }
  }, [statusOf, exercises.length, onMarkSkipped, onReorder, clearGesture, chainMembersOf, startFromRow, mapMode, glow, skipped, exerciseIdx, progressNow]);

  // Move/up are delegated to window while the map is open: a drag re-renders
  // its row as the DROP placeholder, which would destroy per-row handlers
  // mid-gesture (the drag froze exactly like that in testing). The window
  // listeners survive any re-render; pointerId keeps them on our gesture.
  useEffect(() => {
    if (!mapOpen) return undefined;
    const move = (e) => { const g = gestRef.current; if (g && e.pointerId === g.pointerId) rowPointerMove(e, g.idx); };
    const up = (e) => { const g = gestRef.current; if (g && e.pointerId === g.pointerId) rowPointerUp(g.idx, e.type === 'pointercancel'); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [mapOpen, rowPointerMove, rowPointerUp]);

  const kindLabel = plan.kind === 'reps' ? `${plan.reps} REPS${sideSuffix(ex.name).toUpperCase()} · ON THE COUNT`
    : plan.kind === 'weighted' ? `${plan.reps} REPS${sideSuffix(ex.name).toUpperCase()} · ${fmtClock(plan.windowSec)} WINDOW`
    : `${plan.seconds}s HOLD${sideSuffix(ex.name).toUpperCase()}`;

  // The control strip, one footer for every phase: row 1 is the primary row
  // (REWIND · PAUSE · SKIP SET / SKIP REST / SET DONE, or CHANGE WT · START —
  // LIFT on the get-ready), row 2 is always SKIP EXERCISE · STOP. It used to
  // sit in the middle of a centred column whose height changed by phase, so
  // the buttons jumped 37-92px and a late tap on START — LIFT or SKIP REST
  // landed on SKIP EXERCISE or STOP. Now every slot stays put, and the
  // primary action is always in the same place.
  const ctlBtn = { height: 48, borderRadius: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' };
  const controls = (
    <div className="fbg-ctl" style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 360 }}>
      {/* A 360 x 640 phone (under 660px tall) gives back 20px so the controls and the list above
          them fit with no scroll even when the exercise name wraps to two lines: SET DONE 40px, SKIP 30px, a 4px gap,
          the big count 46px. Taller phones keep the sizes. */}
      <style>{'@media (max-height: 660px) { .fbg-ctl { gap: 4px !important; } .fbg-ctl .fbg-done { height: 40px !important; } .fbg-ctl .fbg-skip { height: 30px !important; } .fbg-big { font-size: 46px !important; } .fbg-clock { font-size: 44px !important; } }'}</style>
      {phase === 'getready' ? (
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setChangeWtOpen(o => !o)} style={{ ...ctlBtn, flex: '0 0 112px', background: changeWtOpen ? 'rgba(168,85,247,0.16)' : 'rgba(16,4,30,0.85)', border: `1.5px solid ${changeWtOpen ? '#a855f7' : 'rgba(168,85,247,0.4)'}`, color: '#c9a6ff', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11, letterSpacing: '0.08em' }}>CHANGE WT</button>
          <button onClick={handleStartLift} style={{ ...ctlBtn, flex: 1, border: 'none', background: `linear-gradient(135deg, ${GOLD}, #f59e0b)`, color: '#0a0014', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 12, letterSpacing: '0.08em', gap: 7, boxShadow: '0 0 16px rgba(253,224,71,0.35)' }}>
            <Play size={15}/> START — LIFT
          </button>
        </div>
      ) : (
        <>
          {(plan.kind !== 'reps' && phase === 'active') && (
            <button className="fbg-done" onClick={handleDoneEarly} style={{ ...ctlBtn, width: '100%', border: 'none', background: `linear-gradient(135deg, ${GOLD}, #f59e0b)`, color: '#0a0014', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 12, letterSpacing: '0.1em', gap: 7, boxShadow: '0 0 16px rgba(253,224,71,0.35)' }}>
              <Check size={16} strokeWidth={3}/> SET DONE
            </button>
          )}
          {/* The one control row of every player (owner, 2026-12-10): rewind goes back a
              set (or to the previous exercise from set 1), fast forward skips the set
              or the rest, the red square stops (after a confirm). */}
          <PlayerTransport
            paused={paused} onToggle={handlePauseToggle} onRewind={handleRewind}
            onForward={handleSkipSet} onStop={() => { if (!tooSoon()) setConfirmEnd(true); }}
            rewindDisabled={set === 1 && exerciseIdx === 0}
            rewindLabel={set > 1 ? 'Previous set' : 'Previous exercise'}
            forwardLabel={phase === 'rest' ? 'Skip rest' : 'Skip set'}
          />
        </>
      )}
      {/* Item 3 SKIP EXERCISE (never completes it; UNDO for a few seconds) ·
          Item 2 STOP (confirm → end) */}
      {phase === 'getready' ? (
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={handleSkipExercise} style={{ ...ctlBtn, flex: 1, height: 40, background: 'rgba(16,4,30,0.7)', border: '1px solid rgba(168,85,247,0.3)', color: '#c9a6ff', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: '0.08em', gap: 6 }}>
          <ChevronsRight size={15} color={VIOLET}/> SKIP EXERCISE
        </button>
        <button onClick={() => { if (!tooSoon()) setConfirmEnd(true); }} style={{ ...ctlBtn, flex: 1, height: 40, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.4)', color: '#ff8a8a', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: '0.08em', gap: 6 }}>
          <Square size={12}/> STOP
        </button>
      </div>
      ) : (
        <button className="fbg-skip" onClick={handleSkipExercise} style={{ ...ctlBtn, width: '100%', height: 34, background: 'rgba(16,4,30,0.7)', border: '1px solid rgba(168,85,247,0.3)', color: '#c9a6ff', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: '0.08em', gap: 6 }}>
          <ChevronsRight size={15} color={VIOLET}/> SKIP EXERCISE
        </button>
      )}
    </div>
  );

  // ── Map sheet rendering ───────────────────────────────────────────────────
  // During a drag the list renders in the PREVIEW order with a dashed gold
  // "DROP HERE · SLOT n" placeholder where the row will land (spec 7).
  const dragging = gest?.mode === 'drag';
  const previewOrder = dragging
    ? weaveOrder(exercises.length, (i) => { const st = statusOf(i); return st === 'done' || st === 'skipped'; }, gest.idx, gest.slot ?? 0, chainMembersOf)
    : exercises.map((_, i) => i);
  const dropSlotNumber = dragging ? previewOrder.indexOf(gest.idx) + 1 : 0;

  // ▶ START on the glowing row (or chain) of the completion map — a real
  // button now. It was a bare label, so tapping it did nothing and the only
  // way on was closing the sheet. Its pointerdown stops at the button, so the
  // row's gesture engine never arms under it.
  const startButton = (name, idx) => (
    <button
      type="button"
      aria-label={`Start ${name}`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); startFromRow(idx); }}
      style={{
        minHeight: 36, minWidth: 76, padding: '0 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
        fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 900, color: '#0a0014', letterSpacing: '0.08em',
        background: GOLD, boxShadow: '0 0 12px rgba(253,224,71,0.5)',
      }}
    >▶ START</button>
  );

  // Inside a bracket the block owns the status, so a member row drops its own
  // badge and carries its link tag (A1/A2/…) instead.
  const mapRow = (i, chain = null) => {
    const e2 = exercises[i];
    const st = statusOf(i);
    const nSets = e2.sets || 3;
    const isGlow = mapMode === 'complete' && i === glow && !chain;
    // Done and skipped rows hold their place while others are dragged round
    // them (spec 7). That is all "pinned" means: a skipped row is a tap away
    // from being started, so it is never drawn as locked.
    const pinned = st === 'done' || st === 'skipped';
    const g = gest && gest.idx === i ? gest : null;
    const charging = g?.mode === 'charge';
    const draining = g?.mode === 'drain';
    const swiping = g?.mode === 'swipe';

    // The dragged row renders as the drop placeholder in its preview slot.
    // (A dragged CHAIN collapses to one placeholder, handled by mapBody.)
    if (dragging && i === gest.idx && !chain) {
      return (
        <div key={`drop-${i}`} style={{ boxSizing: 'border-box', height: 52, borderRadius: 9, border: `2px dashed ${GOLD}`, background: 'rgba(253,224,71,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8.5, fontWeight: 800, color: GOLD, letterSpacing: '0.14em' }}>DROP HERE · SLOT {dropSlotNumber}</span>
        </div>
      );
    }

    return (
      <div key={e2._uid || i} style={{ position: 'relative', borderRadius: 9, overflow: 'hidden' }}>
        {/* Red SKIP backing revealed by the swipe (spec 5) */}
        {swiping && (
          <div style={{ position: 'absolute', inset: 0, borderRadius: 9, background: 'rgba(239,68,68,0.22)', border: '1px solid rgba(239,68,68,0.5)', display: 'flex', alignItems: 'center', justifyContent: (gest.dx ?? 0) < 0 ? 'flex-end' : 'flex-start', padding: '0 14px' }}>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 900, color: '#ff8a8a', letterSpacing: '0.14em' }}>SKIP ⇥</span>
          </div>
        )}
        <div
          ref={(el) => { rowRefs.current[i] = el; }}
          onPointerDown={(e) => rowPointerDown(e, i)}
          // The clean tap's start (see rowPointerUp): only a click that ends
          // a tap the gesture engine saw on this row.
          onClick={() => { if (tapRef.current === i) { tapRef.current = null; startFromRow(i); } }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); startFromRow(i); } }}
          className={isGlow ? 'wm-glow' : undefined}
          style={{
            position: 'relative', display: 'flex', alignItems: 'center', gap: 10, padding: chain ? '7px 10px' : '9px 11px', borderRadius: chain ? 6 : 9,
            boxSizing: 'border-box', minHeight: chain ? 44 : 52, touchAction: 'pan-y pinch-zoom', userSelect: 'none', WebkitUserSelect: 'none',
            background: isGlow ? 'linear-gradient(135deg, rgba(253,224,71,0.12), rgba(168,85,247,0.08))' : st === 'now' ? 'rgba(168,85,247,0.13)' : chain ? 'rgba(26,10,46,0.85)' : '#1a0a2e',
            border: isGlow ? `2px solid ${GOLD}` : st === 'now' ? `1.5px solid ${VIOLET}` : `1px solid rgba(255,255,255,${chain ? 0.04 : 0.06})`,
            opacity: dragging && pinned ? 0.55 : st === 'done' && !isGlow ? 0.78 : 1,
            transform: swiping ? `translateX(${gest.dx}px)` : 'none',
            transition: swiping ? 'none' : 'transform 0.2s ease, opacity 0.2s ease',
            cursor: st === 'done' ? 'default' : 'pointer',
          }}
        >
          {/* Charge fill — violet→gold sweep with a glowing leading edge (spec 4) */}
          {(charging || draining) && (
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: charging ? '100%' : '0%', transition: `width ${charging ? CHARGE_MS : 220}ms linear`, background: `linear-gradient(90deg, ${VIOLET}55, ${GOLD}66)`, boxShadow: `inset -6px 0 12px ${GOLD}80`, pointerEvents: 'none' }}/>
          )}
          {/* The number slot: ≡ + position on rows that can be dragged, the
              position alone on a skipped row, a gold ✓ on a finished one. */}
          <span style={{ width: 22, textAlign: 'right', flexShrink: 0, fontFamily: "'Orbitron',sans-serif", fontSize: st === 'done' && !chain ? 12 : 9, fontWeight: 800, color: chain ? CHAIN_COLORS[chain.members.indexOf(i) % CHAIN_COLORS.length] : st === 'done' ? GOLD : st === 'now' ? '#c9a6ff' : C.faint, position: 'relative' }}>
            {chain
              ? `A${chain.members.indexOf(i) + 1}`
              : st === 'done'
                ? '✓'
                : <>{(st === 'now' || st === 'todo') ? '≡' : ''}{previewOrder.indexOf(i) + 1}</>}
          </span>
          <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: '0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: st === 'now' || isGlow ? '#fff' : st === 'done' ? '#e8dcc8' : C.muted }}>{e2.name}</div>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, fontWeight: 600, color: C.faint, marginTop: 1 }}>
              {chain ? `${e2.reps}${sideSuffix(e2.name)} · straight into the next` : `${nSets}×${e2.reps}${sideSuffix(e2.name)} · rest ${e2.restSeconds || parseInt(e2.rest) || 60}s`}
            </div>
          </div>
          <div style={{ position: 'relative', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
            {charging ? (
              <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 900, color: GOLD, letterSpacing: '0.1em' }}>HOLD… ⚡</span>
            ) : isGlow ? (
              startButton(e2.name, i)
            ) : chain ? (
              // The bracket carries the status; a member only says "you're here".
              st === 'now'
                ? <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 900, color: GOLD, letterSpacing: '0.1em' }}>▶ HERE</span>
                : null
            ) : st === 'now' ? (
              <>
                {Array.from({ length: nSets }, (_, s2) => (
                  <span key={s2} style={{ width: 7, height: 7, borderRadius: 4, background: s2 < set - 1 ? GOLD : 'transparent', border: `1.5px solid ${s2 === set - 1 ? GOLD : 'rgba(255,255,255,0.25)'}` }}/>
                ))}
                <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 7.5, fontWeight: 800, color: GOLD, marginLeft: 3, letterSpacing: '0.08em' }}>SET {set}/{nSets}</span>
              </>
            ) : st === 'done' ? (
              <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 800, color: GOLD, letterSpacing: '0.1em' }}>✓ DONE{justDoneIdx === i ? ' · just now' : ''}</span>
            ) : st === 'skipped' ? (
              <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 800, color: SKIP_TONE, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>SKIPPED · TAP TO DO IT</span>
            ) : (
              <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: C.faint, letterSpacing: '0.1em' }}>{i === upNextIdx ? 'UP NEXT' : 'QUEUED'}</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  // A chain draws as ONE bracket: header + members inside a violet frame, one
  // status for the lot. Hold/swipe/drag land on any member and act on all.
  const chainBlock = (chain, run) => {
    const sts = chain.members.map(statusOf);
    const blockSt = sts.includes('now') ? 'now'
      : sts.every(s => s === 'done') ? 'done'
      : sts.every(s => s === 'done' || s === 'skipped') ? 'skipped'
      : 'todo';
    const glowing = mapMode === 'complete' && chain.members.includes(glow);
    const running = blockSt === 'now' && chainCtx?.id === chain.cid;
    const rest = exercises[chain.members[0]]?.restSeconds || parseInt(exercises[chain.members[0]]?.rest) || 60;
    const badge = glowing
      ? startButton(chain.circuit ? 'circuit' : 'superset', glow)
      : blockSt === 'now'
        ? <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 900, color: GOLD, letterSpacing: '0.1em' }}>{running ? `ROUND ${chainCtx.round}/${chainCtx.rounds}` : 'NOW'}</span>
        : blockSt === 'done'
          ? <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 800, color: GOLD, letterSpacing: '0.1em' }}>✓ DONE</span>
          : blockSt === 'skipped'
            ? <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 800, color: SKIP_TONE, letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>SKIPPED · TAP TO DO IT</span>
            : <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8, fontWeight: 700, color: C.faint, letterSpacing: '0.1em' }}>{chain.members.includes(upNextIdx) ? 'UP NEXT' : 'QUEUED'}</span>;

    return (
      <div
        key={`chain-${chain.cid}`}
        className={glowing ? 'wm-glow' : undefined}
        style={{
          borderRadius: 11, padding: 5, display: 'flex', flexDirection: 'column', gap: 4,
          border: glowing ? `2px solid ${GOLD}` : `1.5px solid ${VIOLET}88`,
          background: 'rgba(168,85,247,0.07)',
          opacity: blockSt === 'done' ? 0.78 : 1,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '1px 5px 0' }}>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 7.5, fontWeight: 800, color: '#c9a6ff', letterSpacing: '0.12em', whiteSpace: 'nowrap' }}>
            ⛓ {chain.circuit ? `CIRCUIT · ${chain.members.length} MOVES × ${chain.rounds}` : `SUPERSET · ${chain.rounds} ROUNDS`}
          </span>
          <span style={{ flex: 1 }}/>
          {badge}
        </div>
        {run.map(i => mapRow(i, chain))}
        <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 9, fontWeight: 600, color: C.faint, padding: '0 5px 1px' }}>
          no rest inside · {rest}s at the end of each round
        </div>
      </div>
    );
  };

  // Walk the preview order, folding each chain's run into one bracket. A
  // dragged chain collapses to a single DROP HERE slot, like a dragged row.
  const mapBody = () => {
    const out = [];
    let p = 0;
    while (p < previewOrder.length) {
      const i = previewOrder[p];
      const chain = chainOf(i);
      if (!chain) { out.push(mapRow(i)); p += 1; continue; }
      const run = [];
      while (p < previewOrder.length && chainOf(previewOrder[p])?.cid === chain.cid) { run.push(previewOrder[p]); p += 1; }
      if (dragging && run.includes(gest.idx)) {
        out.push(
          <div key={`drop-${chain.cid}`} style={{ boxSizing: 'border-box', height: 52 + (run.length - 1) * 24, borderRadius: 11, border: `2px dashed ${GOLD}`, background: 'rgba(253,224,71,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8.5, fontWeight: 800, color: GOLD, letterSpacing: '0.14em' }}>
              DROP CHAIN HERE · SLOT {dropSlotNumber}
            </span>
          </div>
        );
      } else {
        out.push(chainBlock(chain, run));
      }
    }
    return out;
  };

  // Floating copy of the dragged row (lifted look: gold border, tilt, shadow).
  const dragFloat = dragging && dragMeta.current ? (
    <div style={{ position: 'absolute', left: 12, right: 12, top: dragMeta.current.startTop + (gest.dy ?? 0), zIndex: 5, pointerEvents: 'none', borderRadius: 9, border: `2px solid ${GOLD}`, background: '#241640', boxShadow: '0 14px 34px rgba(0,0,0,0.7)', transform: 'rotate(1.5deg)', padding: '9px 11px', display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, boxSizing: 'border-box' }}>
      <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 9, fontWeight: 800, color: GOLD }}>{chainOf(gest.idx) ? '⛓' : '≡'}</span>
      <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 10, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {chainOf(gest.idx)
          ? `${chainOf(gest.idx).circuit ? 'CIRCUIT' : 'SUPERSET'} · ${chainOf(gest.idx).members.length} MOVES`
          : exercises[gest.idx]?.name}
      </div>
    </div>
  ) : null;

  // Sheet header swipe-down → close (grab handle region).
  const sheetDown = useRef(null);
  const headerPointerDown = (e) => { sheetDown.current = { y0: e.clientY }; };
  const headerPointerMove = (e) => {
    const s = sheetDown.current;
    if (s && e.clientY - s.y0 > 80) { sheetDown.current = null; closeMap(); }
  };
  const headerPointerUp = () => { sheetDown.current = null; };

  // Binder tab swipe-up → open.
  const tabDown = useRef(null);
  const tabPointerDown = (e) => { tabDown.current = { y0: e.clientY }; };
  const tabPointerMove = (e) => {
    const t = tabDown.current;
    if (t && t.y0 - e.clientY > 18) { tabDown.current = null; openMap(); }
  };
  const tabPointerUp = () => { tabDown.current = null; };

  // An open loop how-to covers the display: this strip keeps the clock (or the rep count) in view (shared/loopHowToHost.js).
  const howToFrame = miniFrame();
  const howToLive = phase === 'active' || phase === 'rest';
  const howToHost = {
    strip: {
      label: paused ? 'PAUSED' : phase === 'rest' ? 'REST' : phase === 'active' ? 'WORK' : '',
      value: !howToLive ? '' : howToFrame.reps != null ? `${howToFrame.reps} REPS` : howToFrame.clock,
      right: chainCtx ? `ROUND ${chainCtx.round}/${chainCtx.rounds}` : `SET ${set}/${totalSets}`,
    },
  };

  return (
    <LoopHowToHost.Provider value={howToHost}>
    <PhoneFrame useBrandBg>
      <Embers count={2}/>
      {/* Below the header, matching the other players — the header's right
          slot is the "?" now, and the two would sit on top of each other. */}
      <VoiceMixer top={58} right={14}/>
      <FloatOnLeave {...mini}/>
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box', overflow: 'hidden' }}>
        {/* Training Mode logo header — back arrow returns to the list */}
        <TrainingHeader
          title="GUIDED WORKOUT"
          subtitle={`Exercise ${exerciseIdx + 1} of ${exercises.length} · any order — open the map`}
          showBack
          onBack={handleBack}
          onHome={handleBack}
          rightSlot={<HelpButton onClick={() => setHelpOpen(true)}/>}
        />

        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '8px 16px calc(max(120px, 18dvh) + env(safe-area-inset-bottom, 0px))' }}>
          {/* Progress — one segment per exercise (✓ gold, skipped amber, current
              fills set by set), tappable to open the workout map. */}
          {/* The volume button sits over the top-right corner of this column
              (VoiceMixer top 58, right 14), so the two header rows stop short
              of it: SET 1/3 used to show only its first letter. */}
          <div data-guide="fg-header" style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, paddingRight: 46 }}>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8, color: C.faint, letterSpacing: '0.12em' }}>EXERCISE {exerciseIdx + 1}/{exercises.length}</span>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 8, color: GOLD, letterSpacing: '0.1em' }}>
              {chainCtx ? `ROUND ${chainCtx.round}/${chainCtx.rounds}` : `SET ${set}/${totalSets}`}
            </span>
          </div>
          <div {...pressable(openMap, 'Open workout map')} style={{ flexShrink: 0, display: 'flex', gap: 3, marginBottom: 12, cursor: 'pointer', padding: '2px 46px 2px 0' }}>
            {exercises.map((_, i) => {
              const st = statusOf(i);
              const setFill = Math.max(0.08, (set - 1 + (phase === 'rest' ? 1 : 0)) / totalSets);
              return (
                <div key={i} style={{ flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', background: st === 'done' ? GOLD : st === 'skipped' ? `${SKIP_TONE}88` : 'rgba(255,255,255,0.08)', boxShadow: st === 'now' ? '0 0 8px rgba(168,85,247,0.6)' : 'none' }}>
                  {st === 'now' && (
                    <div style={{ width: `${setFill * 100}%`, height: '100%', background: `linear-gradient(90deg, ${VIOLET}, ${GOLD})`, transition: 'width 0.4s ease' }}/>
                  )}
                </div>
              );
            })}
          </div>

          {/* Centre: display + announcer. Auto margins centre it while it fits
              and let it scroll on a short phone instead of clipping the top
              (a get-ready with a PR line is the tallest). The controls are
              NOT in here any more — see the footer below. */}
          <div ref={heroAreaRef} className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          <div ref={heroBodyRef} style={{ margin: 'auto 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: COL_GAP, textAlign: 'center', padding: '2px 0' }}>
            {/* The move's loop, above its name: it follows the exercise as the player moves on, and a move with
                no loop yet shows nothing here (the screen is as it always was). */}
            {heroOn && heroPx > 0 && (
              <div ref={heroTileRef} data-fg-hero="loop" style={{ flex: 'none', height: heroPx, marginBottom: HERO_GAP }}>
                <ExerciseLoop exercise={ex} size={heroPx} radius={22} glow whenMissing="hide"/>
              </div>
            )}
            <div data-guide="fg-display">
              {/* Chain pill — which move of the chain, and that no rest is
                  coming until the round is done. */}
              {chainCtx && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 7 }}>
                  <span style={{
                    font: "800 7.5px 'Orbitron',sans-serif", letterSpacing: '0.12em', color: '#c9a6ff',
                    background: 'rgba(168,85,247,0.16)', border: `1px solid ${VIOLET}66`,
                    borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap',
                  }}>
                    ⛓ {chainCtx.circuit ? 'CIRCUIT' : 'SUPERSET'} · RD {chainCtx.round}/{chainCtx.rounds} · MOVE {chainCtx.position + 1} OF {chainCtx.members.length}{chainLast ? '' : ' · NO REST'}
                  </span>
                  <span style={{ display: 'flex', gap: 3 }}>
                    {chainCtx.members.map((_, n) => (
                      <span key={n} style={{
                        width: 6, height: 6, borderRadius: 3,
                        background: n === chainCtx.position ? VIOLET : 'rgba(255,255,255,0.2)',
                      }}/>
                    ))}
                  </span>
                </div>
              )}
              {/* Spec 13 — the name is the door to "what IS this exercise?",
                  reachable mid-set without leaving the workout. */}
              <div
                data-guide="fg-name"
                {...pressable(() => setInfoOpen(true))}
                style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 19, color: '#fff', letterSpacing: '0.04em', marginBottom: 4, cursor: 'pointer', textDecoration: 'underline dotted rgba(196,164,216,0.35)', textUnderlineOffset: 5 }}
              >{ex.name} <span style={{ color: VIOLET, fontSize: 13 }}>ⓘ</span></div>
              <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8.5, color: VIOLET, letterSpacing: '0.14em' }}>{ex.muscle} · {kindLabel}</div>
              {/* The defaults the list no longer prints live here: the dose
                  for this exercise, editable between sets (never mid-set). */}
              {onEditExercise && !chainCtx && phase !== 'active' && phase !== 'done' && (
                <button
                  type="button" data-guide="fg-adjust"
                  onClick={() => setEditOpen(true)}
                  aria-label="Adjust sets, reps and rest"
                  style={{
                    marginTop: 8, height: 28, padding: '0 10px', borderRadius: 14, cursor: 'pointer',
                    background: 'rgba(242,190,69,0.08)', border: '1px solid rgba(242,190,69,0.45)', color: GOLD,
                    fontFamily: "'Chakra Petch', system-ui, sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: '0.12em',
                  }}
                >{totalSets} × {ex.reps}{sideSuffix(ex.name)} · REST {restMax}s · ADJUST</button>
              )}
            </div>

            {phase === 'done' ? (
              <div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 54, color: GOLD, lineHeight: 1, textShadow: '0 0 24px rgba(253,224,71,0.55)' }}>✓</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: GOLD, letterSpacing: '0.18em', marginTop: 10 }}>EXERCISE COMPLETE</div>
                {/* The coach is quiet here, so the screen says what comes next. */}
                {nextExercise && (
                  <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 14, color: '#e6d4ff', marginTop: 10 }}>Up next: {nextExercise.name}</div>
                )}
              </div>
            ) : phase === 'getready' ? (
              <div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: '#c9a6ff', letterSpacing: '0.22em', marginBottom: 8 }}>NEXT UP · SET 1 OF {totalSets}</div>
                <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 13, color: '#c4a4d8', marginBottom: 14 }}>{totalSets} sets · {plan.reps} reps{sideSuffix(ex.name)}</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 9, color: GOLD, letterSpacing: '0.2em', marginBottom: 2 }}>LOAD</div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: changeWtOpen ? 14 : 0 }}>
                  {changeWtOpen && <button onClick={() => bumpReady(-wStep)} aria-label="Less weight" style={{ width: 44, height: 44, borderRadius: '50%', cursor: 'pointer', background: 'rgba(168,85,247,0.08)', border: '1.5px solid rgba(168,85,247,0.5)', color: '#c9a6ff', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 18 }}>−</button>}
                  <div style={{ lineHeight: 1 }}>
                    <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 44, color: GOLD, textShadow: '0 0 24px rgba(253,224,71,0.55)' }}>{readyWeight}</span>
                    <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 18, color: '#fff', marginLeft: 6 }}>{weightUnit}</span>
                  </div>
                  {changeWtOpen && <button onClick={() => bumpReady(wStep)} aria-label="More weight" style={{ width: 44, height: 44, borderRadius: '50%', cursor: 'pointer', background: 'rgba(168,85,247,0.08)', border: '1.5px solid rgba(168,85,247,0.5)', color: '#c9a6ff', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 18 }}>＋</button>}
                </div>
                {/* Spec 11 — the progression story under the number. */}
                {prevWeight && progRef.current?.state === 'nudge' && progRef.current.suggested > prevWeight.weight ? (
                  /* Spec 12 — the story line doubles as the door to this
                     lift's history sheet (dotted underline + ⟩). */
                  <div {...pressable(() => setHistoryOpen(true))} style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 9.5, marginTop: 8, cursor: 'pointer', textDecoration: 'underline dotted rgba(196,164,216,0.5)', textUnderlineOffset: 3 }}>
                    <span style={{ color: '#c4a4d8' }}>LAST TIME </span>
                    <span style={{ color: '#fff', fontWeight: 700 }}>{prevWeight.weight} {weightUnit}</span>
                    <span style={{ color: GOLD, fontWeight: 800 }}> → SUGGESTED {progRef.current.suggested}</span>
                    <span style={{ color: '#9a90b8' }}> · pre-loaded above ⟩</span>
                  </div>
                ) : prevWeight ? (
                  <div {...pressable(() => setHistoryOpen(true))} style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: '#9a90b8', marginTop: 8, cursor: 'pointer', textDecoration: 'underline dotted rgba(196,164,216,0.5)', textUnderlineOffset: 3 }}>last time: {prevWeight.weight} {weightUnit} ⟩</div>
                ) : null}
                {progRef.current?.isPR && (
                  <div style={{
                    marginTop: 8, width: 264, maxWidth: '86vw', marginLeft: 'auto', marginRight: 'auto',
                    borderRadius: 10, border: '1px solid rgba(253,224,71,0.55)',
                    background: 'linear-gradient(90deg, rgba(253,224,71,0.16), rgba(245,158,11,0.12))',
                    padding: '7px 10px', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9, color: GOLD, letterSpacing: '0.06em',
                  }}>🏆 PR ATTEMPT — YOUR BEST IS {progRef.current.best}</div>
                )}
              </div>
            ) : phase === 'position' ? (
              <div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: '#f97316', letterSpacing: '0.18em', marginBottom: 6 }}>GET INTO POSITION</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 54, color: '#f97316', lineHeight: 1, textShadow: '0 0 18px rgba(249,115,22,0.5)' }}>{display || 5}</div>
              </div>
            ) : phase === 'rest' ? (
              <div>
                {/* A circuit's rest is where the round counter lives. */}
                {chainCtx ? (
                  <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9, color: '#c9a6ff', letterSpacing: '0.14em', marginBottom: 6 }}>
                    ⛓ {chainCtx.circuit ? 'CIRCUIT' : 'SUPERSET'} ROUND {chainCtx.round} OF {chainCtx.rounds}
                  </div>
                ) : null}
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: '#4a7dff', letterSpacing: '0.18em', marginBottom: 6 }}>REST</div>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 54, color: '#fff', lineHeight: 1, textShadow: '0 0 14px rgba(74,125,255,0.4)' }}>{fmtClock(display)}</div>

                {/* 38a — optional weight logger for the set that just finished.
                    Never blocks rest: save it, tweak it, or ignore it (the
                    shown value auto-saves when rest runs out). */}
                {plan.kind === 'weighted' && (
                  <div style={{ marginTop: 14, width: 264, maxWidth: '86vw', marginLeft: 'auto', marginRight: 'auto', borderRadius: 12, border: `1px solid ${logSaved ? 'rgba(34,197,94,0.5)' : 'rgba(168,85,247,0.35)'}`, background: 'rgba(10,2,20,0.82)', padding: '9px 11px' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 8, color: GOLD, letterSpacing: '0.12em' }}>LOG SET {set} · WEIGHT USED</span>
                      <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 9, color: 'rgba(200,170,255,0.55)' }}>optional</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                      <button onClick={() => { setLogWeight(w => Math.max(0, w - 5)); setLogSaved(false); }} aria-label="Decrease weight" style={{ width: 34, height: 34, borderRadius: 8, cursor: 'pointer', background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.35)', color: VIOLET, fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 15 }}>−</button>
                      <div style={{ minWidth: 92, textAlign: 'center' }}>
                        <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 27, color: '#fff' }}>{logWeight}</span>
                        <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11, color: GOLD, marginLeft: 4 }}>{weightUnit}</span>
                      </div>
                      <button onClick={() => { setLogWeight(w => w + 5); setLogSaved(false); }} aria-label="Increase weight" style={{ width: 34, height: 34, borderRadius: 8, cursor: 'pointer', background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.35)', color: VIOLET, fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 15 }}>＋</button>
                    </div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      {[-5, 5, 10].map(d => (
                        <button key={d} onClick={() => { setLogWeight(w => Math.max(0, w + d)); setLogSaved(false); }} style={{ flex: 1, padding: '6px 0', borderRadius: 7, cursor: 'pointer', background: 'rgba(16,4,30,0.85)', border: '1px solid rgba(168,85,247,0.3)', color: '#d9d1ef', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9 }}>{d > 0 ? `+${d}` : d}</button>
                      ))}
                      <button onClick={() => { setLogSaved(false); saveLoggedWeight(set); }} style={{ flex: 1.4, padding: '6px 0', borderRadius: 7, cursor: 'pointer', background: logSaved ? 'rgba(34,197,94,0.16)' : `linear-gradient(135deg, ${GOLD}, #f59e0b)`, border: logSaved ? '1px solid rgba(34,197,94,0.55)' : 'none', color: logSaved ? '#4ade80' : '#0a0014', fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9, letterSpacing: '0.06em' }}>{logSaved ? '✓ SAVED' : '✓ SAVE'}</button>
                    </div>
                  </div>
                )}
              </div>
            ) : plan.kind === 'reps' ? (
              <div style={{ lineHeight: 1 }}>
                <span className="fbg-big" style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 62, color: GOLD, textShadow: '0 0 20px rgba(253,224,71,0.5)' }}>{display}</span>
                <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 24, color: 'rgba(230,215,255,0.45)' }}>/{plan.reps}</span>
              </div>
            ) : (
              <div className="fbg-big fbg-clock" style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 54, color: phase === 'active' ? GOLD : '#fff', lineHeight: 1, textShadow: '0 0 20px rgba(253,224,71,0.45)' }}>
                {fmtClock(display)}
              </div>
            )}

            {/* Announcer */}
            <div style={{ minHeight: 28, maxWidth: 320, padding: '6px 14px', borderRadius: 9, background: 'rgba(10,0,20,0.72)', border: '1px solid rgba(168,85,247,0.2)', fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 12, color: paused ? GOLD : '#e7ddf7' }}>
              {announcer}
            </div>

          </div>
          </div>

          {/* Cadence slider (rep-counted sets only). Above the controls, so
              the footer sits at the same height on every kind of exercise;
              hidden rather than removed on the ✓ so nothing below it moves. */}
          {plan.kind === 'reps' && (
            <div style={{ flexShrink: 0, marginTop: 8, visibility: phase === 'done' ? 'hidden' : 'visible' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 7, fontWeight: 700, color: C.faint, letterSpacing: '0.14em' }}>CADENCE</span>
                <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8.5, fontWeight: 700, color: GOLD }}>{cadenceSec.toFixed(2)}s / rep</span>
              </div>
              <input aria-label="Seconds per rep" type="range" min={1} max={4} step={0.25} value={cadenceSec} onChange={e => setCadenceSec(Number(e.target.value))}
                style={{ width: '100%', height: 5, borderRadius: 999, outline: 'none', background: `linear-gradient(90deg, ${VIOLET} 0%, ${GOLD} ${((cadenceSec - 1) / 3) * 100}%, rgba(255,255,255,0.08) ${((cadenceSec - 1) / 3) * 100}%)`, cursor: 'pointer' }}/>
            </div>
          )}

          {/* Footer — the pinned control strip, the same height in every phase
              (empty on the ✓ for the moment before the map slides up). */}
          <div data-guide="fg-controls" data-howto-keep="bottom" style={{ flexShrink: 0, height: 96, marginTop: 12, display: 'flex', justifyContent: 'center' }}>
            {phase === 'done' ? null : controls}
          </div>

          {/* Workout strip — every exercise as a swipeable card (browse back and
              ahead without leaving the workout); the current one stays centred. */}
          <div style={{ flexShrink: 0, marginTop: 8, display: 'flex', gap: 6, overflowX: 'auto', scrollSnapType: 'x proximity', WebkitOverflowScrolling: 'touch', paddingBottom: 2, scrollbarWidth: 'none' }}>
            {exercises.map((e2, i) => {
              const st = statusOf(i);
              const label = st === 'now' ? `● SET ${set}/${totalSets}`
                : st === 'done' ? '✓ DONE'
                : st === 'skipped' ? 'SKIPPED'
                : i === upNextIdx ? 'UP NEXT ▶' : `#${i + 1}`;
              return (
                <div key={e2._uid || i} ref={st === 'now' ? curCardRef : null} {...pressable(openMap)} style={{
                  flexShrink: 0, scrollSnapAlign: 'center', width: 124, boxSizing: 'border-box', padding: '6px 9px', borderRadius: 9, cursor: 'pointer',
                  background: st === 'now' ? 'rgba(168,85,247,0.14)' : 'rgba(10,0,20,0.6)',
                  border: st === 'now' ? `1.5px solid ${VIOLET}` : st === 'done' ? '1px solid rgba(253,224,71,0.4)' : st === 'skipped' ? `1px solid ${SKIP_TONE}59` : '1px solid rgba(255,255,255,0.07)',
                  opacity: st === 'done' ? 0.72 : 1,
                }}>
                  <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 6.5, fontWeight: 800, letterSpacing: '0.12em', marginBottom: 2, color: st === 'now' ? '#c9a6ff' : st === 'done' ? GOLD : st === 'skipped' ? SKIP_TONE : C.faint }}>{label}</div>
                  <div style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 8.5, fontWeight: 700, color: st === 'now' ? '#fff' : C.muted, letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e2.name}</div>
                  <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 9, fontWeight: 600, color: C.faint, marginTop: 1 }}>{e2.sets}×{e2.reps}{sideSuffix(e2.name)}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Spec 6 — per-exercise DONE toast with the exact XP the summary banks */}
      {toast && (
        <div style={{ position: 'fixed', ...fixedColumnBar, top: 66, zIndex: 130, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ borderRadius: 11, border: `1.5px solid ${GOLD}`, background: 'rgba(14,5,26,0.97)', boxShadow: '0 0 24px rgba(253,224,71,0.35)', padding: '10px 16px', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: GOLD, letterSpacing: '0.08em' }}>
            ✓ {toast.name.toUpperCase()} — DONE · +{toast.xp} XP
          </div>
        </div>
      )}

      {/* Spec 2 — binder tab: the map's permanent handle above the tab bar */}
      {!mapOpen && (
        <div
          {...pressable(openMap, 'Open workout map')}
          data-guide="fg-map"
          onPointerDown={tabPointerDown}
          onPointerMove={tabPointerMove}
          onPointerUp={tabPointerUp}
          style={{
            position: 'fixed', ...fixedColumnBar, bottom: NAV_H, zIndex: 110,
            height: 52, boxSizing: 'border-box', cursor: 'pointer', touchAction: 'none',
            background: 'rgba(14,5,26,0.97)', border: `1.5px solid ${VIOLET}66`, borderBottom: 'none',
            borderRadius: '14px 14px 0 0', boxShadow: '0 -6px 22px rgba(88,28,135,0.35)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5,
          }}
        >
          <div style={{ width: 44, height: 4, borderRadius: 999, background: 'rgba(168,85,247,0.55)' }}/>
          <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 8.5, color: '#c9a6ff', letterSpacing: '0.1em' }}>
            ≡ WORKOUT MAP · <span style={{ color: C.faint, fontWeight: 700 }}>swipe up · pauses the workout</span> · <span style={{ color: GOLD }}>{doneCount}/{exercises.length}</span>
          </div>
        </div>
      )}

      {/* Spec 3 — the WORKOUT MAP sheet. Portalled to body to escape
          PhoneFrame's isolation (which caps in-frame z-indexes), and stopped
          at NAV_H so it rests ON the tab bar instead of covering it. */}
      {mapOpen && typeof document !== 'undefined' && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: NAV_H, zIndex: 1000, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <style dangerouslySetInnerHTML={{ __html: `
            @keyframes wmSlideUp { from { transform: translateY(28px); opacity: 0.4; } to { transform: translateY(0); opacity: 1; } }
            @keyframes wmGlowPulse { 0%,100% { box-shadow: 0 0 10px rgba(253,224,71,0.35); } 50% { box-shadow: 0 0 22px rgba(253,224,71,0.7); } }
            .wm-glow { animation: wmGlowPulse 1.6s ease-in-out infinite; }
          ` }}/>
          <div onClick={closeMap} style={{ flex: 1, ...FLOAT_BACKDROP }}/>
          <div onClick={closeMap} style={{ position: 'absolute', inset: 0 }}/>
          {/* The universal floating sheet (see shared/BottomSheet); tall,
              because the map is the whole workout. Swipe the handle down to
              close, same as before. */}
          <div style={{
            ...floatPanel(VIOLET, { wide: true }), height: 'calc(100% - 56px)',
            display: 'flex', flexDirection: 'column', animation: 'wmSlideUp 0.28s ease',
          }}>
            {/* Header: grab handle (swipe down closes → resume / start-next) */}
            <div
              onPointerDown={headerPointerDown}
              onPointerMove={headerPointerMove}
              onPointerUp={headerPointerUp}
              style={{ flexShrink: 0, padding: '8px 14px 6px', touchAction: 'none', cursor: 'grab' }}
            >
              <div style={{ width: 44, height: 4, borderRadius: 999, background: 'rgba(168,85,247,0.55)', margin: '0 auto 8px' }}/>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 13, color: '#fff', letterSpacing: '0.08em' }}>WORKOUT MAP</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9, color: GOLD, letterSpacing: '0.08em' }}>{doneCount}/{exercises.length}</span>
                  <button onClick={closeMap} aria-label="Close map" style={{ background: 'none', border: 'none', color: '#c9a6ff', cursor: 'pointer', display: 'flex', padding: 6, margin: -6 }}>
                    <X size={18}/>
                  </button>
                </div>
              </div>
              <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 10.5, color: C.faint, marginTop: 4 }}>
                {mapMode === 'complete' && exercises[glow]
                  ? `Up next: ${exercises[glow].name}. Tap START NEXT, or pick another exercise.`
                  : 'tap any exercise to start it · hold + drag to reorder'}
                {Object.keys(chainByIdx).length > 0 && ' · ⛓ chains move, start and skip as one.'}
              </div>
            </div>

            {/* Rows — scrolls at 6 and at 10+ (spec 3) */}
            <div ref={listRef} data-wm-gestures="delegated" className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '6px 12px calc(16px + env(safe-area-inset-bottom, 0px))', position: 'relative' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {mapBody()}
              </div>
              {dragFloat}
            </div>

            {/* The completion map: an exercise just finished and the next one
                glows. Ending here is a quiet option under the list; closing
                the sheet still starts the glowing one. */}
            {mapMode === 'complete' && (exercises[glow] || canFinishEarly(doneCount, exercises.length)) && (
              <div style={{ flexShrink: 0, padding: '8px 12px 12px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {/* One plain way on: the same start the sheet's close gives. */}
                {exercises[glow] && (
                  <button
                    type="button"
                    onClick={closeMap}
                    style={{
                      width: '100%', height: 48, borderRadius: 11, cursor: 'pointer', border: 'none',
                      background: `linear-gradient(135deg, ${GOLD}, #f59e0b)`, color: '#0a0014',
                      fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 12, letterSpacing: '0.1em',
                      boxShadow: '0 0 16px rgba(253,224,71,0.35)',
                    }}
                  >START NEXT</button>
                )}
                {canFinishEarly(doneCount, exercises.length) && (
                  <button
                    type="button"
                    onClick={() => { clearGesture(); setConfirmFinish(true); }}
                    style={{
                      width: '100%', height: 44, borderRadius: 10, cursor: 'pointer',
                      background: 'transparent', border: '1px solid rgba(242,190,69,0.35)', color: GOLD,
                      fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, letterSpacing: '0.12em',
                    }}
                  >FINISH WORKOUT</button>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Spec 12 — exercise history sheet, entered from the get-ready lines */}
      {historyOpen && (
        <ExerciseHistorySheet exercise={ex} onClose={() => setHistoryOpen(false)}/>
      )}

      {/* Spec 13 — exercise info, entered from the exercise name */}
      {editOpen && (
        <ExerciseEditSheet
          exercise={ex}
          title={`ADJUST: ${ex.name.toUpperCase()}`}
          onSave={(vals) => { onEditExercise?.(exerciseIdx, vals); setEditOpen(false); }}
          onClose={() => setEditOpen(false)}
        />
      )}
      {infoOpen && (
        <ExerciseInfoSheet exercise={ex} onClose={() => setInfoOpen(false)}/>
      )}

      {/* The "?" walkthrough — the map and the chain hand-off are the two
          things nobody guesses on their own. */}
      {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.fit_guided} onClose={() => setHelpOpen(false)}/>}

      {/* Item 2 — shared END-session confirm (matches FightFocusTimer / CampFitSetRunner) */}
      {confirmEnd && (
        <div onClick={() => setConfirmEnd(false)} style={{ position: 'absolute', inset: 0, zIndex: 200, background: 'rgba(4,0,10,0.72)', backdropFilter: 'blur(5px)', WebkitBackdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: 290, background: 'rgba(16,7,32,0.96)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: 15, padding: 18, textAlign: 'center' }}>
            <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14, color: '#fff', letterSpacing: '0.06em', marginBottom: 6 }}>END SESSION?</div>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: '#c4a4d8', marginBottom: 14 }}>You&apos;ll get credit for the exercises you finished.</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setConfirmEnd(false)} style={{ flex: 1, height: 40, borderRadius: 10, border: '1px solid rgba(168,85,247,0.35)', background: 'transparent', color: '#c9a6ff', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11, cursor: 'pointer' }}>KEEP GOING</button>
              <button onClick={handleStopConfirm} style={{ flex: 1, height: 40, borderRadius: 10, border: 'none', background: '#ef4444', color: '#fff', fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11, cursor: 'pointer' }}>END</button>
            </div>
          </div>
        </div>
      )}

      {/* FINISH WORKOUT's confirm — portalled over the map sheet. */}
      {confirmFinish && (
        <FinishWorkoutConfirm
          done={doneCount}
          total={exercises.length}
          onCancel={() => setConfirmFinish(false)}
          onFinish={handleFinishConfirm}
        />
      )}
    </PhoneFrame>
    </LoopHowToHost.Provider>
  );
}
