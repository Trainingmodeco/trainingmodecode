import { useState, useMemo, useEffect, useRef } from 'react';
import PhoneFrame from './PhoneFrame';
import TrainingHeader from './TrainingHeader';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES } from './shared/screenGuides';
import Embers from './Embers';
import { C } from './Styles';
import { CADENCE_PRESETS } from './shared/CadenceSlider';
import { summarizeCardioAddon } from './data/cardioAddon';
import AddCardioSheet from './AddCardioSheet';
import { loadWarmup, saveWarmup } from './shared/WarmupRow';
import { StepperRow } from './shared/Stepper';
import DisciplineTabs, { useDiscipline } from './shared/DisciplineTabs';
import { ChevronDown } from 'lucide-react';
import { primeSpeech, setVoiceGender, warmCoachLines } from './voiceCoach';
import { unlockAudio } from './data/audioEngine';
import { generateCombatConditioningMission, CC_WARMUP_CHOICES, CC_WARMUP_DEFAULT, snapCcWarmup } from './data/combatConditioningGenerator';
import CcDrillTile, { ccDose } from './shared/CcDrillTile';
import { CC_PRISON_ROUTINES } from './data/combatConditioningData';
import { isOwnerPreview } from './data/concepts';

const GOLD = C.gold;
const RED = '#ef4444';
const GOLD_UI = '#F2BE45';
const HERO_ART = '/static/hub/combat-hero.webp';

// The shared tabs offer four disciplines; the conditioning generator has
// three styles, with Kickboxing and Muay Thai as one. Mapping here keeps the
// generator untouched: both tabs give the same kick-and-knee pool they
// always did.
const ccStyleFor = (discipline) =>
  (discipline === 'Kickboxing' || discipline === 'Muay Thai') ? 'Kickboxing / Muay Thai'
    : discipline === 'MMA' ? 'MMA' : 'Boxing';

// Four circuit presets. Each carries the defaults the caller expects on
// select. focus + blend feed the generator; the rest seed the customize
// controls so they read as the tile's shape and can still be overridden.
const PRESETS = [
  {
    id: 'gas-tank',
    label: 'GAS TANK',
    focusLabel: 'Conditioning',
    focusShort: 'Endurance',
    icon: '🔥',
    tint: '#ff5a2a',
    desc: 'Bag work + bursts. Build fight endurance.',
    defaults: { rounds: 5, workSec: 40, restSec: 15, difficulty: 'Normal', equipment: 'BAG', blend: 50 },
  },
  {
    id: 'power',
    label: 'POWER & EXPLOSION',
    focusLabel: 'Power',
    focusShort: 'Power',
    icon: '💥',
    tint: '#ff3448',
    desc: 'Plyo + strikes for knockout force.',
    defaults: { rounds: 5, workSec: 30, restSec: 30, difficulty: 'Hard', equipment: 'NONE', blend: 40 },
  },
  {
    id: 'strike-strength',
    label: 'STRIKE & STRENGTH',
    focusLabel: 'Strength',
    focusShort: 'Strength',
    icon: '🥊',
    tint: '#a855f7',
    desc: 'Alternating combos + resistance.',
    defaults: { rounds: 5, workSec: 45, restSec: 20, difficulty: 'Normal', equipment: 'WEIGHTS', blend: 65 },
  },
  {
    id: 'fight-athlete',
    label: 'FIGHT ATHLETE',
    focusLabel: 'Athletic',
    focusShort: 'Athletic',
    icon: '🏃',
    tint: '#a855f7',
    desc: 'Full body. High output. No limits.',
    defaults: { rounds: 5, workSec: 40, restSec: 20, difficulty: 'Hard', equipment: 'BAG', blend: 55 },
  },
];
// The owner's PRISON FIGHTER routines (data/combatConditioningData CC_PRISON_ROUTINES):
// 3 minutes on the bag, then a 20/20/20/10/10 calisthenics circuit, every round. Each is
// a preset of its own, set beside the one it is closest to; a gold edge and a
// "80 REPS · BAG" line tell them apart. Held back for the owner's phone
// (tm_owner_preview) until it ships: PRISON_ROW opens them for everyone.
const PRISON_ROW = false;
const PRISON_ICONS = { 'prison-classic': '⛓️', 'prison-blitz': '⚡', 'prison-kickstorm': '🦵', 'prison-gauntlet': '🔱', 'prison-mma': '🤼' };
const PRISON_PRESETS = CC_PRISON_ROUTINES.map((r) => ({
  id: r.id,
  prison: true,
  label: r.title.toUpperCase(),
  tileLabel: r.id === 'prison-classic' ? 'PRISON CLASSIC' : r.title.toUpperCase(),
  focusLabel: 'Prison Fighter',
  focusShort: '3:00 bag · 80 reps',
  icon: PRISON_ICONS[r.id] || '⛓️',
  tint: GOLD_UI,
  desc: '3 min bag, then 80 reps.',
  defaults: { rounds: 10, workSec: 180, restSec: 0, difficulty: 'Hard', equipment: 'BAG', blend: 50 },
}));
// Nine across three rows: each routine next to the preset it is closest to (owner, 2026-12-17).
const PRESET_ORDER = ['gas-tank', 'prison-classic', 'prison-blitz', 'power', 'strike-strength', 'prison-kickstorm', 'prison-gauntlet', 'fight-athlete', 'prison-mma'];
const ALL_PRESETS = PRESET_ORDER.map((id) => [...PRESETS, ...PRISON_PRESETS].find((p) => p.id === id));
function getPreset(id) { return ALL_PRESETS.find(p => p.id === id); }
const isPrisonId = (id) => !!id && String(id).startsWith('prison-');

