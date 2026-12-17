import { useEffect, useState } from 'react';
import { ChevronDown, Crosshair, Megaphone, SlidersHorizontal, Timer, Volume2 } from 'lucide-react';
import PhoneFrame from './PhoneFrame';
import VoiceStateChip from './shared/VoiceStateChip';
import ScreenGuide from './shared/ScreenGuide';
import CodeEntryModal from './shared/CodeEntryModal';
import { SCREEN_GUIDES } from './shared/screenGuides';
import { canRunRounds, GATES } from './data/entitlements';
import ProGateOverlay from './shared/ProGateOverlay';
import { primeSpeech, setVoiceGender, warmCoachLines } from './voiceCoach';
import TrainingCTA from './shared/TrainingCTA';
import CoachTabs from './shared/CoachTabs';
import { capsuleStart } from './shared/OpenCapsule';
import { StepperRow, TotalRow } from './shared/Stepper';
import RushModeRow, { ModalSheet, SectionLabel, BeatToggle, GOLD_TONE } from './shared/RushMode';
import { isOwnerPreview } from './data/concepts';
import WarmupRow, { loadWarmup, saveWarmup } from './shared/WarmupRow';
import { GhostBattleRow, GhostChallengeRow } from './shared/GhostBattleRow';
import { getMyBestGhost, importGhostCode } from './data/ghostBattles';
import { getEffectiveArsenal } from './data/arsenal';
import { isBeginnerLearner, saveProfile, loadProfile } from './data/userProfile';
import { CALL_STYLES, callStyleOf } from './data/strikeNumbering';
import { loadStats } from './data/userStats';
import { athleteStart } from './data/athleteLevel';
import { coachPath, choiceOf, focusFor, coachExample, DEFAULT_RUSH, showRushRow, rushStartCfg, showBeatRow, beatStartCfg, RANGE, fitRange, withCoach } from './data/fightRoundsCoach';
import { FightBackdrop, FightHeader, FightLabel, FightDifficulty, FightToggle, fightTimerCSS } from './shared/FightTimerKit';
import { beatSpec } from './data/paceBeat';
import { JUST_TRAIN_PRESETS, COMBO_CADENCE_BY_DIFF, COMBO_DIFFICULTIES, COMBO_MODES, FIGHT_DIFFICULTIES } from './data/fightPresets';

// FIGHT ROUNDS (switch simplify.fightRounds, on for everyone since 2026-12-13):
// Just Train, Fight Focus and Combo Coach as one setup. Nothing new runs or is
// said: each start builds the exact config its old screen built and hands it to
// the same runner.
//   COACH OFF                                 → Just Train (FightFocusTimer, free-flow rounds)
//   COACH ON, "Calls the combos" (focus off)  → Combo Coach (ComboCoachActive)
//   COACH ON, "Sets a focus each round", or a ghost battle / ghost challenge
//                                             → Fight Focus (FightFocusTimer, generated focuses)
// (data/fightRoundsCoach.js coachPath.) The coach box is look D of /coach-looks
// (owner's pick, 2026-12-15): a big COACH OFF | COACH ON switch that glows when
// on; on, the box opens in place to the two-way choice, a bubble with one short
// EXAMPLE for the level picked (data/fightRoundsCoach COACH_EXAMPLES: it changes
// with the difficulty chip, so the progression shows), the level, and for
// combos one CHANGE line that folds CALL STYLE, MODE and CADENCE.
// The old screen names open it (ScreenRouter): just_train on the coach state
// last started, setup on a round focus (and a ghost challenge), combo_setup on
// the coach with no focus. Rush Mode's row is held back (RUSH_ROW); a ghost
// challenge still locks surprise rushes on.

