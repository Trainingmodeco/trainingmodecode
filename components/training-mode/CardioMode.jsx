import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import PhoneFrame from './PhoneFrame';
import VoiceMixer from './shared/VoiceMixer';
import IntroLogo from './IntroLogo';
import Embers from './Embers';
import CornerHUD from './CornerHUD';
import { ChevronLeft, ChevronRight, Minus, Plus, X, SlidersHorizontal, Check } from 'lucide-react';
import { C } from './Styles';
import { ARCADE } from './ArcadeUI';
import { CARDIO_ADDON_TYPES, cardioAddonToPlayer } from './data/cardioAddon';
import CardioProtocolPlayer from './CardioProtocolPlayer';
import RunPlayer from './RunPlayer';
import { loadLiveRun, liveRunElapsedSec } from './data/liveRun';
import { computeRunTargets, metersPerUnit, fmtClock as fmtRunClock } from './data/runCoach';
import { getRunGhost, ghostArt } from './data/runGhosts';
import { markRaceStarted, runRaceBegun } from './data/ghostChallenges';
import SafeImage from './SafeImage';
import { unlockAudio } from './data/audioEngine';
import CardioSummary from './CardioSummary';
import EmptyState from './EmptyState';
import { equipmentById, equipmentInGroup, defaultEquipment, tracksDistance } from './data/cardioEquipment';
import { defaultSpeed, clampSpeed, speedUnitLabel, fmtSpeed } from './data/machineSpeed';
import { effortPaceSec, effortSpeed, TIER_LABEL, EFFORT_TIERS } from './data/runEffort';
import { programById, expandProgram, programMinutes, programsFor } from './data/intervalPrograms';
import { chaseXp } from './data/chase';
import DistanceTargetModal from './shared/DistanceTargetModal';
import MachineChooserModal from './shared/MachineChooserModal';
import SpeedDial from './shared/SpeedDial';
import IntervalQuickSet from './shared/IntervalQuickSet';
import CardioSessionCard from './shared/CardioSessionCard';
import { generateCardioSession, swapMove, reorderMove, removeMove, sessionToIntervalConfig, canSwap, DEFAULT_CARDIO_KIT } from './data/cardioGenerator';
import ProgressionNudgeCard from './shared/ProgressionNudgeCard';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES, withCardio } from './shared/screenGuides';
import TrainingCTA from './shared/TrainingCTA';
import { loadStats, getLevel } from './data/userStats';
import ModeTabs from './shared/ModeTabs';
import { fitKitCSS, SetupHeader, SetupPage, GoldButton, HEAD, BODY, MUTED, VIOLET_TEXT } from './shared/FitSetupKit';
import BottomSheet from './shared/BottomSheet';
import { trackEvent } from './data/analytics';
import FolderTabs from './shared/FolderTabs';
import { simplifyOn } from './data/retentionFlags';
import { capsuleStart } from './shared/OpenCapsule';

const GOLD = C.yellow;
const VIOLET = '#b06aff';

// Hover states and the short-phone packing for the one-page setup.
const cardioCSS = `
.cm-act { transition: border-color .18s, background .18s, color .18s; }
.cm-act[aria-checked="false"]:hover, .cm-act[aria-checked="false"]:focus-visible { border-color: #9D6CFF !important; background: rgba(157,108,255,.14) !important; color: #fff !important; }
.cm-opt { transition: border-color .18s, background .18s; }
.cm-opt:hover, .cm-opt:focus-visible { border-color: #F2BE45 !important; }
.cm-chip { transition: border-color .18s, background .18s; }
.cm-chip[aria-checked="false"]:not(:disabled):hover, .cm-chip[aria-checked="false"]:focus-visible { border-color: #9D6CFF !important; background: #1E1638 !important; }
.cm-chip[aria-checked="true"]:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.cm-row { transition: background .18s; }
.cm-row:hover, .cm-row:focus-visible { background: rgba(157,108,255,.12) !important; }
.cm-preset { transition: border-color .2s, box-shadow .2s; }
.cm-preset:hover, .cm-preset:focus-visible { border-color: #F2BE45 !important; box-shadow: 0 0 0 1px rgba(242,190,69,.3), 0 0 22px rgba(157,108,255,.55); }
.cm-preset img { opacity: .55; filter: brightness(.8); transition: opacity .25s, filter .25s, transform .3s; }
.cm-preset:hover img, .cm-preset:focus-visible img { opacity: .95; filter: brightness(1.08) saturate(1.15); transform: scale(1.03); }
.cm-banner img { opacity: .6; filter: brightness(.85); }
/* One page (owner, 2026-12-02): the old step 1. The banner takes the free
   height, the selection sits at the bottom over START. A short phone
   (360 x 740) packs a little tighter; a tall one gives the selection more room. */
@media (max-height: 760px) {
  .cm-stack, .cm-select { gap: 6px !important; }
  .cm-stack { padding-top: 4px !important; }
  .cm-banner { min-height: 48px !important; }
  .cm-act { height: 62px !important; gap: 2px !important; }
  .cm-act .cm-act-icon { width: 19px; height: 19px; }
  .cm-tier { min-height: 48px !important; }
  .cm-custom { min-height: 44px !important; }
  .cm-preset { height: 52px !important; }
}
@media (max-height: 700px) {
  .cm-banner .cm-tagline { display: none !important; }
}
/* The simplified page (simplify.cardio): locked, rows that grow with the
   phone so a tall one is not half empty. */
.cm-simple { --cm-chip: 36px; --cm-gap: 8px; --cm-pad: 8px; --cm-preset: 60px; --cm-row: 46px; --cm-tabs: 44px; }
@media (min-height: 761px) { .cm-simple { --cm-chip: 42px; --cm-gap: 11px; --cm-pad: 11px; --cm-preset: 80px; --cm-row: 52px; --cm-tabs: 50px; } }
@media (min-height: 881px) { .cm-simple { --cm-chip: 48px; --cm-gap: 13px; --cm-pad: 13px; --cm-preset: 94px; --cm-row: 56px; --cm-tabs: 54px; } }
.cm-simple .cm-preset { height: var(--cm-preset) !important; }
.cm-simple .cm-custom { min-height: var(--cm-row) !important; }
.cm-simple .ftb { height: var(--cm-tabs); }
.cm-simple .cm-tier { min-height: calc(var(--cm-chip) + 14px) !important; }
.cm-range { -webkit-appearance: none; appearance: none; width: 100%; height: 30px; margin: 0; background: transparent; cursor: pointer; display: block; }
.cm-range::-webkit-slider-runnable-track { height: 6px; border-radius: 99px; background: linear-gradient(90deg, #FDE047 var(--p), #2A2442 var(--p)); }
.cm-range::-moz-range-track { height: 6px; border-radius: 99px; background: linear-gradient(90deg, #FDE047 var(--p), #2A2442 var(--p)); }
.cm-range::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin-top: -9px; border-radius: 50%; background: #FDE047; border: 3px solid #140E26; box-shadow: 0 0 10px rgba(253,224,71,.55); }
.cm-range::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #FDE047; border: 3px solid #140E26; }
.cm-range:focus-visible { outline: 2px solid #F2BE45; outline-offset: 2px; border-radius: 6px; }
@media (min-height: 861px) {
  .cm-stack, .cm-select { gap: 10px !important; }
  .cm-act { height: 78px !important; }
  .cm-tier { min-height: 60px !important; }
  .cm-preset { height: 66px !important; }
}
`;

// Seconds a whole interval config takes — the timer ring's number.
const intervalTotal = (ic) => (ic?.warmupSeconds || 0) + (ic?.rounds || 0) * ((ic?.workSeconds || 0) + (ic?.restSeconds || 0)) + (ic?.cooldownSeconds || 0);

// 'interval', SINGULAR. buildSegments() in CardioProtocolPlayer tests
// `format === 'interval' || format === 'tabata'`, and data/cardioAddon.js has
// always produced the singular. A generated ROUNDS session was being handed the
// plural, which matched neither branch and fell through to steady — so five
// movements over four rounds ran as one flat block, and the coach never reached
// a WORK segment to name a movement on. moveNames still arrived, so UP NEXT
// looked correct while nothing behind it was.
const ROUNDS_PLAYER_FORMAT = 'interval';

const fmtClock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

// Target + elite time for a distance run. The target defaults from the goal
// distance and the athlete's level (10:00/mi at level 1, ~18s/level faster,
// floored at 6:30/mi) and is editable; the elite time is the number to chase —
// two thirds of the target, never faster than 6:00/mi. All in data/runCoach.js
// so the setup screen and the run player agree to the second.
function computeAutoPace(distance, unit, level, targetSeconds) {
  const t = computeRunTargets({ distance, unit, level, targetSeconds });
  return {
    totalSec: t.targetSec, autoTotalSec: t.autoTargetSec, eliteSec: t.eliteSec,
    paceSecPerUnit: t.targetPaceSec, elitePaceSecPerUnit: t.elitePaceSec,
    paceLabel: `${fmtClock(t.targetPaceSec)} /${unit}`, timeLabel: fmtClock(t.targetSec), eliteLabel: fmtClock(t.eliteSec),
    goalLabel: `${distance} ${unit}`,
  };
}

// Four categories. RUNNING and MACHINE are now GROUPS that open an equipment
// screen rather than being the selection themselves — a park and a belt need
// opposite tracking, and a bike and an elliptical differ in whether a distance
// can honestly be produced at all. See data/cardioEquipment.js. ALTERNATE and
// EXERCISE are still selected directly; there is no equipment to disambiguate.
const EQUIPMENT_GROUPS = ['running', 'machine'];
const METHOD_CATEGORIES = [
  { id: 'running', label: 'RUNNING', icon: '🏃', sub: 'Outdoor GPS · Treadmill', type: 'outdoor-run', methodLabel: 'Running' },
  { id: 'machine', label: 'OTHER EQUIPMENT', icon: '⚙️', sub: 'Bike · Rower · Elliptical · Stairs', type: 'bike', methodLabel: 'Machine' },
  // ALTERNATE and EXERCISE were the same product wearing two hats: pick a
  // bodyweight movement, run a clock. The only difference was which movements
  // each listed, which is not worth a card. They are one card now, and the
  // movement is chosen inside it — or generated.
  { id: 'rounds', label: 'ROUNDS', icon: '🔔', sub: 'Fight rounds · Tabata · custom', type: 'mountain-climbers', methodLabel: 'Rounds', wide: true },
];

// Old saved setups still name the two cards that merged.
const LEGACY_CATEGORIES = { alternate: 'rounds', exercise: 'rounds' };

// The formats, kept to four so the row fits one line. The timings live in the
// note UNDER the chips rather than inside them — a chip reading
// "FIGHT ROUNDS 3:00 / 1:00 × 12" pushed the other three onto a second row and
// made the one selected option the widest thing on the screen.
const ROUND_FORMATS = [
  {
    id: 'fight', label: 'FIGHT ROUNDS',
    cfg: { warmupMin: 3, workSec: 180, restSec: 60, rounds: 12, cooldownMin: 0 },
    blurb: 'Three minutes on, one minute off, twelve rounds. A championship fight: long rounds, real recovery.',
  },
  {
    id: 'tabata', label: 'TABATA',
    cfg: { warmupMin: 0, workSec: 20, restSec: 10, rounds: 8, cooldownMin: 0 },
    blurb: 'Twenty seconds flat out, ten off, eight times. Four minutes total, and brutal.',
  },
  { id: 'custom', label: 'CUSTOM', cfg: null, blurb: 'Your numbers. Set the warm-up, work, rest and rounds below.' },
];
const formatById = (id) => ROUND_FORMATS.find(f => f.id === id) || ROUND_FORMATS[0];

const PROTOCOLS = [
  { id: 'steady', label: 'STEADY' },
  { id: 'intervals', label: 'INTERVALS' },
  { id: 'tabata', label: 'TABATA' },
];

// Default work/rest structures per protocol; the config modal edits copies of these.
const CFG_DEFAULTS = {
  intervals: { warmupMin: 3, workSec: 60, restSec: 60, rounds: 8, cooldownMin: 0 },
  tabata: { warmupMin: 0, workSec: 20, restSec: 10, rounds: 8, cooldownMin: 0 },
};

const cfgTargetSeconds = (c) => Math.round((c.warmupMin || 0) * 60) + c.rounds * (c.workSec + c.restSec) + Math.round((c.cooldownMin || 0) * 60);
const cfgToIntervals = (c) => ({
  warmupSeconds: Math.round((c.warmupMin || 0) * 60),
  workSeconds: c.workSec,
  restSeconds: c.restSec,
  rounds: c.rounds,
  cooldownSeconds: Math.round((c.cooldownMin || 0) * 60),
});

