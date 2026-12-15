import { useState } from 'react';
import { ChevronDown, Volume2 } from 'lucide-react';
import { STYLE } from '../Styles';
import BottomNav from '../BottomNav';
import PhoneFrame from '../PhoneFrame';
import TrainingCTA from '../shared/TrainingCTA';
import { StepperRow, TotalRow } from '../shared/Stepper';
import { GhostBattleRow } from '../shared/GhostBattleRow';
import { FightBackdrop, FightHeader, FightDifficulty, fightTimerCSS } from '../shared/FightTimerKit';
import { JUST_TRAIN_PRESETS, COMBO_DIFFICULTIES, FIGHT_DIFFICULTIES } from '../data/fightPresets';
import { CALL_STYLES, formatCall } from '../data/strikeNumbering';
import COMBO_POOL from '../data/comboCoachData';
import FIGHT_FOCUS_POOL from '../data/fightFocusData';

// COACH LOOKS: the Fight Rounds setup with the coach box redrawn three ways
// (owner, 2026-12-15: "when I put COACH ON, the box should change right there
// and make it simple and clear what the coach will do: either tell me the
// COMBOS to throw, or tell me what to FOCUS ON this round"). Looks only: the
// live screen (FightRoundsSetup.jsx) is unchanged, nothing here starts a
// session, speaks, or saves anything. docs/coach-box/DESIGN-NOTES.md.
//
// A hidden page (/coach-looks, noindex, not linked from the app). With
// ?s=<look>-<state> it draws ONE state full screen inside the app's tab shell,
// locked like the real screen (no scrolling); with no state it lists them.
// scripts/coach-looks-preview.mjs photographs every state.
//
// The choice maps onto the live state exactly (FightRoundsSetup's header):
//   COACH OFF                      → coach false              → Just Train
//   COACH ON · "Calls the combos"  → coach true, focus false  → Combo Coach
//   COACH ON · "Sets a focus ..."  → coach true, focus true   → Fight Focus
//
// The "you'll hear" lines are the app's own data, said as the runners say
// them: a Combo Coach call is the combo's text (formatCall, NAMES), a Fight
// Focus round opens "Round 1. <title>. <cue>" (FightFocusTimer). No new line.

const pick = (pool, id) => pool.find((x) => x.id === id);
const COMBO_SAMPLE = ['bc-07', 'bc-14'].map((id) => formatCall(pick(COMBO_POOL, id).comboText, 'names').speech);
const FOCUS_ROW = pick(FIGHT_FOCUS_POOL, 'box-03');
const FOCUS_SAMPLE = `Round 1. ${FOCUS_ROW.title}. ${FOCUS_ROW.coachingCue}`;

const CHOICES = {
  combos: { icon: '⚡', word: 'COMBOS', plain: 'Calls the combos', more: 'A combo to throw every few seconds.' },
  focus: { icon: '🎯', word: 'FOCUS', plain: 'Sets a focus each round', more: 'One thing to work on. You throw your own.' },
};
const OFF_LINE = 'Just the timer: bell, clock and rest.';

const BLUE = '#8FB4FF';
const GOLD = '#F2BE45';
const BOX = { borderRadius: 14, background: '#0B0F22', border: '1px solid rgba(143,180,255,0.22)' };

const CL_CSS = `
.cl-chips{scrollbar-width:none}.cl-chips::-webkit-scrollbar{display:none}
@keyframes clIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.cl-in{animation:clIn .22s ease-out both}
.cl-col .ftk-head{height:40px!important}
.cl-col .cl-chips button{height:30px!important}
.cl-col .ftk-stack{gap:3px!important}
.cl-col .st-row{height:34px!important}
.cl-col .st-row .st-btn{width:30px!important;height:30px!important}
.cl-col .ftk-diffbtn{height:38px!important}
.cl-col .ftk-togbtn{height:32px!important}
.cl-col .cl-seg{height:48px!important}
@media (max-height: 699px){
.cl-col{gap:4px!important}
.cl-col .ftk-head{height:34px!important}
.cl-col .cl-chips button{height:28px!important}
.cl-col .st-row{height:30px!important}
.cl-col .st-row .st-btn{width:28px!important;height:28px!important}
.cl-col .ftk-stack{gap:2px!important}
.cl-col [data-guide$="-difficulty"]{gap:3px!important}
.cl-col [data-guide$="-difficulty"]>div:first-child{display:none!important}
.cl-col .ftk-diffbtn{height:32px!important}
.cl-col .ftk-togbtn{height:30px!important}
.cl-col .cl-mc{height:30px!important}
.cl-col [data-guide="ff-ghost"]{padding:5px 13px!important}
.cl-col .cl-start button{height:44px!important}
}`;

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const toInt = (s) => parseInt(s, 10);

