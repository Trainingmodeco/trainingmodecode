import { useState, useEffect, useMemo } from 'react';
import PhoneFrame from './PhoneFrame';
import { ChevronLeft, Lock, Check, X } from 'lucide-react';
import { campLevels, roundTemplate, archetypesFor, isSplitAvailable, campSubs, blockRoundsFor, titleFight, campRoundPlan, campSessionMinutes } from './protocol/content';
import ArchetypePicker from './shared/ArchetypePicker';
import OverlayPortal, { OVERLAY_Z } from './shared/OverlayPortal';
import { loadProfile, saveProfile } from './data/userProfile';
import DisciplineTabs from './shared/DisciplineTabs';
import { getArchetypeId, setArchetypeId } from './data/campArchetype';
import { loadCampProgress, isCampComplete, campRowsFor } from './data/campProgress';
import { loadCampSessions } from './data/campSessions';
import { loadParq, saveParq, parqDue } from './data/parq';
import { loadStats } from './data/userStats';
import { playCampClimb } from './data/audioEngine';
import { canAccessCampLevel, GATES } from './data/entitlements';
import ProGateOverlay from './shared/ProGateOverlay';
import ReadinessSheet from './shared/ReadinessSheet';
import ParQSheet from './shared/ParQSheet';
import GearSheet from './shared/GearSheet';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES } from './shared/screenGuides';
import { retentionOn } from './data/retentionFlags';
import { campPath } from './data/pathStars';
import { campStarsMap, campLevelStars, campKind, campNextStarLine, campReplaySlot, campReplayCard } from './data/campStars';
import { takePathFocus } from './data/pathNextUp';
import { takeCampRetry } from './data/nearMissStore';
import PathMap from './retention/ui/PathMap';
import ReplaySheet from './retention/ui/ReplaySheet';

// Phase 2 · 2.3 — TRAINING CAMP ladder (design 45a) + level modal (45b).
// CSS neon-spine ladder over the tower backdrop: nodes 01–12 climb the spine,
// {PHASE · TITLE} labels left, S1/S2 pips right. Header on top, the app's bottom
// nav (footer) below (WithNav in ScreenRouter). Everything is sized to fit above
// the nav with no scroll. Content is data-driven from protocol/content.ts;
// the current level is the picked tab's own (data/campProgress keeps one camp
// per discipline), so each tab shows where the athlete is in that discipline.

// Camp used to hard-code 'normal', so MID-ROUND ENCOURAGEMENT did nothing here.
// Read it per session so a change in settings applies to the next camp block.
const campEncouragement = () => loadProfile()?.encouragement || 'normal';

const GOLD = '#fde047';

// Tower art (converted from 04_DESIGN_ASSETS/App/Banners/Training Camp).
const BG_SRC = '/static/training-camp-tower.webp';
// Reserve room at the bottom for the fixed nav footer.
const NAV_RESERVE = 92;

const DISC_KEY = { Boxing: 'boxing', Kickboxing: 'kickboxing', 'Muay Thai': 'muay_thai', MMA: 'mma' };
const DIFFS = ['easy', 'normal', 'hard'];
const DIFF_LABEL = { easy: 'EASY', normal: 'NORMAL', hard: 'HARD' };

const PHASE = {
  foundation: '#22c55e',
  development: '#a855f7',
  hard_camp: '#f59e0b',
  taper: '#2dd4bf',
  final_boss: '#ef4444',
};

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const pad2 = (n) => String(n).padStart(2, '0');

// Slow red pulse for the Title Fight (boss) node.
const CAMP_CSS = `
@keyframes camp-boss-pulse {
  0%, 100% { box-shadow: 0 0 10px rgba(239,68,68,0.35); border-color: rgba(239,68,68,0.7); }
  50%      { box-shadow: 0 0 26px rgba(239,68,68,0.9); border-color: #ff5252; }
}`;

function NodeCircle({ level, state, boss }) {
  const size = boss ? 36 : 27;
  const c = state === 'done' ? '#22c55e'
    : state === 'current' ? GOLD
    : boss ? '#ef4444'
    : 'rgba(168,85,247,0.45)';
  const num = state === 'done' ? 'rgba(120,230,160,0.9)'
    : state === 'current' ? GOLD
    : boss ? '#ff6b6b'
    : 'rgba(190,170,225,0.8)';
  const glow = state === 'current' ? '0 0 16px rgba(253,224,71,0.55)' : 'none';
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      border: `2px solid ${c}`, boxShadow: glow,
      animation: boss ? 'camp-boss-pulse 2.6s ease-in-out infinite' : 'none',
      background: 'radial-gradient(circle at 50% 35%, rgba(20,8,40,0.92), rgba(6,1,14,0.96))',
    }}>
      <span style={{ font: `800 ${boss ? 14 : 11.5}px 'Orbitron',sans-serif`, color: num }}>{pad2(level)}</span>
    </div>
  );
}