const RUSH_ROW = false;
// MORE OPTIONS with PACE BEAT inside (owner, 2026-12-17): owner preview only while this is false.
// Turn it on to show it to everyone (it then takes the CALLS line's place for all).
const BEAT_ROW = false;
// The rows a little shorter and the gaps tighter in BOTH states (owner, 2026-12-16: the screen
// slid up when the coach went on, because only the coach-on layout was tight), so START and some
// free space stay on a 360x740 phone with every coach option on the screen.
const FR_CSS = `.fr-chips{scrollbar-width:none}.fr-chips::-webkit-scrollbar{display:none}
@keyframes frIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.fr-in{animation:frIn .22s ease-out both}
/* The lining under the tabs: royal blue with the coach off, gold with it on
   (the COACH ON tab's tone). The box, the DIFFICULTY chips (a soft gold glow:
   their own colours stay), the CALLS line and the four stepper rows.
   Colour and glow only, no size: nothing moves. */
.fr-box,.fr-change,.st-row,.ftk-diffbtn{transition:border-color .2s ease,box-shadow .2s ease}
.fr-gold .fr-box{border-color:rgba(242,190,69,0.6)!important;box-shadow:0 2px 16px rgba(242,190,69,0.16)}
.fr-gold .fr-change{border-color:rgba(242,190,69,0.55)!important;box-shadow:0 0 8px rgba(242,190,69,0.14)}
.fr-gold .st-row{border-color:rgba(242,190,69,0.5)!important;box-shadow:0 0 9px rgba(242,190,69,0.14)}
.fr-gold .ftk-diffbtn:not([aria-checked="true"]){box-shadow:0 0 8px rgba(242,190,69,0.22)}
@media (prefers-reduced-motion: reduce){.fr-in{animation:none}.fr-box,.fr-change,.st-row,.ftk-diffbtn{transition:none}}
.fr-tight .ftk-head{height:40px!important}
.fr-tight .fr-chips button{height:30px!important}
.fr-tight .ftk-stack{gap:3px!important}
.fr-tight .st-row{height:34px!important}
.fr-tight .st-row .st-btn{width:30px!important;height:30px!important}
.fr-tight .ftk-diffbtn{height:38px!important}
.fr-tight .ftk-togbtn{height:32px!important}
/* The owner's RUSH row takes the ghost row's place on a phone under 760px tall (the ghost
   row comes back on a taller phone): one screen, START above the tab bar. */
@media (max-height: 759px){ .fr-rushrow [data-guide="ff-ghost"]{display:none!important} }
/* The owner preview on a short phone (360x640) with the resume pill: MORE OPTIONS and RUSH both show,
   so the coach box's two answers and the rows give up a few px (no text is cut, header and tabs stay). */
@media (max-height: 699px){
.fr-morerow.fr-rushrow.fr-tight [data-guide="fr-focus"] button{min-height:40px!important}
.fr-morerow.fr-rushrow.fr-tight .ftk-diffbtn{height:30px!important}
.fr-morerow.fr-rushrow.fr-tight .st-row{height:27px!important}
.fr-morerow.fr-rushrow.fr-tight .st-row .st-btn{width:25px!important;height:25px!important}
}
/* Under 760px tall (394x716, 360x740) with the coach on: the DIFFICULTY label row goes (the chips,
   YOUR LEVEL and the bubble say enough), so START keeps clear of the resume pill. */
@media (max-height: 759px){
.fr-tight .fr-example-text{font-size:13px!important}
.fr-tight .fr-example{padding-top:6px!important;padding-bottom:6px!important}
.fr-tight [data-guide$="-difficulty"]>div:first-child{display:none!important}
.fr-tight.ftk-col{gap:4px!important}
}
/* A short phone (under 700px tall, 360x640) with the coach on: the same rows, in the same order and
   colours, packed closer so START stays above the tab bar. Gaps and paddings first, then the
   DIFFICULTY and MODE · CADENCE rows a little shorter; no text is cut. 360x740 and taller never reach this. */
@media (max-height: 699px){
.fr-tight.ftk-col{gap:3px!important}
.fr-tight .ftk-head{height:34px!important}
.fr-tight .fr-chips button{height:28px!important}
.fr-tight .st-row{height:30px!important}
.fr-tight .ftk-stack{gap:2px!important}
.fr-tight [data-guide$="-difficulty"]{gap:3px!important}
.fr-tight .ftk-diffbtn{height:32px!important}
.fr-tight [data-guide="cc-callstyle"],.fr-tight [data-guide="cc-mode"]{gap:3px!important}
.fr-tight .ftk-togbtn{height:30px!important}
.fr-tight .fr-change{height:30px!important}
.fr-tight [data-guide="ff-ghost"]{padding:5px 13px!important}
.fr-tight .fr-box{padding-top:4px!important}
.fr-tight .fr-boxin{gap:4px!important;padding-bottom:3px!important}
.fr-tight .fr-example{padding-top:4px!important;padding-bottom:4px!important}
.fr-tight .fr-example-text{line-height:1.2!important}
.fr-tight [data-guide="jt-start"] button{height:44px!important}
}`;
const BUILT_IN = JUST_TRAIN_PRESETS;
const SAVED_KEY = 'tm_just_train_presets';
const MAX_SAVED = 3;
const JT_LAST_KEY = 'tm_just_train_last';
const LAST_KEY = 'tm_fight_rounds_v1';

const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const loadSaved = () => { const v = readJSON(SAVED_KEY, []); return Array.isArray(v) ? v.slice(0, MAX_SAVED) : []; };
const okShape = (v) => v && v.rounds > 0 && v.lenSec > 0 && v.restSec >= 0;

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const sameShape = (a, b) => a.rounds === b.rounds && a.lenSec === b.lenSec && a.restSec === b.restSec;
const toInt = (s) => parseInt(s, 10);

const speedFor = (sec) => (sec >= 5.5 ? 'slow' : sec <= 3.5 ? 'turbo' : 'medium');
const levelOf = (d) => {
  const v = String(d || '').charAt(0).toUpperCase() + String(d || '').slice(1).toLowerCase();
  return FIGHT_DIFFICULTIES.includes(v) ? v : 'Normal';
};
const SURPRISE_RUSH = { on: true, pattern: 'random', mix: 'explosive' };
const FEATURE = { jt: 'justTrain', ff: 'fightFocus', cc: 'comboCoach' };