// Intensity climbs from soft blue to deep red, and the top two carry a bolt,
// so how hard a circuit is reads before the word. Only the selected option
// wears its colour. `color` is the accent the hero banner uses for the level.
const INTENSITIES = [
  { id: 'Easy',     label: 'LOW',    color: '#8FB4FF', short: 'Low' },
  { id: 'Normal',   label: 'MED',    color: '#6E9BFF', short: 'Medium' },
  { id: 'Hard',     label: 'HIGH',   color: '#F2BE45', short: 'High' },
  { id: 'Advanced', label: 'SAVAGE', color: '#FDE047', short: 'Savage' },
];
function getIntensity(id) { return INTENSITIES.find(i => i.id === id) || INTENSITIES[1]; }
const INTENSITY_ON = {
  Easy: { bg: 'rgba(143,180,255,0.16)', border: '#8FB4FF', color: '#E3ECFF', shadow: '0 0 12px rgba(143,180,255,0.35)' },
  Normal: { bg: 'linear-gradient(180deg,#4F8BFF,#2458E0)', border: '#6E9BFF', color: '#FFFFFF', shadow: '0 0 14px rgba(61,123,255,0.6)' },
  Hard: { bg: 'linear-gradient(180deg,#F87171,#DC2626 55%,#991B1B)', border: '#F2BE45', color: '#FFFFFF', shadow: '0 0 14px rgba(239,68,68,0.6)', bolt: true },
  Advanced: { bg: 'linear-gradient(180deg,#EF4444,#991B1B 60%,#450A0A)', border: '#FDE047', color: '#FDE047', shadow: '0 0 16px rgba(239,68,68,0.8), 0 0 10px rgba(242,190,69,0.6)', bolt: true },
};
const OPT_OFF = { bg: '#0F1328', border: 'rgba(143,180,255,0.2)', color: '#A9B4D6', shadow: 'none' };
const OPT_SELECTED = { bg: 'rgba(61,123,255,0.28)', border: '#3D7BFF', color: '#FFFFFF', shadow: '0 0 12px rgba(61,123,255,0.45)' };

const EQUIPMENT = [
  { id: 'NONE', label: 'NONE' },
  { id: 'BAG', label: 'BAG' },
  { id: 'WEIGHTS', label: 'WEIGHTS' },
];
const EQUIPMENT_TIER = { NONE: 'Bodyweight', BAG: 'Bags & Combat Gear', WEIGHTS: 'Basic Gym' };

// WARM-UP: exactly four lengths, OFF / 5 / 10 / 15 minutes (data/
// combatConditioningGenerator CC_WARMUP_CHOICES), 5 for an athlete who never chose.
// A stepper inside Customize like ROUNDS (owner, 2026-12-09): − and + move by 5, and
// a typed length snaps to the nearest choice (an empty field keeps the old one).
const WARMUP_MIN = CC_WARMUP_CHOICES[0];
const WARMUP_MAX = CC_WARMUP_CHOICES[CC_WARMUP_CHOICES.length - 1];
const warmupShown = (m) => (m === 0 ? 'OFF' : String(m));
const warmupTyped = (s) => { const n = parseInt(s, 10); return Number.isFinite(n) ? snapCcWarmup(n) : NaN; };

// The whole setup is one screen (owner, 2026-12-09: no sliding up and down). The
// rows of Customize are 36px; the page stops above the BETA / resume row over the
// tab bar (ScreenRouter BETA_ROW_TOP), and START is pinned at its foot.
const ROW_H = 36;
const BOTTOM_LANE = 'calc(max(88px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';

// The circuit's own minutes (no warm-up, no cardio): what the generator is given,
// so a warm-up or cardio pick never changes which drills are dealt.
const circuitMinutes = (rounds, workSec, restSec) =>
  Math.max(1, Math.round((rounds * workSec + Math.max(0, rounds - 1) * restSec) / 60));

const setupCSS = `
.cc-tap { transition: transform 0.15s ease, box-shadow 0.2s ease, border-color 0.2s ease, background 0.2s ease; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.cc-tap:hover { filter: brightness(1.08); }
.cc-tap:active { transform: scale(0.97); }
.cc-preset:active { transform: scale(0.96); }
.cc-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.cc-scroll::-webkit-scrollbar { display: none; }
.cc-rows { scrollbar-width: thin; scrollbar-color: rgba(143,180,255,0.3) transparent; }
.cc-opt, .cc-custom { transition: border-color .18s ease, box-shadow .18s ease; }
.cc-opt:hover, .cc-opt:focus-visible, .cc-custom:hover, .cc-custom:focus-visible { border-color: #F2BE45 !important; }
/* A short phone: START drops its subline and the hero its tag row (the stats
   under the art say the same). */
@media (max-height: 700px) { .cc-start-sub, .cc-hero-tag { display: none !important; } }
`;

const Bolt = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 11, height: 11, fill: 'currentColor', flexShrink: 0 }}><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>
);