// S1 / S2 session pips. Double-width horizontally (min-width + wider padding)
// so they read as real tap targets next to the level node, not tiny chips.
function Pip({ label, tone }) {
  const map = {
    done:  { c: '#22c55e', bg: 'rgba(34,197,94,0.16)', b: 'rgba(34,197,94,0.55)' },
    next:  { c: GOLD,      bg: 'rgba(253,224,71,0.14)', b: 'rgba(253,224,71,0.55)' },
    dim:   { c: '#b7abd6', bg: 'rgba(168,85,247,0.08)', b: 'rgba(168,85,247,0.35)' },
  }[tone] || {};
  return (
    <span style={{
      font: "800 9px 'Orbitron',sans-serif", color: map.c, letterSpacing: '0.02em',
      background: map.bg, border: `1px solid ${map.b}`, borderRadius: 5,
      padding: '3px 7px', whiteSpace: 'nowrap',
      minWidth: 56, textAlign: 'center', display: 'inline-block',
    }}>{label}</span>
  );
}

function NodePips({ level, state, sess }) {
  if (level === 12) return <Lock size={11} color={state === 'done' ? '#22c55e' : '#ff6b6b'} />;
  const split = isSplitAvailable(level);      // L4–11
  if (state === 'done') return <Check size={13} color="#22c55e" strokeWidth={3} />;
  if (state === 'current') {
    if (split) {
      // 2.4b — real S1/S2 state: S1 first, S2 unlocks once S1 is ✓.
      const s1 = !!sess?.s1;
      return <>
        <Pip label={s1 ? 'S1 ✓' : 'S1 ▶'} tone={s1 ? 'done' : 'next'} />
        <Pip label={s1 ? 'S2 ▶' : 'S2'} tone={s1 ? 'next' : 'dim'} />
      </>;
    }
    return <Pip label="GO ▶" tone="next" />;
  }
  if (split) return <><Pip label="S1" tone="dim" /><Pip label="S2" tone="dim" /></>;
  return null;
}

