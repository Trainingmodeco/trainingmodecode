import { useEffect, useState } from 'react';
import { AudioLines, ChevronDown, Crosshair, Ghost, Megaphone, Timer, Volume2 } from 'lucide-react';
import { STYLE } from '../Styles';
import BottomNav from '../BottomNav';
import PhoneFrame from '../PhoneFrame';
import TrainingCTA from '../shared/TrainingCTA';
import FolderTabs from '../shared/FolderTabs';
import { StepperRow, TotalRow } from '../shared/Stepper';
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
// A Fight Focus round opens with FightFocusTimer's own words: `Round N. <title>. <cue>`.
const focusLine = (n, id) => { const f = pick(FIGHT_FOCUS_POOL, id); return `Round ${n}. ${f.title}. ${f.coachingCue}`; };
const FOCUS_SAMPLE = focusLine(1, 'box-03');
// D cycles two real lines of each: the two combos above, two round openings.
const CYCLE = { combos: COMBO_SAMPLE, focus: [FOCUS_SAMPLE, focusLine(2, 'box-04')] };

const CHOICES = {
  combos: { word: 'COMBOS', plain: 'Calls the combos', more: 'A combo to throw every few seconds.' },
  focus: { word: 'FOCUS', plain: 'Sets a focus each round', more: 'One thing to work on. You throw your own.' },
};
const OFF_LINE = 'Just the timer: bell, clock and rest.';

// The two choices' icons: line icons (lucide, the app's icon set, stroke 2),
// never a platform emoji, so they look the same on every phone. The coach
// calls out (a megaphone); a focus is one thing to aim at (a crosshair).
const ICONS = { combos: Megaphone, focus: Crosshair };
function ChoiceIcon({ id, size = 16, color = 'currentColor' }) {
  const I = ICONS[id];
  return <I size={size} color={color} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0 }}/>;
}
// Icon then words, on one baseline (wraps under the words, not the icon).
const withIcon = (id, text, size = 16, gap = 7) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap, minWidth: 0 }}><ChoiceIcon id={id} size={size}/><span>{text}</span></span>
);

const BLUE = '#8FB4FF';
const GOLD = '#F2BE45';
const BOX = { borderRadius: 14, background: '#0B0F22', border: '1px solid rgba(143,180,255,0.22)' };

const CL_CSS = `
.cl-chips{scrollbar-width:none}.cl-chips::-webkit-scrollbar{display:none}
@keyframes clIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.cl-in{animation:clIn .22s ease-out both}
/* COACH ON glows a little: a soft outer glow in the active blue on a layer of
   its own (opacity only, so no layout shift and no repaint of the control),
   breathing slowly; still under reduced motion. */
.cl-glow{position:relative}
.cl-glow::after{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  box-shadow:0 0 0 1px rgba(143,180,255,0.55),0 0 18px 3px rgba(61,123,255,0.6);opacity:.75;animation:clGlow 2.6s ease-in-out infinite}
@keyframes clGlow{50%{opacity:1}}
.ftb-tab.cl-tabglow.on::after{content:'';position:absolute;inset:0;pointer-events:none;z-index:0;
  box-shadow:0 -4px 16px 1px rgba(242,190,69,0.45),inset 0 1.5px 0 #FFE9A8;opacity:.7;animation:clGlow 2.6s ease-in-out infinite}
@media (prefers-reduced-motion: reduce){.cl-glow::after,.ftb-tab.cl-tabglow.on::after{animation:none}.cl-in{animation:none}}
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
.cl-col .cl-e-idle{display:none!important}
.cl-col .cl-ecard{min-height:50px!important;padding-top:4px!important;padding-bottom:4px!important}
.cl-col .cl-g-ask{display:none!important}
}
/* E and G carry more in the box: on a 740px phone their DIFFICULTY label row goes too (the chips stay). */
@media (max-height: 760px){
.cl-look-e [data-guide$="-difficulty"]>div:first-child,.cl-look-g [data-guide$="-difficulty"]>div:first-child{display:none!important}
}`;

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const toInt = (s) => parseInt(s, 10);