function getMethod(id) {
  return CARDIO_ADDON_TYPES.find(m => m.id === id) || CARDIO_ADDON_TYPES[0];
}

const sectionLabel = { fontFamily: ARCADE.fontHead, fontWeight: 700, color: GOLD, fontSize: 9, letterSpacing: '0.2em', marginBottom: 5 };

// One editable row in the interval config: label · typeable value · − · + .
function NumRow({ label, value, unit, min, max, step, onChange }) {
  const set = (v) => { const n = Number.isFinite(v) ? v : min; onChange(Math.max(min, Math.min(max, n))); };
  const stepBtn = {
    width: 30, height: 30, borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(176,106,255,0.14)', border: `1px solid ${ARCADE.violetBorderSoft}`, color: '#d6c2ff', flexShrink: 0,
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 0', borderBottom: '1px solid rgba(176,106,255,0.12)' }}>
      <span style={{ flex: 1, fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 10, letterSpacing: '0.1em', color: '#c4a4d8' }}>{label}</span>
      <input aria-label={label}
        type="number" inputMode="numeric" value={value}
        onChange={e => set(parseInt(e.target.value, 10))}
        style={{ width: 48, textAlign: 'center', padding: '5px 2px', borderRadius: 7, background: 'rgba(6,0,16,0.85)', border: `1px solid ${ARCADE.violetBorderSoft}`, color: '#fff', fontFamily: ARCADE.fontHead, fontWeight: 800, fontSize: 14, outline: 'none' }}
      />
      <span style={{ width: 20, fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, textAlign: 'left' }}>{unit}</span>
      <button aria-label="Less" onClick={() => set(value - step)} style={stepBtn}><Minus size={13} /></button>
      <button aria-label="More" onClick={() => set(value + step)} style={stepBtn}><Plus size={13} /></button>
    </div>
  );
}

// Narrow, centered config modal for Target Intervals / Tabata (design 12a).
function ConfigModal({ styleId, cfg, onChange, onClose }) {
  const titleMap = { intervals: 'TARGET INTERVALS', tabata: 'TABATA' };
  const total = cfgTargetSeconds(cfg);
  return createPortal(
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 18, background: 'rgba(4,0,10,0.8)', backdropFilter: 'blur(3px)',
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: 300, marginBottom: '6vh',
        background: 'linear-gradient(180deg,#140425,#0a0116)',
        borderRadius: 18, border: `1px solid ${ARCADE.goldBorder}`,
        boxShadow: '0 0 40px rgba(124,58,237,0.35), 0 20px 50px rgba(0,0,0,0.55)',
        padding: '15px 16px 16px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <div style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 13, color: GOLD, letterSpacing: '0.1em' }}>{titleMap[styleId]} SETUP</div>
          <button aria-label="Close" onClick={onClose} style={{ background: 'transparent', border: 'none', color: C.muted, cursor: 'pointer', padding: 4 }}><X size={18} /></button>
        </div>
        <NumRow label="WARM-UP" value={cfg.warmupMin} unit="min" min={0} max={15} step={1} onChange={v => onChange({ ...cfg, warmupMin: v })} />
        <NumRow label="ACTIVE WORK" value={cfg.workSec} unit="sec" min={5} max={300} step={5} onChange={v => onChange({ ...cfg, workSec: v })} />
        <NumRow label="REST" value={cfg.restSec} unit="sec" min={0} max={180} step={5} onChange={v => onChange({ ...cfg, restSec: v })} />
        <NumRow label="ROUNDS" value={cfg.rounds} unit="" min={1} max={30} step={1} onChange={v => onChange({ ...cfg, rounds: v })} />
        <NumRow label="COOL DOWN" value={cfg.cooldownMin} unit="min" min={0} max={15} step={1} onChange={v => onChange({ ...cfg, cooldownMin: v })} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 0 13px' }}>
          <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 11, color: '#c4a4d8', letterSpacing: '0.16em' }}>TOTAL</span>
          <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 21, color: GOLD, textShadow: '0 0 12px rgba(253,224,71,0.4)' }}>{fmtClock(total)}</span>
        </div>
        <TrainingCTA label="DONE" icon="✓" height={48} depth onClick={onClose} />
      </div>
    </div>,
    document.body,
  );
}