// COACH OFF | COACH ON, the live screen's segment at a 48px touch height.
function CoachSegment({ coach, setCoach }) {
  const b = (on, label, click) => (
    <button type="button" role="radio" aria-checked={on} data-new="" className="ftk-tog cl-seg" onClick={click} style={{
      flex: 1, height: 48, borderRadius: 10, border: 0, cursor: 'pointer', minWidth: 0,
      background: on ? 'linear-gradient(180deg,#4F8BFF,#2458E0)' : 'transparent', color: on ? '#FFFFFF' : '#8E98BC',
      boxShadow: on ? '0 0 14px rgba(61,123,255,0.5)' : 'none', font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.12em',
    }}>{label}</button>
  );
  return (
    <div role="radiogroup" aria-label="Coach" style={{ display: 'flex', gap: 3 }}>
      {b(!coach, 'COACH OFF', () => setCoach(false))}
      {b(coach, 'COACH ON', () => setCoach(true))}
    </div>
  );
}

// What the coach will say in a round, as one quoted line.
const hearText = (choice) => (choice === 'focus'
  ? <>“{FOCUS_SAMPLE}”</>
  : <>{COMBO_SAMPLE.map((c, i) => <span key={c}>{i ? <span style={{ color: '#5B6890' }}> · </span> : null}“{c}”</span>)}</>);
const HEAR_LABEL = { font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: GOLD, marginRight: 6 };
function Hear({ choice, bubble = false }) {
  const text = hearText(choice);
  if (bubble) {
    return (
      <div data-hear="" className="cl-in" style={{ position: 'relative', display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 11px', borderRadius: '12px 12px 12px 3px', background: 'rgba(61,123,255,0.14)', border: '1px solid rgba(110,155,255,0.45)' }}>
        <Volume2 size={16} color={BLUE} style={{ flexShrink: 0, marginTop: 1 }}/>
        <div style={{ fontSize: 14, lineHeight: 1.25, color: '#FFFFFF', fontWeight: 600 }}>{text}</div>
      </div>
    );
  }
  return (
    <div data-hear="" className="cl-in" style={{ fontSize: 13, lineHeight: 1.3, color: '#CFD8F0', padding: '0 4px' }}>
      <span style={HEAR_LABEL}>YOU&apos;LL HEAR</span>{text}
    </div>
  );
}

// ── LOOK A · TWO CARDS ─────────────────────────────────────────────────────
// The segment stays; COACH ON opens two cards under it in the same box, each
// saying in plain words what the coach does, and the line it says below them.
function BoxCards({ coach, setCoach, choice, setChoice }) {
  const card = (id) => {
    const c = CHOICES[id];
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} data-new="" className="ftk-hit" onClick={() => setChoice(id)} style={{
        fontFamily: 'inherit',
        minHeight: 56, padding: '7px 10px', borderRadius: 10, cursor: 'pointer', minWidth: 0, textAlign: 'left',
        display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2,
        background: on ? 'linear-gradient(180deg,rgba(79,139,255,0.30),rgba(36,88,224,0.22))' : 'rgba(255,255,255,0.02)',
        border: `1.5px solid ${on ? '#6E9BFF' : 'rgba(143,180,255,0.18)'}`, boxShadow: on ? '0 0 14px rgba(61,123,255,0.35)' : 'none',
        color: on ? '#FFFFFF' : '#A9B4D6',
      }}>
        <span style={{ font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: on ? '#FFFFFF' : '#8E98BC' }}>{c.icon} {c.word}</span>
        <span style={{ fontSize: 14, lineHeight: 1.15, fontWeight: 700 }}>{c.plain}</span>
      </button>
    );
  };
  return (
    <div data-coach-box="a" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
      <CoachSegment coach={coach} setCoach={setCoach}/>
      {coach ? (
        <>
          <div role="radiogroup" aria-label="What the coach does" className="cl-in" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {card('combos')}{card('focus')}
          </div>
          <div style={{ paddingBottom: 4 }}><Hear choice={choice}/></div>
        </>
      ) : (
        <div className="cl-in" style={{ fontSize: 13, color: '#A9B4D6', lineHeight: 1.3, padding: '0 6px 4px' }}>{OFF_LINE}</div>
      )}
    </div>
  );
}