export default function TrainingCampMap({ discipline: openedWith = 'Boxing', onBack, onStartSession, onPaywall }) {
  // The discipline tabs (owner, 2026-12-18): the Fight hub's own pick, changeable here too, so a change of mind is
  // one tap. Opens on the stored pick (as the hub shows it), the opener's as the fallback; saved on the profile.
  const [discipline, setDisc] = useState(() => loadProfile()?.discipline || openedWith);
  // A switch of tab after the map opened: the road opens on the new tab's level
  // without the climb (the climb is once per open).
  const [switched, setSwitched] = useState(false);
  const pickDisc = (id) => {
    if (id === discipline) return;
    setDisc(id); setSwitched(true);
    setOpenLevel(null); setReplayLevel(null); setReadinessCtx(null); setGearCtx(null);
    try { saveProfile({ ...loadProfile(), discipline: id }); } catch { /* storage is best-effort */ }
  };
  const discKey = DISC_KEY[discipline] || 'boxing';
  // 2.6 (stage 1) — PAR-Q+ screening. If it was taken and flagged a "yes",
  // the camp softly defaults to Easy (never a hard block). Asked the first
  // time, and again after a long break (30 days without training, the owner's
  // "once in the beginning or after a long hiatus"; data/parq parqDue). A
  // flagged athlete keeps the advice and is not re-asked, as before.
  const [parq, setParq] = useState(loadParq);
  // The re-ask after a long break is new: on the owner's phone only until the
  // January launch (switch `path`); everyone else keeps the one first ask.
  const [parqWhy] = useState(() => {
    const due = parqDue(loadParq(), loadStats().sessions, Date.now());
    return due === 'break' && !retentionOn('path') ? null : due;
  });
  const [showParq, setShowParq] = useState(() => parqWhy != null);
  const [difficulty, setDifficulty] = useState(() => (loadParq().anyYes ? 'easy' : 'normal'));
  const [openLevel, setOpenLevel] = useState(null);
  const [readinessCtx, setReadinessCtx] = useState(null);   // 2.6 — {level, difficulty, slot}
  const [gearCtx, setGearCtx] = useState(null);             // 2.9 — gear check, after readiness
  const [format, setFormat] = useState('split');            // 2.4 — 'split' | 'full'
  const [helpOpen, setHelpOpen] = useState(false);
  // The overlay fires when a Pro level is opened, in-place, so the map and
  // the level detail stay visible behind the ask.
  const [proGate, setProGate] = useState(null);   // { level } | null
  // Per discipline (data/campProgress): the picked tab's level, title flag and
  // S1/S2 state, read again when the tab changes.
  const current = useMemo(() => loadCampProgress(discipline), [discipline]);
  const campDone = useMemo(() => isCampComplete(discipline), [discipline]);   // item 13b — the title fight is won
  const sessAll = useMemo(() => loadCampSessions(discipline), [discipline]);  // 2.4b — per-level S1/S2 state
  // Retention feature 2 (switch `path`): the path in place of the ladder. The
  // current level opens the level card (START → readiness → gear), a cleared
  // one its replay sheet (REPLAY opens the same card), a locked one the card's
  // "finish level N first".
  const [pathOn] = useState(() => retentionOn('path'));
  const [replayLevel, setReplayLevel] = useState(null);
  // The camp's stars (data/campStars), from the session rows as the map opens.
  // Only the picked discipline's camp rows (rows from before per-discipline
  // camps belong to the discipline the old camp moved to).
  const [allRows] = useState(() => (pathOn ? loadStats().sessions : []));
  const rows = useMemo(() => (pathOn ? campRowsFor(allRows, discipline) : []), [pathOn, allRows, discipline]);
  const starsMap = useMemo(() => (pathOn ? campStarsMap({ levels: campLevels, current, campDone, rows }) : null), [pathOn, current, campDone, rows]);
  // The replay sheet's height: the level behind it stays whole above it.
  const [sheetH, setSheetH] = useState(0);
  // Home's NEXT UP opens the camp on the current level's card (once).
  useEffect(() => {
    if (!pathOn || !takePathFocus('camp') || campDone || showParq) return undefined;
    const t = setTimeout(() => setOpenLevel(current), 320);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Retention feature 3 (switch `nearMiss`): the end screen's RETRY opens the
  // level it ran on its card (once), so START → readiness → gear runs as ever.
  // Taken when the map opens and kept until the PAR-Q sheet (if it is up) is
  // done, so the card still opens after it.
  // The retry carries its session's discipline: the map turns to that tab.
  const [campRetry, setCampRetry] = useState(() => (retentionOn('nearMiss') ? takeCampRetry() : null));
  useEffect(() => {
    if (!campRetry || showParq) return undefined;
    const { level, disc: retryDisc } = campRetry;
    setCampRetry(null);
    if (retryDisc && retryDisc !== discipline) pickDisc(retryDisc);
    if (level > loadCampProgress(retryDisc || discipline)) return undefined;
    const t = setTimeout(() => setOpenLevel(level), 320);
    return () => clearTimeout(t);
  }, [showParq]); // eslint-disable-line react-hooks/exhaustive-deps

  // Item 14 — the athlete picks their archetype (was hardcoded to [0]). Stored
  // per discipline, so a boxer's choice survives leaving and coming back.
  const [archetypeId, setArchId] = useState(() => getArchetypeId(discKey));
  useEffect(() => { setArchId(getArchetypeId(discKey)); }, [discKey]);
  const chooseArchetype = (id) => { setArchId(id); setArchetypeId(discKey, id); };
  const archetype = (archetypesFor(discKey) || []).find((a) => a.id === archetypeId)
    || archetypesFor(discKey)[0];
  const curPhase = campLevels.find((l) => l.level === current) || campLevels[0];
  const topDown = [...campLevels].sort((a, b) => b.level - a.level);

  const frac = ((current - 1) / 11) * 100;
  const spine = `linear-gradient(to top,
    #22c55e 0%, #22c55e ${Math.max(0, frac - 4)}%,
    ${GOLD} ${frac}%, #a855f7 ${Math.min(100, frac + 8)}%, #ef4444 100%)`;

  const open = openLevel != null ? campLevels.find((l) => l.level === openLevel) : null;
  const openRt = open ? roundTemplate(discKey, open.level, difficulty) : null;
  const previewLine = openRt
    ? (openRt.activeMinutesTarget ? `~${openRt.activeMinutesTarget} active min · objective rounds`
       : `${openRt.rounds} × ${mmss(openRt.roundSec)} · ${openRt.restSec}s rest`)
    : '';

  // The modal is centred, so the tap position no longer matters.
  const tapLevel = (level) => {
    setOpenLevel(level);
  };

  // You can play the level you're on (or replay a cleared one); locked levels
  // wait their turn. Build the round cfg from the engine and hand it up.
  const canStart = open != null && open.level <= current;
  const buildCfg = (level, diff, kind) => {
    // Item 13a — L12 is the title fight. The striking timing table asks for
    // "structured objective rounds" but resolved rounds: 0, so the camp ran one
    // 27-minute block. It now runs twelve rounds with an objective each, and
    // the fight is form-gated: technique breaking down ends it.
    if (level === 12) {
      const tf = titleFight(discKey, diff);
      return {
        difficulty: diff, rounds: tf.rounds, roundMin: tf.roundSec / 60, restSec: tf.restSec,
        voiceOn: true, encouragement: campEncouragement(), rushMode: false, warmupMin: 5,
        titleFight: true, formGated: tf.formGated,
        archetypeId: archetype?.id, archetypeName: archetype?.name,
        blockRounds: tf.roundPlan.map((r) => ({
          round_title: `R${r.index} · ${r.objective.toUpperCase()}`,
          coach_prompt: r.coachPrompt,
        })),
      };
    }
    // The same plan the session card states (campSessionMinutes).
    const { rounds, roundMin, restSec } = campRoundPlan(discKey, level, diff);
    // 2.4b — real per-round goals (skill or conditioning) drive the timer.
    const blockRounds = blockRoundsFor(discKey, level, diff, kind, rounds);
    // The archetype rides along on the cfg so the session and its summary can
    // name the style being trained. The round engine is unchanged — this is a
    // label, not a new input.
    return { difficulty: diff, rounds, roundMin, restSec, voiceOn: true, encouragement: campEncouragement(), rushMode: false, warmupMin: 3, blockRounds, archetypeId: archetype?.id, archetypeName: archetype?.name };
  };
  const launch = (level, diff, slot) => {
    const split = isSplitAvailable(level);
    // Split S2 is the conditioning (fit) block; everything else is skill (fight).
    const kind = (split && slot === 's2') ? 'fit' : 'fight';
    onStartSession?.({ discipline, level, difficulty: diff, archetypeId: archetype?.id, archetypeName: archetype?.name, cfg: buildCfg(level, diff, kind), split, slot: split ? slot : 's1' });
  };
  // 2.4b — on split levels the next mission is S1 until it's ✓, then S2.
  // With the path's stars on, a replay of a cleared split level runs as a run
  // does, S1 then S2 (its third star asks for S2 four to eight hours after S1),
  // instead of S2 alone.
  const openSess = open ? (sessAll[open.level] || {}) : {};
  const openCleared = open != null && (open.level < current || campDone);
  // A replay with the path on: the card says so (not "unlocks L5").
  const replayOn = pathOn && openCleared;
  const replayRun = replayOn && isSplitAvailable(open.level);
  const nextSlot = replayRun
    ? campReplaySlot(open.level, rows)
    : openSess.s1 ? 's2' : 's1';
  // FULL CAMP is only offered on a fresh split level (neither mission done yet).
  const canFull = open != null && isSplitAvailable(open.level) && !openSess.s1 && !openSess.s2;
  const useFull = canFull && format === 'full';
  // The replay's own run in the session tiles, and how it runs for the stars
  // in place of "level clears at ✓✓" (both sessions of the first run are done).
  const replayCard = replayRun ? campReplayCard(nextSlot, { full: useFull }) : null;
  // 2.9 (gate-aware) — free camp levels 1..N; higher levels are Pro.
  const levelGated = open != null && !canAccessCampLevel(open.level);
  // 2.9 — merged gear→substitution map for the block(s) a ctx will run, fed to
  // the in-flow GearSheet so swaps update live as the athlete picks their kit.
  const subsForCtx = (ctx) => {
    if (!ctx) return {};
    const slots = ctx.full ? ['fight', 'fit'] : [(isSplitAvailable(ctx.level) && ctx.slot === 's2') ? 'fit' : 'fight'];
    return slots.reduce((acc, slot) => ({ ...acc, ...campSubs(discKey, ctx.level, ctx.difficulty, slot) }), {});
  };
  // 45b START → paywall gate → readiness check (2.6) → gear check (2.9) → launch.
  const requestStart = () => {
    if (!open || !canStart) return;
    if (levelGated) { setProGate({ level: open.level }); return; }
    setReadinessCtx({ level: open.level, difficulty, slot: nextSlot, full: useFull });
    setOpenLevel(null);
  };
  // After a gear check, actually launch (split mission or full camp).
  const doLaunch = (ctx) => {
    if (ctx.full) {
      onStartSession?.({ discipline, level: ctx.level, difficulty: ctx.difficulty, archetypeId: archetype?.id, archetypeName: archetype?.name, format: 'full', cfgSkill: buildCfg(ctx.level, ctx.difficulty, 'fight'), cfgFit: buildCfg(ctx.level, ctx.difficulty, 'fit') });
    } else {
      launch(ctx.level, ctx.difficulty, ctx.slot);
    }
  };

  return (
    <PhoneFrame>
      <style dangerouslySetInnerHTML={{ __html: CAMP_CSS }} />
      {/* Full-bleed background: CSS fallback → tower art → legibility overlay. */}
      <div style={{ position: 'absolute', inset: 0, background:
        'radial-gradient(120% 55% at 50% 0%, rgba(239,68,68,0.28), transparent 55%),' +
        'radial-gradient(90% 40% at 50% 100%, rgba(45,212,191,0.16), transparent 60%),' +
        'linear-gradient(180deg, #1a0a2e 0%, #10061f 45%, #0a0416 100%)' }} />
      {/* Tower art: present enough to read as a place, still quiet behind the
          ladder. The scrim stays heavier at the very top and bottom (header
          and nav sit there) and opens up through the middle where the art
          actually shows. */}
      <img src={BG_SRC} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', opacity: 0.65 }} />
      <div style={{ position: 'absolute', inset: 0, background:
        'linear-gradient(180deg, rgba(4,0,10,0.72) 0%, rgba(4,0,10,0.42) 30%, rgba(4,0,10,0.72) 100%)' }} />

      {/* Header + ladder, bounded above the nav footer. */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0,
        // Clears the nav, and the resume row too while a session is paused.
        bottom: `max(${NAV_RESERVE}px, var(--tm-resume-top, 0px))`, zIndex: 5, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 9, padding: '10px 14px 6px' }}>
          <button onClick={onBack} aria-label="Back" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 8, margin: -6, display: 'flex' }}>
            <ChevronLeft size={20} color="#d7c9ee" />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: "900 15px 'Orbitron',sans-serif", color: '#e879f9', letterSpacing: '0.04em', textShadow: '0 0 14px rgba(232,121,249,0.5)' }}>
              TRAINING CAMP · {discipline.toUpperCase()}
            </div>
            <div style={{ font: "600 8px 'Rajdhani',sans-serif", color: '#b9a9d8', letterSpacing: '0.04em', marginTop: 1 }}>
              {campDone ? '🏆 CAMP COMPLETE · TITLE WON' : `Level ${current} of 12 · ${curPhase.phase_label}`} · {archetype?.name}
            </div>
            {parq.anyYes && (
              <div title="You flagged a health item at screening — Easy is recommended. Change it any time." style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 3, background: 'rgba(45,212,191,0.12)', border: '1px solid rgba(45,212,191,0.4)', borderRadius: 5, padding: '2px 6px', font: "700 7px 'Orbitron',sans-serif", color: '#7fd6c8', letterSpacing: '0.04em' }}>
                ⚕ EASY RECOMMENDED
              </div>
            )}
          </div>
          <HelpButton onClick={() => setHelpOpen(true)} />
        </div>
        <div style={{ flexShrink: 0, padding: '0 14px 6px' }}>
          <DisciplineTabs value={discipline} onChange={pickDisc} guide="tc-discipline" style={{ height: 32 }}/>
        </div>

        {/* Ladder */}
        <div data-guide="tc-ladder" style={{ position: 'relative', flex: 1, minHeight: 0, padding: '2px 12px 4px' }}>
          {pathOn ? (
            <>
              <PathMap
                key={discipline}
                unit="LEVEL" bossLabel="TITLE"
                nodes={campPath({ levels: campLevels, current, campDone, sessions: sessAll, stars: starsMap }).nodes.map((n) => ({
                  ...n,
                  guide: n.boss ? 'tc-belt' : n.state === 'current' ? 'tc-current' : undefined,
                  pipsGuide: n.number === 4 ? 'tc-pips4' : undefined,
                }))}
                onPick={(n) => (n.state === 'cleared' ? setReplayLevel(n.number) : tapLevel(n.number))}
                // The owner's suggestion: a low climb sound as the road climbs
                // to the current level (once per open, never with reduced
                // motion, not under the health check; silent until its file
                // exists: audioEngine).
                climb={!parqWhy && !switched} onClimb={() => { try { playCampClimb(); } catch { /* sound is a nicety */ } }}
                // The level being replayed stays whole above its sheet.
                reveal={replayLevel != null && sheetH > 0 ? { index: replayLevel - 1, room: sheetH } : null}
              />
              {replayLevel != null && (() => {
                const lv = campLevels.find((l) => l.level === replayLevel);
                const split = isSplitAvailable(replayLevel);
                const boss = lv?.phase === 'final_boss';
                const info = campLevelStars({ level: replayLevel, kind: campKind(lv), cleared: true, rows });
                return (
                  <ReplaySheet
                    eyebrow={boss ? 'TITLE FIGHT · WON' : `LEVEL ${replayLevel} · ${lv?.phase_label || ''} · CLEARED`}
                    title={boss ? 'TITLE FIGHT 🏆' : lv?.title || `Level ${replayLevel}`}
                    stars={info.stars} max={info.max}
                    tiles={split ? [{ label: 'SESSION 1 ✓', value: 'SKILL' }, { label: 'SESSION 2 ✓', value: 'CONDITIONING' }] : []}
                    line={campNextStarLine(info)}
                    onReplay={() => { setReplayLevel(null); setSheetH(0); setOpenLevel(replayLevel); }}
                    onClose={() => { setReplayLevel(null); setSheetH(0); }}
                    onSize={setSheetH}
                    bottomPad={30}
                  />
                );
              })()}
            </>
          ) : (<>
          <div style={{ position: 'absolute', left: '50%', top: 8, bottom: 8, width: 3, transform: 'translateX(-50%)', background: spine, borderRadius: 2, boxShadow: '0 0 12px rgba(168,85,247,0.6)' }} />
          <div style={{ position: 'absolute', left: '50%', bottom: 0, width: 54, height: 18, transform: 'translateX(-50%)', background: 'radial-gradient(ellipse at 50% 100%, rgba(168,85,247,0.5), transparent 70%)' }} />

          <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            {topDown.map((lv) => {
              const state = lv.level < current ? 'done' : lv.level === current ? 'current' : 'locked';
              const boss = lv.phase === 'final_boss';
              const accent = PHASE[lv.phase];
              const labelColor = state === 'current' ? GOLD : boss ? '#ff8a8a' : state === 'done' ? '#8be6a8' : accent;
              return (
                <button key={lv.level} onClick={(e) => tapLevel(lv.level, e)} style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: '100%',
                  display: 'grid', gridTemplateColumns: '1fr 46px 1fr', alignItems: 'center',
                }}>
                  <div {...(state === 'current' ? { 'data-guide': 'tc-current' } : {})} style={{ textAlign: 'right', paddingRight: 10, minWidth: 0 }}>
                    <div style={{ font: "800 9.5px 'Orbitron',sans-serif", color: labelColor, letterSpacing: '0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}>
                      {boss ? '🏆 TITLE FIGHT' : `${lv.phase_label} · ${lv.title}`}
                    </div>
                    {boss && <div style={{ font: "600 7.5px 'Rajdhani',sans-serif", color: '#c9a6ff', marginTop: 1 }}>final test · the belt</div>}
                    {state === 'current' && <div style={{ font: "700 7px 'Press Start 2P',monospace", color: GOLD, marginTop: 3 }}>you are here</div>}
                  </div>
                  <div {...(boss ? { 'data-guide': 'tc-belt' } : {})} style={{ display: 'flex', justifyContent: 'center' }}>
                    <NodeCircle level={lv.level} state={state} boss={boss} />
                  </div>
                  {/* Level 4 is the first two-a-day, so it anchors the S1/S2 guide steps. */}
                  <div {...(lv.level === 4 ? { 'data-guide': 'tc-pips4' } : {})} style={{ paddingLeft: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <NodePips level={lv.level} state={state} sess={sessAll[lv.level]} />
                  </div>
                </button>
              );
            })}
          </div>
          </>)}
        </div>
      </div>

      {/* Level modal (45b). Centred and height-capped rather than landing near
          the tapped node: once the archetype picker was added the panel grew to
          ~850px, so a node-anchored position pushed START off the bottom of the
          screen on a low level and the camp could not be started at all. The
          body scrolls and START is pinned, so the CTA is always on screen at
          any level. Portalled so the tab bar cannot cover it. */}
      {open && (
        <OverlayPortal>
        <div onClick={() => setOpenLevel(null)} style={{
          position: 'fixed', inset: 0, zIndex: OVERLAY_Z, background: 'rgba(4,0,10,0.55)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
        }}>
          <div data-retention="camp-card" onClick={(e) => e.stopPropagation()} style={{
            width: '100%', maxWidth: 286, maxHeight: '84dvh',
            display: 'flex', flexDirection: 'column',
            background: 'rgba(16,7,32,0.92)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
            border: `1px solid ${PHASE[open.phase]}66`, borderRadius: 15,
            boxShadow: `0 16px 44px rgba(0,0,0,0.55), 0 0 26px ${PHASE[open.phase]}22`,
          }}>
          <div className="no-scrollbar" style={{ overflowY: 'auto', flex: '1 1 auto', minHeight: 0, padding: '12px 14px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
              <NodeCircle level={open.level} state={open.level < current ? 'done' : open.level === current ? 'current' : 'locked'} boss={open.phase === 'final_boss'} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: "700 7px 'Orbitron',sans-serif", color: PHASE[open.phase], letterSpacing: '0.12em' }}>{open.phase_label}</div>
                <div style={{ font: "900 15px 'Orbitron',sans-serif", color: '#fff' }}>{open.phase === 'final_boss' ? 'TITLE FIGHT 🏆' : open.title}</div>
                <div style={{ font: "600 7.5px 'Rajdhani',sans-serif", color: '#b9a9d8', marginTop: 1 }}>
                  {isSplitAvailable(open.level) ? '2 sessions · AM/PM' : open.phase === 'final_boss' ? 'extended mission' : 'single session'} · {replayOn ? 'replay' : `unlocks L${Math.min(12, open.level + 1)}`}
                </div>
              </div>
              <button aria-label="Close" onClick={() => setOpenLevel(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 3 }}><X size={15} color="#9a90b8" /></button>
            </div>

            <div data-guide="tc-difficulty" style={{ display: 'flex', gap: 5, marginBottom: 9 }}>
              {DIFFS.map((d) => {
                const on = d === difficulty;
                return (
                  <button key={d} onClick={() => setDifficulty(d)} style={{
                    flex: 1, padding: '6px 0', borderRadius: 7, cursor: 'pointer',
                    background: on ? 'rgba(253,224,71,0.14)' : 'rgba(8,2,18,0.4)',
                    border: `1px solid ${on ? 'rgba(253,224,71,0.55)' : 'rgba(168,85,247,0.25)'}`,
                    font: "800 8px 'Orbitron',sans-serif", letterSpacing: '0.05em', color: on ? GOLD : '#c4a4d8',
                  }}>{DIFF_LABEL[d]}</button>
                );
              })}
            </div>

            {/* Item 14 — archetype AFTER difficulty: each card shows the blurb
                for the difficulty just picked, so the choice is concrete. */}
            <div data-guide="tc-archetype" style={{ marginBottom: 9 }}>
              <ArchetypePicker
                discipline={discKey}
                difficulty={difficulty}
                value={archetypeId}
                onChange={chooseArchetype}
              />
            </div>

            <div style={{ background: 'rgba(8,2,18,0.45)', border: '1px solid rgba(168,85,247,0.25)', borderRadius: 8, padding: '7px 10px', textAlign: 'center', marginBottom: 9 }}>
              <div style={{ font: "900 12px 'Orbitron',sans-serif", color: '#fff' }}>{previewLine}</div>
              <div style={{ font: "600 5.5px 'Press Start 2P',monospace", color: '#c4a4d8', letterSpacing: '0.06em', marginTop: 3 }}>ROUND PLAN{openRt?.taperApplied ? ' · TAPER' : ''}</div>
            </div>

            {isSplitAvailable(open.level) ? (
              <>
                {/* 2.4 — on a fresh split level, choose SPLIT (two days) or
                    FULL CAMP (both blocks back-to-back in one sitting). */}
                {canFull && (
                  <div style={{ display: 'flex', gap: 5, marginBottom: 8 }}>
                    {[['split', 'SPLIT · 2 DAYS'], ['full', 'FULL CAMP · 1 SITTING']].map(([f, lbl]) => {
                      const on = format === f;
                      return (
                        <button key={f} onClick={() => setFormat(f)} style={{
                          flex: 1, padding: '6px 0', borderRadius: 7, cursor: 'pointer',
                          background: on ? 'rgba(45,212,191,0.14)' : 'rgba(8,2,18,0.4)',
                          border: `1px solid ${on ? 'rgba(45,212,191,0.55)' : 'rgba(168,85,247,0.25)'}`,
                          font: "800 7.5px 'Orbitron',sans-serif", letterSpacing: '0.03em', color: on ? '#7fd6c8' : '#c4a4d8',
                        }}>{lbl}</button>
                      );
                    })}
                  </div>
                )}
                {/* 2.4b — the two missions with real completion state. S1 first
                    (skill while fresh), S2 unlocks after; level clears at ✓✓.
                    On a replay (path on), the replay's own run. */}
                {[
                  { slot: 's1', num: 1, ampm: 'AM', kind: 'SKILL', color: '#e879f9', block: 'fight' },
                  { slot: 's2', num: 2, ampm: 'PM', kind: 'CONDITIONING', color: '#7fd6c8', block: 'fit' },
                ].map((m) => {
                  const isDone = replayCard ? replayCard[m.slot] === 'done' : !!openSess[m.slot];
                  const isNext = replayCard ? replayCard[m.slot] === 'next' : !isDone && (m.slot === 's1' || !!openSess.s1);
                  return (
                    <div key={m.slot} style={{
                      borderRadius: 9, padding: '8px 10px', marginBottom: 6,
                      background: 'rgba(8,2,18,0.45)',
                      border: `1px solid ${isDone ? 'rgba(34,197,94,0.45)' : isNext ? 'rgba(253,224,71,0.45)' : 'rgba(168,85,247,0.22)'}`,
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ font: "900 11.5px 'Orbitron',sans-serif", color: m.color, letterSpacing: '0.03em' }}>SESSION {m.num}</span>
                        <span style={{ marginLeft: 'auto', font: "700 7.5px 'Orbitron',sans-serif", color: isDone ? '#22c55e' : isNext ? GOLD : '#8b7fb0' }}>
                          {isDone ? (replayCard ? '✓ REPLAYED' : '✓ COMPLETE') : isNext ? '▶ UP NEXT' : 'PENDING'}
                        </span>
                      </div>
                      <div style={{ font: "700 8px 'Orbitron',sans-serif", color: '#b9a9d8', letterSpacing: '0.04em', marginTop: 2 }}>
                        {m.ampm} · {m.kind} · ~{campSessionMinutes(discKey, open.level, difficulty)}m
                      </div>
                    </div>
                  );
                })}
                <div style={{ font: "600 8px 'Rajdhani',sans-serif", color: '#8b7fb0', textAlign: 'center', marginBottom: 10 }}>
                  {replayCard ? replayCard.line : useFull ? 'Both blocks back-to-back · level clears at ✓✓' : 'Leave 4–8 hours between missions · level clears at ✓✓'}
                </div>
              </>
            ) : null}
            {/* The session's drill list lived here ("THIS SESSION"). The coach
                calls each drill as the rounds run, so the card no longer
                lists them up front. */}

          </div>

          {/* Pinned — never scrolls out of reach. */}
          <div data-guide="tc-ready" style={{ flexShrink: 0, padding: '10px 14px 14px' }}>
            {/* 2.9 (gate) — free levels 1..N; a Pro level shows the upsell note. */}
            {canStart && levelGated && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, padding: '6px 9px', borderRadius: 8, background: 'rgba(253,224,71,0.09)', border: '1px solid rgba(253,224,71,0.4)' }}>
                <span style={{ fontSize: 12 }}>👑</span>
                <span style={{ font: "600 8.5px 'Rajdhani',sans-serif", color: '#facc15', lineHeight: 1.25 }}>Levels 1–{GATES.freeCampLevels} are free. Go Pro to finish the camp to the belt.</span>
              </div>
            )}

            {canStart ? (
              <button onClick={requestStart} style={{ width: '100%', height: 38, borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: "900 11px 'Orbitron',sans-serif", letterSpacing: '0.08em', cursor: 'pointer', boxShadow: '0 0 18px rgba(253,224,71,0.35)' }}>
                {levelGated
                  ? '👑 UNLOCK WITH PRO'
                  : `▶ START ${useFull ? 'FULL CAMP' : isSplitAvailable(open.level) ? `SESSION ${nextSlot === 's2' ? 2 : 1}` : open.phase === 'final_boss' ? 'TITLE FIGHT' : 'SESSION'}`}
              </button>
            ) : (
              <button disabled style={{ width: '100%', height: 36, borderRadius: 10, border: '1px solid rgba(168,85,247,0.3)', background: 'rgba(8,2,18,0.5)', color: '#8b7fb0', font: "900 10px 'Orbitron',sans-serif", letterSpacing: '0.06em', cursor: 'not-allowed' }}>
                🔒 FINISH LEVEL {open.level - 1} FIRST
              </button>
            )}
          </div>
          </div>
        </div>
        </OverlayPortal>
      )}

      {/* `campModal` steps open the current level's card so the guide can
          spotlight the real controls inside it (difficulty chips, archetype
          picker); `campSheet` steps show the REAL readiness gut-check instead —
          mirroring the live flow, where the level card closes and the sheet
          appears alone. The guide overlay blocks interaction, so mounting the
          sheet can't accidentally start a session. */}
      {helpOpen && (
        <ScreenGuide
          steps={pathOn ? SCREEN_GUIDES.training_camp_stars : SCREEN_GUIDES.training_camp}
          onStep={(_i, cfg) => {
            setOpenLevel(cfg?.campModal ? Math.min(current, 12) : null);
            setReadinessCtx(cfg?.campSheet
              ? { level: Math.min(current, 12), difficulty, slot: 's1' }
              : null);
          }}
          onClose={() => { setHelpOpen(false); setOpenLevel(null); setReadinessCtx(null); }}
        />
      )}

      {/* 2.6 — readiness gate. On 'go' it hands off to the gear check (2.9),
          which then launches. Easy variant carries through as the difficulty. */}
      {readinessCtx && (
        <ReadinessSheet
          onGo={({ easy }) => {
            const diff = easy ? 'easy' : readinessCtx.difficulty;
            setGearCtx({ ...readinessCtx, difficulty: diff });
            setReadinessCtx(null);
          }}
          onClose={() => setReadinessCtx(null)}
        />
      )}

      {/* 2.9 — gear check, right after the readiness check. Confirms today's kit
          (phone-only is fine), shows bodyweight swaps live, then launches. */}
      {gearCtx && (
        <GearSheet
          substitutions={subsForCtx(gearCtx)}
          onContinue={() => { doLaunch(gearCtx); setGearCtx(null); }}
          onClose={() => setGearCtx(null)}
        />
      )}

      {/* 2.6 (stage 1) — PAR-Q+ screening on the first camp entry, and again
          after a long break (parqDue). Any "yes" softly defaults the camp to
          Easy; it never blocks entry. */}
      {showParq && (
        <ParQSheet
          intro={parqWhy === 'break'
            ? 'Welcome back. After a long break, a quick check before you train again. Answer honestly — it keeps every workout safe for you.'
            : undefined}
          onDone={(anyYes) => {
            const rec = saveParq(anyYes);
            setParq(rec);
            if (anyYes) setDifficulty('easy');
            setShowParq(false);
          }}
        />
      )}

      <ProGateOverlay
        open={proGate != null}
        title={`Level ${proGate?.level || ''} is Pro.`}
        body={`Camp levels 1–${GATES.freeCampLevels} are free — the whole climb to level 12 unlocks with Pro. You keep every session you have already logged.`}
        freeLine={`Levels 1–${GATES.freeCampLevels}. Both formats.`}
        proLine={`Levels 4–12. The full 12-week camp.`}
        onGoPro={() => { setProGate(null); onPaywall?.(); }}
        onClose={() => setProGate(null)}
      />
    </PhoneFrame>
  );
}
