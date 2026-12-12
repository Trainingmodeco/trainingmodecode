import { useState, useRef, useEffect } from 'react';
import PhoneFrame from './PhoneFrame';
import SafeImage from './SafeImage';
import Embers from './Embers';
import ModeTabs from './shared/ModeTabs';
import BottomSheet from './shared/BottomSheet';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES, withBuilder } from './shared/screenGuides';
import FolderTabs from './shared/FolderTabs';
import { bodyMapArt } from './shared/bodyMapStyle';
import { CompactStyle, CompactSlider, CompactChips } from './shared/CompactControls';
import { applySetScheme, builderWorkoutMinutes } from './data/builderTiming';
import { sideSuffix } from './fit-mode/sideRule';
import { Shuffle, Zap, Bookmark, ChevronRight, X, Flame } from 'lucide-react';
import AddCardioSheet from './AddCardioSheet';
import { summarizeCardioAddon } from './data/cardioAddon';
import { resolveScheme, CHIP_GROUPS, SET_SCHEMES, DURATIONS, DEFAULT_DURATION } from './data/workoutPrograms';
import { trainAgainPlan } from './data/builderProgression';
// A set scheme can cap a long session at eight fixed rows: the card says the
// minutes that will run, not only the DURATION picked.
import { builderPromisedLabel, generateFitModeWorkout } from './fit-mode/fitModeGenerator';
import { loadRoutines, deleteRoutine, MAX_ROUTINES } from './data/savedRoutines';
import {
  fitKitCSS, SetupHeader, SetupPage, SegRow, SettingsCard, SettingRow, GoldButton, GhostButton, ChoiceSheet, Label, Tag,
  HEAD, BODY, MUTED, GOLD, VIOLET_TEXT, CARD, CARD_BORDER,
} from './shared/FitSetupKit';

// Build Workout — the Revamp layout (BuildWorkout.dc.html).
//
// One screen, no scroll: DURATION and DIFFICULTY as segmented rows, then a
// settings card whose rows open a picker — TARGET (the muscle chips and the
// body maps live in the sheet now), EQUIPMENT, SET SCHEME, CARDIO — then a
// gold GENERATE with SURPRISE ME under it and the saved-routines shelf at
// the foot. The old WORKOUT PROGRAMS sub-page is gone: programs have their
// own screen on the hub, and everything else it held is a row here.
const CHIP_IDS = Object.keys(CHIP_GROUPS);
const EQUIPMENT = [
  { id: 'BODYWEIGHT', label: 'BODYWEIGHT', value: 'Bodyweight', note: 'No gear at all' },
  { id: 'WEIGHTED', label: 'WEIGHTED', value: 'Weighted', note: 'Dumbbells, a bar, kettlebells, bands' },
  { id: 'HYBRID', label: 'HYBRID', value: 'Hybrid', note: 'A mix of both' },
];
const DIFFICULTY = ['EASY', 'NORMAL', 'HARD'];