// The opening state. `entry` is the old screen name it was opened by.
const initialState = (entry, challenge, saved) => {
  const last = readJSON(LAST_KEY, null);
  const jtLast = readJSON(JT_LAST_KEY, null);
  const coach = entry === 'just_train' ? !!last?.coach : true;
  const focus = entry === 'setup' ? true : entry === 'combo_setup' ? false : !!last?.focus;
  const rc = challenge?.ghost?.source?.roundsConfig;
  let shape = okShape(last) ? last : okShape(jtLast) ? jtLast : BUILT_IN[0];
  if (rc) shape = { rounds: rc.rounds || 3, lenSec: rc.roundSec || 180, restSec: rc.restSec ?? 60 };
  shape = fitRange({ rounds: shape.rounds, lenSec: shape.lenSec, restSec: shape.restSec }, coach || !!challenge);
  const preset = BUILT_IN.concat(saved).find(p => sameShape(p, shape));
  return { coach: coach || !!challenge, focus: focus || !!challenge, ...shape, preset: preset ? preset.label : null, paceBeat: !!last?.paceBeat };
};

// The two answers to "what does the coach do?" (the round focus off / on).
const CHOICE_WORDS = { combos: 'Calls the combos', focus: 'Sets a focus each round' };
const CHOICE_ICON = { combos: Megaphone, focus: Crosshair };
// One short EXAMPLE of what the coach does at the level picked, at most two
// lines (the bubble always keeps room for two, so changing the level moves
// nothing). Display only, never spoken.
function CoachExample({ text }) {
  return (
    <div data-guide="fr-hear" className="fr-example" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '7px 10px 7px 11px', borderRadius: '12px 12px 12px 3px', background: 'rgba(61,123,255,0.14)', border: '1px solid rgba(110,155,255,0.45)' }}>
      <Volume2 size={16} color="#8FB4FF" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}/>
      <div className="fr-example-text" style={{ flex: 1, minWidth: 0, minHeight: '2.5em', fontSize: 14, lineHeight: 1.25, color: '#FFFFFF', fontWeight: 600 }}>
        <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#F2BE45', marginRight: 6 }}>EXAMPLE</span>
        <span key={text} className="fr-in">{text}</span>
      </div>
    </div>
  );
}

// MORE OPTIONS (owner preview, in the CALLS line's place): one line as tall as CALLS with a short
// summary, opening the app's option modal (shared/RushMode ModalSheet, gold lining) with Combo
// Coach's CALL STYLE, MODE and CADENCE and the PACE BEAT. Changes apply as they are made; DONE closes.
const OPT_CSS = `.fr-opt .tm-toggle.on{background:#F2BE45;border-color:#F2BE45;box-shadow:0 0 12px rgba(242,190,69,0.5)}
.fr-opt .tm-toggle.on .tm-toggle-knob{background:#0B0F22}`;
function MoreOptionsButton({ summary, onClick }) {
  return (
    <button type="button" data-guide="fr-more" className="ftk-hit fr-change" aria-haspopup="dialog" onClick={onClick} style={{
      height: 38, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px 0 11px', borderRadius: 10, cursor: 'pointer',
      background: '#0B0F22', border: '1px solid rgba(143,180,255,0.28)', whiteSpace: 'nowrap', minWidth: 0,
    }}>
      <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0, color: '#F2BE45' }}/>
      <span style={{ font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', color: '#fff' }}>MORE OPTIONS</span>
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'right', font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.02em', color: '#F2BE45' }}>{summary}</span>
      <ChevronDown size={14} aria-hidden="true" style={{ flexShrink: 0, color: '#8FB4FF', transform: 'rotate(-90deg)' }}/>
    </button>
  );
}
function GoldSegments({ label, options, value, onChange, format = (o) => o }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 7, marginBottom: 12 }}>
      {options.map(o => {
        const on = o === value;
        return (
          <button key={o} type="button" role="radio" aria-checked={on} onClick={() => onChange(o)} style={{
            flex: 1, padding: '11px 0', borderRadius: 10, cursor: 'pointer',
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 10, letterSpacing: '0.05em',
            background: on ? '#F2BE45' : 'rgba(16,4,30,0.7)', color: on ? '#140a00' : '#F2BE45',
            border: `1.5px solid ${on ? '#F2BE45' : 'rgba(242,190,69,0.33)'}`, boxShadow: on ? '0 0 14px rgba(242,190,69,0.4)' : 'none',
          }}>{format(o)}</button>
        );
      })}
    </div>
  );
}
function MoreOptionsModal({ combos, callStyleId, onCallStyle, mode, onMode, cadenceSec, onCadence, numbersNote, beatOnNow, onBeat, level, onClose }) {
  const setCad = (v) => onCadence(Math.min(8, Math.max(2, Math.round(v * 2) / 2)));
  const step = { width: 40, height: 40, borderRadius: 10, border: '1.5px solid rgba(242,190,69,0.5)', background: 'rgba(242,190,69,0.08)', color: '#F2BE45', font: "700 20px 'Chakra Petch',sans-serif", lineHeight: 1, cursor: 'pointer', padding: 0 };
  return (
    <ModalSheet tone={GOLD_TONE} icon={SlidersHorizontal} title="MORE OPTIONS" label="More options" className="fr-opt"
      sub={combos ? 'How the coach calls, and the pace beat.' : 'The pace beat for your rounds.'} onClose={onClose}>
      <style dangerouslySetInnerHTML={{ __html: OPT_CSS }}/>
      {combos && (
        <>
          <SectionLabel>CALL STYLE</SectionLabel>
          <GoldSegments label="Call style" options={CALL_STYLES.map(cs => cs.id)} value={callStyleId} onChange={onCallStyle} format={id => CALL_STYLES.find(cs => cs.id === id)?.label || id}/>
          {callStyleId === 'numbers' && <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 11.5, fontWeight: 600, color: '#b9a8d6', lineHeight: 1.4, margin: '-4px 0 12px' }}>{numbersNote}</div>}
          <SectionLabel>MODE</SectionLabel>
          <GoldSegments label="Mode" options={COMBO_MODES} value={mode} onChange={onMode} format={m => m.toUpperCase()}/>
          <SectionLabel>CADENCE</SectionLabel>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14, padding: '4px 6px', borderRadius: 11, background: 'rgba(16,4,30,0.7)', border: '1px solid rgba(168,85,247,0.25)' }}>
            <button type="button" aria-label="Decrease cadence" onClick={() => setCad(cadenceSec - 0.5)} style={step}>−</button>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 18, color: '#fff' }}>{cadenceSec.toFixed(1)}<span style={{ fontSize: 10, color: '#F2BE45', marginLeft: 3 }}>S</span></span>
            <button type="button" aria-label="Increase cadence" onClick={() => setCad(cadenceSec + 0.5)} style={step}>+</button>
          </div>
        </>
      )}
      <SectionLabel>PACE BEAT</SectionLabel>
      <BeatToggle on={beatOnNow} onChange={onBeat} level={level} accent="#F2BE45" accentSoft="#F7D88A" fill="rgba(242,190,69,0.12)" line="rgba(242,190,69,0.7)"/>
      <TrainingCTA variant="gold" label="DONE" icon="✓" height={46} onClick={onClose} style={{ width: '100%', fontSize: 12, letterSpacing: '0.08em' }}/>
    </ModalSheet>
  );
}