// COACH OFF | COACH ON, the live screen's segment at a 48px touch height.
// `glow` (B onward): COACH ON carries the soft breathing glow.
function CoachSegment({ coach, setCoach, glow = false }) {
  const b = (on, label, click) => (
    <button type="button" role="radio" aria-checked={on} data-new="" className={`ftk-tog cl-seg${on && glow && label === 'COACH ON' ? ' cl-glow' : ''}`} onClick={click} style={{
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
        <span style={{ font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: on ? '#FFFFFF' : '#8E98BC' }}>{withIcon(id, c.word, 14, 6)}</span>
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

// The on/off pill of B, E and F; it glows when on.
function SwitchPill({ on }) {
  return (
    <span aria-hidden="true" className={on ? 'cl-glow' : undefined} style={{ width: 46, height: 26, borderRadius: 13, flexShrink: 0, position: 'relative', background: on ? 'linear-gradient(180deg,#4F8BFF,#2458E0)' : '#1A2040', boxShadow: on ? '0 0 12px rgba(61,123,255,0.5)' : 'inset 0 0 0 1px rgba(143,180,255,0.25)', transition: 'background .18s' }}>
      <span style={{ position: 'absolute', top: 3, left: on ? 23 : 3, width: 20, height: 20, borderRadius: '50%', background: '#FFFFFF', transition: 'left .18s' }}/>
    </span>
  );
}

// The COACH switch row of B and E: one 48px button, the whole row toggles.
function SwitchRow({ coach, setCoach, onHint = 'What should it do?' }) {
  return (
    <button type="button" role="switch" aria-checked={coach} data-new="" className="ftk-tog cl-seg" onClick={() => setCoach(!coach)} style={{
      fontFamily: 'inherit',
      height: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px 0 10px', borderRadius: 10, border: 0, cursor: 'pointer',
      background: 'transparent', color: '#FFFFFF', textAlign: 'left',
    }}>
      <span style={{ font: "700 14px 'Chakra Petch',sans-serif", letterSpacing: '0.12em' }}>COACH</span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: '#A9B4D6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{coach ? onHint : 'Just the timer'}</span>
      <span style={{ font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', color: coach ? '#FFFFFF' : '#8E98BC' }}>{coach ? 'ON' : 'OFF'}</span>
      <SwitchPill on={coach}/>
    </button>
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
          <span style={{ fontSize: 15, lineHeight: 1.15, fontWeight: 700, color: on ? '#FFFFFF' : '#A9B4D6' }}>{withIcon(id, c.plain)}</span>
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
        <SwitchPill on={coach}/>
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
      }}>{withIcon(id, c.plain)}</button>
    );
  };
  return (
    <div data-coach-box="c" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0, borderColor: coach ? 'rgba(110,155,255,0.5)' : 'rgba(143,180,255,0.22)' }}>
      <CoachSegment coach={coach} setCoach={setCoach} glow/>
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

// Reduced motion stops the cycling (and the glow's breathing).
const reducedMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

// The two-way choice as tabs (D): plain words with the icon.
function ChoiceTabs({ choice, setChoice, accent = GOLD }) {
  const tab = (id) => {
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} data-new="" className="ftk-tog" onClick={() => setChoice(id)} style={{
        fontFamily: 'inherit', flex: 1, minHeight: 48, padding: '4px 8px', borderRadius: 9, border: 0, cursor: 'pointer', minWidth: 0,
        background: on ? `${accent}29` : 'transparent', boxShadow: on ? `inset 0 0 0 1.5px ${accent}` : 'none',
        color: on ? '#FFFFFF' : '#8E98BC', fontSize: 14, fontWeight: 700, lineHeight: 1.1,
      }}>{withIcon(id, CHOICES[id].plain)}</button>
    );
  };
  return (
    <div role="radiogroup" aria-label="What the coach does" style={{ display: 'flex', gap: 3, padding: 3, borderRadius: 11, background: '#070A18', border: '1px solid rgba(143,180,255,0.14)' }}>
      {tab('combos')}{tab('focus')}
    </div>
  );
}

// ── LOOK D · BIG SWITCH, LIVE BUBBLE ──────────────────────────────────────
// C with a taller COACH switch (an icon on each half) and a bubble that plays
// the round back: it steps through two real lines of the chosen kind, one
// every 2.6 s, its height held so nothing below moves.
function LiveBubble({ choice }) {
  const lines = CYCLE[choice];
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (reducedMotion()) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % lines.length), 2600);
    return () => clearInterval(t);
  }, [choice, lines.length]);
  return (
    <div data-hear="" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 10px 8px 11px', borderRadius: '12px 12px 12px 3px', background: 'rgba(61,123,255,0.14)', border: '1px solid rgba(110,155,255,0.45)' }}>
      <Volume2 size={16} color={BLUE} aria-label="You'll hear" style={{ flexShrink: 0, marginTop: 1 }}/>
      <div key={`${choice}-${i}`} className="cl-in cl-live" style={{ flex: 1, minWidth: 0, minHeight: choice === 'focus' ? 36 : 18, fontSize: 14, lineHeight: 1.25, color: '#FFFFFF', fontWeight: 600 }}>“{lines[i]}”</div>
      <span aria-hidden="true" style={{ display: 'flex', gap: 4, marginTop: 6, flexShrink: 0 }}>
        {lines.map((l, k) => <span key={l} style={{ width: 6, height: 6, borderRadius: 3, background: k === i ? BLUE : 'rgba(143,180,255,0.3)' }}/>)}
      </span>
    </div>
  );
}
// COACH OFF | COACH ON as the app's binder-folder tabs (shared FolderTabs, a
// radiogroup), as the live screen draws it since 2026-12-15: the picked tab
// runs into the box, and COACH ON glows a little.
const tabLabel = (Icon, words) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Icon size={16} strokeWidth={2} aria-hidden="true"/>{words}</span>;
function BoxLive({ coach, setCoach, choice, setChoice, level }) {
  return (
    <div data-coach-box="d" style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
      <FolderTabs kind="radio" label="Coach" tone="blue" slant active={coach ? 'on' : 'off'} onPick={(id) => setCoach(id === 'on')} style={{ height: 48 }}
        items={[{ id: 'off', label: tabLabel(Timer, 'COACH OFF') }, { id: 'on', label: tabLabel(AudioLines, 'COACH ON'), tone: 'gold', className: 'cl-tabglow' }]}/>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 4px 4px', background: 'linear-gradient(180deg,#081026 0%,#0B0F22 60%)', border: `1px solid ${coach ? 'rgba(242,190,69,0.6)' : 'rgba(126,166,255,0.45)'}`, borderTopWidth: 0, borderRadius: '0 0 14px 14px', boxShadow: coach ? '0 2px 16px rgba(242,190,69,0.16)' : 'none', transition: 'border-color .2s ease, box-shadow .2s ease' }}>
        {coach ? (
          <div className="cl-in" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px 6px' }}>
            <ChoiceTabs choice={choice} setChoice={setChoice} accent={BLUE}/>
            <LiveBubble choice={choice}/>
            {level}
          </div>
        ) : (
          <div className="cl-in" style={{ fontSize: 13, color: '#A9B4D6', lineHeight: 1.3, padding: '0 6px 4px' }}>{OFF_LINE}</div>
        )}
      </div>
    </div>
  );
}

// ── LOOK E · SWITCH AND CARDS ─────────────────────────────────────────────
// B's switch, with the two answers as full-width cards: the icon in a tile on
// the left, the plain words, and the line that kind of coach says inside each
// card, so both are read before either is picked.
function BoxCardsList({ coach, setCoach, choice, setChoice }) {
  const card = (id) => {
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} data-new="" className="ftk-hit cl-ecard" onClick={() => setChoice(id)} style={{
        fontFamily: 'inherit', minHeight: 56, padding: '7px 10px 7px 8px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', minWidth: 0,
        display: 'flex', alignItems: 'center', gap: 10,
        background: on ? 'linear-gradient(90deg,rgba(79,139,255,0.26),rgba(36,88,224,0.10))' : 'rgba(255,255,255,0.02)',
        border: `1.5px solid ${on ? '#6E9BFF' : 'rgba(143,180,255,0.16)'}`, boxShadow: on ? '0 0 12px rgba(61,123,255,0.3)' : 'none',
      }}>
        <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: on ? 'linear-gradient(180deg,#4F8BFF,#2458E0)' : '#141A36', color: on ? '#FFFFFF' : '#8E98BC' }}>
          <ChoiceIcon id={id} size={20}/>
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
          <span style={{ fontSize: 15, lineHeight: 1.15, fontWeight: 700, color: on ? '#FFFFFF' : '#A9B4D6' }}>{CHOICES[id].plain}</span>
          <span data-hear={on ? '' : undefined} className={on ? undefined : 'cl-e-idle'} style={{ fontSize: 13, lineHeight: 1.25, color: on ? '#CFD8F0' : '#7F89AC' }}>{hearText(id)}</span>
        </span>
      </button>
    );
  };
  return (
    <div data-coach-box="e" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
      <SwitchRow coach={coach} setCoach={setCoach}/>
      {coach && (
        <div role="radiogroup" aria-label="What the coach does" className="cl-in" style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBottom: 2 }}>
          {card('combos')}{card('focus')}
        </div>
      )}
    </div>
  );
}