const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Beta ND-09 — the anatomy panels rendered as bare dark boxes while the art
// decoded, which read as broken. A pulsing silhouette placeholder holds the
// space until SafeImage reports the figure has real pixels.
// The pink art's rim faded out: its sides (15%) and its top and bottom edges (3%).
const SIDE_FADE = 'linear-gradient(90deg, transparent 0, #000 15%, #000 85%, transparent 100%), linear-gradient(180deg, transparent 0, #000 3%, #000 97%, transparent 100%)';
function BodyMapFigure({ v, sex, spots, h = 150, fixed = false }) {
  const [loaded, setLoaded] = useState(false);
  // fixed (the simplified builder): two identical boxes, each holding the art
  // in an identical 3:4 frame (the art's own 450x600), centred, so the front
  // and back figures are drawn at the same size and place. The art carries
  // its own FRONT / BACK label.
  // The wide art ({sex}-{view}-wide.webp, 900x600, the figure centred from
  // 12.3% to 88.7% of its height, no label) sits whole in the box (contain);
  // the box wears the art's own edge colour, so the bars on either side do not
  // show. The glow spots sit on a 3:2 canvas contained the same way (container
  // units); each spot moves from the old portrait art onto the figure. The
  // FRONT / BACK plaque is text. No wide art: the portrait frame below. Which
  // art (blue, or pink for the female figure) and where its figure sits:
  // shared/bodyMapStyle.
  const [wide, setWide] = useState(true);
  if (fixed && wide) {
    const H = typeof h === 'number' ? `${h}px` : h;
    const art = bodyMapArt(sex, v);
    return (
      <div data-bodymap={v} style={{ flex: '1 1 0', minWidth: 0, height: H, position: 'relative', overflow: 'hidden', containerType: 'size', borderRadius: 11, border: '1px solid rgba(157,108,255,0.3)', background: art.bg }}>
        <div data-bodymap-canvas="" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'min(100cqw, 150cqh)', height: 'min(100cqh, 66.667cqw)', opacity: loaded ? 1 : 0.25, transition: 'opacity 0.25s ease' }}>
          <SafeImage src={art.src} alt={v} preferWebp={false} onLoaded={() => setLoaded(true)} onFail={() => { setLoaded(false); setWide(false); }}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', display: 'block', ...(art.fade ? { WebkitMaskImage: SIDE_FADE, maskImage: SIDE_FADE, WebkitMaskComposite: 'source-in', maskComposite: 'intersect' } : null) }}/>
          {spots.map((p, i) => { const [x, y] = art.spot(p); return <MuscleGlow key={i} x={x} y={y}/>; })}
        </div>
        <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 3, textAlign: 'center', font: `600 9px ${HEAD}`, letterSpacing: '0.16em', color: VIOLET_TEXT, pointerEvents: 'none' }}>{v.toUpperCase()}</span>
      </div>
    );
  }
  if (fixed) {
    const H = typeof h === 'number' ? `${h}px` : h;
    return (
      <div style={{ flex: '1 1 0', minWidth: 0, height: H, boxSizing: 'content-box', padding: 6, borderRadius: 11, border: '1px solid rgba(157,108,255,0.3)', background: '#050010', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'relative', height: H, width: `calc(${H} * 0.75)`, flexShrink: 0, opacity: loaded ? 1 : 0.25, transition: 'opacity 0.25s ease' }}>
          <SafeImage src={`/static/bodymap/${sex}-${v}.webp`} alt={v} onLoaded={() => setLoaded(true)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}/>
          {spots.map(([x, y], i) => <MuscleGlow key={i} x={x} y={y}/>)}
        </div>
      </div>
    );
  }
  return (
    <div style={{ flex: 1, position: 'relative', borderRadius: 11, overflow: 'hidden', border: '1px solid rgba(157,108,255,0.3)', background: '#050010', display: 'flex', justifyContent: 'center' }}>
      {!loaded && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, animation: 'wb-map-pulse 1.3s ease-in-out infinite' }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', border: '2px solid rgba(157,108,255,0.4)' }}/>
          <div style={{ width: 52, height: 74, borderRadius: 12, border: '2px solid rgba(157,108,255,0.4)' }}/>
        </div>
      )}
      <div style={{ position: 'relative', height: h, opacity: loaded ? 1 : 0, transition: 'opacity 0.25s ease' }}>
        <SafeImage src={`/static/bodymap/${sex}-${v}.webp`} alt={v} onLoaded={() => setLoaded(true)} style={{ height: h, width: 'auto', objectFit: 'contain', display: 'block' }}/>
        {spots.map(([x, y], i) => <MuscleGlow key={i} x={x} y={y}/>)}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, textAlign: 'center', font: `600 9px ${HEAD}`, color: VIOLET_TEXT, letterSpacing: '0.16em', background: 'linear-gradient(0deg,rgba(8,1,15,.9),transparent)', padding: '5px 0 3px' }}>{v.toUpperCase()}</div>
    </div>
  );
}

// Glow spots per muscle chip, as %-of-figure coordinates on the front/back
// anatomy (the 450x600 body maps place the figure centred in-frame). Same
// layout works for the male and female art. Bilateral muscles get two spots.
const GLOW_MAP = {
  CHEST:     { front: [[42, 30], [58, 30]], back: [] },
  BACK:      { front: [], back: [[42, 33], [58, 33], [50, 44]] },
  SHOULDERS: { front: [[32, 25], [68, 25]], back: [[33, 26], [67, 26]] },
  ARMS:      { front: [[25, 40], [75, 40]], back: [[26, 41], [74, 41]] },
  CORE:      { front: [[50, 45]], back: [[50, 47]] },
  LEGS:      { front: [[43, 65], [57, 65]], back: [[43, 66], [57, 66]] },
  GLUTES:    { front: [], back: [[43, 55], [57, 55]] },
};