// CADENCE beside MODE: the stepper's − value + in half a row.
function CadenceCell({ value, onChange }) {
  const set = (v) => onChange(Math.min(8, Math.max(2, Math.round(v * 2) / 2)));
  const btn = { width: 28, height: 28, borderRadius: 7, border: '1px solid rgba(61,123,255,0.6)', background: 'rgba(61,123,255,0.1)', color: '#8FB4FF', font: "700 18px 'Chakra Petch',sans-serif", lineHeight: 1, cursor: 'pointer', flexShrink: 0, padding: 0 };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
      <FightLabel>CADENCE</FightLabel>
      <div className="ftk-togbtn" style={{ height: 38, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, padding: '0 3px', borderRadius: 10, background: '#0B0F22', border: '1px solid rgba(143,180,255,0.18)' }}>
        <button type="button" className="st-btn fight" aria-label="Decrease cadence" onClick={() => set(value - 0.5)} style={btn}>−</button>
        <span style={{ font: "700 17px 'Chakra Petch',sans-serif", color: '#fff', whiteSpace: 'nowrap' }}>{value.toFixed(1)}<span style={{ fontSize: 10, color: '#8FB4FF', marginLeft: 2 }}>S</span></span>
        <button type="button" className="st-btn fight" aria-label="Increase cadence" onClick={() => set(value + 0.5)} style={btn}>+</button>
      </div>
    </div>
  );
}