// Standalone Cardio Mode (design 12a). Compact, breathable options with the START
// pinned high; awards normal cardio XP once (via CardioSummary), never the bonus.
export default function CardioMode({ onBack, onFightMode, onSessionState, onRunEnded, onStarted, entry = null, resumeData = null }) {
  // A restored INTERVAL/TABATA/HIIT session. Distance runs have their own live
  // store (data/liveRun.js); the protocol player had nothing, so a Tabata lost
  // to a phone call was simply gone. The stash carries the whole setup, because
  // the player is rebuilt from it and cfg lives in this component.
  // Home's Continue hands back the setup of the last cardio session the same
  // way (entry.setup), so it opens exactly as it ran.
  const rs = resumeData?.setup || entry?.setup || null;
  // A run that is still live (the athlete left the player, the app, or the
  // OS took it) comes straight back into the player. See data/liveRun.js.
  const [liveRestore, setLiveRestore] = useState(() => loadLiveRun());
  const [phase, setPhase] = useState(() => (loadLiveRun() || resumeData?.protocol ? 'player' : 'setup'));
  // A ghost-run challenge (data/ghostChallenges) arrives with the ghost's own
  // distance, unit and surface, so the race is the same run.
  const [categoryId, setCategoryId] = useState(() => {
    const saved = rs?.categoryId ?? (entry?.surface === 'machine' ? 'machine' : 'running');
    return LEGACY_CATEGORIES[saved] || saved;
  });
  const [style, setStyle] = useState(rs?.style ?? 'steady');
  const [intervalMode, setIntervalMode] = useState(rs?.intervalMode ?? 'target'); // 'random' | 'target'
  // A setup handed in may carry only the style it sets (the after-workout card's
  // circuit hands `intervals` alone): the other styles keep their defaults.
  const [cfgByStyle, setCfgByStyle] = useState(rs?.cfgByStyle ? { ...CFG_DEFAULTS, ...rs.cfgByStyle } : CFG_DEFAULTS);
  const [configOpen, setConfigOpen] = useState(false);
  // A run is FREE by default — no finish line, the athlete ends it. A distance
  // target is opt-in through the DISTANCE popup. A ghost challenge from the
  // hub arrives with its own distance, so that run has one from the start.
  const [goalDistance, setGoalDistance] = useState(rs?.goalDistance ?? (entry?.goal > 0 ? Number(entry.goal) : null));
  // Miles is the default and the dominant unit — the athletes using this are in
  // the US. Kilometres stay one tap away, not the other way round.
  const [distanceUnit, setDistanceUnit] = useState(rs?.distanceUnit ?? (entry?.unit === 'km' ? 'km' : 'mi'));
  const [customDistance, setCustomDistance] = useState(rs?.customDistance ?? '');
  const [goalTimeSeconds, setGoalTimeSeconds] = useState(rs?.goalTimeSeconds ?? 1200);
  const [customTimeMin, setCustomTimeMin] = useState(rs?.customTimeMin ?? '');
  const [customTargetMin, setCustomTargetMin] = useState(rs?.customTargetMin ?? '');
  // Ghost mode: 'off' | 'last' | 'best'. A hub entry can preselect it.
  const [ghostChoice, setGhostChoice] = useState(() => (entry?.ghost === 'last' || entry?.ghost === 'best') ? entry.ghost : 'off');
  // The chosen equipment, remembered per group: switching to MACHINE and back
  // should not forget that you were on a treadmill.
  const [eqByGroup, setEqByGroup] = useState(rs?.eqByGroup ?? { running: defaultEquipment('running'), machine: defaultEquipment('machine') });
  // Which group's equipment screen is open, or null for the setup screen.
  const [pickerGroup, setPickerGroup] = useState(null);
  // An explicit starting speed for the machines that have one. null means "use
  // whatever holds the target pace", which is right until the athlete says
  // otherwise — so it resets whenever they change equipment.
  const [startSpeed, setStartSpeed] = useState(null);
  // ROUNDS: which format, and the generated session if one has been built.
  const [roundFormat, setRoundFormat] = useState(rs?.roundFormat ?? 'fight');
  const [genSession, setGenSession] = useState(null);
  const [playerResult, setPlayerResult] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  // RUN or JOG: the effort band (data/runEffort.js — JOG 3–5 mph, RUN 6–8),
  // and EASY / NORMAL / HARD for where in the band the target sits. Not
  // everyone is a great runner and bodies differ; the tier is per session.
  // Older setups saved walkMode; a walk is a jog now.
  const [effortMode, setEffortMode] = useState(rs?.effortMode ?? (rs?.walkMode ? 'jog' : 'run'));
  const [effortTier, setEffortTier] = useState(rs?.effortTier ?? 'normal');
  // INTERVALS on an outdoor run — random sprint chases (data/chase.js).
  const [chaseMode, setChaseMode] = useState(!!rs?.chaseMode);
  // HALF-MILE CALLS: the coach calls every whole mile (or km); a split call
  // at each half too is the athlete's option, off unless turned on.
  const [halfCalls, setHalfCalls] = useState(!!rs?.halfCalls);
  // MACHINE: free run or a guided programme, and which programme.
  const [machineMode, setMachineMode] = useState(rs?.machineMode ?? 'free');
  const [programId, setProgramId] = useState(rs?.programId ?? null);
  const [distanceOpen, setDistanceOpen] = useState(false);
  const [machineOpen, setMachineOpen] = useState(false);
  // CUSTOMIZE — the protocol / goal / ghost / interval controls, collapsed.
  const [optionsOpen, setOptionsOpen] = useState(false);
  // Set while a popup opened from the CUSTOMIZE sheet is up: the sheet comes
  // back when it closes.
  const sheetReturnRef = useRef(false);
  // A quick-start preset applies its setup, then starts on the next render
  // (startCardio reads the setup from the render it was created in).
  // Continue from Home starts straight away, like every other Continue.
  const [pendingStart, setPendingStart] = useState(() => !!(entry?.autoStart && entry?.setup));
  // The simplified Cardio (simplify.cardio): one locked page with tabs, chips,
  // a goal slider and the ghost, and a run whose goal is a goal, not a limit.
  // Read once per visit.
  const [simple] = useState(() => simplifyOn('cardio'));

  const category = METHOD_CATEGORIES.find(c => c.id === categoryId) || METHOD_CATEGORIES[0];
  const hasEquipment = EQUIPMENT_GROUPS.includes(categoryId);
  const equipment = hasEquipment ? equipmentById(eqByGroup[categoryId]) : null;
  const cardioType = equipment ? equipment.cardioType : category.type;
  const method = getMethod(cardioType);
  const methodLabel = effortMode === 'jog' && equipment?.tracking === 'gps' ? 'Jog' : equipment ? equipment.methodLabel : category.methodLabel;
  // Which of the three popup machines the equipment is, if any. Derived from
  // the equipment rather than stored, so there is one source of truth.
  const effMachine = equipment?.id === 'treadmill' ? 'treadmill' : equipment?.id === 'bike' ? 'bike' : equipment?.id === 'rower' ? 'row' : null;
  const level = getLevel(loadStats().xp);

  // Whether a distance can be shown is now the EQUIPMENT's claim, not the
  // method table's. A rower's console does hold a real distance, but nothing
  // feeds it to us live, so it is timed on screen and its metres are taken at
  // the end — the method table's `supportsDistance: true` would have produced a
  // distance we could not stand behind for the whole session.
  const distanceCapable = equipment ? tracksDistance(equipment) : method.supportsDistance;
  const goalPhase = style === 'steady' || (style === 'intervals' && intervalMode === 'random');
  const useDistanceGauge = distanceCapable && goalPhase;
  const showTimeGoal = !distanceCapable && goalPhase;
  // In ROUNDS the format chips ARE the timings and the session card states
  // the result, so the four steppers only repeated what was already on
  // screen — and they were the tallest block on it. CUSTOM is the one format
  // that exists to set those numbers, so it keeps them.
  const showConfigCard = categoryId === 'rounds'
    ? roundFormat === 'custom'
    : (style === 'tabata' || (style === 'intervals' && intervalMode === 'target'));
  // In ROUNDS the generated session supplies work, rest and rounds; only the
  // warm-up still comes from cfg, so only the warm-up is shown.
  const warmupOnly = categoryId === 'rounds' && !!genSession;
  const usesGps = equipment?.tracking === 'gps' && useDistanceGauge;
  // Indoors, distance comes from the machine's own speed instead of being
  // estimated at the target pace. That was circular: it replayed the goal, so
  // the run always finished exactly on time and the coach had to stay silent.
  const usesMachine = equipment?.tracking === 'speed' && useDistanceGauge;
  const surface = usesMachine ? 'machine' : 'gps';
  // Which rhythm the cadence meter should look for. The bands do not overlap,
  // and looking for the wrong one finds nothing.
  const cadenceKind = equipment?.cadenceKind || 'run';
  // Equipment with a console distance we cannot read live (the rower): timed on
  // screen, real number typed in at the end.
  const consoleUnit = equipment?.tracking === 'console' ? equipment.consoleUnit : null;
  const isRounds = categoryId === 'rounds';
  const isMachineAct = !isRounds && (categoryId === 'machine' || equipment?.id === 'treadmill');
  // A guided programme runs on the three popup machines only, and only when
  // INTERVAL TRAINING was chosen for it. Expanded here for this machine and
  // effort tier, so the preview, the player and the announcer all agree.
  const guided = isMachineAct && machineMode === 'interval' && !!effMachine;
  const program = guided ? expandProgram(programById(programId), { machine: effMachine, tier: effortTier, unit: distanceUnit }) : null;

  const parsedCustomDist = parseFloat(customDistance);
  const effGoalDistance = Number.isFinite(parsedCustomDist) && parsedCustomDist > 0 ? parsedCustomDist : (goalDistance > 0 ? goalDistance : null);
  const parsedCustomMin = parseFloat(customTimeMin);
  const effGoalTime = Number.isFinite(parsedCustomMin) && parsedCustomMin > 0 ? Math.round(parsedCustomMin * 60) : goalTimeSeconds;

  const parsedTargetMin = parseFloat(customTargetMin);
  const customTargetSec = Number.isFinite(parsedTargetMin) && parsedTargetMin > 0 ? Math.round(parsedTargetMin * 60) : null;
  // The effort band sets the target pace — JOG or RUN, at EASY / NORMAL / HARD.
  // With a distance target that pace also sets the target time (unless the
  // athlete typed one); the elite time is the usual two-thirds rule.
  const effortPace = effortPaceSec(effortMode === 'jog' ? 'jog' : 'run', effortTier, distanceUnit);
  const hasGoal = useDistanceGauge && !program && effGoalDistance > 0;
  // Split calls need a distance: GPS, the machine's dial, or a programme on a
  // machine with one (the rower has none).
  const callsSplits = usesGps || usesMachine || (!!program && effMachine !== 'row');
  const autoPace = hasGoal ? computeAutoPace(effGoalDistance, distanceUnit, level, customTargetSec ?? Math.round(effGoalDistance * effortPace)) : null;
  // The dial opens on whatever speed holds the target pace, so the common case
  // is zero taps — on the setup screen AND during the run.
  const effStartSpeed = usesMachine
    ? clampSpeed(startSpeed ?? defaultSpeed(autoPace?.paceSecPerUnit ?? effortPace, distanceUnit), distanceUnit)
    : null;
  // Ghosts are bucketed by surface, so the treadmill ladder and the outdoor
  // ladder are separate. An indoor mile must never overwrite an outdoor best.
  // A free run has no distance bucket, so no ghost.
  const ghostLast = hasGoal ? getRunGhost(distanceUnit, effGoalDistance, 'last', surface) : null;
  const ghostBest = hasGoal ? getRunGhost(distanceUnit, effGoalDistance, 'best', surface) : null;
  const ghostPick = !hasGoal || !(usesGps || usesMachine) ? null : ghostChoice === 'best' ? ghostBest : ghostChoice === 'last' ? ghostLast : null;

  const displayStyleLabel = program ? program.label
    : chaseMode && usesGps ? 'Intervals'
      : style === 'steady' ? (hasGoal ? 'Steady Pace' : 'Free Run')
        : style === 'intervals' ? (intervalMode === 'random' ? 'Random Intervals' : 'Target Intervals')
          : 'Tabata';

  // Tapping RUNNING or MACHINE opens its equipment screen; the other two select
  // directly, because there is nothing to disambiguate.
  const applyFormat = (fid) => {
    setRoundFormat(fid);
    const f = formatById(fid);
    if (f.cfg) setCfgByStyle(prev => ({ ...prev, intervals: { ...f.cfg } }));
  };

  const selectCategory = (catId) => {
    setCategoryId(catId);
    if (EQUIPMENT_GROUPS.includes(catId)) { setPickerGroup(catId); return; }
    if (catId === 'rounds') {
      setStyle('intervals'); setIntervalMode('target');
      applyFormat(roundFormat);
      return;
    }
    // ALTERNATE and EXERCISE are bodyweight work: there is no distance and no
    // equipment to configure, so the timer IS the session. Landing them on
    // STEADY meant a screen offering a goal the category cannot measure, and
    // one more tap before they saw the only controls that matter.
    if (style === 'steady') { setStyle('intervals'); setIntervalMode('target'); }
  };
  const genOpts = () => ({ level, equipment: DEFAULT_CARDIO_KIT, rng: Math.random });
  const regenerate = () => setGenSession(generateCardioSession({ level, moveCount: 5, equipment: DEFAULT_CARDIO_KIT }));
  const onSwapMove = (i) => setGenSession(prev => swapMove(prev, i, genOpts()));
  const onMoveUp = (i) => setGenSession(prev => reorderMove(prev, i, 'up'));
  const onMoveDown = (i) => setGenSession(prev => reorderMove(prev, i, 'down'));
  const onRemoveMove = (i) => setGenSession(prev => removeMove(prev, i));

  const chooseEquipment = (eqId) => {
    setEqByGroup(prev => ({ ...prev, [pickerGroup]: eqId }));
    setStartSpeed(null);
    setPickerGroup(null);
    // Only the three popup machines run a guided programme.
    if (!['treadmill', 'bike', 'rower'].includes(eqId)) setMachineMode('free');
  };

  // The MACHINE popup: which machine, FREE RUN or INTERVAL TRAINING, and the
  // programme. A treadmill lives in the running group (it is a run, tracked
  // from the belt); bike and rower in the machine group.
  const applyMachine = ({ machine, mode, programId: pid }) => {
    setMachineMode(mode);
    setProgramId(pid);
    setGenSession(null);
    if (machine === 'treadmill') {
      setCategoryId('running');
      setEqByGroup(prev => ({ ...prev, running: 'treadmill' }));
    } else {
      setCategoryId('machine');
      setEqByGroup(prev => ({ ...prev, machine: machine === 'row' ? 'rower' : 'bike' }));
    }
    setStyle('steady');
    setStartSpeed(null);
    // No JOG on the page: EASY on RUN is the jog band, EASY on a machine is
    // the easy tier of the run band (a guided programme's speeds come from
    // the tier), so EASY carries across.
    if (effortMode === 'jog') { setEffortMode('run'); setEffortTier('easy'); }
    setMachineOpen(false);
  };

  const pickProtocol = (id) => {
    setStyle(id);
    if (id === 'tabata') setConfigOpen(true);
  };
  const pickIntervalMode = (mode) => {
    setIntervalMode(mode);
    if (mode === 'target') setConfigOpen(true);
  };

  const cfg = cfgByStyle[style === 'intervals' ? 'intervals' : style] || CFG_DEFAULTS.intervals;
  const setCfg = (next) => setCfgByStyle(prev => ({ ...prev, [style === 'intervals' ? 'intervals' : style]: next }));

  const buildAddon = () => {
    let addonStyle = 'steady';
    let intervals = null;
    let randomSurges = false;
    if (style === 'intervals') {
      if (intervalMode === 'random') { addonStyle = 'steady'; randomSurges = true; }
      else { addonStyle = 'intervals'; intervals = cfgToIntervals(cfgByStyle.intervals); }
    } else if (style === 'tabata') { addonStyle = 'tabata'; intervals = cfgToIntervals(cfgByStyle.tabata); }

    const dist = hasGoal ? { value: effGoalDistance, unit: distanceUnit } : null;
    return {
      enabled: true,
      sourceMode: 'Cardio Mode',
      placement: 'standalone',
      cardioType,
      cardioLabel: methodLabel,
      // A free run and a guided programme have no distance target; the
      // summary shows what was covered, not a goal.
      targetType: hasGoal ? 'distance' : 'time',
      targetTimeSeconds: program ? program.totalSec : effGoalTime,
      targetDistance: dist ? dist.value : null,
      distanceUnit,
      paceTargetSeconds: autoPace ? autoPace.paceSecPerUnit : (useDistanceGauge ? effortPace : null),
      paceTargetLabel: autoPace ? autoPace.paceLabel : null,
      targetSeconds: autoPace ? autoPace.totalSec : null,
      eliteSeconds: autoPace ? autoPace.eliteSec : null,
      elitePaceSeconds: autoPace ? autoPace.elitePaceSecPerUnit : null,
      style: addonStyle,
      intervals,
      randomSurges,
      bonusEligible: false,
    };
  };

  const addon = buildAddon();

  // The protocol player reports its clock upward so App.jsx stashes it, and the
  // whole setup rides along because the player cannot be rebuilt without it.
  // Assigning the ref during render is deliberate: it always holds THIS render's
  // values, so the report never stashes a stale setup.
  const setupSnapRef = useRef(null);
  setupSnapRef.current = {
    categoryId, style, intervalMode, cfgByStyle, goalDistance, distanceUnit,
    customDistance, goalTimeSeconds, customTimeMin, customTargetMin, eqByGroup,
    effortMode, effortTier, chaseMode, halfCalls, machineMode, programId,
  };
  const reportProtocol = useCallback((st) => {
    onSessionState?.({ live: true, protocol: st, setup: setupSnapRef.current });
  }, [onSessionState]);

  // Ghost stakes: a run against the live challenge's ghost counts as started
  // after a minute on the run clock, not at the START tap (a denied GPS or a
  // back-out never starts it). raceMatchRef is set where the player renders.
  const raceMarkedRef = useRef(false);
  const raceMatchRef = useRef(null);
  const onRunState = useCallback((st) => {
    const m = raceMatchRef.current;
    if (m && !raceMarkedRef.current && runRaceBegun(st)) {
      raceMarkedRef.current = true;
      markRaceStarted('cardio', m);
    }
    onSessionState?.(st);
  }, [onSessionState]);

  // START goes straight into the player, which speaks the brief and starts the
  // clock itself. It used to probe getCurrentPosition first with an 8-second
  // timeout — a silent wait on a fresh run, and the player then needed a
  // SECOND start tap. The run player opens the GPS watch immediately (that is
  // what raises the permission prompt) and reports a denial back here.
  const startCardio = () => {
    setPlayerResult(null);
    setLiveRestore(null);
    unlockAudio();
    // Home's Continue card offers this setup again next time.
    onStarted?.(setupSnapRef.current);
    raceMarkedRef.current = false;
    if (usesGps && (typeof navigator === 'undefined' || !navigator.geolocation)) { setPhase('gps'); return; }
    setPhase('player');
  };

  useEffect(() => {
    if (!pendingStart) return;
    setPendingStart(false);
    startCardio();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingStart]);

  // Leaving the player does NOT end the run. The clock is wall time, the run
  // is in storage; the setup screen shows a RETURN banner until it finishes.
  const leavePlayer = () => { setLiveRestore(loadLiveRun()); setPhase('setup'); };
  useEffect(() => {
    if (phase !== 'setup') return undefined;
    const t = setInterval(() => setLiveRestore(loadLiveRun()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // ── EQUIPMENT SCREEN ──────────────────────────────────────────────────────
  // Reached by tapping RUNNING or MACHINE. What you are standing on decides how
  // the session can honestly be measured, so each card states its own tracking
  // rather than leaving the athlete to find out mid-run.
  if (pickerGroup) {
    const options = equipmentInGroup(pickerGroup);
    const groupCat = METHOD_CATEGORIES.find(c => c.id === pickerGroup);
    const currentId = eqByGroup[pickerGroup];
    return (
      <PhoneFrame useBrandBg>
        <Embers count={2}/>
        <CornerHUD color="rgba(253,224,71,0.2)" size={18} inset={8}/>
        <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', minHeight: '100dvh', padding: '12px 16px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <button onClick={() => setPickerGroup(null)} aria-label="Back" style={{ background: 'transparent', border: 'none', padding: 6, color: C.text, display: 'flex', alignItems: 'center' }}>
              <ChevronLeft size={22}/>
            </button>
            <IntroLogo size={26}/>
          </div>

          <div style={{ fontFamily: ARCADE.fontHead, fontSize: 13, fontWeight: 900, color: GOLD, letterSpacing: '0.12em', marginBottom: 3 }}>
            {groupCat?.label || 'EQUIPMENT'}
          </div>
          <div style={{ fontFamily: ARCADE.fontBody, fontSize: 10.5, color: C.muted, marginBottom: 14, lineHeight: 1.35 }}>
            What are you on? Each one is tracked differently.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {options.map(eq => {
              const active = currentId === eq.id;
              return (
                <button key={eq.id} onClick={() => chooseEquipment(eq.id)} style={{
                  textAlign: 'left', padding: '12px 13px', borderRadius: ARCADE.radius.md, cursor: 'pointer',
                  background: active ? 'rgba(253,224,71,0.1)' : 'rgba(14,2,28,0.62)',
                  border: active ? `1.5px solid ${ARCADE.goldBorder}` : `1px solid ${ARCADE.violetBorderSoft}`,
                  boxShadow: active ? '0 0 16px rgba(253,224,71,0.16)' : 'none',
                  display: 'flex', alignItems: 'flex-start', gap: 11,
                }}>
                  <span style={{ fontSize: 20, lineHeight: 1.1, flexShrink: 0 }}>{eq.icon}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span style={{ fontFamily: ARCADE.fontHead, fontSize: 11, fontWeight: 900, letterSpacing: '0.06em', color: active ? GOLD : '#e6d4ff' }}>{eq.label}</span>
                      {active && <span style={{ fontFamily: ARCADE.fontHead, fontSize: 7.5, fontWeight: 800, color: GOLD, letterSpacing: '0.1em' }}>SELECTED</span>}
                    </span>
                    <span style={{ display: 'block', fontFamily: ARCADE.fontBody, fontSize: 9.5, color: C.muted, marginTop: 3, lineHeight: 1.35 }}>{eq.blurb}</span>
                    <span style={{
                      display: 'inline-block', marginTop: 6, padding: '3px 8px', borderRadius: 99,
                      background: tracksDistance(eq) ? 'rgba(34,197,94,0.12)' : 'rgba(176,106,255,0.14)',
                      border: `1px solid ${tracksDistance(eq) ? 'rgba(34,197,94,0.4)' : 'rgba(176,106,255,0.4)'}`,
                      fontFamily: ARCADE.fontHead, fontSize: 7.5, fontWeight: 800, letterSpacing: '0.08em',
                      color: tracksDistance(eq) ? '#8fe8ac' : '#d6c2ff',
                    }}>
                      {tracksDistance(eq) ? 'DISTANCE GOAL' : 'TIME GOAL'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Pinned to the bottom so a two-item list does not leave a hole in
              the middle of the screen. */}
          <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, marginTop: 'auto', paddingTop: 18, lineHeight: 1.4 }}>
            Machines without a distance we can trust are timed instead. We would
            rather show you no distance than one we made up.
          </div>
        </div>
      </PhoneFrame>
    );
  }

  if (phase === 'gps') {
    return (
      <PhoneFrame useBrandBg>
        <CornerHUD color="rgba(253,224,71,0.2)" size={18} inset={8}/>
        <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
          <div style={{ padding: '12px 16px' }}>
            <button onClick={() => setPhase('setup')} aria-label="Back" style={{ background: 'transparent', border: 'none', padding: 6, color: C.text, display: 'flex', alignItems: 'center' }}><ChevronLeft size={22}/></button>
          </div>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            <EmptyState
              preset="gps"
              onPrimary={startCardio}
              onSecondary={() => { setEqByGroup(prev => ({ ...prev, running: 'treadmill' })); setPhase('setup'); }}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </PhoneFrame>
    );
  }

  if (phase === 'player') {
    const player = cardioAddonToPlayer(addon);
    // A restored run carries its own config; a fresh one takes the setup's.
    const runCfg = liveRestore?.cfg || {
      goal: hasGoal ? effGoalDistance : null, unit: distanceUnit,
      targetSec: autoPace?.totalSec ?? null, eliteSec: autoPace?.eliteSec ?? null,
      targetPaceSec: autoPace?.paceSecPerUnit ?? effortPace, elitePaceSec: autoPace?.elitePaceSecPerUnit ?? null,
      methodLabel, useGps: usesGps, randomSurges: false,
      // A guided treadmill or bike programme still integrates distance from
      // the dial; the rower has no dial and no distance we can stand behind.
      speedSource: usesMachine || (program && effMachine !== 'row') ? 'machine' : null,
      startSpeed: program ? (program.segments[0]?.speed ?? effStartSpeed) : effStartSpeed,
      cadenceKind,
      ghost: ghostPick,
      effortMode, effortTier,
      chaseMode: chaseMode && usesGps && !program,
      halfCalls,
      program,
      machineKind: effMachine,
      noDistance: !!program && effMachine === 'row',
      // simplify.cardio: the goal distance does not end the run (RunPlayer).
      keepGoing: simple,
    };
    const isRun = liveRestore ? true : (useDistanceGauge || !!program);
    raceMatchRef.current = isRun && runCfg.ghost && runCfg.goal
      ? { unit: runCfg.unit, goal: runCfg.goal, surface: runCfg.useGps ? 'gps' : 'machine' }
      : null;
    return (
      <PhoneFrame useBrandBg>
        <Embers count={2}/>
        <CornerHUD color="rgba(253,224,71,0.2)" size={18} inset={8}/>
        {/* Item 4 fix: this is the actual active cardio player — the previous
            VoiceMixer placement was on the GPS-permission fallback screen. */}
        <VoiceMixer top={10} right={10}/>
        <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', minHeight: '100dvh', padding: '12px 16px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <button onClick={leavePlayer} aria-label="Back" style={{ background: 'transparent', border: 'none', padding: 6, color: C.text, display: 'flex', alignItems: 'center' }}>
              <ChevronLeft size={22}/>
            </button>
            <IntroLogo size={26}/>
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', paddingTop: 4 }}>
            {isRun ? (
              <RunPlayer
                cfg={runCfg}
                restore={liveRestore}
                autoStart
                onState={onRunState}
                onGpsDenied={() => { if (!liveRestore) setPhase('gps'); }}
                onComplete={(result) => { onSessionState?.(null); onRunEnded?.(); setLiveRestore(null); setPlayerResult(result); setPhase('summary'); trackEvent('session_complete', { mode: 'cardio', kind: 'run' }); }}
              />
            ) : (
            <CardioProtocolPlayer
              autoStart
              format={isRounds && genSession ? ROUNDS_PLAYER_FORMAT : player.format}
              durationSeconds={player.durationSeconds}
              intervalConfig={isRounds && genSession
                ? sessionToIntervalConfig(genSession, cfg.warmupMin)
                : player.intervalConfig}
              headerLabel="CARDIO MODE"
              methodLabel={methodLabel}
              styleLabel={displayStyleLabel}
              cadenceKind={cadenceKind}
              moveNames={isRounds && genSession ? genSession.moves.map(m => m.name) : null}
              distanceLabel={useDistanceGauge ? player.distanceLabel : null}
              distanceMode={useDistanceGauge}
              useGps={usesGps}
              randomSurges={addon.randomSurges}
              distanceTargetLabel={player.distanceLabel}
              paceTargetLabel={addon.paceTargetLabel}
              paceTargetSeconds={addon.paceTargetSeconds}
              goalDistance={addon.targetDistance}
              initialDistanceUnit={addon.distanceUnit}
              deferManualLog={useDistanceGauge}
              onStateChange={reportProtocol}
              initialResumeData={resumeData?.protocol || null}
              onComplete={(result) => { onSessionState?.(null); onRunEnded?.(); setPlayerResult(result); setPhase('summary'); trackEvent('session_complete', { mode: 'cardio', kind: 'protocol' }); }}
            />
            )}
          </div>
        </div>
      </PhoneFrame>
    );
  }

  if (phase === 'summary') {
    const player = cardioAddonToPlayer(addon);
    const fallbackTime = addon.targetType === 'time' && addon.style === 'steady' ? addon.targetTimeSeconds : 0;
    return (
      <PhoneFrame useBrandBg>
        <Embers count={2}/>
        <CornerHUD color="rgba(253,224,71,0.2)" size={18} inset={8}/>
        <div className="no-scrollbar" style={{ position: 'relative', zIndex: 10, minHeight: '100dvh', overflowY: 'auto', padding: '14px 0 40px' }}>
          <CardioSummary
            sourceMode="Cardio Mode"
            method={cardioType}
            methodLabel={methodLabel}
            cardioType={cardioType}
            targetType={addon.targetType}
            targetTimeSeconds={addon.targetType === 'time' ? addon.targetTimeSeconds : null}
            targetDistance={addon.targetType === 'distance' ? player.distanceLabel : null}
            initialTimeSeconds={playerResult?.completedTimeSeconds ?? fallbackTime}
            consoleUnit={consoleUnit}
            initialDistance={typeof playerResult?.completedDistance === 'number' ? playerResult.completedDistance : null}
            initialDistanceUnit={playerResult?.distanceUnit || addon.distanceUnit || 'mi'}
            runResult={playerResult?.splits ? playerResult : null}
            awardXp
            suggest
            cheer={playerResult ? (playerResult.finished ?? playerResult.completed === true) : false}
            onDone={onBack}
          />
        </div>
      </PhoneFrame>
    );
  }

  // ── SETUP ────────────────────────────────────────────────────────────────
  // ONE page (owner, 2026-12-02), built on the old step 1: "Keep the old step
  // 1 page as the one main page." The banner on top, then the selection in
  // the thumb zone, anchored to the bottom: ACTIVITY (RUN, MACHINE, ROUNDS),
  // EFFORT (or the ROUNDS format), one CUSTOMIZE row, the quick-start
  // presets, and START pinned above the tab bar. No step 2, no map here: an
  // outdoor GPS run opens the live map screen when it starts (RunPlayer),
  // MACHINE and ROUNDS start their timed workouts. Everything the old review
  // step held (INTERVALS, DISTANCE, HALF-MILE CALLS, the machine, the
  // equipment, programme, protocol, ghost, time goal, interval setup, the
  // rounds session) lives in the CUSTOMIZE sheet.
  // Nothing here changes what a started session is: the same state, the
  // same saved setup, the same startCardio().
  const act = isRounds ? 'rounds' : isMachineAct ? 'machine' : 'run';
  const machineName = effMachine === 'treadmill' ? 'TREADMILL' : effMachine === 'bike' ? 'BIKE' : effMachine === 'row' ? 'ROW' : (equipment?.label || 'MACHINE').toUpperCase();
  const machineTitle = machineName.charAt(0) + machineName.slice(1).toLowerCase();
  const ACTS = [
    { id: 'run', label: 'RUN', sub: 'Outdoor · GPS', icon: <path d="M11 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0M9 21l3-6 3 2v4M6 12l3-4 4 1 3 3 3 1M12 15l-2-4"/> },
    { id: 'machine', label: 'MACHINE', sub: 'Treadmill · bike', icon: <path d="M3 18h18M5 18l3-9h7l2 4h2M8 9V5h3M17 13v5"/> },
    { id: 'rounds', label: 'ROUNDS', sub: 'Fight · Tabata', icon: <path d="M5 20V14M10 20V8M15 20V11M20 20V4"/> },
  ];
  // RUN is outdoors on GPS. The old JOG card is EASY now: a run picked from
  // MACHINE at EASY (run band, easy tier) comes back as the jog it means.
  const selectAct = (id) => {
    if (id === 'rounds') { selectCategory('rounds'); return; }
    if (id === 'machine') { setMachineOpen(true); return; }
    if (effortMode !== 'jog' && effortTier === 'easy') { setEffortMode('jog'); setEffortTier('normal'); }
    setCategoryId('running');
    setEqByGroup(prev => ({ ...prev, running: 'gps-run' }));
    setStyle('steady');
  };
  const actDef = ACTS.find(a => a.id === act) || ACTS[0];
  const actLabel = actDef.label || 'CARDIO';
  const timerTotal = isRounds
    ? (genSession ? intervalTotal(sessionToIntervalConfig(genSession, cfg.warmupMin)) : cfgTargetSeconds(cfg))
    : program ? program.totalSec
      : hasGoal ? (autoPace?.totalSec || 0)
        : useDistanceGauge ? 0
          : showConfigCard ? cfgTargetSeconds(cfg) : effGoalTime;
  const showDistanceRow = usesGps || (usesMachine && !program);
  const halfLabel = distanceUnit === 'km' ? 'HALF-KM CALLS' : 'HALF-MILE CALLS';

  // EFFORT, with the speed each choice really runs at. On RUN, EASY is the
  // old JOG (the jog band at its normal tier, 4.0 mph), NORMAL and HARD the
  // run band's. On MACHINE the three are the tiers of the run band, because a
  // guided programme's speeds come from the tier. A choice already on shows
  // the state it holds (an older setup can hold a jog at HARD or a run at
  // EASY), so the number on the chip is always the one that will run.
  const curMode = effortMode === 'jog' ? 'jog' : 'run';
  const speedHint = (m, t) => `${fmtSpeed(effortSpeed(m, t, distanceUnit))} ${speedUnitLabel(distanceUnit).toLowerCase()}`;
  const RUN_WORD = { easy: 'Jog', normal: 'Run', hard: 'Fast' };
  const effortChoices = EFFORT_TIERS.map(t => {
    const canon = !isMachineAct && t === 'easy' ? ['jog', 'normal'] : ['run', t];
    const on = isMachineAct
      ? effortTier === t
      : t === 'easy' ? (curMode === 'jog' || effortTier === 'easy') : (curMode === 'run' && effortTier === t);
    const speed = on ? speedHint(curMode, effortTier) : speedHint(canon[0], canon[1]);
    return {
      t, on,
      hint: isMachineAct ? speed : `${RUN_WORD[t]} · ${t === 'hard' ? speed.replace(' ', '+ ') : speed}`,
      pick: () => { if (on) return; setEffortMode(canon[0]); setEffortTier(canon[1]); },
    };
  });

  // One line under CUSTOMIZE: what the sheet currently holds.
  const optionsSummary = isRounds
    ? `${fmtClock(timerTotal)} total · ${genSession ? `${genSession.moves.length} moves` : 'clock only'}`
    : [
      isMachineAct ? `${machineTitle} · ${program ? program.label : 'free run'}` : null,
      program ? `${programMinutes(programById(programId))} min`
        : hasGoal ? `${effGoalDistance} ${distanceUnit}`
          : useDistanceGauge ? (isMachineAct ? null : 'Free run')
            : `${displayStyleLabel} · ${Math.round(timerTotal / 60)} min`,
      usesGps ? `Intervals ${chaseMode ? 'on' : 'off'}` : null,
      callsSplits && halfCalls ? (distanceUnit === 'km' ? 'Half-km calls' : 'Half-mile calls') : null,
      ghostPick ? '👻 Ghost' : null,
    ].filter(Boolean).join(' · ');

  // Quick-start presets: apply the setup, then the effect below starts it.
  const runPreset = (id) => {
    setGenSession(null);
    if (id === 'treadmill') {
      setEffortMode('run'); setCategoryId('running');
      setEqByGroup(prev => ({ ...prev, running: 'treadmill' }));
      setStyle('steady'); setMachineMode('interval'); setProgramId('rise-shine-20');
    } else if (id === 'outdoor') {
      setEffortMode('run'); setCategoryId('running');
      setEqByGroup(prev => ({ ...prev, running: 'gps-run' }));
      setStyle('steady'); setDistanceUnit('mi'); setGoalDistance(3); setCustomDistance(''); setChaseMode(false);
    } else {
      setCategoryId('rounds');
      setStyle('intervals'); setIntervalMode('target');
      setRoundFormat('tabata'); applyFormat('tabata');
      setGenSession(generateCardioSession({ level, moveCount: 5, equipment: DEFAULT_CARDIO_KIT }));
    }
    setPendingStart(true);
  };

  const chevron = <ChevronRight size={16} color="#7D7799" style={{ flexShrink: 0 }}/>;
  const sectionHead = (text) => <div className="cm-label" style={{ flexShrink: 0, font: `600 10px ${HEAD}`, letterSpacing: '0.16em', color: MUTED }}>{text}</div>;

  const header = (
    <SetupHeader title="CARDIO" onBack={onBack} onHelp={() => { setOptionsOpen(false); setHelpOpen(true); }}/>
  );
  const liveBanner = liveRestore && (
    <button onClick={() => setPhase('player')} style={{
      width: '100%', textAlign: 'left', cursor: 'pointer', padding: '10px 12px', borderRadius: 12, flexShrink: 0,
      background: 'rgba(34,197,94,0.1)', border: '1.5px solid rgba(34,197,94,0.55)', boxShadow: '0 0 16px rgba(34,197,94,0.18)',
      display: 'flex', alignItems: 'center', gap: 10,
    }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 8px #22c55e', flexShrink: 0 }}/>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ font: `700 10px ${HEAD}`, color: '#8fe8ac', letterSpacing: '0.12em' }}>RUN IN PROGRESS · {liveRestore.pausedAt ? 'PAUSED' : 'CLOCK RUNNING'}</div>
        <div style={{ font: `700 13px ${HEAD}`, color: '#fff', marginTop: 2 }}>
          {fmtClock(liveRunElapsedSec(liveRestore))} · {((liveRestore.meters || 0) / metersPerUnit(liveRestore.cfg?.unit || 'mi')).toFixed(2)} {liveRestore.cfg?.unit || 'mi'} of {liveRestore.cfg?.goal}
        </div>
      </div>
      <span style={{ font: `700 11px ${HEAD}`, color: GOLD, letterSpacing: '0.1em', flexShrink: 0 }}>RETURN ▶</span>
    </button>
  );
  // START is pinned above the tab bar (owner, 2026-12-01: the button never
  // scrolls), and takes the full width: there is no second step.
  const footer = (
    <div data-guide="cm-start">
      <GoldButton label={`START ${actLabel}`} icon="play" onClick={(e) => capsuleStart(e, startCardio, 'cardio-start')} height={50} style={{ fontSize: 19, letterSpacing: '0.2em', whiteSpace: 'nowrap' }}/>
    </div>
  );

  // The banner takes the page's free height, so the selection below it reads
  // as one block anchored to the bottom, with no hole in it or above it.
  const banner = (
    <div className="cm-banner" style={{ position: 'relative', flex: '1 1 76px', minHeight: 60, maxHeight: 190, borderRadius: 10, overflow: 'hidden', background: '#07060C', border: '1px solid rgba(176,140,255,0.6)', boxShadow: '0 0 18px rgba(157,108,255,0.35)' }}>
      <SafeImage src="/static/revamp/cardio-banner.webp" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '70% 30%' }}/>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(8,6,16,0.92) 0%, rgba(8,6,16,0.7) 45%, rgba(8,6,16,0) 75%)' }}/>
      <div style={{ position: 'absolute', left: 14, right: 10, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, font: `700 19px ${HEAD}`, lineHeight: 1, letterSpacing: '0.06em', color: '#D2BCFF', textShadow: '0 0 14px rgba(157,108,255,0.5)' }}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#C4A8FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l2-6 4 12 2-6h6"/></svg>PICK YOUR CARDIO
        </div>
        <div className="cm-tagline" style={{ font: `600 9px ${HEAD}`, lineHeight: 1.35, letterSpacing: '0.12em', color: '#D9D4EC', textTransform: 'uppercase' }}>Build endurance · Burn calories · Fight conditioning</div>
      </div>
    </div>
  );

  // ── The selection ─────────────────────────────────────────────────────────
  // Three tiles in one row: icon over name over what it is.
  const activityRow = (
    <div role="radiogroup" aria-label="Activity" data-guide="cm-method" style={{ flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
      {ACTS.map(a => {
        const on = act === a.id;
        const sub = a.id === 'machine' && on ? machineTitle : a.sub;
        return (
          <button key={a.id} type="button" role="radio" aria-checked={on ? 'true' : 'false'} className="cm-act" onClick={() => selectAct(a.id)} style={{
            height: 72, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, cursor: 'pointer', minWidth: 0,
            background: on ? 'rgba(157,108,255,0.2)' : '#110E1C', border: on ? '1.5px solid #9D6CFF' : '1px solid rgba(255,255,255,0.09)', borderRadius: 10,
            color: on ? '#fff' : '#CFC9E4', boxShadow: on ? '0 0 14px rgba(157,108,255,0.4)' : 'none', padding: '0 6px',
          }}>
            <svg className="cm-act-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#C4A8FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true">{a.icon}</svg>
            <span style={{ font: `700 13px ${HEAD}`, letterSpacing: '0.1em', lineHeight: 1.1 }}>{a.label}</span>
            <span className="cm-sub" style={{ maxWidth: '100%', font: `500 10.5px ${BODY}`, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
          </button>
        );
      })}
    </div>
  );
  const optStyle = (on) => ({
    minHeight: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer', minWidth: 0,
    background: on ? 'rgba(253,224,71,0.12)' : '#110E1C', border: on ? `1.5px solid ${ARCADE.goldBorder}` : '1px solid rgba(255,255,255,0.09)', borderRadius: 10, padding: '0 4px',
  });
  // EFFORT for RUN and MACHINE; ROUNDS has its format in the same place.
  const effortRow = isRounds ? (
    <div role="radiogroup" aria-label="Format" data-guide="cm-effort" style={{ flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
      {ROUND_FORMATS.map(f => {
        const on = roundFormat === f.id;
        const sub = f.cfg ? `${fmtClock(f.cfg.workSec)} × ${f.cfg.rounds}` : 'Your numbers';
        return (
          <button key={f.id} type="button" role="radio" aria-checked={on ? 'true' : 'false'} className="cm-opt cm-tier" onClick={() => applyFormat(f.id)} style={optStyle(on)}>
            <span style={{ font: `700 11px ${HEAD}`, letterSpacing: '0.08em', color: on ? GOLD : '#CFC9E4', whiteSpace: 'nowrap' }}>{f.label}</span>
            <span style={{ font: `600 10px ${BODY}`, color: MUTED, whiteSpace: 'nowrap' }}>{sub}</span>
          </button>
        );
      })}
    </div>
  ) : (
    <div role="radiogroup" aria-label="Effort" data-guide="cm-effort" style={{ flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
      {effortChoices.map(c => (
        <button key={c.t} type="button" role="radio" aria-checked={c.on ? 'true' : 'false'} className="cm-opt cm-tier" onClick={c.pick} style={optStyle(c.on)}>
          <span style={{ font: `700 11px ${HEAD}`, letterSpacing: '0.12em', color: c.on ? GOLD : '#CFC9E4' }}>{TIER_LABEL[c.t]}</span>
          <span style={{ maxWidth: '100%', font: `600 10px ${BODY}`, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.hint}</span>
        </button>
      ))}
    </div>
  );

  // CUSTOMIZE: one row, the rest of the setup in the sheet.
  const customizeRow = (
    <button type="button" className="cm-opt cm-custom" data-guide="cm-options" aria-label="Customize" aria-haspopup="dialog" aria-expanded={optionsOpen ? 'true' : 'false'} onClick={() => setOptionsOpen(true)} style={{
      flexShrink: 0, minHeight: 46, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', width: '100%',
      background: '#110E1C', border: '1px solid rgba(157,108,255,0.45)', color: '#fff',
    }}>
      <SlidersHorizontal size={16} color={VIOLET_TEXT} aria-hidden="true" style={{ flexShrink: 0 }}/>
      <span style={{ font: `700 11px ${HEAD}`, letterSpacing: '0.14em', color: VIOLET_TEXT, flexShrink: 0 }}>CUSTOMIZE</span>
      <span style={{ flex: 1, minWidth: 0, font: `500 12px ${BODY}`, color: '#D6CDF2', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'right' }}>{optionsSummary}</span>
      {chevron}
    </button>
  );

  // Quick start: one tap sets up and starts.
  const presetRow = (
    <div data-guide="cm-presets" style={{ flexShrink: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
      {[
        { id: 'treadmill', title: 'TREADMILL INTERVALS', sub: '20 min · guided', aria: 'Quick start: treadmill intervals, 20 minutes guided', img: simple ? '/static/fitmode/cardio-emblem.webp' : '/static/fitmode/cardio-mode-banner.webp', pos: simple ? '50% 50%' : '12% 50%', border: 'rgba(157,108,255,0.45)' },
        { id: 'outdoor', title: 'OUTDOOR RUN', sub: '3 mi · GPS', aria: 'Quick start: 3 mile outdoor run', img: '/static/revamp/cardio-banner.webp', pos: '78% 40%', border: 'rgba(61,123,255,0.5)' },
        { id: 'blast', title: 'CARDIO BLAST', sub: 'Tabata · 5 moves', aria: 'Quick start: cardio blast, Tabata with 5 moves', img: '/static/revamp/cardio-blast.webp', pos: '100% 0%', border: 'rgba(242,190,69,0.55)' },
      ].map(p => (
        <button key={p.id} type="button" className="cm-preset" onClick={() => runPreset(p.id)} aria-label={p.aria} style={{ position: 'relative', height: 60, borderRadius: 10, overflow: 'hidden', border: `1px solid ${p.border}`, background: '#0B0916', cursor: 'pointer', padding: 0, textAlign: 'left' }}>
          <SafeImage src={p.img} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: p.pos }}/>
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(8,6,16,.1) 0%, rgba(8,6,16,.92) 70%)' }}/>
          <div style={{ position: 'absolute', left: 8, right: 6, bottom: 6, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ font: `700 10.5px ${HEAD}`, lineHeight: 1.1, color: '#fff' }}>{p.title}</span>
            <span style={{ font: `500 10px ${BODY}`, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.sub}</span>
          </div>
        </button>
      ))}
    </div>
  );

  const page = (
    <>
      <div style={{ flexShrink: 0, padding: '0 16px' }}>
        <ModeTabs active="fit" onFight={onFightMode}/>
      </div>
      <div className="cm-stack" style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 16px 4px' }}>
        {liveBanner}
        <ProgressionNudgeCard lane="cardio"/>
        {banner}
        {/* The selection, anchored to the bottom under the banner. */}
        <div className="cm-select" style={{ flexShrink: 0, marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {sectionHead('ACTIVITY')}
          {activityRow}
          {sectionHead(isRounds ? 'FORMAT' : 'EFFORT')}
          {effortRow}
          {customizeRow}
          {sectionHead('QUICK START PRESETS')}
          {presetRow}
        </div>
      </div>
    </>
  );

  // ── The simplified page (simplify.cardio) ─────────────────────────────────
  // The quick starts, RUN | MACHINE | ROUNDS, what you are on, the style, the
  // goal and the ghost, all on one locked page over START. Everything else
  // the page held (effort, target time, half-mile calls, the equipment, the
  // rounds session) stays one tap away in MORE OPTIONS (the CUSTOMIZE sheet).
  const chip = (key, text, on, pick, opts = {}) => (
    <button key={key} type="button" role="radio" aria-checked={on ? 'true' : 'false'} aria-label={opts.aria} disabled={opts.disabled} className="cm-chip" onClick={pick} style={{
      minHeight: 'var(--cm-chip)', padding: '0 12px', borderRadius: 99, cursor: opts.disabled ? 'default' : 'pointer', whiteSpace: 'nowrap', flex: opts.grow ? '1 1 0' : '0 0 auto', minWidth: 0,
      font: `700 11.5px ${HEAD}`, letterSpacing: '0.06em', opacity: opts.disabled ? 0.4 : 1,
      background: on ? GOLD : '#110E1C', color: on ? '#140E26' : '#E6DEFF', border: on ? `1.5px solid ${GOLD}` : '1px solid rgba(157,108,255,0.35)',
    }}>{text}</button>
  );
  const box = (children, attrs, extra) => (
    <div {...attrs} style={{ flexShrink: 0, borderRadius: 12, background: 'rgba(17,14,28,0.86)', border: '1px solid rgba(157,108,255,0.3)', padding: 'var(--cm-pad) 10px', display: 'flex', flexDirection: 'column', gap: 'var(--cm-pad)', ...extra }}>{children}</div>
  );
  const MACHINES = [['treadmill', 'Treadmill'], ['bike', 'Bike'], ['rower', 'Rower'], ['elliptical', 'Elliptical'], ['stairs', 'Stairs']];
  const machineId = categoryId === 'machine' ? eqByGroup.machine : eqByGroup.running === 'treadmill' ? 'treadmill' : null;
  const pickMachine = (id) => {
    setGenSession(null); setStartSpeed(null);
    if (id === 'treadmill') { setCategoryId('running'); setEqByGroup(prev => ({ ...prev, running: 'treadmill' })); }
    else { setCategoryId('machine'); setEqByGroup(prev => ({ ...prev, machine: id })); }
    if (!['treadmill', 'bike', 'rower'].includes(id)) setMachineMode('free');
    // A distance machine runs steady or a programme; the protocol chips are
    // for the timed ones.
    if (['treadmill', 'bike'].includes(id) || style === 'tabata') setStyle('steady');
    if (effortMode === 'jog') { setEffortMode('run'); setEffortTier('easy'); }
  };
  const pickTab = (id) => {
    if (id === act) return;
    if (id === 'run') selectAct('run');
    else if (id === 'rounds') selectCategory('rounds');
    else pickMachine(machineId || 'treadmill');
  };
  // The styles each selection really has. RUN: steady, or INTERVALS (the
  // random sprint chases). A treadmill, bike or rower: steady, or INTERVALS
  // (a guided programme). The timed machines: the three protocols.
  const progMachine = !isRounds && !!effMachine && (categoryId === 'machine' || eqByGroup.running === 'treadmill');
  const styleChips = isRounds ? [] : act === 'run'
    ? [['steady', 'STEADY', !chaseMode, () => setChaseMode(false)], ['intervals', 'INTERVALS', chaseMode, () => setChaseMode(true)]]
    : progMachine
      ? [['steady', 'STEADY', machineMode !== 'interval', () => setMachineMode('free')],
        ['intervals', 'INTERVALS', machineMode === 'interval', () => { setStyle('steady'); setMachineMode('interval'); if (!programId || !programsFor(effMachine).some(pr => pr.id === programId)) setProgramId(programsFor(effMachine)[0].id); }]]
      : PROTOCOLS.map(pr => [pr.id, pr.label, style === pr.id, () => pickProtocol(pr.id)]);
  const goalMax = distanceUnit === 'km' ? 21 : 13;
  const goalVal = effGoalDistance > 0 ? Math.min(goalMax, effGoalDistance) : 0;
  const goalRow = useDistanceGauge && !program && box(<>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
      <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.16em', color: MUTED }}>GOAL</span>
      <span style={{ font: `500 11.5px ${BODY}`, color: VIOLET_TEXT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{hasGoal ? 'goal, not a limit' : 'free run · you end it'}</span>
      <span style={{ marginLeft: 'auto', font: `800 22px ${HEAD}`, color: hasGoal ? GOLD : '#fff', lineHeight: 1 }}>{hasGoal ? effGoalDistance : 'FREE'}</span>
      <span role="radiogroup" aria-label="Unit" style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
        {['mi', 'km'].map(u => (
          <button key={u} type="button" role="radio" aria-checked={distanceUnit === u ? 'true' : 'false'} onClick={() => { setDistanceUnit(u); setCustomDistance(''); }} style={{ minWidth: 30, minHeight: 28, borderRadius: 7, cursor: 'pointer', font: `700 11px ${HEAD}`, background: distanceUnit === u ? 'rgba(253,224,71,0.14)' : 'transparent', color: distanceUnit === u ? GOLD : MUTED, border: distanceUnit === u ? `1px solid ${ARCADE.goldBorder}` : '1px solid transparent' }}>{u}</button>
        ))}
      </span>
    </div>
    <input type="range" min={0} max={goalMax} step={0.5} value={goalVal} aria-label={`Goal distance in ${distanceUnit === 'km' ? 'kilometres' : 'miles'}, 0 for a free run`}
      onChange={e => { const v = parseFloat(e.target.value); setGoalDistance(v > 0 ? v : null); setCustomDistance(''); }}
      className="cm-range" style={{ '--p': `${(goalVal / goalMax) * 100}%` }}/>
  </>, { 'data-guide': 'cm-goal' });
  const timeRow = showTimeGoal && box(<>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
      <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.16em', color: MUTED }}>TIME</span>
      <span style={{ marginLeft: 'auto', font: `800 22px ${HEAD}`, color: GOLD, lineHeight: 1 }}>{Math.round(effGoalTime / 60)}</span>
      <span style={{ font: `500 12px ${BODY}`, color: MUTED }}>min</span>
    </div>
    <input type="range" min={5} max={60} step={5} value={Math.min(Math.round(goalTimeSeconds / 60), 60)} aria-label="Target time in minutes"
      onChange={e => { setGoalTimeSeconds(parseInt(e.target.value, 10) * 60); setCustomTimeMin(''); }}
      className="cm-range" style={{ '--p': `${((Math.min(Math.round(goalTimeSeconds / 60), 60) - 5) / 55) * 100}%` }}/>
  </>, { 'data-guide': 'cm-goal' });
  // A guided programme or an interval setup: what it is, one tap to change it.
  const planRow = (program || showConfigCard) && (
    <button type="button" className="cm-opt" data-guide="cm-goal" onClick={() => (program ? setMachineOpen(true) : setConfigOpen(true))} aria-label={program ? `Programme: ${program.label}. Change it` : 'Interval setup. Edit it'} style={{
      flexShrink: 0, minHeight: 'var(--cm-row)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', width: '100%',
      background: 'rgba(17,14,28,0.86)', border: '1px solid rgba(157,108,255,0.3)', color: '#fff',
    }}>
      <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.16em', color: MUTED, flexShrink: 0 }}>{program ? 'PROGRAMME' : 'SETUP'}</span>
      <span style={{ flex: 1, minWidth: 0, font: `600 13px ${BODY}`, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {program ? `${program.label} · ${programMinutes(programById(programId))} min` : `${cfg.rounds} × ${fmtClock(cfg.workSec)} / ${fmtClock(cfg.restSec)}`}
      </span>
      <span style={{ font: `800 13px ${HEAD}`, color: GOLD, flexShrink: 0 }}>{program ? '' : fmtClock(cfgTargetSeconds(cfg))}</span>
      <span style={{ font: `700 9px ${HEAD}`, letterSpacing: '0.1em', color: VIOLET_TEXT, flexShrink: 0 }}>{program ? 'CHANGE' : 'EDIT'}</span>
    </button>
  );
  const ghostRow = useDistanceGauge && !program && (usesGps || usesMachine) && box(
    <div role="radiogroup" aria-label="Ghost" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.14em', color: VIOLET_TEXT, whiteSpace: 'nowrap', marginRight: 2 }}>👻 GHOST</span>
      {chip('off', 'None', !ghostPick, () => setGhostChoice('off'), { grow: true })}
      {chip('last', 'Last', ghostChoice === 'last' && !!ghostPick, () => setGhostChoice('last'), { grow: true, disabled: !ghostLast, aria: ghostLast ? `Race your last run, ${fmtRunClock(ghostLast.totalSec)}` : 'Last: no run at this distance yet' })}
      {chip('best', 'Best', ghostChoice === 'best' && !!ghostPick, () => setGhostChoice('best'), { grow: true, disabled: !ghostBest, aria: ghostBest ? `Race your best run, ${fmtRunClock(ghostBest.totalSec)}` : 'Best: no run at this distance yet' })}
    </div>, { 'data-guide': 'cm-ghost' }, { padding: 'calc(var(--cm-pad) - 2px) 10px' });
  const fmt = formatById(roundFormat);
  // One line under the style where the page has room for it: what the run
  // does, or why a timed machine has no distance.
  const styleNote = act === 'run'
    ? (chaseMode ? `Random sprint chases. Escape for +${chaseXp(effortTier).win} XP, caught costs ${chaseXp(effortTier).loss}.` : `The coach calls every ${distanceUnit === 'km' ? 'km' : 'mile'} and your pace.`)
    : program ? 'The announcer calls every change five seconds early. You set the machine.'
      : showTimeGoal && style === 'steady' ? 'No distance we can trust on this one, so the goal is time.' : null;
  // ROUNDS: the generated session (the moves the coach calls), built here or
  // edited in the sheet.
  const sessionRow = isRounds && (
    <button type="button" className="cm-opt" data-guide="cm-session" onClick={() => (genSession ? setOptionsOpen(true) : regenerate())} aria-label={genSession ? `Moves: ${genSession.moves.length}. Edit them` : 'Build me a session of moves'} style={{
      flexShrink: 0, minHeight: 'var(--cm-row)', display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', width: '100%',
      background: 'rgba(17,14,28,0.86)', border: '1px solid rgba(157,108,255,0.3)', color: '#fff',
    }}>
      <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.16em', color: MUTED, flexShrink: 0 }}>MOVES</span>
      <span style={{ flex: 1, minWidth: 0, font: `600 13px ${BODY}`, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {genSession ? genSession.moves.map(m => m.name).join(' · ') : 'Clock only. Build me a session'}
      </span>
      <span style={{ font: `700 9px ${HEAD}`, letterSpacing: '0.1em', color: VIOLET_TEXT, flexShrink: 0 }}>{genSession ? 'EDIT' : 'BUILD'}</span>
    </button>
  );
  const simplePage = (
    <div className="cm-simple" style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--cm-gap)', padding: '4px 16px 4px' }}>
      {liveBanner}
      {presetRow}
      <FolderTabs items={[{ id: 'run', label: 'RUN' }, { id: 'machine', label: 'MACHINE' }, { id: 'rounds', label: 'ROUNDS' }]} active={act} onPick={pickTab} label="Activity" guide="cm-method" slant style={{ marginTop: 2 }}/>
      {box(<>
        {act === 'machine' && (
          <div role="radiogroup" aria-label="Machine" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {MACHINES.map(([id, label]) => chip(id, label, machineId === id, () => pickMachine(id)))}
          </div>
        )}
        {isRounds ? (
          <>
            {effortRow}
            <div style={{ font: `500 12px ${BODY}`, color: MUTED, lineHeight: 1.3 }}>{fmt.blurb}</div>
          </>
        ) : (
          <>
            <div role="radiogroup" aria-label="Style" style={{ display: 'flex', gap: 6 }}>
              {styleChips.map(([id, label, on, pick]) => chip(id, label, on, pick, { grow: true }))}
            </div>
            {styleNote && <div style={{ font: `500 12px ${BODY}`, color: MUTED, lineHeight: 1.3 }}>{styleNote}</div>}
          </>
        )}
      </>, { 'data-guide': 'cm-style' })}
      {goalRow}
      {timeRow}
      {planRow}
      {ghostRow}
      {sessionRow}
      {customizeRow}
    </div>
  );

  // Rows at the top of the CUSTOMIZE sheet: what the old review step held.
  const toggle = (on, color = GOLD) => (
    <span aria-hidden="true" style={{ width: 36, height: 20, borderRadius: 99, flexShrink: 0, position: 'relative', background: on ? color : 'rgba(255,255,255,0.12)', transition: 'background .2s' }}>
      <span style={{ position: 'absolute', top: 2, left: on ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'left .2s' }}/>
    </span>
  );
  const rowBase = {
    minHeight: 52, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', cursor: 'pointer', textAlign: 'left', width: '100%',
    background: 'transparent', border: 'none', borderTop: '1px solid rgba(255,255,255,0.07)', color: '#fff',
  };
  const rowTitle = (text, on, onColor = GOLD) => <span style={{ display: 'block', font: `700 11px ${HEAD}`, letterSpacing: '0.12em', color: on ? onColor : '#fff' }}>{text}</span>;
  const rowSub = (text, wrap = false) => <span style={{ display: 'block', font: `500 11.5px ${BODY}`, color: MUTED, marginTop: 1, lineHeight: 1.25, ...(wrap ? null : { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }) }}>{text}</span>;
  // The distance and machine popups sit under the sheet, so the sheet steps
  // aside while one is open and comes back when it closes.
  const fromSheet = (open) => () => { sheetReturnRef.current = true; setOptionsOpen(false); open(true); };
  const backToSheet = () => { if (sheetReturnRef.current) { sheetReturnRef.current = false; setOptionsOpen(true); } };
  const sheetRows = !isRounds && (usesGps || isMachineAct || showDistanceRow || callsSplits) && (
    <div style={{ flexShrink: 0, borderRadius: 14, background: '#140E26', border: '1px solid #2D2350', overflow: 'hidden', display: 'flex', flexDirection: 'column', marginBottom: 8 }}>
      {usesGps && (
        <button type="button" role="switch" aria-checked={chaseMode ? 'true' : 'false'} aria-label="Intervals: random sprint chases" className="cm-row" onClick={() => setChaseMode(v => !v)} style={{ ...rowBase, borderTop: 'none' }}>
          <span style={{ fontSize: 16, lineHeight: 1 }}>⚡</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            {rowTitle('INTERVALS', chaseMode, '#ffd0b0')}
            {rowSub(`Random sprint chases. Escape for +${chaseXp(effortTier).win} XP, caught costs ${chaseXp(effortTier).loss}.`, true)}
          </span>
          {toggle(chaseMode, '#ff8a4a')}
        </button>
      )}
      {isMachineAct && (
        <button type="button" className="cm-row" onClick={fromSheet(setMachineOpen)} aria-label={`Machine: ${machineName}, ${program ? 'intervals' : 'free run'}. Change it`} style={{ ...rowBase, borderTop: 'none' }}>
          <span style={{ fontSize: 16, lineHeight: 1 }}>{equipment?.icon || '⚙️'}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', font: `700 11px ${HEAD}`, letterSpacing: '0.12em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{machineName} · {program ? 'INTERVALS' : 'FREE RUN'}</span>
            {rowSub(program ? `${program.label} · ${programMinutes(programById(programId))} min · announcer-led` : 'Your pace. End it when you are done.')}
          </span>
          {chevron}
        </button>
      )}
      {showDistanceRow && (
        <button type="button" className="cm-row" onClick={fromSheet(setDistanceOpen)} aria-label={hasGoal ? `Distance target ${effGoalDistance} ${distanceUnit}. Change it` : 'Distance target: free run. Set one'} style={rowBase}>
          <span style={{ font: `600 11px ${HEAD}`, letterSpacing: '0.16em', color: MUTED, width: 86, flexShrink: 0 }}>DISTANCE</span>
          <span style={{ flex: 1, minWidth: 0, font: `600 15px ${BODY}`, color: hasGoal ? GOLD : '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hasGoal ? `${effGoalDistance} ${distanceUnit}` : 'Free run · no target'}</span>
          <span style={{ font: `700 9px ${HEAD}`, letterSpacing: '0.1em', color: '#C4A8FF', flexShrink: 0 }}>{hasGoal ? 'CHANGE' : 'SET'}</span>
          {chevron}
        </button>
      )}
      {callsSplits && (
        <button type="button" role="switch" aria-checked={halfCalls ? 'true' : 'false'} aria-label={halfLabel} className="cm-row" onClick={() => setHalfCalls(v => !v)} style={rowBase}>
          <span style={{ flex: 1, minWidth: 0 }}>
            {rowTitle(halfLabel, halfCalls)}
            {rowSub(halfCalls ? `A split call every half ${distanceUnit === 'km' ? 'km' : 'mile'} too.` : `Split calls every ${distanceUnit === 'km' ? 'km' : 'mile'}.`)}
          </span>
          {toggle(halfCalls)}
        </button>
      )}
    </div>
  );

  // ── CUSTOMIZE sheet ───────────────────────────────────────────────────────
  // The review step's rows (INTERVALS, the machine, DISTANCE, HALF-MILE
  // CALLS) on top, then everything the old page kept under its fold.
  const customize = (
    <div style={{ display: 'flex', flexDirection: 'column', paddingBottom: 4 }}>
          {simple && !isRounds && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
              {sectionHead('EFFORT')}
              {effortRow}
            </div>
          )}
          {sheetRows}
          {/* What you are on: the equipment screen (outdoor or treadmill; or
              which machine, the ones the MACHINE popup does not list too). */}
          {hasEquipment && (
            <button type="button" className="cm-row" onClick={() => { setOptionsOpen(false); setPickerGroup(categoryId); }} aria-label={`Equipment: ${equipment?.label}. Change it`} style={{
              minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', marginBottom: 8, cursor: 'pointer', textAlign: 'left', width: '100%',
              borderRadius: ARCADE.radius.md, background: 'rgba(10,2,22,0.7)', border: `1px solid ${ARCADE.violetBorderSoft}`, color: '#fff',
            }}>
              <span style={{ fontSize: 16, lineHeight: 1 }}>{equipment?.icon || '⚙️'}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', font: `600 9px ${HEAD}`, letterSpacing: '0.16em', color: MUTED }}>EQUIPMENT</span>
                <span style={{ display: 'block', font: `700 12px ${HEAD}`, letterSpacing: '0.08em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{equipment?.label}</span>
              </span>
              <span style={{ font: `700 9px ${HEAD}`, letterSpacing: '0.1em', color: '#C4A8FF', flexShrink: 0 }}>CHANGE</span>
              {chevron}
            </button>
          )}
          {/* WHAT THIS EQUIPMENT GIVES YOU. The setup screen now changes with
              the equipment rather than looking identical for a park and a belt:
              an outdoor run advertises the route map, a treadmill and a bike get
              the speed control up front so the run needs no taps, and the timed
              machines say plainly that there will be no distance. */}
          {equipment && (
            <div style={{
              borderRadius: ARCADE.radius.md, border: `1px solid ${ARCADE.violetBorderSoft}`,
              background: 'rgba(10,2,22,0.7)', padding: '8px 10px', marginBottom: 8,
            }}>
              {equipment.tracking === 'speed' && program ? (
                <>
                  <div style={{ ...sectionLabel, marginBottom: 6 }}>THE PROGRAMME</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {program.segments.slice(0, 14).map((s, i) => (
                      <span key={i} style={{
                        padding: '3px 7px', borderRadius: 99,
                        background: s.kind === 'sprint' ? 'rgba(253,224,71,0.14)' : s.kind === 'hard' ? 'rgba(255,138,74,0.14)' : 'rgba(176,106,255,0.12)',
                        border: `1px solid ${s.kind === 'sprint' ? 'rgba(253,224,71,0.45)' : s.kind === 'hard' ? 'rgba(255,138,74,0.45)' : 'rgba(176,106,255,0.32)'}`,
                        fontFamily: ARCADE.fontHead, fontSize: 7.5, fontWeight: 800, letterSpacing: '0.06em', color: '#e6d4ff',
                      }}>{s.label} {Math.round(s.seconds / 60) >= 1 ? `${Math.round(s.seconds / 60)}m` : `${s.seconds}s`}{s.speed ? ` · ${fmtSpeed(s.speed)}` : ''}</span>
                    ))}
                    {program.segments.length > 14 && <span style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, alignSelf: 'center' }}>+{program.segments.length - 14} more</span>}
                  </div>
                  <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, marginTop: 6, lineHeight: 1.3 }}>
                    Speeds are for {TIER_LABEL[effortTier].toLowerCase()} {effortMode}. Five seconds before every change the announcer tells you what to set; you move the {equipment.id === 'treadmill' ? 'belt' : 'console'}.
                  </div>
                </>
              ) : equipment.tracking === 'speed' ? (
                <>
                  <div style={{ ...sectionLabel, marginBottom: 7 }}>
                    STARTING {speedUnitLabel(distanceUnit)}
                  </div>
                  <SpeedDial speed={effStartSpeed} unit={distanceUnit} onChange={setStartSpeed} compact />
                  <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, marginTop: 5, lineHeight: 1.3 }}>
                    Match the {equipment.id === 'treadmill' ? 'belt' : 'console'}. Distance is tracked from it, and you can change it mid-run.
                  </div>
                </>
              ) : (
                <>
                  <div style={{ ...sectionLabel, marginBottom: 6 }}>
                    {equipment.tracking === 'gps' ? 'THIS RUN GIVES YOU' : 'THIS SESSION GIVES YOU'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {(equipment.tracking === 'gps'
                      ? ['GPS DISTANCE', 'ROUTE MAP', 'PACE COACH', 'GHOST RACE']
                      : equipment.tracking === 'console'
                        ? ['TIMED GOAL', 'STROKE RATE', 'CALORIES', 'METRES AT THE END']
                        : ['TIMED GOAL', equipment.cadenceKind === 'stairs' ? 'STEP RATE' : 'CADENCE', 'CALORIES']
                    ).map(chip => (
                      <span key={chip} style={{
                        padding: '3px 8px', borderRadius: 99,
                        background: 'rgba(176,106,255,0.12)', border: '1px solid rgba(176,106,255,0.32)',
                        fontFamily: ARCADE.fontHead, fontSize: 7.5, fontWeight: 800,
                        letterSpacing: '0.08em', color: '#d6c2ff',
                      }}>{chip}</span>
                    ))}
                  </div>
                  {!tracksDistance(equipment) && (
                    <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, marginTop: 7, lineHeight: 1.35 }}>
                      No distance on this one — its console does not give us a number we
                      would stand behind, so the goal is time.
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ROUNDS — the format is picked on the page; here is the generated
              session (or the button that builds one). */}
          {isRounds && (
            genSession ? (
              <CardioSessionCard
                session={genSession}
                level={level}
                onSwap={onSwapMove}
                onMoveUp={onMoveUp}
                onMoveDown={onMoveDown}
                onRemove={onRemoveMove}
                onRegenerate={regenerate}
                canSwapAt={(i) => canSwap(genSession, i, { level, equipment: DEFAULT_CARDIO_KIT })}
              />
            ) : (
              <button onClick={regenerate} style={{
                width: '100%', padding: '10px 12px', borderRadius: ARCADE.radius.md, cursor: 'pointer',
                textAlign: 'left', marginBottom: 12,
                background: 'linear-gradient(180deg, rgba(88,28,135,0.3), rgba(16,4,30,0.8))',
                border: '1px solid rgba(176,106,255,0.5)',
              }}>
                <div style={{ fontFamily: ARCADE.fontHead, fontSize: 10, fontWeight: 900, color: '#e6d4ff', letterSpacing: '0.06em' }}>
                  ⟳ BUILD ME A SESSION
                </div>
                <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9.5, color: C.muted, marginTop: 3, lineHeight: 1.35 }}>
                  Five movements for your level, and the coach calls each one as it lands.
                  Reorder or swap any of them, or just run the clock without one.
                </div>
              </button>
            )
          )}

          {/* The protocol chips (steady / intervals / tabata on the timed
              player) remain for the machines without a distance — elliptical,
              stairs, a free rower. Everything that measures distance is a
              free run, a targeted run, or a guided programme now. */}
          <div data-guide="cm-protocol" style={{ display: (isRounds || distanceCapable || program) ? 'none' : 'block' }}>
          <div style={sectionLabel}>PROTOCOL</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: style === 'intervals' ? 8 : 14 }}>
            {PROTOCOLS.map(p => (
              <button key={p.id} onClick={() => pickProtocol(p.id)} style={{
                minHeight: 44, padding: '0 14px', borderRadius: ARCADE.radius.sm, cursor: 'pointer',
                fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 9.5, letterSpacing: '0.05em',
                background: style === p.id ? 'rgba(253,224,71,0.12)' : 'rgba(14,2,28,0.6)',
                border: style === p.id ? `1.5px solid ${ARCADE.goldBorder}` : `1px solid ${ARCADE.violetBorderSoft}`,
                color: style === p.id ? GOLD : C.muted,
              }}>{p.label}</button>
            ))}
          </div>

          {/* Intervals sub-choice: Random vs Target */}
          {style === 'intervals' && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
              {[
                { id: 'random', label: 'RANDOM', sub: 'Surprise pace surges' },
                { id: 'target', label: 'TARGET', sub: 'Set work / rest / rounds' },
              ].map(m => {
                const active = intervalMode === m.id;
                return (
                  <button key={m.id} onClick={() => pickIntervalMode(m.id)} style={{
                    flex: 1, textAlign: 'left', padding: '8px 11px', borderRadius: ARCADE.radius.md, cursor: 'pointer',
                    background: active ? 'rgba(176,106,255,0.14)' : 'rgba(8,2,18,0.55)',
                    border: active ? '1.5px solid rgba(176,106,255,0.7)' : `1px solid ${ARCADE.violetBorderSoft}`,
                  }}>
                    <div style={{ fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 10, letterSpacing: '0.05em', color: active ? '#e6d4ff' : '#c4b5fd' }}>{m.label}</div>
                    <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, marginTop: 1 }}>{m.sub}</div>
                  </button>
                );
              })}
            </div>
          )}

          </div>

          {/* GOAL — the target pace card and the ghost, once a distance is set
              from the DISTANCE row above. */}
          {hasGoal && (
            <div>
              {autoPace && (
                <div style={{ borderRadius: 10, border: '1px solid rgba(176,106,255,0.35)', background: 'rgba(176,106,255,0.06)', padding: '8px 12px', marginBottom: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 8, color: VIOLET, letterSpacing: '0.1em', flexShrink: 0 }}>TARGET</span>
                    <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 13, color: '#fff' }}>{autoPace.timeLabel}</span>
                    <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 10, color: '#c4b5fd' }}>{autoPace.paceLabel}</span>
                    <input
                      type="number" inputMode="numeric" min="1" step="1" placeholder="min"
                      value={customTargetMin} onChange={e => setCustomTargetMin(e.target.value)}
                      aria-label="Target time in minutes"
                      style={{ width: 52, marginLeft: 'auto', padding: '3px 6px', borderRadius: 7, background: 'rgba(6,0,16,0.7)', border: `1px solid ${ARCADE.violetBorderSoft}`, color: C.text, fontFamily: ARCADE.fontBody, fontSize: 11, fontWeight: 600, outline: 'none' }}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5 }}>
                    <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 8, color: GOLD, letterSpacing: '0.1em', flexShrink: 0 }}>ELITE</span>
                    <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 13, color: GOLD, textShadow: '0 0 10px rgba(253,224,71,0.4)' }}>{autoPace.eliteLabel}</span>
                    <span style={{ fontFamily: ARCADE.fontBody, fontSize: 9, color: C.muted, marginLeft: 'auto' }}>{customTargetSec ? 'your target' : `auto · Lvl ${level}`}</span>
                  </div>
                </div>
              )}

              {/* GHOST MODE — race your own recorded run over this distance. A
                  selector, not a code: pick it here or from the hub. Available
                  indoors too now that a machine run is measured rather than
                  estimated, but against INDOOR ghosts only — see runGhosts.js. */}
              {(usesGps || usesMachine) && !simple && (
                <div data-guide="cm-ghost" style={{ borderRadius: 10, border: `1px solid ${ghostPick ? 'rgba(176,106,255,0.65)' : 'rgba(168,85,247,0.28)'}`, background: ghostPick ? 'linear-gradient(90deg,rgba(88,28,135,0.35),rgba(16,4,30,0.85))' : 'rgba(16,4,30,0.8)', padding: '8px 12px', marginBottom: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {ghostPick ? (
                      <SafeImage src={ghostArt(ghostPick)} alt="" style={{ width: 40, height: 40, borderRadius: 9, objectFit: 'cover', objectPosition: 'center 20%', flexShrink: 0 }}/>
                    ) : (
                      <div style={{ width: 40, height: 40, borderRadius: 9, background: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>👻</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 10, color: ghostPick ? '#e6d4ff' : '#c4b5fd', letterSpacing: '0.1em' }}>
                        {ghostPick ? `GHOST MODE · VS ${ghostPick.ownerId === 'me' ? `YOUR ${ghostChoice === 'best' ? 'BEST' : 'LAST'} RUN` : ghostPick.ownerName} · ${fmtRunClock(ghostPick.totalSec)}` : `GHOST MODE · ${usesMachine ? 'INDOOR' : 'OUTDOOR'}`}
                      </div>
                      <div style={{ fontFamily: ARCADE.fontBody, fontSize: 9.5, color: C.muted, marginTop: 2, lineHeight: 1.3 }}>
                        {ghostPick
                          ? `Race the replay. The coach calls who leads. ${usesMachine ? 'Indoor runs race indoor ghosts.' : ''}`
                          : (ghostLast || ghostBest)
                            ? `Beat your last ${usesMachine ? 'indoor' : 'outdoor'} run or your best at this distance.`
                            : `Finish ${usesMachine ? 'a machine' : 'a GPS'} run at ${effGoalDistance} ${distanceUnit} to create your ${usesMachine ? 'indoor' : 'outdoor'} ghost.`}
                      </div>
                    </div>
                  </div>
                  {(ghostLast || ghostBest) && (
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      {[
                        { id: 'off', label: 'OFF' },
                        ghostLast ? { id: 'last', label: `MY LAST · ${fmtRunClock(ghostLast.totalSec)}` } : null,
                        ghostBest ? { id: 'best', label: `MY BEST · ${fmtRunClock(ghostBest.totalSec)}` } : null,
                      ].filter(Boolean).map(o => (
                        <button key={o.id} onClick={() => setGhostChoice(o.id)} style={{
                          flex: o.id === 'off' ? '0 0 auto' : 1, minHeight: 44, padding: '0 10px', borderRadius: 8, cursor: 'pointer',
                          fontFamily: ARCADE.fontHead, fontWeight: 800, fontSize: 8.5, letterSpacing: '0.06em', whiteSpace: 'nowrap',
                          background: ghostChoice === o.id ? 'rgba(176,106,255,0.18)' : 'rgba(8,2,18,0.55)',
                          border: ghostChoice === o.id ? '1.5px solid rgba(176,106,255,0.75)' : `1px solid ${ARCADE.violetBorderSoft}`,
                          color: ghostChoice === o.id ? '#e6d4ff' : C.muted,
                        }}>{o.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* GOAL — time slider for non-distance methods */}
          {showTimeGoal && (
            <>
              <div style={sectionLabel}>TARGET TIME</div>
              <div style={{ borderRadius: 11, border: `1px solid ${ARCADE.violetBorderSoft}`, background: 'rgba(8,2,18,0.5)', padding: '8px 12px 9px', marginBottom: 9 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
                  <div style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 19, color: '#fff' }}>
                    {Math.round(effGoalTime / 60)}<span style={{ fontSize: 11, color: GOLD, marginLeft: 3 }}>min</span>
                  </div>
                  <input aria-label="Extra minutes"
                    type="number" inputMode="numeric" min="0" step="1" placeholder="+min"
                    value={customTimeMin} onChange={e => setCustomTimeMin(e.target.value)}
                    style={{ width: 64, padding: '4px 8px', borderRadius: 7, background: 'rgba(6,0,16,0.7)', border: `1px solid ${ARCADE.violetBorderSoft}`, color: C.text, fontFamily: ARCADE.fontBody, fontSize: 11, fontWeight: 600, outline: 'none' }}
                  />
                </div>
                <input aria-label="Target time in minutes"
                  type="range" min={5} max={60} step={5}
                  value={Math.min(Math.round(goalTimeSeconds / 60), 60)}
                  onChange={e => { setGoalTimeSeconds(parseInt(e.target.value, 10) * 60); setCustomTimeMin(''); }}
                  style={{ width: '100%', accentColor: GOLD, cursor: 'pointer', display: 'block' }}
                />
              </div>
            </>
          )}

          {/* Interval / Tabata config summary card */}
          {showConfigCard && (
            <>
              {!isRounds && <div style={sectionLabel}>INTERVAL SETUP</div>}
              <div style={{ borderRadius: 12, border: '1px solid rgba(176,106,255,0.4)', background: 'rgba(176,106,255,0.06)', padding: '8px 11px', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: warmupOnly ? 0 : 6 }}>
                  <div style={{ fontFamily: ARCADE.fontHead, fontWeight: 700, fontSize: 10, color: '#e6d4ff', letterSpacing: '0.04em', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{warmupOnly ? 'WARM-UP' : displayStyleLabel}</div>
                  {warmupOnly && (
                    <div style={{ flexShrink: 0 }}>
                      <IntervalQuickSet cfg={cfg} onChange={setCfg} only={['warmupMin']} inline />
                    </div>
                  )}
                  <span style={{ fontFamily: ARCADE.fontHead, fontWeight: 900, fontSize: 15, color: GOLD, marginLeft: 'auto' }}>{fmtClock(cfgTargetSeconds(cfg))}</span>
                  <button onClick={() => setConfigOpen(true)} style={{
                    minHeight: 36, padding: '0 12px', borderRadius: 8, cursor: 'pointer', background: 'rgba(253,224,71,0.12)',
                    border: `1px solid ${ARCADE.goldBorder}`, color: GOLD, fontFamily: ARCADE.fontHead, fontSize: 8.5, fontWeight: 700, letterSpacing: '0.08em', flexShrink: 0,
                  }}>EDIT</button>
                </div>
                {/* Editable in place. These four numbers ARE the workout for a
                    bodyweight session. */}
                {!warmupOnly && <IntervalQuickSet cfg={cfg} onChange={setCfg} />}
              </div>
            </>
          )}
          {!equipment && !isRounds && !showTimeGoal && !showConfigCard && !hasGoal && (
            <div style={{ font: `500 12px ${BODY}`, color: MUTED, padding: '4px 0 8px' }}>Nothing else to set for this one.</div>
          )}
    </div>
  );

  return (
    <PhoneFrame useBrandBg>
      <style dangerouslySetInnerHTML={{ __html: fitKitCSS + cardioCSS }}/>
      <Embers count={2}/>
      <SetupPage scroll={!simple} watch={`${act}${roundFormat}${genSession ? 1 : 0}${liveRestore ? 1 : 0}`} footer={footer}>
        {header}
        {simple ? simplePage : page}
      </SetupPage>
      {optionsOpen && (
        <BottomSheet title="CUSTOMIZE" accent={VIOLET} onClose={() => setOptionsOpen(false)} maxHeight="78dvh" footer={(
          <GoldButton label="DONE" icon={<Check size={16} strokeWidth={3}/>} height={48} onClick={() => setOptionsOpen(false)} style={{ fontSize: 14 }}/>
        )}>
          {customize}
        </BottomSheet>
      )}
      {configOpen && (
        <ConfigModal styleId={style} cfg={cfg} onChange={setCfg} onClose={() => setConfigOpen(false)}/>
      )}
      {distanceOpen && (
        <DistanceTargetModal
          value={effGoalDistance || 0}
          unit={distanceUnit}
          onUnit={(u) => { setDistanceUnit(u); setCustomDistance(''); }}
          onApply={(v) => { setGoalDistance(v); setCustomDistance(''); setDistanceOpen(false); backToSheet(); }}
          onClear={() => { setGoalDistance(null); setCustomDistance(''); setDistanceOpen(false); backToSheet(); }}
          onClose={() => { setDistanceOpen(false); backToSheet(); }}
        />
      )}
      {machineOpen && (
        <MachineChooserModal
          machine={effMachine}
          mode={machineMode}
          programId={programId}
          onApply={(m) => { applyMachine(m); backToSheet(); }}
          onMore={() => { sheetReturnRef.current = false; setMachineOpen(false); setCategoryId('machine'); setPickerGroup('machine'); }}
          onClose={() => { setMachineOpen(false); backToSheet(); }}
        />
      )}
      {helpOpen && <ScreenGuide steps={simple ? withCardio(SCREEN_GUIDES.cardio_mode, { tab: act, goal: !!(goalRow || timeRow || planRow), ghost: !!ghostRow }) : SCREEN_GUIDES.cardio_mode} onClose={() => setHelpOpen(false)}/>}
    </PhoneFrame>
  );
}