const builderCSS = `
@keyframes bm-glow {
  0%, 100% { opacity: 0.55; transform: translate(-50%, -50%) scale(0.9); }
  50%      { opacity: 1;    transform: translate(-50%, -50%) scale(1.12); }
}
@keyframes wb-map-pulse { 0%, 100% { opacity: .25 } 50% { opacity: .6 } }
@keyframes wb-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-7px); }
  40% { transform: translateX(7px); }
  60% { transform: translateX(-5px); }
  80% { transform: translateX(5px); }
}
/* MAX OUT adds a row under SURPRISE ME / ROUTINES: on a phone under about 860px
   tall the stack packs a little tighter so the page still ends above the floating
   BETA chip (412 x 811), and a little bottom room lets a shorter phone (360 x 740)
   scroll the button clear of it. */
@media (max-height: 860px) { .wb-stack { gap: 7px !important; padding-top: 10px !important; } }
/* A short phone (360 x 740): the page fits one screen (owner, 2026-12-01). The
   stack packs tighter and SURPRISE / ROUTINES / MAX OUT share one row with
   shorter words; every button stays 44px tall. */
.wb-short { display: none; }
.wb-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.wb-actions [data-guide="wb-maxout"] { grid-column: 1 / -1; }
@media (max-height: 760px) {
  .wb-stack { gap: 5px !important; padding-top: 6px !important; padding-bottom: 6px !important; }
  .wb-stack [data-guide="wb-duration"], .wb-stack [data-guide="wb-difficulty"] { gap: 4px !important; }
  .wb-actions { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .wb-actions [data-guide="wb-maxout"] { grid-column: auto; }
  .wb-actions button { font-size: 11px !important; letter-spacing: 0.08em !important; gap: 5px !important; }
  .wb-long { display: none; }
  .wb-short { display: inline; }
}
/* 394 x 716: the rows give up 4px each. */
@media (max-height: 730px) {
  .wb-stack .fk-row { min-height: 40px !important; }
}
/* 360 x 640 (owner, 2026-12-09: one screen): 36px rows, 30px segments, a
   tighter card and stack; every button stays 30px or more and keeps its words. */
@media (max-height: 700px) {
  .wb-stack { gap: 4px !important; padding-top: 2px !important; padding-bottom: 2px !important; }
  .wb-stack [data-guide="wb-duration"], .wb-stack [data-guide="wb-difficulty"] { gap: 2px !important; }
  .wb-stack .fk-row { min-height: 36px !important; }
  .wb-stack .fk-seg { height: 30px !important; }
  .wb-stack .fk-gold { height: 40px !important; }
  .wb-stack .wb-actions button { height: 36px !important; }
  .wb-hero-in { padding: 6px 12px 8px !important; gap: 4px !important; }
}
/* A paused session's resume pill sits 14px higher than the BETA pill. */
@media (max-height: 730px) { [data-paused] .wb-stack .fk-row { min-height: 38px !important; } }
@media (max-height: 700px) {
  [data-paused] .wb-stack { gap: 2px !important; }
  [data-paused] .wb-stack .fk-row { min-height: 34px !important; }
}
/* The simplified maker (simple): the built list rises into the settings' place. */
.wb-rise { animation: wbRise .34s cubic-bezier(.2,.8,.2,1) both; }
@keyframes wbRise { from { transform: translateY(48px); clip-path: inset(0 0 100% 0); } to { transform: none; clip-path: inset(0 0 0 0); } }
@media (prefers-reduced-motion: reduce) { .wb-rise { animation: none; } }
@media (max-height: 760px) { .wb-simple { gap: 8px !important; } .wb-simple .fk-row { min-height: 40px !important; } }
.wb-again { transition: border-color .2s, box-shadow .2s; }
.wb-again:hover, .wb-again:focus-visible { border-color: ${GOLD} !important; box-shadow: 0 0 0 1px rgba(242,190,69,.3), 0 0 22px rgba(157,108,255,.45); }
`;

function MuscleGlow({ x, y }) {
  return (
    <span aria-hidden style={{
      position: 'absolute', left: `${x}%`, top: `${y}%`,
      width: 22, height: 27, borderRadius: '50%',
      background: 'radial-gradient(ellipse, rgba(253,224,71,0.95) 0%, rgba(253,224,71,0.4) 45%, transparent 72%)',
      filter: 'blur(0.5px)', mixBlendMode: 'screen', pointerEvents: 'none',
      animation: 'bm-glow 1.8s ease-in-out infinite',
    }}/>
  );
}

const numInput = {
  width: '100%', boxSizing: 'border-box', padding: '9px 6px', textAlign: 'center', borderRadius: 8,
  background: '#16131F', border: '1px solid rgba(157,108,255,0.45)', color: '#fff', font: `700 14px ${HEAD}`, outline: 'none',
};