// ── LOOK B · SWITCH AND LIST ──────────────────────────────────────────────
// One COACH switch heads the box. On, two plain rows under it, like a
// question with two answers; the chosen row opens to show what you'll hear.
function BoxList({ coach, setCoach, choice, setChoice }) {
  const row = (id) => {
    const c = CHOICES[id];
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} data-new="" className="ftk-hit" onClick={() => setChoice(id)} style={{
        fontFamily: 'inherit',
        minHeight: 48, padding: '6px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'left', minWidth: 0,
        display: 'flex', alignItems: on ? 'flex-start' : 'center', gap: 10,
        background: on ? 'rgba(61,123,255,0.16)' : 'transparent', border: `1px solid ${on ? '#3D7BFF' : 'rgba(143,180,255,0.14)'}`,
      }}>
        <span aria-hidden="true" style={{ width: 18, height: 18, marginTop: on ? 3 : 0, borderRadius: '50%', flexShrink: 0, boxSizing: 'border-box', border: `2px solid ${on ? '#6E9BFF' : '#5B6890'}`, background: on ? 'radial-gradient(circle,#FFFFFF 0 4px,#3D7BFF 5px)' : 'transparent' }}/>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontSize: 15, lineHeight: 1.15, fontWeight: 700, color: on ? '#FFFFFF' : '#A9B4D6' }}>{c.icon} {c.plain}</span>
          {on && <span data-hear="" className="cl-in" style={{ fontSize: 13, lineHeight: 1.25, color: '#CFD8F0' }}><Volume2 size={14} color={GOLD} aria-label="You'll hear" style={{ verticalAlign: '-2px', marginRight: 5 }}/>{hearText(id)}</span>}
        </span>
      </button>
    );
  };
  return (
    <div data-coach-box="b" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
      <button type="button" role="switch" aria-checked={coach} data-new="" className="ftk-tog cl-seg" onClick={() => setCoach(!coach)} style={{
        fontFamily: 'inherit',
        height: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px 0 10px', borderRadius: 10, border: 0, cursor: 'pointer',
        background: 'transparent', color: '#FFFFFF', textAlign: 'left',
      }}>
        <span style={{ font: "700 14px 'Chakra Petch',sans-serif", letterSpacing: '0.12em' }}>COACH</span>
        <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: '#A9B4D6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{coach ? 'What should it do?' : 'Just the timer'}</span>
        <span style={{ font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', color: coach ? '#FFFFFF' : '#8E98BC' }}>{coach ? 'ON' : 'OFF'}</span>
        <span aria-hidden="true" style={{ width: 46, height: 26, borderRadius: 13, flexShrink: 0, position: 'relative', background: coach ? 'linear-gradient(180deg,#4F8BFF,#2458E0)' : '#1A2040', boxShadow: coach ? '0 0 12px rgba(61,123,255,0.5)' : 'inset 0 0 0 1px rgba(143,180,255,0.25)', transition: 'background .18s' }}>
          <span style={{ position: 'absolute', top: 3, left: coach ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#FFFFFF', transition: 'left .18s' }}/>
        </span>
      </button>
      {coach && (
        <>
          <div role="radiogroup" aria-label="What the coach does" className="cl-in" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {row('combos')}{row('focus')}
          </div>
          <div style={{ height: 2 }}/>
        </>
      )}
    </div>
  );
}

// ── LOOK C · ONE COACH BOX ────────────────────────────────────────────────
// Everything the coach does lives in the box: the choice as two tabs, the
// line it says as a speech bubble, then its level (and, for combos, how they
// are called). The timer rows under it are the same with the coach on or off.
function BoxAll({ coach, setCoach, choice, setChoice, level }) {
  const tab = (id) => {
    const c = CHOICES[id];
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} data-new="" className="ftk-tog" onClick={() => setChoice(id)} style={{
        fontFamily: 'inherit',
        flex: 1, minHeight: 48, padding: '4px 8px', borderRadius: 9, border: 0, cursor: 'pointer', minWidth: 0,
        background: on ? 'rgba(242,190,69,0.16)' : 'transparent', boxShadow: on ? `inset 0 0 0 1.5px ${GOLD}` : 'none',
        color: on ? '#FFFFFF' : '#8E98BC', fontSize: 14, fontWeight: 700, lineHeight: 1.1,
      }}>{c.icon} {c.plain}</button>
    );
  };
  return (
    <div data-coach-box="c" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0, borderColor: coach ? 'rgba(110,155,255,0.5)' : 'rgba(143,180,255,0.22)' }}>
      <CoachSegment coach={coach} setCoach={setCoach}/>
      {coach ? (
        <div className="cl-in" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px 6px' }}>
          <div role="radiogroup" aria-label="What the coach does" style={{ display: 'flex', gap: 3, padding: 3, borderRadius: 11, background: '#070A18', border: '1px solid rgba(143,180,255,0.14)' }}>
            {tab('combos')}{tab('focus')}
          </div>
          <Hear choice={choice} bubble/>
          {level}
        </div>
      ) : (
        <div className="cl-in" style={{ fontSize: 13, color: '#A9B4D6', lineHeight: 1.3, padding: '0 6px 4px' }}>{OFF_LINE}</div>
      )}
    </div>
  );
}