export default function FightRoundsSetup({ entry = 'just_train', discipline, challenge = null, onBack, onStartTimer, onStartCombo, onPaywall, profile }) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [proGateOpen, setProGateOpen] = useState(false);
  const [saved, setSaved] = useState(loadSaved);
  const [cfg, setCfg] = useState(() => initialState(entry, challenge, saved));
  // Rush surges are dealt at random once activated: RANDOM SURGES is the default timing.
  const [rush, setRush] = useState(() => (challenge ? SURPRISE_RUSH : { ...DEFAULT_RUSH }));

  // Ghost Battles: the chosen opponent (null = plain session). A ghost races on
  // Fight Focus rounds, so picking one turns the coach and the round focus on.
  const [ghost, setGhost] = useState(() => challenge?.ghost || null);
  const [ghostCodeOpen, setGhostCodeOpen] = useState(false);
  const myBest = getMyBestGhost('fight_focus', discipline);
  const pickGhost = (g) => {
    setGhost(g);
    if (g) setCfg(c => ({ ...c, coach: true, focus: true, ...fitRange(c, true) }));
  };

  // Combo Coach's own: the level opens on the athlete's (data/athleteLevel), a
  // beginner drills basics plus Practice strikes, CALL STYLE lives on the profile.
  const beginner = isBeginnerLearner(profile);
  const arsenal = getEffectiveArsenal(discipline);
  const [own] = useState(() => COMBO_DIFFICULTIES[athleteStart(loadStats(), 'fight').index] || 'Normal');
  const [ccDiff, setCcDiff] = useState(own);
  const [ffDiff, setFfDiff] = useState(() => (challenge ? levelOf(challenge.ghost.source?.difficulty) : 'Normal'));
  const [mode, setMode] = useState('Combo');
  // CALL STYLE, MODE and CADENCE fold into one CHANGE line in the coach box.
  const [more, setMore] = useState(false);
  const [cadenceSec, setCadence] = useState(() => COMBO_CADENCE_BY_DIFF[own] ?? 3.5);
  const [callStyle, setCallStyle] = useState(profile?.callStyle || loadProfile()?.callStyle || 'names');
  const pickCallStyle = (id) => { setCallStyle(id); saveProfile({ ...loadProfile(), callStyle: id }); };
  const callStyleId = callStyleOf(callStyle).id;

  const path = coachPath({ coach: cfg.coach, focus: cfg.focus, ghost, challenge });
  // RUSH with its pace beat, owner preview only for now (tm_owner_preview);
  // everyone else sees the screen as before (RUSH_ROW stays held back).
  const [rushRow] = useState(() => showRushRow({ held: !RUSH_ROW, owner: isOwnerPreview(), challenge }));
  // PACE BEAT on its own row: owner preview only for now (BEAT_ROW), coach on, no ghost challenge.
  const [owner] = useState(isOwnerPreview);
  const beatRow = showBeatRow({ held: !BEAT_ROW, owner, path, challenge });
  const [optsOpen, setOptsOpen] = useState(false);
  const feature = FEATURE[path];
  // One WARM-UP row; it opens on the minutes last set for the path it opened on.
  const [warmupMin, setWarmup] = useState(() => loadWarmup(feature));
  const R = cfg.coach ? RANGE.on : RANGE.off;

  // Decode the strike names now so the first call of round 1 does not wait.
  useEffect(() => { if (cfg.coach) warmCoachLines(arsenal); }, [cfg.coach, discipline]); // eslint-disable-line react-hooks/exhaustive-deps

  // Touching a stepper means the values no longer match any preset.
  const set = (k, v) => setCfg(c => ({ ...c, [k]: v, preset: null }));
  const pick = (p) => setCfg(c => {
    const shape = fitRange({ rounds: p.rounds, lenSec: p.lenSec, restSec: p.restSec }, c.coach);
    return { ...c, ...shape, preset: sameShape(shape, p) ? p.label : null };
  });
  const setCoach = (on) => {
    if (challenge && !on) return;
    if (!on && ghost) setGhost(null);
    setCfg(c => withCoach(c, on));
  };
  const setFocus = (on) => {
    if (challenge && !on) return;
    if (!on && ghost) setGhost(null);
    setCfg(c => ({ ...c, focus: on }));
  };
  const pickLevel = (v) => {
    if (path === 'ff') { setFfDiff(v); return; }
    setCcDiff(v); setCadence(c => COMBO_CADENCE_BY_DIFF[v] ?? c);
  };

  const saveCurrent = () => {
    const shape = { rounds: cfg.rounds, lenSec: cfg.lenSec, restSec: cfg.restSec };
    const label = `${shape.rounds}×${mmss(shape.lenSec)}`;
    const next = [{ label, ...shape }, ...saved.filter(s => !sameShape(s, shape))].slice(0, MAX_SAVED);
    setSaved(next);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { /* best-effort */ }
    setCfg(c => ({ ...c, preset: label }));
  };
  const alreadySaved = BUILT_IN.concat(saved).some(p => sameShape(p, cfg));
  const totalSec = warmupMin * 60 + cfg.rounds * cfg.lenSec + Math.max(0, cfg.rounds - 1) * cfg.restSec;

  const start = async () => {
    if (!canRunRounds(cfg.rounds)) { setProGateOpen(true); return; }
    try {
      if (!challenge) localStorage.setItem(LAST_KEY, JSON.stringify({ coach: cfg.coach, focus: cfg.focus, rounds: cfg.rounds, lenSec: cfg.lenSec, restSec: cfg.restSec, paceBeat: !!cfg.paceBeat }));
      if (path === 'jt') localStorage.setItem(JT_LAST_KEY, JSON.stringify({ rounds: cfg.rounds, lenSec: cfg.lenSec, restSec: cfg.restSec, rush }));
    } catch { /* best-effort */ }
    saveWarmup(feature, warmupMin);
    setVoiceGender(profile?.voiceCoach || 'FEMALE');
    await primeSpeech();
    const rushCfg = rushStartCfg(rush);
    const beatCfg = beatStartCfg({ shown: beatRow, on: cfg.paceBeat });
    if (path === 'jt') {
      // Just Train: every round the same "Free flow" round, encouragement off.
      onStartTimer({
        mode: 'Just Train', difficulty: 'Normal',
        rounds: cfg.rounds, roundMin: cfg.lenSec / 60, restSec: cfg.restSec,
        blockRounds: Array.from({ length: cfg.rounds }, () => ({ round_title: 'Free flow', coach_prompt: 'Your round, your pace.', description: '', session_type: 'Just Train' })),
        voiceOn: true, encouragement: 'off', ...rushCfg, ...beatCfg, warmupMin,
      });
    } else if (path === 'ff') {
      onStartTimer({
        difficulty: ffDiff, mode: 'Technical', rounds: cfg.rounds,
        roundMin: cfg.lenSec / 60, restSec: cfg.restSec, voiceOn: true, ...rushCfg, ...beatCfg,
        encouragement: profile?.encouragement || 'normal', warmupMin,
        ghost, ghostChallengeId: challenge?.id || null,
      });
    } else {
      onStartCombo({
        discipline, difficulty: ccDiff, mode, ownLevel: own.toUpperCase(),
        speed: speedFor(cadenceSec), speedLabel: `${cadenceSec.toFixed(1)}s`, ms: Math.round(cadenceSec * 1000),
        rounds: cfg.rounds, roundMin: cfg.lenSec / 60, restSec: cfg.restSec,
        voiceOn: true, ...rushCfg, ...beatCfg, encouragement: profile?.encouragement || 'normal',
        arsenalOnly: beginner, arsenal, warmupMin,
      });
    }
  };

  const chip = (p) => {
    const on = cfg.preset === p.label;
    return (
      <button key={p.label} type="button" className="ftk-hit" onClick={() => pick(p)} aria-pressed={on} style={{
        height: 34, padding: '0 11px', borderRadius: 3, cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap',
        background: on ? 'rgba(61,123,255,0.22)' : '#0F1328',
        border: `1px solid ${on ? 'rgba(110,155,255,0.7)' : 'transparent'}`,
        color: on ? '#8FB4FF' : '#E6E2F5', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em',
      }}>{p.label.toUpperCase()}</button>
    );
  };
  // The coach box. COACH OFF | COACH ON: the Home FIT MODE | FIGHT MODE tabs
  // (shared/CoachTabs on ModeTabs' CSS, a radiogroup); the picked tab runs into
  // the box below it, COACH ON lined in gold. A ghost challenge locks it on.
  // With the coach on, what it does: two plain answers (the round focus off or on).
  const choice = choiceOf(path);
  const choiceTab = (id) => {
    const on = choice === id;
    const locked = !!challenge && id === 'combos';
    const Icon = CHOICE_ICON[id];
    return (
      <button key={id} type="button" role="radio" aria-checked={on} aria-disabled={locked || undefined} className="ftk-tog" onClick={() => setFocus(focusFor(id))} style={{
        fontFamily: 'inherit', flex: 1, minHeight: 48, padding: '4px 8px', borderRadius: 9, border: 0, cursor: locked ? 'default' : 'pointer', minWidth: 0, opacity: locked ? 0.45 : 1,
        background: on ? 'rgba(143,180,255,0.16)' : 'transparent', boxShadow: on ? 'inset 0 0 0 1.5px #8FB4FF' : 'none',
        color: on ? '#FFFFFF' : '#8E98BC', fontSize: 14, fontWeight: 700, lineHeight: 1.1,
      }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}><Icon size={16} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0 }}/><span>{CHOICE_WORDS[id]}</span></span>
      </button>
    );
  };

  const levels = path === 'ff' ? FIGHT_DIFFICULTIES : COMBO_DIFFICULTIES;
  const level = path === 'ff' ? ffDiff : ccDiff;
  const sub = `${discipline} · ${path === 'jt' ? 'round timer' : path === 'ff' ? 'focus each round' : 'combo calls'}`;
  // The EXAMPLE for this path and level (none for the timer alone, or a
  // discipline with no example: the bubble is then left out).
  const example = coachExample({ path, discipline, level });
  const numbersNote = String(discipline).toLowerCase() === 'boxing'
    ? 'Punch combos are called 1-2-3; ones with slips or rolls by name.'
    : 'Punch-only combos are called 1-2-3; kicks, knees and elbows by name.';
  const beatWord = cfg.paceBeat ? `BEAT ${beatSpec(level).bpm}` : 'BEAT OFF';
  const optsSummary = path === 'cc' ? `${callStyleOf(callStyleId).label} · ${cadenceSec.toFixed(1)}S · ${beatWord}` : beatWord;
  const startLabel = path === 'jt' ? 'START TIMER' : path === 'ff' ? 'START SESSION' : 'START COMBOS';
  const StartIcon = path === 'jt' ? Timer : path === 'ff' ? Crosshair : Megaphone;
  const startIcon = <StartIcon size={15} strokeWidth={2.2} aria-hidden="true" style={{ verticalAlign: '-2px' }}/>;
  const gateBody = path === 'jt'
    ? `Free members run up to ${GATES.freeRoundsPerSession} rounds. Pro takes the cap off, so a full card just starts.`
    : path === 'ff'
      ? `Free members train up to ${GATES.freeRoundsPerSession} rounds of Fight Focus. Pro removes the cap so a full 12-round card runs end to end.`
      : `Free members run up to ${GATES.freeRoundsPerSession} rounds of the coach. Pro takes the cap off, so a five-round Muay Thai session or a full boxing card just starts.`;

  return (
    <PhoneFrame useBrandBg>
      <FightBackdrop/>
      <style dangerouslySetInnerHTML={{ __html: fightTimerCSS + FR_CSS }}/>

      <div className={`ftk-col fr-tight${cfg.coach ? ' fr-gold' : ''}${rushRow ? ' fr-rushrow' : ''}${beatRow ? ' fr-morerow' : ''}`} style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', gap: 5,
        padding: '6px 16px 0', '--ftk-gap-short': '6px',
        paddingBottom: 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))',
      }}>
        <FightHeader title="FIGHT ROUNDS" sub={sub} onBack={onBack} onHelp={() => setHelpOpen(true)}/>

        {/* Presets: one line that scrolls sideways inside itself (the page never
            does). + SAVE sits at its end when the numbers are not a preset yet. */}
        <div data-guide="jt-presets" className="fr-chips" style={{ display: 'flex', gap: 6, overflowX: 'auto', flexShrink: 0, margin: '0 -16px', padding: '0 16px' }}>
          {BUILT_IN.map(chip)}
          {saved.map(chip)}
          {!alreadySaved && (
            <button type="button" className="ftk-tog" onClick={saveCurrent} style={{
              height: 34, padding: '0 8px', background: 'transparent', border: '1px dashed rgba(143,180,255,0.4)', borderRadius: 3, cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap',
              color: '#8FB4FF', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em',
            }}>+ SAVE</button>
          )}
        </div>

        {/* The coach box: OFF is the timer alone; ON opens, in place, the
            two-way choice, the lines you'll hear, the level, and for combos one
            CHANGE line (CALL STYLE, MODE, CADENCE). */}
        <div data-guide="fr-coach" style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
          <CoachTabs coach={cfg.coach} onPick={(id) => setCoach(id === 'on')} offLocked={!!challenge}/>
          {/* The box hangs from the picked tab: no top edge, the tab's own blue running on. */}
          <div className="fr-box" style={{
            display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 4px 4px', borderTop: 0,
            background: 'linear-gradient(180deg,#081026 0%,#0B0F22 60%)',
            border: '1px solid rgba(126,166,255,0.45)', borderTopWidth: 0, borderRadius: '0 0 14px 14px',
          }}>
          {!cfg.coach ? (
            <div className="fr-in" style={{ fontSize: 13, color: '#A9B4D6', lineHeight: 1.3, padding: '0 6px 4px' }}>Just the timer: bell, clock and rest.</div>
          ) : (
            <div className="fr-in fr-boxin" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px 6px' }}>
              <div role="radiogroup" aria-label="What the coach does" data-guide="fr-focus" style={{ display: 'flex', gap: 3, padding: 3, borderRadius: 11, background: '#070A18', border: '1px solid rgba(143,180,255,0.14)' }}>
                {choiceTab('combos')}{choiceTab('focus')}
              </div>
              {example && <CoachExample text={example}/>}
              {path === 'ff' ? (
                <FightDifficulty levels={levels} value={level} onChange={pickLevel} guide="ff-difficulty" ramp/>
              ) : (
                <FightDifficulty
                  levels={levels} value={level} guide="cc-difficulty" ramp
                  mark={own} markLabel="YOUR LEVEL" hint={level === own ? 'STARTS AT YOUR LEVEL' : 'FOR TODAY ONLY'}
                  onChange={pickLevel}
                />
              )}
              {/* Combo Coach's own settings, one line; Fight Focus reads none of them. */}
              {path === 'cc' && !beatRow && (
                <button type="button" className="ftk-hit fr-change" aria-expanded={more} onClick={() => setMore(m => !m)} style={{
                  height: 38, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px 0 12px', borderRadius: 10, cursor: 'pointer',
                  background: '#0B0F22', border: `1px solid ${more ? 'rgba(110,155,255,0.6)' : 'rgba(143,180,255,0.28)'}`, color: '#A9B4D6',
                  font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', whiteSpace: 'nowrap', minWidth: 0,
                }}>
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>CALLS</span>
                  {!more && <span style={{ color: '#fff' }}>{callStyleOf(callStyleId).label} · {mode.toUpperCase()} · {cadenceSec.toFixed(1)}S</span>}
                  <span style={{ display: 'flex', alignItems: 'center', gap: 2, color: '#8FB4FF', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.08em' }}>
                    {more ? 'DONE' : 'CHANGE'}<ChevronDown size={14} style={{ transform: more ? 'rotate(180deg)' : 'none' }}/>
                  </span>
                </button>
              )}
              {path === 'cc' && !beatRow && more && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10, flexShrink: 0 }}>
                    <FightToggle
                      label="CALL STYLE" guide="cc-callstyle"
                      options={CALL_STYLES.map(cs => cs.id)} value={callStyleId} onChange={pickCallStyle}
                      format={id => CALL_STYLES.find(cs => cs.id === id)?.label || id}
                    />
                    <FightToggle label="MODE" guide="cc-mode" options={COMBO_MODES} value={mode} onChange={setMode}/>
                    <CadenceCell value={cadenceSec} onChange={setCadence}/>
                  </div>
                  {callStyleId === 'numbers' && <div style={{ fontSize: 12, color: '#A9B4D6', lineHeight: 1.3 }}>{numbersNote}</div>}
                </>
              )}
              {beatRow && <MoreOptionsButton summary={optsSummary} onClick={() => setOptsOpen(true)}/>}
            </div>
          )}
          </div>
        </div>

        {/* One stack for all three: every old anchor stays on it so their page
            tours still land. */}
        <div data-guide="jt-steppers"><div data-guide="ff-steppers"><div data-guide="cc-steppers" className="ftk-stack" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <WarmupRow feature={feature} value={warmupMin} onChange={setWarmup}/>
          <StepperRow label="ROUNDS" height={38} value={cfg.rounds} min={1} max={R.rMax} step={1} parse={toInt} onChange={v => set('rounds', v)}/>
          <StepperRow
            label="ROUND LENGTH" height={38} value={cfg.lenSec} min={R.lMin} max={R.lMax} step={R.lStep} display={mmss}
            editDisplay={v => String(+(v / 60).toFixed(2))} parse={s => Math.round(parseFloat(s) * 60)}
            onChange={v => set('lenSec', v)}
          />
          <StepperRow label="ROUND REST" height={38} value={cfg.restSec} unit="S" min={0} max={R.sMax} step={R.sStep} parse={toInt} onChange={v => set('restSec', v)}/>
          {/* With the coach on, the total rides on START to keep one screen. */}
          {!cfg.coach && <TotalRow label="TOTAL" value={`${Math.round(totalSec / 60)} MIN`}/>}
        </div></div></div>

        {path === 'cc' && beginner && (
          <div style={{ fontSize: 12, color: '#A9B4D6', lineHeight: 1.3 }}>
            <span style={{ font: "700 11px 'Chakra Petch',sans-serif", color: '#8FB4FF', letterSpacing: '0.08em' }}>🔒 BASIC MODE</span>{' '}
            Basic strikes plus what you&apos;ve learned in Practice. <span style={{ color: '#F2BE45' }}>More Practice unlocks combos.</span>
          </div>
        )}

        {rushRow && <RushModeRow rush={rush} onChange={setRush} discipline={discipline} beatLevel={path === 'jt' ? 'Normal' : level}/>}

        {challenge
          ? <GhostChallengeRow challenge={challenge} guide="ff-ghost"/>
          : <GhostBattleRow ghost={ghost} myBest={myBest} onPick={pickGhost} onCode={() => setGhostCodeOpen(true)}/>}

        <VoiceStateChip/>
        <div data-guide="jt-start"><div data-guide="ff-start"><div data-guide="cc-start">
          <TrainingCTA
            variant="gold" label={cfg.coach ? `${startLabel} · ${Math.round(totalSec / 60)} MIN` : startLabel} icon={startIcon} height={48}
            style={{ width: '100%', fontSize: 13, letterSpacing: '0.1em' }}
            onClick={(e) => (canRunRounds(cfg.rounds) ? capsuleStart(e, start, 'rounds-start') : start())}
          />
        </div></div></div>
      </div>

      {beatRow && optsOpen && (
        <MoreOptionsModal
          combos={path === 'cc'} callStyleId={callStyleId} onCallStyle={pickCallStyle} mode={mode} onMode={setMode}
          cadenceSec={cadenceSec} onCadence={setCadence} numbersNote={numbersNote}
          beatOnNow={!!cfg.paceBeat} onBeat={(v) => setCfg(c => ({ ...c, paceBeat: v }))} level={level} onClose={() => setOptsOpen(false)}
        />
      )}
      {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.fight_rounds_setup} onClose={() => setHelpOpen(false)}/>}
      {ghostCodeOpen && (
        <CodeEntryModal
          title="👻 PASTE A GHOST CODE"
          label="Paste a friend's ghost challenge code to race their run."
          submitLabel="LOAD GHOST"
          onSubmit={(code) => { const g = importGhostCode(code); if (!g) return false; pickGhost(g); return true; }}
          onClose={() => setGhostCodeOpen(false)}
        />
      )}
      <ProGateOverlay
        open={proGateOpen}
        title={`${cfg.rounds}-round session is Pro.`}
        body={gateBody}
        freeLine={`Up to ${GATES.freeRoundsPerSession} rounds per session.`}
        proLine={`Any round count. Any format.`}
        onGoPro={() => { setProGateOpen(false); onPaywall?.(); }}
        onClose={() => setProGateOpen(false)}
      />
    </PhoneFrame>
  );
}