// One Customize row: label, then the options as equal buttons. Same 36px,
// red-bordered row as the timing steppers under it, so the panel reads as one
// stack.
function OptionRow({ label, options, value, onChange, styleFor }) {
  return (
    <div style={{ height: ROW_H, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, padding: '0 5px 0 14px', borderRadius: 12, background: '#0B0F22', border: '1px solid rgba(239,68,68,0.32)' }}>
      <span style={{ width: 84, flexShrink: 0, font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#fff' }}>{label}</span>
      <div role="radiogroup" aria-label={label} style={{ flex: 1, display: 'flex', gap: 4, minWidth: 0 }}>
        {options.map(o => {
          const on = o.id === value;
          const s = styleFor(o, on);
          return (
            <button key={o.id} type="button" role="radio" aria-checked={on} className="cc-opt" onClick={() => onChange(o.id)} style={{
              flex: 1, minWidth: 0, height: ROW_H - 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3,
              borderRadius: 8, background: s.bg, border: `1px solid ${s.border}`, color: s.color, boxShadow: s.shadow,
              font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', cursor: 'pointer', padding: '0 2px',
            }}>{s.bolt && <Bolt/>}{o.label}</button>
          );
        })}
      </div>
    </div>
  );
}

function CombatHeroBanner({ preset, rounds, difficulty, durationMin, warmupMin }) {
  const intensity = getIntensity(difficulty);
  const summaryLine = preset
    ? `${preset.label} · ${rounds} ROUNDS · ${intensity.label}`
    : 'PICK A CIRCUIT BELOW';

  return (
    <div style={{
      borderRadius: 12,
      overflow: 'hidden',
      border: '1px solid rgba(168,85,247,0.35)',
      boxShadow: '0 6px 22px rgba(0,0,0,0.55), 0 0 22px rgba(168,85,247,0.15)',
      background: '#0a0116',
      // The one piece of the page that gives way on a short phone: the art
      // shrinks (never under 64px) so the rest and START still fit.
      flex: '0 1 auto', minHeight: 0,
      display: 'flex', flexDirection: 'column',
    }}>
    <div style={{
      position: 'relative',
      // Match the artwork's own 3:1 ratio (2172 x 724) so both baked-in
      // titles — CONDITION HARDER on the left and NEXT ROUND · GO FOR
      // BROKE on the right — sit inside the frame without either side
      // getting cropped away. Shorter than that, the centre crop keeps both
      // titles: they sit in the middle half of the art.
      aspectRatio: '2172 / 724',
      flex: '0 1 auto', minHeight: 64,
    }}>
      <img
        src={HERO_ART}
        alt=""
        aria-hidden="true"
        style={{
          position: 'absolute', inset: 0,
          width: '100%', height: '100%',
          // The banner container is 3:1 (the artwork's own ratio), so cover
          // needs no bias — the whole picture fits and neither edge crops.
          objectFit: 'cover', objectPosition: 'center center',
          pointerEvents: 'none',
        }}
      />
      {/* Slight dim + a violet wash to tie the banner to the app frame.
          The CONDITION HARDER / NEXT ROUND GO FOR BROKE text lives inside
          the artwork, so nothing here overlays it — just a soft tint. */}
      <div aria-hidden="true" style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(180deg, rgba(60,10,100,0.10) 0%, rgba(30,4,60,0.18) 100%)',
        mixBlendMode: 'multiply',
      }}/>
      <div aria-hidden="true" style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(ellipse at 50% 50%, rgba(88,28,135,0.18) 0%, rgba(6,0,18,0.05) 55%, rgba(6,0,18,0.35) 100%)',
      }}/>

      <div style={{
        position: 'relative', zIndex: 2,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        height: '100%',
        padding: '7px 11px',
        color: '#fff',
      }}>
        <div className="cc-hero-tag" style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <span style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 6.5,
            color: '#ff9a9a',
            border: '1px solid rgba(239,68,68,0.6)', borderRadius: 4,
            padding: '2.5px 6px', letterSpacing: '0.14em', flexShrink: 0,
            background: 'rgba(20,4,10,0.55)',
            backdropFilter: 'blur(3px)',
            WebkitBackdropFilter: 'blur(3px)',
          }}>HYBRID</span>
          <span style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8,
            color: '#ffd7d7', letterSpacing: '0.08em',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
            textShadow: '0 1px 6px rgba(0,0,0,0.9)',
          }}>{summaryLine}</span>
        </div>

      </div>
    </div>
        {/* The stats sit in a strip UNDER the art, not on it: laid over the
            bottom third they covered the baked-in HARDER. */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 5,
          padding: 5,
          flexShrink: 0,
          borderTop: '1px solid rgba(168,85,247,0.25)',
        }}>
          <HeroStat icon={preset ? preset.icon : '🎯'} label={preset ? preset.label.split(' ')[0] : 'PICK'} sub={preset ? preset.focusShort : 'Below'} accent={preset ? preset.tint : C.faint}/>
          <HeroStat icon="▮▮▮" label={`${rounds} ROUNDS`} sub={intensity.short} accent={intensity.color}/>
          {/* The warm-up shows here, without a control: every circuit opens with
              one (5 minutes unless changed in Customize), and the time counts it. */}
          <HeroStat guide="ccs-warmup" icon="⏱" label={`~${durationMin} MIN`} sub={warmupMin > 0 ? `Incl. ${warmupMin} min warm-up` : 'Est. time'} accent={GOLD}/>
        </div>
    </div>
  );
}