// The rest of the setup, the same rows the live screen has (sample values).
function Screen({ look, state }) {
  const [coach, setCoach] = useState(state !== 'off');
  const [choice, setChoice] = useState(state === 'focus' ? 'focus' : 'combos');
  const [cfg, setCfg] = useState({ rounds: 3, lenSec: 180, restSec: 60, preset: null });
  const [warm, setWarm] = useState(0);
  const [ccDiff, setCcDiff] = useState('Normal');
  const [ffDiff, setFfDiff] = useState('Normal');
  const [callStyle, setCallStyle] = useState('names');
  const path = !coach ? 'jt' : choice === 'focus' ? 'ff' : 'cc';
  const set = (k, v) => setCfg((c) => ({ ...c, [k]: v, preset: null }));
  const totalSec = warm * 60 + cfg.rounds * cfg.lenSec + Math.max(0, cfg.rounds - 1) * cfg.restSec;
  const startLabel = path === 'jt' ? 'START TIMER' : path === 'ff' ? 'START SESSION' : 'START COMBOS';
  const startIcon = path === 'jt' ? '⏱' : path === 'ff' ? '🎯' : '⚡';
  const sub = `Boxing · ${path === 'jt' ? 'round timer' : path === 'ff' ? 'focus each round' : 'combo calls'}`;

  const chip = (p) => {
    const on = cfg.preset === p.label;
    return (
      <button key={p.label} type="button" className="ftk-hit" onClick={() => setCfg({ rounds: p.rounds, lenSec: p.lenSec, restSec: p.restSec, preset: p.label })} aria-pressed={on} style={{
        height: 34, padding: '0 11px', borderRadius: 3, cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap',
        background: on ? 'rgba(61,123,255,0.22)' : '#0F1328', border: `1px solid ${on ? 'rgba(110,155,255,0.7)' : 'transparent'}`,
        color: on ? BLUE : '#E6E2F5', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em',
      }}>{p.label.toUpperCase()}</button>
    );
  };

  const level = path === 'ff'
    ? <FightDifficulty levels={FIGHT_DIFFICULTIES} value={ffDiff} onChange={setFfDiff} guide="ff-difficulty" ramp/>
    : <FightDifficulty levels={COMBO_DIFFICULTIES} value={ccDiff} onChange={setCcDiff} guide="cc-difficulty" ramp mark="Normal" markLabel="YOUR LEVEL" hint={ccDiff === 'Normal' ? 'STARTS AT YOUR LEVEL' : 'FOR TODAY ONLY'}/>;
  // Combo Coach's own settings, folded into one line (CALL STYLE, MODE and
  // CADENCE open behind CHANGE, as MODE · CADENCE does on the live screen).
  const comboRow = path === 'cc' && (
    <button type="button" className="ftk-hit cl-mc cl-in" onClick={() => setCallStyle((v) => (v === 'names' ? 'numbers' : 'names'))} style={{
      height: 38, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px 0 12px', borderRadius: 10, cursor: 'pointer', minWidth: 0,
      background: '#0B0F22', border: '1px solid rgba(143,180,255,0.28)', color: '#A9B4D6', font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', whiteSpace: 'nowrap',
    }}>
      <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>CALLS</span>
      <span style={{ color: '#FFFFFF' }}>{(CALL_STYLES.find((cs) => cs.id === callStyle)?.label || callStyle)} · COMBO · 3.5S</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 2, color: BLUE, font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.08em' }}>CHANGE<ChevronDown size={14}/></span>
    </button>
  );

  const box = look === 'a' ? <BoxCards coach={coach} setCoach={setCoach} choice={choice} setChoice={setChoice}/>
    : look === 'b' ? <BoxList coach={coach} setCoach={setCoach} choice={choice} setChoice={setChoice}/>
      : <BoxAll coach={coach} setCoach={setCoach} choice={choice} setChoice={setChoice} level={<>{level}{comboRow}</>}/>;

  return (
    <PhoneFrame useBrandBg>
      <FightBackdrop/>
      <style dangerouslySetInnerHTML={{ __html: fightTimerCSS + CL_CSS }}/>
      <div className="ftk-col cl-col" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', gap: 6,
        padding: '6px 16px 0', '--ftk-gap-short': '4px',
        paddingBottom: 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))',
      }}>
        <FightHeader title="FIGHT ROUNDS" sub={sub} onBack={() => {}} onHelp={() => {}}/>
        <div className="cl-chips" style={{ display: 'flex', gap: 6, overflowX: 'auto', flexShrink: 0, margin: '0 -16px', padding: '0 16px' }}>
          {JUST_TRAIN_PRESETS.map(chip)}
        </div>

        {box}

        <div className="ftk-stack" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <StepperRow label="WARM-UP" height={38} value={warm} min={0} max={60} step={1} display={(v) => (v <= 0 ? 'OFF' : `${v}:00`)} parse={toInt} onChange={setWarm}/>
          <StepperRow label="ROUNDS" height={38} value={cfg.rounds} min={1} max={coach ? 12 : 20} step={1} parse={toInt} onChange={(v) => set('rounds', v)}/>
          <StepperRow label="ROUND LENGTH" height={38} value={cfg.lenSec} min={30} max={480} step={30} display={mmss} parse={(s) => Math.round(parseFloat(s) * 60)} onChange={(v) => set('lenSec', v)}/>
          <StepperRow label="ROUND REST" height={38} value={cfg.restSec} unit="S" min={0} max={120} step={5} parse={toInt} onChange={(v) => set('restSec', v)}/>
          {!coach && <TotalRow label="TOTAL" value={`${Math.round(totalSec / 60)} MIN`}/>}
        </div>

        {coach && look !== 'c' && <div className="cl-in" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>{level}{comboRow}</div>}

        <GhostBattleRow ghost={null} myBest={null} onPick={() => {}} onCode={() => {}}/>
        <div className="cl-start">
          <TrainingCTA variant="gold" label={coach ? `${startLabel} · ${Math.round(totalSec / 60)} MIN` : startLabel} icon={startIcon} height={48}
            style={{ width: '100%', fontSize: 13, letterSpacing: '0.1em' }} onClick={() => {}}/>
        </div>
      </div>
    </PhoneFrame>
  );
}