// ── LOOK F · ONE ROW ──────────────────────────────────────────────────────
// For short phones: the whole coach box is one 48px row (the COACH switch on
// the left, the choice as two icon buttons on the right). Turning the coach
// on grows one line under it, in place: the choice in plain words, then the
// line you'll hear.
function BoxRow({ coach, setCoach, choice, setChoice }) {
  const mini = (id) => {
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} aria-label={CHOICES[id].plain} data-new="" className="ftk-tog" onClick={() => setChoice(id)} style={{
        flex: 1, minWidth: 0, height: 48, borderRadius: 9, border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        background: on ? 'rgba(61,123,255,0.28)' : 'transparent', boxShadow: on ? 'inset 0 0 0 1.5px #3D7BFF' : 'none',
        color: on ? '#FFFFFF' : '#8E98BC', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em',
      }}><ChoiceIcon id={id} size={16}/>{CHOICES[id].word}</button>
    );
  };
  return (
    <div data-coach-box="f" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button type="button" role="switch" aria-checked={coach} data-new="" className="ftk-tog" onClick={() => setCoach(!coach)} style={{
          height: 48, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', borderRadius: 10, border: 0, cursor: 'pointer', background: 'transparent', color: '#FFFFFF',
        }}>
          <span style={{ font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.12em' }}>COACH</span>
          <SwitchPill on={coach}/>
        </button>
        {coach ? (
          <div role="radiogroup" aria-label="What the coach does" className="cl-in" style={{ flex: 1, minWidth: 0, display: 'flex', gap: 3, padding: 0 }}>
            {mini('combos')}{mini('focus')}
          </div>
        ) : (
          <span className="cl-in" style={{ flex: 1, minWidth: 0, fontSize: 13, color: '#A9B4D6', textAlign: 'right', paddingRight: 8 }}>Just the timer</span>
        )}
      </div>
      {coach && (
        <div data-hear="" className="cl-in" style={{ fontSize: 13, lineHeight: 1.3, color: '#CFD8F0', padding: '0 8px 5px' }}>
          <span style={{ color: '#FFFFFF', fontWeight: 700 }}>{CHOICES[choice].plain}:</span> {hearText(choice)}
        </div>
      )}
    </div>
  );
}

// ── LOOK G · ASK THE COACH ────────────────────────────────────────────────
// A short chat in the box. Turn the coach on and it asks what you want; the
// two plain answers are reply buttons on your side; its answer is the line it
// will say. The box reads as a conversation, so the choice needs no label.
function BoxChat({ coach, setCoach, choice, setChoice }) {
  const reply = (id) => {
    const on = choice === id;
    return (
      <button key={id} type="button" role="radio" aria-checked={on} data-new="" className="ftk-hit" onClick={() => setChoice(id)} style={{
        fontFamily: 'inherit', flex: 1, minWidth: 0, minHeight: 48, padding: '5px 9px', borderRadius: '14px 14px 3px 14px', cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center',
        background: on ? 'linear-gradient(180deg,#FFE9A8,#F2BE45 60%,#D89A24)' : 'transparent',
        border: `1.5px solid ${on ? '#FFE9A8' : 'rgba(242,190,69,0.45)'}`, color: on ? '#1A1204' : '#F2D58A',
        fontSize: 14, fontWeight: 700, lineHeight: 1.1, boxShadow: on ? '0 0 12px rgba(242,190,69,0.35)' : 'none',
      }}>{withIcon(id, CHOICES[id].plain, 15, 6)}</button>
    );
  };
  const coachBubble = (children, hear) => (
    <div data-hear={hear ? '' : undefined} className={hear ? 'cl-in' : 'cl-in cl-g-ask'} style={{ alignSelf: 'flex-start', display: 'flex', gap: 7, alignItems: 'flex-start', padding: hear ? '6px 10px' : '4px 10px', borderRadius: '12px 12px 12px 3px', background: 'rgba(61,123,255,0.16)', border: '1px solid rgba(110,155,255,0.4)', fontSize: 14, lineHeight: 1.25, color: '#FFFFFF', fontWeight: 600 }}>
      {children}
    </div>
  );
  return (
    <div data-coach-box="g" style={{ ...BOX, padding: 4, display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
      <CoachSegment coach={coach} setCoach={setCoach} glow/>
      {coach ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px 6px' }}>
          {coachBubble(<span>What do you want from me?</span>)}
          <div role="radiogroup" aria-label="What the coach does" className="cl-in" style={{ display: 'flex', gap: 6 }}>{reply('combos')}{reply('focus')}</div>
          {coachBubble(<><Volume2 size={16} color={BLUE} aria-label="You'll hear" style={{ flexShrink: 0, marginTop: 1 }}/><span key={choice}>{hearText(choice)}</span></>, true)}
        </div>
      ) : (
        <div className="cl-in" style={{ fontSize: 13, color: '#A9B4D6', lineHeight: 1.3, padding: '0 6px 4px' }}>{OFF_LINE}</div>
      )}
    </div>
  );
}

// The ghost row as the live screen draws it with no ghost yet, its 👻 swapped
// for a line icon (the looks carry no platform emoji). Looks only.
function LookGhostRow() {
  return (
    <div data-guide="ff-ghost" style={{ borderRadius: 12, border: '1px solid rgba(168,85,247,0.28)', background: 'rgba(16,4,30,0.8)', padding: '10px 13px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <Ghost size={16} color="#c9a6ff" strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0 }}/>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ font: "800 10px 'Orbitron',sans-serif", color: '#c9a6ff', letterSpacing: '0.06em' }}>GHOST BATTLE</div>
          <div style={{ font: "600 8.5px 'Rajdhani',sans-serif", color: '#9a90b8', marginTop: 1 }}>Finish a session to create your first ghost, then race it.</div>
        </div>
        <button type="button" style={{ background: 'none', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 7, color: '#9a90b8', cursor: 'pointer', font: "800 8px 'Orbitron',sans-serif", padding: '5px 8px' }}>CODE</button>
      </div>
    </div>
  );
}

// Looks whose coach box holds the level and the combo settings.
const IN_BOX = new Set(['c', 'd']);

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
  const StartIcon = path === 'jt' ? Timer : path === 'ff' ? Crosshair : Megaphone;
  const startIcon = <StartIcon size={15} strokeWidth={2.2} aria-hidden="true" style={{ verticalAlign: '-2px' }}/>;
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

  const BOXES = { a: BoxCards, b: BoxList, c: BoxAll, d: BoxLive, e: BoxCardsList, f: BoxRow, g: BoxChat };
  const Box = BOXES[look];
  const levelInBox = IN_BOX.has(look);
  const box = <Box coach={coach} setCoach={setCoach} choice={choice} setChoice={setChoice} level={levelInBox ? <>{level}{comboRow}</> : null}/>;

  return (
    <PhoneFrame useBrandBg>
      <FightBackdrop/>
      <style dangerouslySetInnerHTML={{ __html: fightTimerCSS + CL_CSS }}/>
      <div className={`ftk-col cl-col cl-look-${look}`} style={{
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

        {coach && !levelInBox && <div className="cl-in" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>{level}{comboRow}</div>}

        <LookGhostRow/>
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
  { id: 'd', name: 'Folder tabs, live bubble', note: 'C with COACH OFF | COACH ON as the app\'s folder tabs (the picked tab runs into the box) and a bubble that plays two real lines of the chosen kind in turn, so you hear the round before you start it.' },
  { id: 'e', name: 'Switch and cards', note: "B's switch with the two answers as full-width cards: the icon on the left, the plain words, and the line each kind of coach says inside its card." },
  { id: 'f', name: 'One row', note: 'For short phones: COACH and the choice share one 48px row. Coach on grows one line under it, in place: the choice in plain words and the line you will hear.' },
  { id: 'g', name: 'Ask the coach', note: 'A short chat in the box: the coach asks what you want, the two plain answers are your reply buttons, and its answer is the line it will say.' },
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
            Fight Rounds with the coach on: what will it do? Either it calls the combos, or it sets a focus each round. Seven ways to make that plain. Tap COACH on any screen to see the box change.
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