// simple (switch simplify.builder): QUICK | CUSTOM tabs. QUICK is the muscles,
// the time and BUILD WORKOUT; CUSTOM is every setting below. BUILD WORKOUT
// builds the list here (the same generator and set scheme as the workout
// screen), the settings fold into one line above it, and OPEN WORKOUT hands
// that exact list to the workout screen, where START is as before.
export default function FitBuilderSetup({ onBack, onHome, onFightMode, onGenerate, onMaxOut, profileSex, simple = false }) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [chips, setChips] = useState(['CHEST', 'BACK']);
  const [equipment, setEquipment] = useState('BODYWEIGHT');
  const [difficulty, setDifficulty] = useState('NORMAL');
  const [duration, setDuration] = useState(DEFAULT_DURATION);
  const [schemeId, setSchemeId] = useState('auto');
  const [customScheme, setCustomScheme] = useState({ sets: 4, reps: 10, restSeconds: 60 });
  const [cardioAddon, setCardioAddon] = useState(null);
  const [sheet, setSheet] = useState(null); // 'target' | 'equipment' | 'scheme' | 'routines' | 'cardio'
  const [routines, setRoutines] = useState(() => loadRoutines());
  // Spec 11 — one-tap repeat of the last workout with progression baked in.
  // Null when there's no history: the card simply doesn't exist.
  const [trainPlan] = useState(() => trainAgainPlan());
  // GENERATE with zero muscles: shake + tell them why (never a silent no-op).
  const [genNudge, setGenNudge] = useState(false);
  const genNudgeTimer = useRef(0);
  useEffect(() => () => clearTimeout(genNudgeTimer.current), []);
  void onHome;
  const [tab, setTab] = useState('quick');
  const [built, setBuilt] = useState(null); // { cfg, list }
  const [folded, setFolded] = useState(false);

  const sex = String(profileSex || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const equip = EQUIPMENT.find(e => e.id === equipment) || EQUIPMENT[0];
  const scheme = SET_SCHEMES.find(s => s.id === schemeId) || SET_SCHEMES[0];
  const schemeValue = schemeId === 'auto' ? 'Auto · generator picks'
    : schemeId === 'custom' ? `${customScheme.sets}×${customScheme.reps} · ${customScheme.restSeconds}s rest`
      : `${scheme.label} · ${scheme.sub}`;
  const targetValue = chips.length ? chips.map(cap).join(', ') : 'Pick muscles';

  const toggleChip = (id) => setChips(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const buildCfg = (ids, eq, diff) => ({
    muscleGroups: ids.flatMap(id => CHIP_GROUPS[id] || []),
    equipment: eq, difficulty: diff, focus: 'Strength', duration,
    cardioAddon, addCardio: false, setScheme: resolveScheme(schemeId, customScheme),
  });

  const generate = () => {
    if (!chips.length) {
      setGenNudge(true);
      clearTimeout(genNudgeTimer.current);
      genNudgeTimer.current = setTimeout(() => setGenNudge(false), 1800);
      return;
    }
    if (simple) { build(buildCfg(chips, equip.value, cap(difficulty))); return; }
    onGenerate?.(buildCfg(chips, equip.value, cap(difficulty)));
  };
  // simple: the workout is built here and shown in place of the settings.
  const build = (cfg) => { setBuilt({ cfg, list: applySetScheme(generateFitModeWorkout(cfg), cfg.setScheme) }); setFolded(true); };
  const openBuilt = () => onGenerate?.({ ...built.cfg, savedExercises: built.list });

  // Roll the muscles and the gear, keep the athlete's time and difficulty.
  const surprise = () => {
    const n = 1 + Math.floor(Math.random() * 3);
    const ids = [...CHIP_IDS].sort(() => Math.random() - 0.5).slice(0, n);
    const eq = rand(EQUIPMENT);
    setChips(ids); setEquipment(eq.id);
    if (simple) { build(buildCfg(ids, eq.value, cap(difficulty))); return; }
    onGenerate?.(buildCfg(ids, eq.value, cap(difficulty)));
  };

  const cardioSummary = cardioAddon ? summarizeCardioAddon(cardioAddon) : 'Off';

  // The build card (owner's gym art): what the settings will build, with
  // GENERATE inside it, or (simple, QUICK) on its own under the controls.
  const heroCard = (btn) => (
    <section className="fk-hero" style={{
      position: 'relative', borderRadius: 16, overflow: 'hidden', flexShrink: 0,
      border: '1px solid rgba(157,108,255,0.35)', background: '#0D0A18',
      animation: genNudge ? 'wb-shake 0.45s ease' : 'none',
    }}>
      <SafeImage src="/static/fitmode/banner-gym-builder.webp" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%' }}/>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(7,6,12,0.95) 0%, rgba(7,6,12,0.78) 55%, rgba(7,6,12,0.35) 100%)' }}/>
      <div className="wb-hero-in" style={{ position: 'relative', padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.16em', textTransform: 'uppercase', color: VIOLET_TEXT }}>Your build</span>
        <h1 style={{ margin: 0, font: `700 21px ${HEAD}`, lineHeight: 1.1, textTransform: 'uppercase', color: chips.length ? '#fff' : '#f87171', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{chips.length ? targetValue : 'Pick muscles below'}</h1>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Tag>{builderPromisedLabel({ duration, equipment: equip.value, setScheme: resolveScheme(schemeId, customScheme) })}</Tag>
          <Tag>{cap(difficulty)}</Tag>
          <Tag accent>{equip.value}</Tag>
        </div>
        {btn}
      </div>
    </section>
  );
  const nudgeLine = genNudge && (
    <div style={{ textAlign: 'center', font: `600 13px ${BODY}`, color: '#f87171' }}>Pick at least one muscle group.</div>
  );
  const trainAgain = trainPlan && (
    <button type="button" className="wb-again" data-guide="wb-trainagain" onClick={() => onGenerate?.({ ...trainPlan.cfg, savedExercises: trainPlan.exercises })} style={{
      display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 14, cursor: 'pointer', textAlign: 'left', width: '100%',
      background: 'linear-gradient(100deg, rgba(157,108,255,0.18), rgba(242,190,69,0.12) 70%)', border: '1px solid rgba(157,108,255,0.55)',
    }}>
      <Zap size={18} color={GOLD} fill={GOLD} style={{ flexShrink: 0 }}/>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', font: `700 10px ${HEAD}`, letterSpacing: '0.16em', color: VIOLET_TEXT }}>TRAIN AGAIN · <span style={{ color: GOLD }}>PROGRESSION APPLIED</span></span>
        <span style={{ display: 'block', font: `700 15px ${HEAD}`, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>{trainPlan.title}</span>
        <span style={{ display: 'block', font: `500 12px ${BODY}`, color: MUTED, marginTop: 1 }}>{trainPlan.agoPhrase} · {trainPlan.meta}</span>
      </span>
      <ChevronRight size={18} color={GOLD}/>
    </button>
  );
  const settingsCard = (
    <SettingsCard>
      <SettingRow first height={44} guide="wb-muscles" label="Target" value={targetValue} accent={chips.length ? undefined : '#f87171'} onClick={() => setSheet('target')}/>
      <SettingRow height={44} guide="wb-equipment" label="Equipment" value={equip.value} onClick={() => setSheet('equipment')}/>
      <SettingRow height={44} guide="wb-programming" label="Set scheme" value={schemeValue} onClick={() => setSheet('scheme')}/>
      <SettingRow height={44} guide="wb-cardio" label="Cardio" value={cardioSummary} accent={cardioAddon ? GOLD : undefined} onClick={() => setSheet('cardio')}/>
    </SettingsCard>
  );
  const actions = (
    <div className="wb-actions">
      <GhostButton label={<><span className="wb-long">SURPRISE ME</span><span className="wb-short">SURPRISE</span></>} icon={<Shuffle size={16} color={GOLD}/>} onClick={surprise} height={44}/>
      <GhostButton guide="wb-routines" label={<><span className="wb-long">{routines.length ? `ROUTINES · ${routines.length}` : 'ROUTINES'}</span><span className="wb-short">{routines.length ? `ROUTINES ${routines.length}` : 'ROUTINES'}</span></>} icon={<Bookmark size={16} color={VIOLET_TEXT}/>} onClick={() => setSheet('routines')} height={44}/>
      {onMaxOut && (
        <GhostButton guide="wb-maxout" label="MAX OUT" icon={<Flame size={16} color={GOLD}/>} onClick={() => onMaxOut({ equipment, difficulty })} height={44}/>
      )}
    </div>
  );
  const buildBtn = (
    <GoldButton guide="wb-generate" label="BUILD WORKOUT" icon={<Zap size={17} fill="currentColor" strokeWidth={0}/>} onClick={generate} height={48}
      style={{ letterSpacing: '0.16em', fontSize: 15, animation: genNudge ? 'wb-shake 0.45s ease' : 'none' }}/>
  );
  const durIdx = Math.max(0, DURATIONS.indexOf(duration));
  const simpleBody = built && folded ? (
    <div className="wb-simple cc-scale" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--cc-gap, 12px)', padding: '12px 16px 0' }}>
      <button type="button" data-guide="wb-summary" aria-expanded="false" onClick={() => setFolded(false)} className="fk-row" style={{
        flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 48, padding: '6px 12px', boxSizing: 'border-box', textAlign: 'left', cursor: 'pointer',
        borderRadius: 12, background: CARD, border: '1px solid rgba(74,222,128,0.4)',
      }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', font: `700 10px ${HEAD}`, letterSpacing: '0.14em', color: VIOLET_TEXT }}>YOUR SETTINGS · TAP TO CHANGE</span>
          <span style={{ display: 'block', font: `700 13px ${HEAD}`, letterSpacing: '0.04em', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase' }}>{targetValue} · {built.cfg.equipment} · {built.cfg.duration} min</span>
        </span>
        <span aria-hidden="true" style={{ font: `900 14px ${HEAD}`, color: GOLD }}>▾</span>
      </button>
      <section className="wb-rise" data-guide="wb-built" style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', borderRadius: 14, background: CARD, border: '1px solid rgba(74,222,128,0.32)', overflow: 'hidden' }}>
        <div style={{ flexShrink: 0, padding: '10px 14px 6px', font: `700 11px ${HEAD}`, letterSpacing: '0.14em', color: VIOLET_TEXT }}>
          {built.list.length} EXERCISES · ~{builderWorkoutMinutes(built.list)} MIN · {String(built.cfg.difficulty).toUpperCase()}
        </div>
        <ol className="no-scrollbar" style={{ listStyle: 'none', margin: 0, padding: '0 14px 8px', overflowY: 'auto', maxHeight: 'calc(100dvh - 430px)' }}>
          {built.list.map((ex, i) => (
            <li key={`${ex.name}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 'var(--cc-row, 36px)', borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <span style={{ width: 18, font: `700 12px ${HEAD}`, color: MUTED }}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0, font: `600 14px ${BODY}`, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ex.name}</span>
              <span style={{ flexShrink: 0, font: `600 12px ${HEAD}`, color: '#CFC9E4' }}>{ex.sets} × {ex.reps}{sideSuffix(ex.name)}</span>
            </li>
          ))}
        </ol>
      </section>
      <div className="wb-rise" style={{ flexShrink: 0 }}>
        <GoldButton guide="wb-open" label="OPEN WORKOUT" icon={<ChevronRight size={18}/>} onClick={openBuilt} height={50} style={{ letterSpacing: '0.16em', fontSize: 16 }}/>
      </div>
    </div>
  ) : (
    <div className={`wb-simple cc-scale${tab === 'custom' ? ' wb-stack' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--cc-gap, 12px)', padding: '12px 16px 0' }}>
      <FolderTabs label="Workout builder" guide="wb-tabs" active={tab} onPick={setTab} items={[{ id: 'quick', label: 'QUICK' }, { id: 'custom', label: 'CUSTOM' }]}/>
      {tab === 'quick' ? (
        <>
          {heroCard(null)}
          <CompactChips guide="wb-muscles" label="Target muscles" multi value={chips} onPick={toggleChip} options={CHIP_IDS.map((id) => ({ id, label: cap(id) }))}/>
          {/* The muscles picked, lit on the body maps (the TARGET sheet's), as
              tall as the phone leaves room for. */}
          <div aria-hidden="true" style={{ display: 'flex', gap: 9, flexShrink: 0 }}>
            {['front', 'back'].map(v => (
              <BodyMapFigure key={v} v={v} sex={sex} fixed h="max(72px, calc(39dvh - 220px))" spots={chips.flatMap(id => GLOW_MAP[id]?.[v] || [])}/>
            ))}
          </div>
          <CompactSlider guide="wb-duration" label="Time" value={durIdx} min={0} max={DURATIONS.length - 1} text={(i) => `${DURATIONS[i]} MIN`}
            ticks={DURATIONS.map(String)} onCommit={(i) => setDuration(DURATIONS[i])}/>
        </>
      ) : (
        <>
          {trainAgain}
          <SegRow label="Duration" guide="wb-duration" value={duration} onPick={setDuration} height={32} gap={5}
            options={DURATIONS.map(d => ({ id: d, label: d === duration ? `${d} MIN` : String(d) }))}/>
          <SegRow label="Difficulty" guide="wb-difficulty" value={difficulty} onPick={setDifficulty} options={DIFFICULTY} height={32} gap={5}/>
          {settingsCard}
          {actions}
        </>
      )}
      {nudgeLine}
      {buildBtn}
    </div>
  );

  return (
    <PhoneFrame useBrandBg>
      <style dangerouslySetInnerHTML={{ __html: fitKitCSS + builderCSS }}/>
      <Embers count={2}/>
      {simple && <CompactStyle/>}
      <SetupPage scroll={!simple}>
        <SetupHeader title={simple ? 'WORKOUT BUILDER' : 'BUILD WORKOUT'} onBack={onBack} onHelp={() => setHelpOpen(true)}/>
        <div style={{ flexShrink: 0, padding: '0 16px' }}>
          <ModeTabs active="fit" onFight={onFightMode}/>
        </div>
        {simple ? simpleBody : (

        <div className="wb-stack" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px 24px', flex: 1 }}>
          {/* The build card — same banner card as Today's Mission and Quick
              Mission (owner's gym art), with GENERATE inside it like their
              START. It reads back what the settings below will build. */}
          {heroCard((
              <div style={{ marginTop: 2 }}>
                <GoldButton guide="wb-generate" label="GENERATE WORKOUT" icon={<Zap size={17} fill="currentColor" strokeWidth={0}/>} onClick={generate} height={44} style={{ letterSpacing: '0.16em', fontSize: 15 }}/>
              </div>
          ))}

          {/* Spec 11 — TRAIN AGAIN: straight to the generated list with every
              nudge applied. Hidden entirely without history. */}
          {trainPlan && (
            <button type="button" className="wb-again" data-guide="wb-trainagain" onClick={() => onGenerate?.({ ...trainPlan.cfg, savedExercises: trainPlan.exercises })} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 14, cursor: 'pointer', textAlign: 'left', width: '100%',
              background: 'linear-gradient(100deg, rgba(157,108,255,0.18), rgba(242,190,69,0.12) 70%)', border: '1px solid rgba(157,108,255,0.55)',
            }}>
              <Zap size={18} color={GOLD} fill={GOLD} style={{ flexShrink: 0 }}/>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', font: `700 10px ${HEAD}`, letterSpacing: '0.16em', color: VIOLET_TEXT }}>TRAIN AGAIN · <span style={{ color: GOLD }}>PROGRESSION APPLIED</span></span>
                <span style={{ display: 'block', font: `700 15px ${HEAD}`, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>{trainPlan.title}</span>
                <span style={{ display: 'block', font: `500 12px ${BODY}`, color: MUTED, marginTop: 1 }}>{trainPlan.agoPhrase} · {trainPlan.meta}</span>
              </span>
              <ChevronRight size={18} color={GOLD}/>
            </button>
          )}

          <SegRow label="Duration" guide="wb-duration" value={duration} onPick={setDuration} height={34} gap={6}
            options={DURATIONS.map(d => ({ id: d, label: d === duration ? `${d} MIN` : String(d) }))}/>
          <SegRow label="Difficulty" guide="wb-difficulty" value={difficulty} onPick={setDifficulty} options={DIFFICULTY} height={34} gap={6}/>

          <SettingsCard>
            <SettingRow first height={44} guide="wb-muscles" label="Target" value={targetValue} accent={chips.length ? undefined : '#f87171'} onClick={() => setSheet('target')}/>
            <SettingRow height={44} guide="wb-equipment" label="Equipment" value={equip.value} onClick={() => setSheet('equipment')}/>
            <SettingRow height={44} guide="wb-programming" label="Set scheme" value={schemeValue} onClick={() => setSheet('scheme')}/>
            <SettingRow height={44} guide="wb-cardio" label="Cardio" value={cardioSummary} accent={cardioAddon ? GOLD : undefined} onClick={() => setSheet('cardio')}/>
          </SettingsCard>

          {genNudge && (
            <div style={{ textAlign: 'center', font: `600 13px ${BODY}`, color: '#f87171' }}>Pick at least one muscle group.</div>
          )}
          {/* SURPRISE ME and SAVED ROUTINES share one row, like SURPRISE ME /
              ADJUST under the other two cards; MAX OUT (five max-rep
              workouts: your equipment and difficulty pick the list and the
              level, the Mission Library opens on them) runs under them, or
              joins them as a third column on a short phone. */}
          <div className="wb-actions">
            <GhostButton label={<><span className="wb-long">SURPRISE ME</span><span className="wb-short">SURPRISE</span></>} icon={<Shuffle size={16} color={GOLD}/>} onClick={surprise} height={44}/>
            <GhostButton guide="wb-routines" label={<><span className="wb-long">{routines.length ? `ROUTINES · ${routines.length}` : 'ROUTINES'}</span><span className="wb-short">{routines.length ? `ROUTINES ${routines.length}` : 'ROUTINES'}</span></>} icon={<Bookmark size={16} color={VIOLET_TEXT}/>} onClick={() => setSheet('routines')} height={44}/>
            {onMaxOut && (
              <GhostButton guide="wb-maxout" label="MAX OUT" icon={<Flame size={16} color={GOLD}/>} onClick={() => onMaxOut({ equipment, difficulty })} height={44}/>
            )}
          </div>
        </div>
        )}
      </SetupPage>

      {sheet === 'target' && (
        <ChoiceSheet title="TARGET MUSCLES" multi options={CHIP_IDS} value={chips} onPick={toggleChip} onClose={() => setSheet(null)}
          note="Tap the groups you want to hit — they light up on the body map. Fewer groups means more volume on each.">
          <div style={{ display: 'flex', gap: 9, marginTop: 14 }}>
            {['front', 'back'].map(v => (
              <BodyMapFigure key={v} v={v} sex={sex} fixed={simple} spots={chips.flatMap(id => GLOW_MAP[id]?.[v] || [])}/>
            ))}
          </div>
        </ChoiceSheet>
      )}
      {sheet === 'equipment' && (
        <ChoiceSheet title="EQUIPMENT" options={EQUIPMENT} value={equipment} onPick={setEquipment} onClose={() => setSheet(null)}
          note={EQUIPMENT.find(e => e.id === equipment)?.note}/>
      )}
      {sheet === 'scheme' && (
        <ChoiceSheet title="SET SCHEME" options={SET_SCHEMES.map(s => ({ id: s.id, label: s.id === 'custom' ? 'CUSTOM' : `${s.label} · ${s.sub}` }))} value={schemeId} onPick={setSchemeId} onClose={() => setSheet(null)}
          note="Applied to every weighted lift. AUTO lets the generator pick; bodyweight moves keep their own numbers either way.">
          {schemeId === 'custom' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              {[['SETS', 'sets', 1, 8], ['REPS', 'reps', 1, 50], ['REST s', 'restSeconds', 15, 300]].map(([lab, key, min, max]) => (
                <div key={key} style={{ flex: 1 }}>
                  <Label style={{ marginBottom: 5 }}>{lab}</Label>
                  <input type="number" inputMode="numeric" value={customScheme[key]} aria-label={lab}
                    onChange={e => { const n = Math.max(min, Math.min(max, parseInt(e.target.value, 10) || min)); setCustomScheme(cs => ({ ...cs, [key]: n })); }}
                    style={numInput}/>
                </div>
              ))}
            </div>
          )}
        </ChoiceSheet>
      )}
      {sheet === 'routines' && (
        <BottomSheet variant="float" title="SAVED ROUTINES" accent={GOLD} onClose={() => setSheet(null)} maxHeight="72dvh">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ font: `500 13px ${BODY}`, color: MUTED }}>Tap a routine to load it exactly as you saved it.</span>
            <span style={{ font: `700 11px ${HEAD}`, color: routines.length >= MAX_ROUTINES ? '#f87171' : GOLD }}>{routines.length}/{MAX_ROUTINES}</span>
          </div>
          {routines.length === 0 ? (
            <div style={{ borderRadius: 12, border: '1px dashed rgba(157,108,255,0.35)', padding: '14px 12px', font: `500 13px ${BODY}`, color: MUTED }}>
              No saved routines yet — generate a workout and tap SAVE ROUTINE on its list.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {routines.map(r => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, borderRadius: 12, border: `1px solid ${CARD_BORDER}`, background: CARD, padding: '10px 12px' }}>
                  <button type="button" onClick={() => onGenerate?.({ ...r.cfg, savedExercises: r.exercises })} style={{ flex: 1, minWidth: 0, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0, color: '#fff' }}>
                    <span style={{ display: 'block', font: `700 14px ${HEAD}`, letterSpacing: '0.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                    <span style={{ display: 'block', font: `500 12px ${BODY}`, color: MUTED, marginTop: 2 }}>{r.exercises?.length || 0} exercises · {r.cfg?.equipment || ''} · {r.cfg?.difficulty || ''}</span>
                  </button>
                  <button type="button" onClick={() => setRoutines(list => { deleteRoutine(r.id); return list.filter(x => x.id !== r.id); })} aria-label={`Delete ${r.name}`}
                    style={{ width: 30, height: 30, borderRadius: 8, cursor: 'pointer', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><X size={14}/></button>
                </div>
              ))}
            </div>
          )}
        </BottomSheet>
      )}
      {sheet === 'cardio' && (
        <AddCardioSheet
          context={{ source: 'Workout Builder', difficulty: cap(difficulty), durationMin: duration }}
          initialAddon={cardioAddon}
          onAdd={(addon) => { setCardioAddon(addon); setSheet(null); }}
          onClose={() => setSheet(null)}
        />
      )}
      {helpOpen && <ScreenGuide steps={simple ? withBuilder(SCREEN_GUIDES.workout_builder, { tab, built: !!built && folded }) : SCREEN_GUIDES.workout_builder} onClose={() => setHelpOpen(false)}/>}
    </PhoneFrame>
  );
}