export const LOOKS = [
  { id: 'a', name: 'Two cards', note: 'COACH OFF | COACH ON stays as it is. ON opens two cards in the same box, "Calls the combos" and "Sets a focus each round", with the line you will hear under them. Level and the combo settings sit below the timer rows, as today.' },
  { id: 'b', name: 'Switch and list', note: 'One COACH switch heads the box. ON asks "What should it do?" and shows two plain answers; the chosen one opens with a sentence on what happens in the round, then the line you will hear.' },
  { id: 'c', name: 'One coach box', note: 'Everything the coach does lives in one box: the choice as two tabs, the line it says as a speech bubble, then its level (and, for combos, how they are called). The timer rows below never change.' },
];
const STATE_NAMES = { off: 'Coach off', combos: 'Coach on · combos', focus: 'Coach on · focus' };
export const STATES = LOOKS.flatMap((l) => ['off', 'combos', 'focus'].map((st) => ({ s: `${l.id}-${st}`, look: l.id, state: st, group: `${l.id.toUpperCase()} · ${l.name}`, title: STATE_NAMES[st] })));

// The app's tab shell, locked as the live screen is (WithNav lock): nothing
// scrolls, the tab bar fixed at the bottom.
function Shell({ s, children }) {
  return (
    <div data-cl-state={s} style={{ position: 'relative', width: '100%', maxWidth: 440, height: '100dvh', margin: '0 auto', background: '#0a0014', overflow: 'hidden' }}>
      <div className="no-scrollbar" data-cl-scroller="" style={{ height: '100dvh', overflow: 'hidden', '--tm-resume-top': '102px' }}>
        {children}
      </div>
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 440, zIndex: 100 }}>
        <BottomNav active="train" onNavigate={() => {}}/>
      </div>
    </div>
  );
}