function HeroStat({ icon, label, sub, accent, guide }) {
  return (
    <div data-guide={guide} style={{
      background: 'rgba(6,0,18,0.72)',
      border: `1px solid ${accent}55`,
      borderRadius: 7,
      padding: '4px 6px',
      display: 'flex', alignItems: 'center', gap: 5,
      minWidth: 0,
    }}>
      <span style={{
        color: accent,
        fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 10,
        flexShrink: 0,
      }}>{icon}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{
          fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 7.5,
          color: '#fff', letterSpacing: '0.03em',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{label}</div>
        <div style={{
          fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 7.5,
          color: '#c4a4d8', marginTop: 0,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{sub}</div>
      </div>
    </div>
  );
}

// ── Presets row (four across, one line) ────────────────────────────────
function CircuitPresetSelector({ selected, onSelect, compact, presets = PRESETS }) {
  const tiles = presets.length > 4;
  // Nine presets with Customize open: one row that slides sideways (the page keeps
  // its height), opened on the picked one.
  const strip = tiles && compact;
  const stripRef = useRef(null);
  useEffect(() => {
    const box = stripRef.current;
    const on = box && box.querySelector('[aria-pressed="true"]');
    if (on) box.scrollLeft = Math.max(0, on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2);
  }, [strip, selected]);
  if (strip) {
    return (
      <div ref={stripRef} className="cc-scroll" style={{ display: 'flex', gap: 4, overflowX: 'auto', overflowY: 'hidden', position: 'relative' }}>
        {presets.map(p => (
          <div key={p.id} style={{ flex: '0 0 104px' }}>
            <PresetTile preset={p} active={selected === p.id} onSelect={() => onSelect(p.id)} compact/>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div>
      {/* The title steps aside with the hero while Customize is open. */}
      {!compact && <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 5 }}>
        <div style={{
          fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 11,
          color: '#fff', letterSpacing: '0.08em',
        }}>CIRCUIT PRESETS</div>
        <div style={{
          fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 8,
          color: C.faint, letterSpacing: '0.14em', whiteSpace: 'nowrap',
        }}>PICK A WORKOUT. GET TO WORK. ›</div>
      </div>}
      <div style={{
        display: 'grid',
        // minmax(0, ..) so a long name wraps inside its card instead of
        // pushing the row past the 16 px gutter on a 320 px phone. Nine presets
        // (the Prison routines shown) sit three across, as short tiles.
        gridTemplateColumns: tiles ? 'repeat(3, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
        gap: tiles ? 4 : 5,
      }}>
        {presets.map(p => (
          tiles
            ? <PresetTile key={p.id} preset={p} active={selected === p.id} onSelect={() => onSelect(p.id)} compact={compact}/>
            : <PresetCard key={p.id} preset={p} active={selected === p.id} onSelect={() => onSelect(p.id)} compact={compact}/>
        ))}
      </div>
    </div>
  );
}

// A preset as a short tile (nine presets, three across): icon, name, and one line
// under it. A Prison routine wears a gold edge and says "80 REPS · BAG".
function PresetTile({ preset, active, onSelect, compact }) {
  const gold = preset.prison;
  return (
    <button
      type="button"
      className="cc-tap cc-preset"
      onClick={onSelect}
      aria-pressed={active}
      aria-label={`${preset.label} — ${preset.desc}`}
      data-cc-preset={preset.id}
      style={{
        position: 'relative', borderRadius: 9, cursor: 'pointer', textAlign: 'left', width: '100%',
        height: compact ? 34 : 42, padding: '0 6px', minWidth: 0,
        background: active ? 'linear-gradient(160deg, rgba(239,68,68,0.14) 0%, rgba(8,2,18,0.9) 70%)' : gold ? 'linear-gradient(160deg, rgba(242,190,69,0.10) 0%, rgba(16,4,30,0.85) 70%)' : 'rgba(16,4,30,0.8)',
        border: active ? `1.5px solid ${RED}` : `1px solid ${gold ? 'rgba(242,190,69,0.55)' : 'rgba(168,85,247,0.3)'}`,
        boxShadow: active ? '0 0 14px rgba(239,68,68,0.4), inset 0 0 22px rgba(239,68,68,0.08)' : 'none',
        color: '#fff', display: 'flex', alignItems: 'center', gap: 5,
      }}
    >
      <span aria-hidden="true" style={{ fontSize: compact ? 13 : 15, lineHeight: 1, flexShrink: 0, filter: active ? 'drop-shadow(0 0 8px rgba(239,68,68,0.55))' : 'none' }}>{preset.icon}</span>
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{
          fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 8, lineHeight: 1.1, letterSpacing: '0.01em',
          color: active ? '#ff9a9a' : '#fff', overflowWrap: 'anywhere',
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{preset.tileLabel || preset.label}</span>
        {!compact && (
          <span style={{
            fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 6, letterSpacing: '0.08em',
            color: gold ? GOLD_UI : '#a89bc8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>{gold ? '80 REPS · BAG' : preset.focusShort.toUpperCase()}</span>
        )}
      </span>
    </button>
  );
}

function PresetCard({ preset, active, onSelect, compact }) {
  return (
    <button
      type="button"
      className="cc-tap cc-preset"
      onClick={onSelect}
      aria-pressed={active}
      aria-label={compact ? `${preset.label} — ${preset.desc}` : undefined}
      style={{
        position: 'relative',
        borderRadius: 10,
        cursor: 'pointer',
        textAlign: 'center',
        padding: compact ? '6px 4px' : '10px 4px 8px',
        minHeight: compact ? 50 : 122,
        justifyContent: compact ? 'center' : undefined,
        background: active
          ? `linear-gradient(160deg, rgba(239,68,68,0.14) 0%, rgba(8,2,18,0.9) 70%)`
          : 'rgba(16,4,30,0.8)',
        border: active ? `1.5px solid ${RED}` : '1px solid rgba(168,85,247,0.3)',
        boxShadow: active
          ? `0 0 14px rgba(239,68,68,0.4), inset 0 0 22px rgba(239,68,68,0.08)`
          : 'none',
        color: '#fff',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
      }}
    >
      {active && (
        <span aria-hidden="true" style={{
          position: 'absolute', top: 5, right: 5,
          width: 15, height: 15, borderRadius: '50%',
          background: RED, color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 8,
          boxShadow: '0 0 8px rgba(239,68,68,0.55)',
        }}>✓</span>
      )}
      <span style={{
        fontSize: compact ? 15 : 20, lineHeight: 1,
        filter: active ? 'drop-shadow(0 0 8px rgba(239,68,68,0.55))' : 'none',
      }}>{preset.icon}</span>
      <span style={{
        fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9,
        color: active ? '#ff9a9a' : '#fff', letterSpacing: '0.02em', lineHeight: 1.1,
        padding: '0 2px', maxWidth: '100%', overflowWrap: 'anywhere',
      }}>{preset.label}</span>
      {!compact && (
        <>
          <span style={{
            fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 8.5,
            color: '#a89bc8', lineHeight: 1.22, flex: 1,
            padding: '0 2px',
          }}>{preset.desc}</span>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 3,
            marginTop: 1,
            fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 6.5,
            color: active ? '#ff9a9a' : '#c4a4d8',
            letterSpacing: '0.12em',
          }}>
            <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', border: `1.4px solid ${active ? RED : preset.tint}`, background: 'transparent' }}/>
            {preset.defaults.rounds} R · {preset.focusLabel.toUpperCase()}
          </span>
        </>
      )}
    </button>
  );
}

// ── The circuit's workouts ─────────────────────────────────────────────
// One 36px row: folded, every drill's name on it (cut short with …) and the count;
// tapped open, the count and rounds, then one row per drill: its place, its loop
// thumbnail (or the drill tile's own look), its name and its reps or seconds, in a
// short scroll area.
function WorkoutsList({ mission, open, onToggle }) {
  const drills = mission.drills || [];
  return (
    <div data-guide="ccs-workouts" data-testid="cc-workouts" style={{
      flexShrink: 0, borderRadius: 12, background: '#0B0F22', border: '1px solid rgba(239,68,68,0.32)', overflow: 'hidden',
    }}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="cc-workout-rows" aria-label={`Workouts, ${drills.length} drills`} className="cc-custom" style={{
        width: '100%', height: ROW_H, display: 'flex', alignItems: 'center', gap: 8,
        padding: '0 12px 0 14px', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', textAlign: 'left',
      }}>
        <span style={{ flexShrink: 0, font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.12em' }}>WORKOUTS</span>
        {open ? (
          <span style={{ flex: 1, minWidth: 0, font: "600 10px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#8E98BC', whiteSpace: 'nowrap' }}>
            {drills.length} DRILLS · {mission.totalRounds} ROUNDS
          </span>
        ) : (
          <>
            <span data-cc-names="true" style={{
              flex: 1, minWidth: 0, font: "600 12px 'Rajdhani',sans-serif", color: '#C9CFEA', lineHeight: 1.25,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{drills.map((d) => d.name).join(' · ')}</span>
            <span style={{ flexShrink: 0, font: "600 10px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#8E98BC', whiteSpace: 'nowrap' }}>{drills.length} DRILLS</span>
          </>
        )}
        <ChevronDown size={16} color="#8FB4FF" style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}/>
      </button>
      {open && (
        <ol id="cc-workout-rows" aria-label="The circuit's workouts" className="cc-rows" style={{
          listStyle: 'none', margin: 0, padding: '0 8px 8px', display: 'flex', flexDirection: 'column', gap: 5,
          maxHeight: 196, overflowY: 'auto', overflowX: 'hidden',
        }}>
          {drills.map((d, i) => (
            <li key={`${i}-${d.name}`} data-cc-drill={d.name} style={{
              display: 'flex', alignItems: 'center', gap: 9, minHeight: 50, padding: '4px 8px 4px 4px', borderRadius: 9,
              background: 'rgba(15,19,40,0.9)', border: '1px solid rgba(143,180,255,0.14)',
            }}>
              <span style={{ width: 14, flexShrink: 0, textAlign: 'center', font: "700 10px 'Orbitron',sans-serif", color: '#8E98BC' }}>{i + 1}</span>
              <CcDrillTile drill={d} size={42}/>
              <span style={{
                flex: 1, minWidth: 0, font: "700 13px 'Rajdhani',sans-serif", color: '#fff', lineHeight: 1.15,
                overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
              }}>{d.name}</span>
              <span style={{ flexShrink: 0, font: "700 11px 'Orbitron',sans-serif", letterSpacing: '0.06em', color: '#F2BE45', whiteSpace: 'nowrap' }}>{ccDose(d)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// ── Main screen ─────────────────────────────────────────────────────────
export default function CombatConditioningSetup({ onBack, onStart, onCardioOnly: _onCardioOnly, profile: _profile, initialPreset = null }) {
  const [helpOpen, setHelpOpen] = useState(false);
  // The discipline is the shared one from the tabs (and the Fight hub), not a
  // separate pick buried in Customize.
  const [disc, pickDisc] = useDiscipline();
  const style = ccStyleFor(disc);
  const [difficulty, setDifficulty] = useState('Normal');
  const [rounds, setRounds] = useState(5);
  const [workSec, setWorkSec] = useState(40);
  const [restSec, setRestSec] = useState(15);
  const [focus, setFocus] = useState(null); // §8 — nothing preselected on mount
  const [equipment, setEquipment] = useState('NONE');
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const cadencePreset = 'moderate';
  const cadenceMs = CADENCE_PRESETS.moderate;
  const [cardioAddon, setCardioAddon] = useState(null);
  const [cardioSheetOpen, setCardioSheetOpen] = useState(false);
  const [warmupMin, setWarmupMinState] = useState(() => snapCcWarmup(loadWarmup('combatConditioning', CC_WARMUP_DEFAULT)));
  const setWarmupMin = (m) => { const v = snapCcWarmup(m); saveWarmup('combatConditioning', v); setWarmupMinState(v); };
  // Folded by default, so START stays on the first screen: the header still names every drill.
  const [listOpen, setListOpen] = useState(false);
  const [prisonRow] = useState(() => PRISON_ROW || isOwnerPreview());

  const scrollRef = useRef(null);
  useEffect(() => {
    scrollRef.current?.scrollTo?.({ top: 0 });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  }, []);

  const preset = useMemo(() => getPreset(focus), [focus]);
  const isPrison = isPrisonId(focus);
  // The generator's own focus: a Prison routine is focus 'prison' plus its id.
  const genFocus = isPrison ? 'prison' : focus;
  const hasPreset = !!preset;
  const open = hasPreset && customizeOpen;

  // Warm-up + work × rounds + rest × (rounds-1) + cardio addon minutes,
  // rounded up to whole minutes so the banner reads what the timer will run.
  const plainMin = useMemo(() => {
    const restBetween = Math.max(0, rounds - 1) * restSec;
    const work = rounds * workSec;
    const cardioMin = cardioAddon?.enabled ? Math.max(0, Number(cardioAddon.durationMin) || 0) : 0;
    const total = warmupMin * 60 + work + restBetween + cardioMin * 60;
    return Math.max(1, Math.round(total / 60));
  }, [warmupMin, rounds, workSec, restSec, cardioAddon]);

  // Picking a circuit loads its defaults but leaves Customize shut: the
  // preset is a complete workout, and most people should just start it.
  const handleSelectPreset = (id) => {
    setFocus(id);
    const d = getPreset(id)?.defaults;
    if (d) {
      setRounds(d.rounds);
      setWorkSec(d.workSec);
      setRestSec(d.restSec);
      setDifficulty(d.difficulty);
      setEquipment(d.equipment);
    }
  };

  // The Combat Conditioning comeback's START GAS TANK lands here with its
  // circuit picked, exactly as if it had been tapped.
  useEffect(() => {
    if (initialPreset && getPreset(initialPreset)) handleSelectPreset(initialPreset);
    // Mount-only: the opener's choice, not a subscription to it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The workouts of the picked circuit are dealt HERE, once, and again only when a
  // setting that changes them changes. START hands this same mission to the player
  // (App.goCombatCondActive), so the list on screen is exactly what runs.
  const circuitMin = circuitMinutes(rounds, workSec, restSec);
  const dealKey = hasPreset ? [style, focus, difficulty, equipment, rounds, workSec, restSec, ].join('|') : null;
  const [deal, setDeal] = useState(null);
  useEffect(() => {
    if (!dealKey) return;
    setDeal((d) => (d && d.key === dealKey ? d : {
      key: dealKey,
      mission: generateCombatConditioningMission({
        style, duration: circuitMin, difficulty,
        equipment: EQUIPMENT_TIER[equipment] || 'Any',
        format: 'Auto', focus: genFocus, rounds, workSec, restSec,
        voiceOn: true, formPreviewOn: true, cadenceCount: true, cadenceMs,
        ...(isPrison ? { routine: focus } : {}),
      }),
    }));
    // dealKey holds every input the generator reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealKey]);
  const mission = deal && deal.key === dealKey ? deal.mission : null;
  // A Prison Fighter round is 3:00 on the bag plus the counted circuit, so its time is
  // the routine's own estimate (data/combatConditioningGenerator prisonRoutineMission).
  const durationMin = isPrison && mission
    ? warmupMin + mission.estimatedMinutes + (cardioAddon?.enabled ? Math.max(0, Number(cardioAddon.durationMin) || 0) : 0)
    : plainMin;

  // The coach's first lines, decoded now so they play from the recorded voice the
  // moment START is tapped (warmCoachLines takes the first 48 clips, in order):
  // the warm-up's opening, the circuit's opening, the first drill and its count,
  // then every other drill's call and the rest call into it.
  useEffect(() => {
    if (!mission) return;
    const d0 = mission.drills[0];
    const start = (d) => (d.workType === 'timed' ? `${d.name}. ${d.workSeconds || 30} seconds. Ready. Begin.` : `${d.name}. ${d.reps || 10} reps. On my count. Begin.`);
    const lines = [];
    if (warmupMin > 0) lines.push(`Warm up. ${warmupMin} minutes. Stretch and get loose.`);
    lines.push(`Combat Conditioning started. ${mission.style} conditioning. Round 1.`);
    if (d0) {
      lines.push(start(d0));
      if (d0.workType === 'reps') for (let i = 1; i <= (d0.reps || 10); i++) lines.push(String(i));
    }
    mission.drills.slice(1).forEach((d) => { lines.push(start(d)); lines.push(d.name); });
    setVoiceGender(_profile?.voiceCoach || 'FEMALE');
    warmCoachLines(lines);
  }, [mission, warmupMin, _profile?.voiceCoach]);

  const canStart = hasPreset;
  const handleStart = () => {
    if (!hasPreset) return;
    // START CIRCUIT is the tap that gives the page its user activation: claim
    // audio and warm the speech engine here, not in a mount effect after the
    // warm-up (voice audit CCA-1). Fire-and-forget: the player primes again.
    unlockAudio();
    setVoiceGender(_profile?.voiceCoach || 'FEMALE');
    primeSpeech().catch(() => {});
    onStart({
      style, duration: durationMin, difficulty,
      equipment: EQUIPMENT_TIER[equipment] || 'Any',
      format: 'Auto',
      voiceOn: true, formPreviewOn: true, cadenceCount: true,
      cadencePreset, cadenceMs, cardioAddon,
      rounds, workSec, restSec, focus: genFocus, circuitMin,
      blend: preset?.defaults.blend ?? 50, warmupMin,
      ...(isPrison ? { routine: focus } : {}),
      // The workouts shown above, run exactly as listed.
      mission: mission || undefined,
    });
  };

  return (
    <PhoneFrame useBrandBg>
      <style dangerouslySetInnerHTML={{ __html: setupCSS }}/>
      <Embers count={2}/>

      {/* One screen tall, above the BETA / resume row and the tab bar: the
          header, then the setup (it scrolls inside only on a very short phone),
          then START pinned at the foot, so it never needs looking for. */}
      <div style={{
        position: 'relative', zIndex: 10, height: '100dvh', boxSizing: 'border-box',
        display: 'flex', flexDirection: 'column', paddingBottom: BOTTOM_LANE,
      }}>
        <TrainingHeader
          title="COMBAT CONDITIONING"
          subtitle="Fit × Fight · ring-ready circuits"
          onHome={onBack}
          showBack
          onBack={onBack}
          // The guide's steps are on the folded page (the warm-up's on the hero).
          rightSlot={<HelpButton onClick={() => { setCustomizeOpen(false); setHelpOpen(true); }}/>}
        />

        <div
          ref={scrollRef}
          className="no-scrollbar"
          data-cc-body="true"
          style={{
            flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden',
            display: 'flex', flexDirection: 'column',
            padding: '6px 12px',
            gap: 5,
          }}
        >
          <DisciplineTabs value={disc} onChange={pickDisc} guide="ccs-discipline"/>

          {/* The hero steps aside while Customize is open, so the whole panel
              and START stay on one screen. */}
          {!open && (
            <CombatHeroBanner
              preset={preset}
              rounds={rounds}
              difficulty={difficulty}
              durationMin={durationMin}
              warmupMin={warmupMin}
            />
          )}

          <div data-guide="ccs-style" style={{ flexShrink: 0 }}>
            <CircuitPresetSelector selected={focus} onSelect={handleSelectPreset} compact={open} presets={prisonRow ? ALL_PRESETS : PRESETS}/>
          </div>

          {/* Collapsed until tapped: the preset is already a full workout. The
              gold estimate (warm-up included) says what START will run without
              opening it. */}
          {hasPreset && (
            <button
              type="button"
              onClick={() => setCustomizeOpen(v => !v)}
              aria-expanded={open}
              aria-controls="cc-customize"
              className="cc-custom"
              data-guide="ccs-customize"
              style={{
                flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0 12px', height: 34, cursor: 'pointer', borderRadius: 10, color: '#fff',
                border: '1px solid rgba(239,68,68,0.45)',
                background: 'linear-gradient(90deg, rgba(239,68,68,0.12), #0B0F22 60%)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
                <span style={{ font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.12em' }}>CUSTOMIZE</span>
                <span style={{ font: "600 10px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#8E98BC' }}>(OPTIONAL)</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ font: "700 12px 'Chakra Petch',sans-serif", color: '#F2BE45' }}>~{durationMin} MIN</span>
                <ChevronDown size={16} color="#8FB4FF" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }}/>
              </span>
            </button>
          )}

          {/* WARM-UP sits between EQUIPMENT and ROUNDS, a stepper like them
              (owner, 2026-12-09). Never opened, the circuit keeps its warm-up. */}
          {open && (
            <div id="cc-customize" style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
              <OptionRow
                label="INTENSITY" options={INTENSITIES} value={difficulty} onChange={setDifficulty}
                styleFor={(o, on) => (on ? INTENSITY_ON[o.id] : OPT_OFF)}
              />
              <OptionRow
                label="EQUIPMENT" options={EQUIPMENT} value={equipment} onChange={setEquipment}
                styleFor={(_o, on) => (on ? OPT_SELECTED : OPT_OFF)}
              />
              <div data-testid="cc-warmup">
                <StepperRow
                  tone="red" height={ROW_H} label="WARM-UP" value={warmupMin} unit={warmupMin > 0 ? 'MIN' : undefined}
                  min={WARMUP_MIN} max={WARMUP_MAX} step={5} display={warmupShown} parse={warmupTyped} onChange={setWarmupMin}
                />
              </div>
              <StepperRow tone="red" height={ROW_H} label="ROUNDS" value={rounds} min={2} max={12} step={1} parse={s => parseInt(s, 10)} onChange={setRounds}/>
              {/* A Prison Fighter round's bag time is its own 3 minutes. */}
              {!isPrison && <StepperRow tone="red" height={ROW_H} label="WORK" value={workSec} unit="S" min={10} max={120} step={5} parse={s => parseInt(s, 10)} onChange={setWorkSec}/>}
              <StepperRow tone="red" height={ROW_H} label="REST" value={restSec} unit="S" min={0} max={90} step={5} parse={s => parseInt(s, 10)} onChange={setRestSec}/>
            </div>
          )}

          {/* WORKOUTS — every drill the circuit will run, in order, as dealt above. */}
          {hasPreset && mission && (
            <WorkoutsList mission={mission} open={listOpen} onToggle={() => setListOpen((v) => !v)}/>
          )}

          {/* ADD CARDIO — always visible */}
          <div
            onClick={() => setCardioSheetOpen(true)}
            className="cc-tap"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setCardioSheetOpen(true); }}
            style={{
              flexShrink: 0, display: 'flex', alignItems: 'center', gap: 9,
              padding: '4px 10px 4px 8px', borderRadius: 11, cursor: 'pointer',
              border: '1px solid rgba(253,224,71,0.4)',
              background: cardioAddon
                ? 'linear-gradient(90deg,rgba(253,224,71,0.14),rgba(239,68,68,0.10))'
                : 'linear-gradient(90deg,rgba(253,224,71,0.08),rgba(239,68,68,0.06))',
              boxShadow: cardioAddon ? '0 0 12px rgba(253,224,71,0.18)' : 'none',
            }}
          >
            <div style={{
              width: 26, height: 26, borderRadius: 7, flexShrink: 0,
              background: 'rgba(253,224,71,0.10)',
              border: '1px solid rgba(253,224,71,0.35)',
              color: GOLD, fontSize: 13,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>❤</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div style={{
                  fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 9.5,
                  color: GOLD, letterSpacing: '0.06em',
                }}>{cardioAddon ? 'CARDIO ADDED' : 'ADD CARDIO'}</div>
                {!cardioAddon && (
                  <span style={{
                    fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 6.5,
                    color: GOLD, border: '1px solid rgba(253,224,71,0.45)', borderRadius: 3,
                    padding: '1.5px 4px', letterSpacing: '0.12em',
                  }}>OPTIONAL</span>
                )}
              </div>
              <div style={{
                fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 8.5,
                color: '#c4a4d8', marginTop: 1, lineHeight: 1.1,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>{cardioAddon ? summarizeCardioAddon(cardioAddon) : 'Finish with a run — bonus XP'}</div>
            </div>
            {cardioAddon ? (
              <button onClick={(e) => { e.stopPropagation(); setCardioAddon(null); }} style={{
                background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 6, padding: '3px 8px', cursor: 'pointer', flexShrink: 0,
                fontFamily: "'Orbitron',sans-serif", fontSize: 7.5, fontWeight: 700, color: C.red,
                letterSpacing: '0.08em',
              }}>REMOVE</button>
            ) : (
              // A little toggle-shaped affordance to match the reference; opening
              // the sheet is what actually configures the addon.
              <div aria-hidden="true" style={{
                width: 32, height: 18, borderRadius: 999,
                border: '1px solid rgba(253,224,71,0.4)',
                background: 'rgba(8,2,18,0.55)',
                display: 'flex', alignItems: 'center', padding: 2,
                flexShrink: 0,
              }}>
                <div style={{ width: 14, height: 14, borderRadius: '50%', background: '#fff' }}/>
              </div>
            )}
          </div>
        </div>

        {/* START CIRCUIT — pinned under the setup, above the BETA / resume row. */}
        <div data-guide="ccs-start" style={{ flexShrink: 0, padding: '6px 12px 0' }}>
          <StartCircuitButton canStart={canStart} onClick={handleStart}/>
        </div>
      </div>

      {cardioSheetOpen && (
        <AddCardioSheet
          context={{ source: 'Combat Conditioning', difficulty, durationMin }}
          initialAddon={cardioAddon}
          onAdd={(addon) => { setCardioAddon(addon); setCardioSheetOpen(false); }}
          onClose={() => setCardioSheetOpen(false)}
        />
      )}
      {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.combat_conditioning_setup} onClose={() => setHelpOpen(false)}/>}
    </PhoneFrame>
  );
}

// A bespoke START button with corner brackets to match the reference. The
// standard TrainingCTA styles cleanly but does not carry the bracket motif.
function StartCircuitButton({ canStart, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!canStart}
      className="cc-tap"
      style={{
        position: 'relative', width: '100%',
        padding: '10px 18px 11px',
        borderRadius: 12,
        border: canStart ? '1.5px solid rgba(239,68,68,0.9)' : '1.5px solid rgba(239,68,68,0.3)',
        background: canStart
          ? 'linear-gradient(180deg, rgba(239,68,68,0.85) 0%, rgba(180,20,32,0.85) 100%)'
          : 'linear-gradient(180deg, rgba(60,10,20,0.6) 0%, rgba(30,4,10,0.6) 100%)',
        color: '#fff', cursor: canStart ? 'pointer' : 'not-allowed',
        boxShadow: canStart ? '0 6px 22px rgba(239,68,68,0.35), inset 0 0 22px rgba(255,255,255,0.05)' : 'none',
        opacity: canStart ? 1 : 0.7,
        overflow: 'hidden',
      }}
    >
      <Bracket at="tl"/><Bracket at="tr"/><Bracket at="bl"/><Bracket at="br"/>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14,
        letterSpacing: '0.12em',
      }}>
        <span style={{ fontSize: 15 }}>⚔️</span>
        <span>{canStart ? 'START CIRCUIT' : 'PICK A CIRCUIT'}</span>
        <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 16, opacity: 0.85 }}>›</span>
      </div>
      {/* Dropped on a short phone, so START keeps its place on one screen. */}
      <div className="cc-start-sub" style={{
        marginTop: 3, textAlign: 'center',
        fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 7.5,
        color: '#ffe6e6', letterSpacing: '0.18em', opacity: 0.9,
      }}>SAME WORK · A STRONGER YOU</div>
    </button>
  );
}

function Bracket({ at }) {
  const size = 12;
  const stroke = 1.5;
  const color = 'rgba(255,255,255,0.85)';
  const base = { position: 'absolute', width: size, height: size, pointerEvents: 'none' };
  const map = {
    tl: { top: 5, left: 5, borderTop: `${stroke}px solid ${color}`, borderLeft: `${stroke}px solid ${color}` },
    tr: { top: 5, right: 5, borderTop: `${stroke}px solid ${color}`, borderRight: `${stroke}px solid ${color}` },
    bl: { bottom: 5, left: 5, borderBottom: `${stroke}px solid ${color}`, borderLeft: `${stroke}px solid ${color}` },
    br: { bottom: 5, right: 5, borderBottom: `${stroke}px solid ${color}`, borderRight: `${stroke}px solid ${color}` },
  };
  return <span aria-hidden="true" style={{ ...base, ...map[at] }}/>;
}