function Gallery() {
  return (
    <div data-cl-state="gallery" style={{ minHeight: '100vh', background: '#07060C', color: '#fff' }}>
      <main style={{ maxWidth: 440, margin: '0 auto', padding: '20px 16px 60px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.18em', color: GOLD }}>LOOKS ONLY · NOTHING WIRED UP</span>
          <h1 style={{ margin: 0, font: "700 22px 'Chakra Petch',sans-serif", letterSpacing: '0.06em', lineHeight: 1.15 }}>THE COACH BOX</h1>
          <p style={{ margin: 0, fontSize: 15, color: '#CFD8F0', lineHeight: 1.4 }}>
            Fight Rounds with the coach on: what will it do? Either it calls the combos, or it sets a focus each round. Three ways to make that plain. Tap COACH on any screen to see the box change.
          </p>
        </header>
        {LOOKS.map((l) => (
          <section key={l.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.14em', color: BLUE }}>{l.id.toUpperCase()} · {l.name.toUpperCase()}</span>
            <span style={{ fontSize: 14, color: '#CFD8F0', lineHeight: 1.35 }}>{l.note}</span>
            {STATES.filter((x) => x.look === l.id).map((x) => (
              <a key={x.s} href={`?s=${x.s}`} style={{ display: 'flex', alignItems: 'center', minHeight: 48, padding: '0 12px', borderRadius: 12, textDecoration: 'none', boxSizing: 'border-box', background: '#0B0F22', border: '1px solid rgba(143,180,255,0.25)', color: '#fff', font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.08em' }}>
                {x.title.toUpperCase()} <span style={{ color: BLUE, marginLeft: 6 }}>· {x.s}</span>
              </a>
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}

export default function CoachLooks({ s }) {
  const st = STATES.find((x) => x.s === s);
  return (
    <>
      <style>{STYLE}</style>
      {st ? <Shell s={st.s}><Screen look={st.look} state={st.state}/></Shell> : <Gallery/>}
    </>
  );
}
