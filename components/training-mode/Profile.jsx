import { useState, useRef, useEffect } from 'react';
import PhoneFrame from './PhoneFrame';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES } from './shared/screenGuides';
import TrainingHeader from './TrainingHeader';
import WordmarkTM from './WordmarkTM';
import CornerHUD from './CornerHUD';
import { ChevronLeft, MessageSquare, Bell, Volume2, Globe } from 'lucide-react';
import { C } from './Styles';
import { ENCOURAGEMENT_FREQUENCIES, encouragementFrequency, describeEncouragement } from './data/coachEncouragement';
import { CALL_STYLES, callStyleOf, formatCall } from './data/strikeNumbering';
import AccountCard from './AccountCard';
import { hasProEntitlement } from './data/entitlements';
import { loadStats, getLevel, getStreak, getLevelProgress } from './data/userStats';
import { getCurrentTier, tierImage, tierIndexForLevel, trainingSessionCount } from './data/tiers';
import { getAudioSettings, saveAudioSettings, externalDuckingSupported } from './data/audioEngine';
import { loadReminderSettings, saveReminderSettings, requestNotificationPermission, getNotificationPermissionStatus } from './data/reminderEngine';
import { planText } from './data/comboStreak';
import { loadGamePlan, saveGamePlan } from './data/gamePlan';
import { PRIVACY_URL, TERMS_URL, SUPPORT_URL, INSTAGRAM_URL, MARKETING_SITE_URL, openExternalUrl } from './data/links';
import { GOALS, LEVELS, DISCIPLINE_CHOICES } from './data/profileOptions';
import { loadProfile } from './data/userProfile';
import { sharesGhosts, removeMyPoolGhosts } from './data/ghostCloud';
import LevelView from './LevelView';
import VoiceCheck from './shared/VoiceCheck';
import { retentionOn } from './data/retentionFlags';
import { setWeekTarget, chosenWeekTarget, loadWeekStreak, saveGamePlanKeepingTarget, weekStreakCount } from './data/weekStreakStore';
import { OneUpMeter, WEEK_TARGET_HINT, weekTargetNote, oneUpNote } from './retention/ui/WeekTargetRow';
import { WEEK_TARGETS } from './data/weekStreak';
import { loadPower } from './data/powerStore';
import { RustyPortraitImage } from './retention/ui/RustyLook';
import BoardProfile, { BoardProfileRow } from './retention/ui/BoardProfile';
import ScrollCue from './shared/ScrollCue';

// Edit profile's three steps. Each tab is a real tab (role="tab"), 48px tall,
// numbered so it reads as a step; the open one is filled gold and glows, the
// others keep a clear outline and bright text so they read as tappable.
const EDIT_STEPS = [
  { id: 'you', label: 'YOU', sub: 'Avatar · body' },
  { id: 'training', label: 'TRAINING', sub: 'Goal · game plan' },
  { id: 'settings', label: 'SETTINGS', sub: 'Sound · alerts · PRO' },
];

const stepTabsCSS = `
.ep-tabs { display: flex; gap: 5px; margin: 2px 14px 0; padding: 4px; flex-shrink: 0; border-radius: 14px;
  background: linear-gradient(180deg,#140a2a,#08050f); border: 1px solid rgba(196,164,216,.3); }
.ep-tab { position: relative; flex: 1; min-width: 0; min-height: 48px; padding: 4px 3px 5px; border-radius: 10px;
  border: 1px solid rgba(196,164,216,.28); background: rgba(255,255,255,.04); color: #E2D8F6; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  -webkit-tap-highlight-color: transparent; transition: background .18s ease, border-color .18s ease, color .18s ease, box-shadow .18s ease; }
.ep-tab:hover:not(.on) { background: rgba(176,106,255,.14); border-color: rgba(196,164,216,.6); color: #fff; }
.ep-tab:focus-visible { outline: 2px solid #5FE3FF; outline-offset: 2px; }
.ep-tab:active { filter: brightness(1.12); }
.ep-top { display: flex; align-items: center; gap: 5px; max-width: 100%; }
.ep-num { flex-shrink: 0; width: 16px; height: 16px; border-radius: 50%; box-sizing: border-box; border: 1.5px solid rgba(226,216,246,.7);
  display: flex; align-items: center; justify-content: center; font: 800 9px 'Orbitron',sans-serif; line-height: 1; }
.ep-lbl { font: 800 11px 'Orbitron',sans-serif; letter-spacing: .05em; white-space: nowrap; }
.ep-sub { max-width: 100%; font: 600 10px 'Rajdhani',sans-serif; letter-spacing: .03em; color: #A99FC8;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ep-tab.on { background: linear-gradient(180deg,#FFE878,#FACC15); border-color: #FDE047; color: #1A0D00;
  box-shadow: 0 0 18px rgba(253,224,71,.5), inset 0 1px 0 rgba(255,255,255,.55); }
.ep-tab.on .ep-num { background: #1A0D00; border-color: #1A0D00; color: #FDE047; }
.ep-tab.on .ep-sub { color: rgba(26,13,0,.78); }
@media (max-width: 370px) { .ep-lbl { font-size: 10px; letter-spacing: .03em; } .ep-top { gap: 4px; } }
`;

function StepTabs({ step, onPick }) {
  const refs = useRef([]);
  const go = (i) => { const n = (i + EDIT_STEPS.length) % EDIT_STEPS.length; onPick(n); refs.current[n]?.focus(); };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(step - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(EDIT_STEPS.length - 1); }
  };
  return (
    <>
      <style>{stepTabsCSS}</style>
      <div role="tablist" aria-label="Edit profile steps" className="ep-tabs" data-ui="edit-steps">
        {EDIT_STEPS.map((s, i) => {
          const on = i === step;
          return (
            <button
              key={s.id} ref={(el) => { refs.current[i] = el; }} type="button"
              role="tab" id={`ep-tab-${s.id}`} aria-controls="ep-panel" aria-selected={on ? 'true' : 'false'}
              aria-label={`${s.label}, step ${i + 1} of ${EDIT_STEPS.length}`} tabIndex={on ? 0 : -1}
              className={`ep-tab${on ? ' on' : ''}`} data-step={s.id}
              onClick={() => onPick(i)} onKeyDown={onKey}
            >
              <span className="ep-top"><b className="ep-num" aria-hidden="true">{i + 1}</b><span className="ep-lbl">{s.label}</span></span>
              <small className="ep-sub" aria-hidden="true">{s.sub}</small>
            </button>
          );
        })}
      </div>
    </>
  );
}


function SectionLabel({ text }) {
  return (
    <div style={{
      fontFamily: "'Orbitron',sans-serif", fontSize: 9, color: C.muted,
      letterSpacing: '0.18em', marginBottom: 4, fontWeight: 600,
    }}>{text}</div>
  );
}

function PillRow({ opts, val, onPick, wrap = false }) {
  return (
    <div style={{ display: 'flex', gap: 7, flexWrap: wrap ? 'wrap' : 'nowrap', marginBottom: 4 }}>
      {opts.map(o => {
        const active = o === val;
        return (
          <button key={o} onClick={() => onPick(o)} style={{
            padding: '7px 14px', borderRadius: 20, minHeight: 34,
            fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 10,
            letterSpacing: '0.06em', transition: 'all 0.18s',
            background: active ? 'rgba(168,85,247,0.12)' : 'rgba(12,2,24,0.7)',
            color: active ? C.neon : '#9a90b8',
            border: active ? '1.5px solid rgba(168,85,247,0.65)' : '1.5px solid rgba(255,255,255,0.07)',
            boxShadow: active ? '0 0 10px rgba(168,85,247,0.25)' : 'none',
            cursor: 'pointer',
          }}>
            {o}
          </button>
        );
      })}
    </div>
  );
}


// Edit profile's TRAINING step (owner, 2026-12-03: "Make this slimmer. Make
// the days and time sliders."; controls fill about three quarters of the step,
// the rest left empty above SAVE PROFILE). Its sizes follow the phone's height
// (--ep-seg, --ep-gap, --ep-sl on .ep-train): tight on a 740px phone, a little
// roomier on an 844px one, so the step reads the same on both.
//
// One choice from a few is a joined segmented grid (`cols` per row): one box,
// thin dividers. A segment is drawn 38px tall on a short phone; an invisible
// strip above and below its outer edge keeps every tap target 44px.
// opts: [{ id, label, aria? }]; `inline` puts a short label at the left.
const segCSS = `
.ep-train { --ep-seg: clamp(38px, calc(38px + (100vh - 740px) * 0.06), 46px);
  --ep-gap: clamp(9px, calc(12px + (100vh - 740px) * 0.11), 26px);
  --ep-sl: clamp(44px, calc(44px + (100vh - 740px) * 0.07), 54px);
  display: flex; flex-direction: column; gap: var(--ep-gap); }
.ep-head { font: 600 9px 'Orbitron',sans-serif; letter-spacing: .18em; color: ${C.muted}; margin-bottom: 4px; line-height: 11px; }
.ep-seg { display: grid; border-radius: 10px; background: rgba(168,85,247,0.2); border: 1px solid rgba(168,85,247,0.2); gap: 1px; }
.ep-opt { position: relative; min-width: 0; min-height: var(--ep-seg); padding: 2px 4px; border: none; cursor: pointer; background: rgba(12,2,24,0.88);
  color: #b8aed2; font: 700 9px 'Orbitron',sans-serif; letter-spacing: .03em; line-height: 1.2; text-align: center;
  display: flex; align-items: center; justify-content: center;
  -webkit-tap-highlight-color: transparent; transition: background .18s ease, color .18s ease, box-shadow .18s ease; }
.ep-opt::before { content: ''; position: absolute; left: 0; right: 0; top: 0; bottom: 0; }
.ep-opt.xt::before { top: min(0px, calc((var(--ep-seg) - 44px) / 2)); }
.ep-opt.xb::before { bottom: min(0px, calc((var(--ep-seg) - 44px) / 2)); }
.ep-opt.xt.x2::before { top: min(0px, calc(var(--ep-seg) - 44px)); }
.ep-opt.xb.x2::before { bottom: min(0px, calc(var(--ep-seg) - 44px)); }
.ep-opt:hover:not(.on) { color: #fff; background: rgba(28,10,50,0.95); }
.ep-opt:focus-visible { outline: 2px solid #5FE3FF; outline-offset: -2px; z-index: 1; }
.ep-opt.on { background: #2a1248; color: #fff; box-shadow: inset 0 0 0 1.5px rgba(176,106,255,0.85); z-index: 1; }
.ep-row { display: flex; align-items: center; gap: 8px; }
.ep-row > span { flex: 0 0 52px; font: 600 8.5px 'Orbitron',sans-serif; letter-spacing: .14em; color: ${C.muted}; line-height: 1.3; }
.ep-row > .ep-seg { flex: 1; min-width: 0; }
@media (max-width: 370px) { .ep-opt { font-size: 8.5px; letter-spacing: .02em; } }
.ep-sl { display: grid; grid-template-columns: 96px minmax(0, 1fr); align-items: center; column-gap: 6px; }
.ep-sl-head { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.ep-sl-head > span { font: 600 8.5px 'Orbitron',sans-serif; letter-spacing: .14em; color: ${C.muted}; line-height: 1.3; }
.ep-sl-head > b { font: 600 11px 'Rajdhani',sans-serif; color: #E2D8F6; white-space: nowrap; line-height: 1.1; }
.ep-sl-head > b > i { font: 900 18px 'Orbitron',sans-serif; font-style: normal; color: #fde047; letter-spacing: .02em; }
.ep-slider { position: relative; height: var(--ep-sl); cursor: pointer; touch-action: pan-y; outline: none; border-radius: 10px;
  -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
.ep-slider:focus-visible { box-shadow: 0 0 0 2px #5FE3FF; }
.ep-sl-in { position: absolute; left: 12px; right: 12px; top: 0; bottom: 0; }
.ep-sl-rail { position: absolute; left: -2px; right: -2px; top: calc(50% - 6px); height: 6px; border-radius: 3px; background: rgba(168,85,247,0.3); }
.ep-sl-fill { position: absolute; left: -2px; top: calc(50% - 6px); height: 6px; border-radius: 3px; background: linear-gradient(90deg,#b06aff,#fde047); }
.ep-sl-tick { position: absolute; top: calc(50% - 5px); width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: rgba(226,216,246,0.45); }
.ep-sl-tick.in { background: rgba(26,13,0,0.55); }
.ep-sl-num { position: absolute; top: calc(50% + 5px); transform: translateX(-50%); font: 700 8px 'Orbitron',sans-serif; color: #8a80a8; white-space: nowrap; }
.ep-sl-num.on { color: #fde047; }
.ep-sl-rec { position: absolute; bottom: calc(50% + 13px); transform: translateX(-50%); font: 800 6.5px 'Orbitron',sans-serif; letter-spacing: .1em; color: #8fe8ac; }
.ep-sl-thumb { position: absolute; top: calc(50% - 3px); width: 20px; height: 20px; border-radius: 50%; transform: translate(-50%, -50%);
  background: radial-gradient(circle at 35% 30%, #FFF3A8, #FACC15 70%); border: 2px solid #1A0D00;
  box-shadow: 0 0 0 1px rgba(253,224,71,.7), 0 0 12px rgba(253,224,71,.55); transition: left .12s ease, transform .12s ease; pointer-events: none; }
.ep-slider.drag .ep-sl-thumb { transform: translate(-50%, -50%) scale(1.18); transition: transform .12s ease; }
.ep-slider.drag .ep-sl-fill { transition: none; }
.ep-sl-fill { transition: width .12s ease; }
`;

function Segmented({ label, opts, value, onPick, cols = opts.length, inline }) {
  const rows = Math.ceil(opts.length / cols);
  const corner = (i) => {
    const r = Math.floor(i / cols), c = i % cols, last = opts.length - 1, R = 9;
    return {
      borderTopLeftRadius: r === 0 && c === 0 ? R : 0,
      borderTopRightRadius: r === 0 && (c === cols - 1 || i === last) ? R : 0,
      borderBottomLeftRadius: r === rows - 1 && c === 0 ? R : 0,
      borderBottomRightRadius: i === last ? R : 0,
    };
  };
  const group = (
    <div role="radiogroup" aria-label={label} className="ep-seg"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {opts.map((o, i) => {
        const on = o.id === value;
        const r = Math.floor(i / cols);
        const ext = `${r === 0 ? ' xt' : ''}${r === rows - 1 ? ' xb' : ''}${rows > 1 ? ' x2' : ''}`;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on ? 'true' : 'false'} aria-label={o.aria}
            className={`ep-opt${on ? ' on' : ''}${ext}`} style={corner(i)} onClick={() => onPick(o.id)}>
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
  if (!inline) return group;
  return <div className="ep-row"><span aria-hidden="true">{inline}</span>{group}</div>;
}

// A stepped slider (TRAINING step: days per week, minutes): it snaps to the
// given values only, evenly spaced, and calls onPick with one of them, the same
// call the old buttons made. Tap or drag anywhere on its 44px-tall track, or
// use the arrow keys (Home / End, Page Up / Down too). The chosen value shows
// big at the left, under its label; `rec` marks the recommended stop.
//   values: [n...]; tick(n): the stop's label; big(n) / unit(n): the value as
//   shown; say(n): aria-valuetext.
function StepSlider({ label, head, values, value, onPick, tick = String, big = String, unit, say, rec }) {
  const inRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const n = values.length;
  let idx = values.indexOf(value);
  if (idx < 0) idx = values.reduce((b, v, i) => (Math.abs(v - value) < Math.abs(values[b] - value) ? i : b), 0);
  const cur = values[idx];
  const pct = (i) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const go = (i) => { const j = Math.max(0, Math.min(n - 1, i)); if (values[j] !== value) onPick(values[j]); };
  const at = (x) => {
    const r = inRef.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    go(Math.round(((x - r.left) / r.width) * (n - 1)));
  };
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 2, PageDown: -2 }[e.key];
    if (step) { e.preventDefault(); go(idx + step); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(n - 1); }
  };
  return (
    <div className="ep-sl">
      <div className="ep-sl-head" aria-hidden="true">
        <span>{head}</span>
        <b><i>{big(cur)}</i> {unit(cur)}</b>
      </div>
      <div
        role="slider" tabIndex={0} aria-label={label} aria-orientation="horizontal"
        aria-valuemin={values[0]} aria-valuemax={values[n - 1]} aria-valuenow={cur} aria-valuetext={say(cur)}
        className={`ep-slider${drag ? ' drag' : ''}`} onKeyDown={onKey}
        onPointerDown={(e) => {
          if (e.button != null && e.button > 0) return;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* no capture */ }
          e.currentTarget.focus({ preventScroll: true });
          setDrag(true); at(e.clientX);
        }}
        onPointerMove={(e) => { if (drag) at(e.clientX); }}
        onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)} onLostPointerCapture={() => setDrag(false)}
      >
        <div className="ep-sl-in" ref={inRef}>
          <div className="ep-sl-rail"/>
          <div className="ep-sl-fill" style={{ width: `calc(${pct(idx)}% + 2px)` }}/>
          {values.map((v, i) => (
            <span key={v} aria-hidden="true">
              <span className={`ep-sl-tick${i <= idx ? ' in' : ''}`} style={{ left: `${pct(i)}%` }}/>
              <span className={`ep-sl-num${i === idx ? ' on' : ''}`} style={{ left: `${pct(i)}%` }}>{tick(v)}</span>
              {v === rec && <span className="ep-sl-rec" style={{ left: `${pct(i)}%` }}>REC</span>}
            </span>
          ))}
          <div className="ep-sl-thumb" style={{ left: `${pct(idx)}%` }}/>
        </div>
      </div>
    </div>
  );
}

function AudioSettingsView({ onBack, onHome, voiceCoach, setVoiceCoach, coachStyle, setCoachStyle, encouragement, setEncouragement, callStyle, setCallStyle, weightUnit, setWeightUnit, audioSettings, updateAudio, persistProfile }) {
  const [saved, setSaved] = useState(false);

  // Voice coach, coach style and encouragement live on the PROFILE, but this
  // screen only ever called saveAudioSettings() — which persists the ducking
  // block and nothing else. Every pick here was therefore thrown away the
  // moment the screen unmounted, SAVE button or not. Persist on pick, the way
  // the ducking and reminder rows already do, so the choice sticks whether or
  // not the athlete taps SAVE.
  const pick = (setter, key) => (value) => {
    setter(value);
    persistProfile?.({ [key]: value });
  };

  const handleSaveAudio = () => {
    saveAudioSettings(audioSettings);
    persistProfile?.({ voiceCoach, coachStyle, encouragement, callStyle });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <PhoneFrame useBrandBg>
      <CornerHUD color="rgba(168,85,247,0.3)" size={24} inset={12}/>
      <div style={{
        position: 'relative', zIndex: 10,
        display: 'flex', flexDirection: 'column',
        minHeight: '100dvh',
      }}>
        <TrainingHeader
          title="SETTINGS"
          subtitle="Voice, sound and units."
          onHome={onHome}
          showBack
          onBack={onBack}
        />

        <div className="no-scrollbar" style={{
          flex: 1, overflowX: 'hidden',
          padding: '12px 16px calc(190px + env(safe-area-inset-bottom, 0px))',
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

            {/* Units — pounds by default. This is the ONE setting here that
                changes numbers rather than sound, so it leads. */}
            <div>
              <SectionLabel text="WEIGHT UNITS"/>
              <PillRow opts={['LBS', 'KG']} val={weightUnit} onPick={pick(setWeightUnit, 'weightUnit')}/>
              <div style={{
                fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11,
                color: 'rgba(255,255,255,0.5)', marginTop: 2, lineHeight: 1.35,
              }}>
                Used everywhere you log a lift. Pounds unless you change it.
                Switching converts what you enter from here on — lifts you
                already logged keep the number you logged them with.
              </div>
            </div>

            {/* Voice Coach */}
            <div>
              <SectionLabel text="VOICE COACH"/>
              <PillRow opts={['FEMALE', 'MALE']} val={voiceCoach} onPick={pick(setVoiceCoach, 'voiceCoach')}/>
              {/* One tap says a test line and reports what the phone's speech
                  engine did with it — the first place a silent coach shows. */}
              <VoiceCheck voiceCoach={voiceCoach}/>
            </div>

            {/* Coach Style */}
            <div>
              <SectionLabel text="COACH STYLE"/>
              <PillRow opts={['STANDARD', 'HYPE', 'CALM']} val={coachStyle} onPick={pick(setCoachStyle, 'coachStyle')}/>
            </div>

            {/* Call Style — how strikes are called (PROMPT N). Preview shows
                what the same combo sounds like in the picked style. */}
            <div>
              <SectionLabel text="CALL STYLE"/>
              <PillRow
                opts={CALL_STYLES.map(cs => cs.label)}
                val={callStyleOf(callStyle).label}
                onPick={(label) => {
                  const picked = CALL_STYLES.find(cs => cs.label === label);
                  if (picked) pick(setCallStyle, 'callStyle')(picked.id);
                }}
                wrap
              />
              <div style={{
                fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11,
                color: 'rgba(255,255,255,0.5)', marginTop: 2, lineHeight: 1.35,
              }}>
                {'“'}{formatCall('Jab Cross Body Hook', callStyle).speech}{'”'}
              </div>
            </div>

            {/* Mid-Round Encouragement — an explicit interval, plus a live
                preview of what that actually sounds like in a round, so the
                dial is not guesswork. */}
            <div>
              <SectionLabel text="MID-ROUND ENCOURAGEMENT"/>
              <PillRow
                opts={ENCOURAGEMENT_FREQUENCIES.map(f => f.label)}
                val={encouragementFrequency(encouragement).label}
                onPick={(label) => {
                  const picked = ENCOURAGEMENT_FREQUENCIES.find(f => f.label === label);
                  if (picked) pick(setEncouragement, 'encouragement')(picked.id);
                }}
                wrap
              />
              <div style={{
                fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11,
                color: 'rgba(255,255,255,0.5)', marginTop: 2, lineHeight: 1.35,
              }}>
                {describeEncouragement(encouragement, 180)}
              </div>
            </div>

            {/* Volume now lives only inside the timer overlay (speaker icon,
                mid-session, no pause). No volume sliders on this options
                screen. */}

            {/* Ducking */}
            <div>
              <SectionLabel text="AUDIO DUCKING"/>
              {/* Ducking needs navigator.audioSession, which Android Chrome does
                  not implement — duckExternalAudio() returns immediately there.
                  Say so rather than leaving a switch that quietly does nothing. */}
              {!externalDuckingSupported() && (
                <div style={{
                  fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 10.5,
                  color: '#c9a6ff', lineHeight: 1.4, marginBottom: 6,
                  background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.25)',
                  borderRadius: 8, padding: '8px 11px',
                }}>
                  This browser cannot turn down other apps&apos; music, so ducking has
                  no effect here — it works in the installed app. To hear the coach
                  over music now, lower MUSIC in the session volume menu or raise
                  your phone&apos;s media volume.
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  background: 'rgba(12,2,24,0.8)', borderRadius: 8, padding: '10px 14px',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}>
                  <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 12, color: C.text }}>Duck Music During Commands</span>
                  <button onClick={() => updateAudio('duckingEnabled', !audioSettings.duckingEnabled)} style={{
                    width: 38, height: 20, borderRadius: 10, border: 'none', cursor: 'pointer', position: 'relative',
                    background: audioSettings.duckingEnabled ? C.neon : 'rgba(255,255,255,0.12)',
                    transition: 'background 0.2s',
                  }}>
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', background: '#fff',
                      position: 'absolute', top: 2,
                      left: audioSettings.duckingEnabled ? 20 : 2,
                      transition: 'left 0.2s',
                    }}/>
                  </button>
                </div>
                {audioSettings.duckingEnabled && (
                  <div style={{
                    background: 'rgba(12,2,24,0.8)', borderRadius: 8, padding: '10px 14px',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}>
                    <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 12, color: C.text, display: 'block', marginBottom: 6 }}>Ducking Strength</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {['light', 'normal', 'strong'].map(s => (
                        <button key={s} onClick={() => updateAudio('duckingStrength', s)} style={{
                          flex: 1, padding: '5px 0', borderRadius: 6, border: 'none', cursor: 'pointer',
                          fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: '0.05em',
                          textTransform: 'uppercase',
                          background: (audioSettings.duckingStrength || 'normal') === s ? C.neon : 'rgba(255,255,255,0.08)',
                          color: (audioSettings.duckingStrength || 'normal') === s ? '#0a0014' : C.muted,
                          transition: 'all 0.2s',
                        }}>{s}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Save Button */}
            <div style={{ paddingTop: 8 }}>
              <button onClick={handleSaveAudio} style={{
                width: '100%', padding: 14, borderRadius: 12, border: 'none', cursor: 'pointer',
                background: saved ? 'rgba(74,222,128,0.2)' : C.yellow,
                color: saved ? 'rgba(74,222,128,0.9)' : C.bg,
                fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 12,
                letterSpacing: '0.14em',
                boxShadow: saved ? '0 0 16px rgba(74,222,128,0.2)' : '0 0 20px rgba(253,224,71,0.35)',
                transition: 'all 0.3s ease',
              }}>
                {saved ? 'SAVED' : 'SAVE AUDIO SETTINGS'}
              </button>
            </div>

            {/* Legal */}
            <div style={{ paddingTop: 6 }}>
              <SectionLabel text="LEGAL"/>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {[['PRIVACY POLICY', PRIVACY_URL], ['TERMS OF USE', TERMS_URL], ['SUPPORT', SUPPORT_URL]].map(([label, url]) => (
                  <button key={label} onClick={() => openExternalUrl(url)} style={{
                    width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
                    background: 'rgba(8,2,18,0.6)', border: '1px solid rgba(168,85,247,0.25)',
                  }}>
                    <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 11, color: '#fff', letterSpacing: '0.04em' }}>{label}</span>
                    <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14, color: '#b06aff' }}>↗</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PhoneFrame>
  );
}

export default function Profile({ onHome, onBack, onSave, profile, updateProfile, onBetaFeedback, onPaywall, onGameLink, onSubscription, onNotifications, onReplayTour }) {
  const p = profile || {};
  const [profileView, setProfileView] = useState('overview');
  const [helpOpen, setHelpOpen] = useState(false);
  // Back from the Level page lands on the avatar that opened it, and Back from
  // the editor returns to the Level page when that is where it was opened.
  const portraitRef = useRef(null);
  const focusPortrait = useRef(false);
  const editorFrom = useRef('overview');
  // The editor's step (0 YOU, 1 TRAINING, 2 SETTINGS); it always opens on YOU.
  const [editStep, setEditStep] = useState(0);
  const editBodyRef = useRef(null);
  const openEditor = (from = 'overview') => { editorFrom.current = from; setEditStep(0); setProfileView('main'); };
  useEffect(() => { if (editBodyRef.current) editBodyRef.current.scrollTop = 0; }, [editStep]);
  // The Game Plan's TIME & MORE (TRAINING step): the preferred time and the
  // notes. Opening it scrolls them into view inside the step's own box.
  const [planMore, setPlanMore] = useState(false);
  const planMoreRef = useRef(null);
  useEffect(() => {
    const box = editBodyRef.current;
    if (planMore && box && planMoreRef.current) box.scrollTo?.({ top: box.scrollHeight, behavior: 'smooth' });
  }, [planMore]);
  useEffect(() => {
    if (profileView === 'overview' && focusPortrait.current) {
      focusPortrait.current = false;
      try { portraitRef.current?.focus({ preventScroll: true }); } catch { /* nothing to focus */ }
    }
  }, [profileView]);
  const [name,        setName       ] = useState(p.name        ?? '');
  const [sex,         setSex        ] = useState((p.sex        ?? 'male').toUpperCase());
  const [age,         setAge        ] = useState(p.age         ?? '');
  const [heightVal,   setHeightVal  ] = useState(p.heightVal   ?? '');
  const [heightUnit,  setHeightUnit ] = useState(p.heightUnit  ?? 'FT/IN');
  const [weightVal,   setWeightVal  ] = useState(p.weightVal   ?? '');
  const [weightUnit,  setWeightUnit ] = useState(p.weightUnit  ?? 'LBS');
  // The questionnaire's own answers (data/profileOptions), so an edit here
  // is read by Home's pick and the beginner checks. loadProfile has already
  // mapped any old-style values.
  const [experience,  setExperience ] = useState(p.experience  ?? '');
  const [goal,        setGoal       ] = useState(p.goal ?? '');
  // From storage: the tabs change it without going through App's copy.
  const [discipline,  setDiscipline ] = useState(() => loadProfile()?.discipline ?? p.discipline ?? '');
  // Strangers' ghosts: on unless switched off (data/ghostCloud).
  const [shareGhosts, setShareGhosts] = useState(() => sharesGhosts(p));
  const [voiceCoach,  setVoiceCoach ] = useState(p.voiceCoach  ?? 'FEMALE');
  const [coachStyle,  setCoachStyle ] = useState(() => {
    const saved = p.coachStyle ?? 'STANDARD';
    return saved === 'DRILL' ? 'STANDARD' : saved;
  });
  const [encouragement, setEncouragement] = useState(p.encouragement ?? 'normal');
  const [callStyle, setCallStyle] = useState(p.callStyle ?? 'names');

  const [audioSettings, setAudioSettingsState] = useState(getAudioSettings);
  const [reminderSettings, setReminderSettingsState] = useState(loadReminderSettings);
  const updateAudio = (key, val) => {
    const next = { ...audioSettings, [key]: val };
    setAudioSettingsState(next);
    saveAudioSettings(next);
  };
  // Retention feature 1 (week streak switch): "Days per week" is the weekly
  // target, 2 to 6, and a change starts next Monday.
  const [weeksOn] = useState(() => retentionOn('weeks'));
  const [gamePlan, setGamePlanState] = useState(loadGamePlan);
  const updateGamePlan = (key, val) => {
    setGamePlanState(weeksOn ? saveGamePlanKeepingTarget({ [key]: val }) : saveGamePlan({ [key]: val }));
  };
  const [weekTarget, setWeekTargetState] = useState(() => (weeksOn ? { chosen: chosenWeekTarget(), week: loadWeekStreak() } : null));
  // POWER (switch on): a RUSTY athlete's portrait shows the rusty look; the
  // name, level and XP beside it stay as they are.
  const [rusty] = useState(() => retentionOn('power') && loadPower().state === 'rusty');
  // The world score board (switch `scores`): a SCORE BOARD row under the
  // account card, opening its own page (name, country, LEAVE BOARDS).
  const [scoresOn] = useState(() => retentionOn('scores'));
  const pickWeekTarget = (n) => {
    setGamePlanState(setWeekTarget(n));
    setWeekTargetState({ chosen: chosenWeekTarget(), week: loadWeekStreak() });
  };
  const updateReminder = (key, val) => {
    const next = { ...reminderSettings, [key]: val };
    setReminderSettingsState(next);
    saveReminderSettings(next);
  };

  const inputStyle = {
    width: '100%', padding: '8px 14px', borderRadius: 8,
    background: 'rgba(12,2,24,0.8)', border: '1px solid rgba(255,255,255,0.08)',
    color: C.text, fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 14,
    outline: 'none',
  };

  const handleSave = () => {
    updateProfile({
      name,
      sex: sex.toLowerCase(),
      age,
      heightVal,
      heightUnit,
      weightVal,
      weightUnit,
      experience,
      goal,
      ...(discipline ? { discipline, specialty: discipline.toUpperCase() } : {}),
      shareGhosts,
      voiceCoach,
      coachStyle,
      encouragement,
      callStyle,
    });
    // Switching sharing off takes this player's ghosts back out of the pool.
    if (!shareGhosts && sharesGhosts(p)) removeMyPoolGhosts();
    editorFrom.current = 'overview';
    onSave();
  };

  if (profileView === 'overview') {
    const stats = loadStats();
    const lvl = getLevel(stats.xp);
    // With the week streak on, the streak tile is the week streak (the header's chip on Home).
    const strk = weeksOn ? weekStreakCount(Date.now(), stats.sessions) : getStreak(stats);
    // The same count the Level page prints: award rows are not sessions.
    const sessionCount = trainingSessionCount(stats);
    const lp = getLevelProgress(stats.xp);
    const tier = getCurrentTier(stats);
    const avSex = sex.toLowerCase() === 'female' ? 'female' : 'male';
    const displayName = (name && name.trim()) ? name.trim().toUpperCase() : 'TRAINEE';
    // Beta ND-13 — "5.10" read literally is 5.1 feet (5'1"), not the 5'10"
    // the athlete entered. Feet-and-inches gets real notation; cm gets a unit.
    const fmtHeight = (v, unit) => {
      if (!v) return null;
      if (unit === 'CM') return `${v}cm`;
      const [ft, inch] = String(v).split('.');
      return inch != null && inch !== '' ? `${ft}'${inch}"` : `${ft}'`;
    };
    const hw = [fmtHeight(heightVal, heightUnit), weightVal ? `${weightVal}${weightUnit === 'LBS' ? 'lb' : 'kg'}` : null].filter(Boolean).join(' · ') || '—';
    const pctToNext = lp.needed ? Math.round((lp.current / lp.needed) * 100) : 100;
    const statRows = [
      { label: 'AVATAR', value: avSex.toUpperCase() },
      { label: 'AGE', value: age ? String(age) : '—' },
      { label: 'HEIGHT · WEIGHT', value: hw },
      { label: 'EXPERIENCE', value: (experience || 'ROOKIE').toUpperCase(), gold: true },
    ];
    return (
      <PhoneFrame useBrandBg>
        <CornerHUD color="rgba(168,85,247,0.35)" size={22} inset={10}/>
        <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box', paddingBottom: 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom,0px))' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px 8px' }}>
            {/* Beta TM-16 — tab roots share one back-to-Home affordance (Train
                and now Progress have it; Profile's overview was the odd one out). */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={onHome} aria-label="Back" style={{ background: 'none', border: 'none', color: '#c4a4d8', cursor: 'pointer', display: 'flex', padding: 8, margin: -8 }}><ChevronLeft size={20}/></button>
              <div style={{ font: "900 15px 'Orbitron',sans-serif", color: '#fde047', letterSpacing: '0.06em' }}>PROFILE</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><HelpButton onClick={() => setHelpOpen(true)}/><button onClick={() => setProfileView('audio')} aria-label="Settings" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#c4a4d8', fontSize: 15 }}>⚙</button></div>
          </div>
          {/* One screen, no scroll (owner call): a slimmer avatar card with the
              three counters folded into it, the stats as a 2×2 grid, and the
              four secondary links as tiles. Same destinations as before. */}
          <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '2px 14px' }}>
            {/* Avatar showcase */}
            <div data-guide="pr-avatar" style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', border: '1.5px solid rgba(253,224,71,0.4)', marginBottom: 10, background: 'radial-gradient(ellipse at 50% 20%,rgba(168,85,247,0.3),#0a0014 70%)' }}>
              <div style={{ display: 'flex', gap: 12, padding: 10, alignItems: 'center' }}>
                {/* The portrait opens the Level page; a small LEVEL › tag on it says so. */}
                <button type="button" ref={portraitRef} onClick={() => setProfileView('level')} aria-label="View your level" style={{ position: 'relative', display: 'block', padding: 0, width: 72, height: 90, flexShrink: 0, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(253,224,71,0.5)', boxShadow: '0 0 20px -6px rgba(253,224,71,.4)', background: 'none', cursor: 'pointer' }}>
                  <RustyPortraitImage src={tierImage(tier.id, avSex)} rusty={rusty} imgStyle={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 15%' }}/>
                  <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '9px 0 3px', textAlign: 'center', font: "800 9px 'Orbitron',sans-serif", color: '#fde047', letterSpacing: '0.06em', background: 'linear-gradient(to top, rgba(8,1,15,0.92), transparent)' }}>LEVEL ›</span>
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0, font: "900 16px 'Orbitron',sans-serif", color: '#fff', letterSpacing: '0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName}</div>
                    {/* The padding is the tap area (about 40px tall); the margins give the space back. */}
                    <button type="button" onClick={() => setProfileView('level')} aria-label="Avatar and level" style={{ flexShrink: 0, background: 'none', border: 'none', padding: '9px 6px', margin: '-9px -6px', cursor: 'pointer' }}>
                      <span style={{ display: 'block', border: '1px solid rgba(253,224,71,0.5)', borderRadius: 7, background: 'rgba(253,224,71,0.08)', color: '#fde047', font: "800 8px 'Orbitron',sans-serif", padding: '5px 8px' }}>⚔️ AVATAR</span>
                    </button>
                  </div>
                  {/* Tappable. Its name is its own text (LVL 3 · COMBAT ROOKIE), so a
                      screen reader or voice control hears what is on screen. The
                      padding is a tap area of about 40px; the margins give the space back. */}
                  <button type="button" onClick={() => setProfileView('level')} style={{ display: 'block', maxWidth: '100%', padding: '15px 0', margin: '-10px 0 -17px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', font: "700 9px 'Orbitron',sans-serif", color: tier.secret ? tier.color : '#fde047', letterSpacing: '0.06em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>LVL {lvl} · {tier.label.toUpperCase()}{tier.secret ? ' ★' : ''} <span aria-hidden="true">›</span></button>
                  <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.06)', overflow: 'hidden', marginTop: 6 }}><div style={{ width: `${pctToNext}%`, height: '100%', background: 'linear-gradient(90deg,#b06aff,#fde047)' }}/></div>
                  <div style={{ font: "600 8px 'Rajdhani',sans-serif", color: '#9a90b8', marginTop: 3 }}>{lp.current} / {lp.needed} XP to next</div>
                  {/* Streak · sessions · trophies — inside the card now. */}
                  <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                    {[{ v: `🔥${strk}`, label: weeksOn ? 'WEEK STREAK' : 'STREAK', color: '#ff8a4a', week: weeksOn }, { v: String(sessionCount), label: 'SESSIONS', color: '#fff' }, { v: String(tierIndexForLevel(lvl) + 1), label: 'TROPHIES', color: '#b06aff' }].map(s => (
                      <div key={s.label} data-retention={s.week ? 'profile-week-streak' : undefined} style={{ flex: 1, minWidth: 0, background: 'rgba(8,2,18,0.7)', border: '1px solid rgba(168,85,247,0.25)', borderRadius: 7, padding: '3px 2px', textAlign: 'center' }}>
                        <div style={{ font: "900 12px 'Orbitron',sans-serif", color: s.color, lineHeight: 1.2 }}>{s.v}</div>
                        <div style={{ font: "600 6px 'Orbitron',sans-serif", color: '#9a90b8', letterSpacing: '0.05em' }}>{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {/* Your stats — a 2×2 grid, each cell opens the editor */}
            <div data-guide="pr-stats">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ font: "600 8px 'Orbitron',sans-serif", color: '#c4a4d8', letterSpacing: '0.18em' }}>YOUR STATS</span>
              <button onClick={() => openEditor()} style={{ background: 'none', border: 'none', cursor: 'pointer', font: "700 7px 'Orbitron',sans-serif", color: '#b06aff', letterSpacing: '0.06em' }}>TAP TO EDIT</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, marginBottom: 10 }}>
              {statRows.map((r) => (
                <button key={r.label} onClick={() => openEditor()} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '7px 11px', background: 'rgba(8,2,18,0.8)', border: '1px solid rgba(168,85,247,0.25)', borderRadius: 10, cursor: 'pointer', textAlign: 'left' }}>
                  <span style={{ font: "700 9px 'Rajdhani',sans-serif", color: '#9a90b8', letterSpacing: '0.04em' }}>{r.label}</span>
                  <span style={{ maxWidth: '100%', font: "800 10px 'Orbitron',sans-serif", color: r.gold ? '#fde047' : '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.value} ›</span>
                </button>
              ))}
            </div>
            </div>
            {/* Links */}
            <div data-guide="pr-menu" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div data-guide="pr-google"><AccountCard/></div>
              {scoresOn && <BoardProfileRow onOpen={() => setProfileView('board')}/>}
              {/* Training Mode PRO — prominent upsell / member entry */}
              {onPaywall && (
                <button data-guide="pr-pro" onClick={onPaywall} style={{
                  display: 'flex', alignItems: 'center', gap: 11, borderRadius: 11, padding: '9px 13px', cursor: 'pointer', textAlign: 'left',
                  border: '1px solid rgba(253,224,71,0.55)',
                  background: 'linear-gradient(90deg,rgba(253,224,71,0.16),rgba(176,106,255,0.08))',
                  boxShadow: '0 0 16px -6px rgba(253,224,71,0.6)',
                }}>
                  <span style={{ fontSize: 16 }}>👑</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ font: "800 10px 'Orbitron',sans-serif", color: '#fde047', letterSpacing: '0.06em' }}>{hasProEntitlement() ? 'TRAINING MODE PRO · MEMBER' : 'GO PRO'}</div>
                    <div style={{ font: "600 8px 'Rajdhani',sans-serif", color: '#facc15' }}>{hasProEntitlement() ? 'Manage your plan & benefits' : 'Unlock Arcade, Camp levels 4-12 & unlimited routines'}</div>
                  </div>
                  <span style={{ font: "900 13px 'Orbitron',sans-serif", color: '#fde047' }}>›</span>
                </button>
              )}
              {/* The four secondary links as a 2×2 grid of tiles. */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 7 }}>
                {[
                  onGameLink && { key: 'gamelink', guide: 'pr-gamelink', icon: '🎮', label: 'GAME LINK', sub: 'Reserve your avatar', go: onGameLink, color: '#c9a6ff', border: 'rgba(176,106,255,0.5)', bg: 'linear-gradient(90deg,rgba(176,106,255,0.14),rgba(253,224,71,0.05))', tour: 'game-link' },
                  { key: 'settings', guide: 'pr-settings', icon: '⚙', label: 'SETTINGS', sub: 'Audio · units · privacy', go: () => setProfileView('audio') },
                  onNotifications && { key: 'notifs', guide: 'pr-notifs', icon: '🔔', label: 'NOTIFICATIONS', sub: 'Streak reminders', go: onNotifications },
                  onReplayTour && { key: 'replay', guide: 'pr-replay', icon: '🔁', label: 'INTRO GUIDE', sub: 'Take the tour again', go: onReplayTour },
                ].filter(Boolean).map(t => (
                  <button key={t.key} data-tour={t.tour} data-guide={t.guide} onClick={t.go} style={{
                    minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 11, cursor: 'pointer', textAlign: 'left',
                    background: t.bg || 'rgba(8,2,18,0.8)', border: `1px solid ${t.border || 'rgba(168,85,247,0.25)'}`,
                  }}>
                    <span style={{ fontSize: 15, flexShrink: 0 }}>{t.icon}</span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', font: "800 9px 'Orbitron',sans-serif", color: t.color || '#fff', letterSpacing: '0.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.label}</span>
                      <span style={{ display: 'block', font: "600 8.5px 'Rajdhani',sans-serif", color: '#9a90b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
              {/* Where Training Mode lives outside the app: the official
                  Instagram and the website. One slim row, so the overview
                  still fits one screen. */}
              <div data-guide="pr-social" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 7 }}>
                {[
                  { key: 'ig', label: '@TRAININGMODE.CO', aria: 'Training Mode on Instagram', url: INSTAGRAM_URL, icon: (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c9a6ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.6" fill="#c9a6ff"/>
                    </svg>
                  ) },
                  { key: 'web', label: 'TRAININGMODE.CO', aria: 'Training Mode website', url: MARKETING_SITE_URL, icon: <Globe size={14} color="#c9a6ff" aria-hidden="true"/> },
                ].map(l => (
                  <button key={l.key} type="button" aria-label={l.aria} onClick={() => openExternalUrl(l.url)} style={{
                    minWidth: 0, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 11, cursor: 'pointer',
                    background: 'transparent', border: '1px dashed rgba(168,85,247,0.35)',
                  }}>
                    {l.icon}
                    <span style={{ font: "800 8.5px 'Orbitron',sans-serif", color: '#c9a6ff', letterSpacing: '0.06em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.label}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>
        </div>

        {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.profile} onClose={() => setHelpOpen(false)}/>}
      </PhoneFrame>
    );
  }

  if (profileView === 'level') {
    return (
      <LevelView
        stats={loadStats()}
        name={name}
        sex={sex}
        rusty={rusty}
        onBack={() => { focusPortrait.current = true; setProfileView('overview'); }}
        onHome={onHome}
        onChangeAvatar={() => openEditor('level')}
      />
    );
  }

  if (profileView === 'board' && scoresOn) {
    return <BoardProfile onBack={() => setProfileView('overview')}/>;
  }

  if (profileView === 'audio') {
    return (
      <AudioSettingsView
        persistProfile={updateProfile}
        onBack={() => setProfileView('overview')}
        onHome={onHome}
        voiceCoach={voiceCoach}
        setVoiceCoach={setVoiceCoach}
        coachStyle={coachStyle}
        setCoachStyle={setCoachStyle}
        encouragement={encouragement}
        callStyle={callStyle}
        setCallStyle={setCallStyle}
        setEncouragement={setEncouragement}
        weightUnit={weightUnit}
        setWeightUnit={setWeightUnit}
        audioSettings={audioSettings}
        updateAudio={updateAudio}
      />
    );
  }

  // The editor in three steps (owner's pick, "Edit profile A"): YOU, TRAINING
  // and SETTINGS as tabs under the header, SAVE PROFILE pinned above the tab
  // bar on every step. The page itself never scrolls (WithNav stays locked);
  // a step that runs taller than a short phone scrolls inside its own box,
  // with the shared MORE / UP cue. Every field keeps its state across steps,
  // so SAVE PROFILE saves all three whichever step is showing.
  const edTier = getCurrentTier(loadStats());
  const edSex = sex.toLowerCase() === 'female' ? 'female' : 'male';
  const step = EDIT_STEPS[editStep] || EDIT_STEPS[0];
  return (
    <PhoneFrame useBrandBg>
      <CornerHUD color="rgba(168,85,247,0.3)" size={24} inset={12}/>
      <div data-ui="edit-profile" style={{
        position: 'relative', zIndex: 10,
        display: 'flex', flexDirection: 'column',
        height: '100dvh', boxSizing: 'border-box',
        // The same clearance as the overview: the tab bar and the BETA /
        // RESUME row above it, so SAVE PROFILE always sits clear of both.
        paddingBottom: 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom,0px))',
      }}>

        <TrainingHeader
          title="EDIT PROFILE"
          subtitle="Player settings and preferences."
          onHome={onHome}
          showBack
          onBack={() => { const to = editorFrom.current; editorFrom.current = 'overview'; setProfileView(to); }}
          rightSlot={<WordmarkTM height={24}/>}
        />

        <StepTabs step={editStep} onPick={setEditStep}/>

        {/* The step's own box: it scrolls only when the step is taller than it. */}
        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
        <div
          ref={editBodyRef}
          id="ep-panel" role="tabpanel" aria-labelledby={`ep-tab-${step.id}`} data-step={step.id}
          className="no-scrollbar"
          style={{ flex: 1, minWidth: 0, overflowY: 'auto', overflowX: 'hidden', padding: '9px 16px 10px' }}
        >

        {editStep === 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

          {/* Avatar + Name: the portrait is the one the Level page shows; it
              follows SEX below and your level. */}
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div style={{ width: 72, height: 90, flexShrink: 0, borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(253,224,71,0.5)', boxShadow: '0 0 20px -6px rgba(253,224,71,.4)', background: 'radial-gradient(ellipse at 50% 20%,rgba(168,85,247,0.3),#0a0014 70%)' }}>
              <RustyPortraitImage src={tierImage(edTier.id, edSex)} rusty={rusty} imgStyle={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 15%' }}/>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <SectionLabel text="NAME"/>
              <input
                type="text"
                placeholder="Trainee"
                aria-label="Name"
                value={name}
                onChange={e => setName(e.target.value)}
                style={{ ...inputStyle, padding: '10px 14px' }}
              />
              <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: '#9a90b8', marginTop: 5, lineHeight: 1.3 }}>
                Avatar: {edSex.toUpperCase()} · {edTier.label.toUpperCase()}. It follows SEX and levels up with you.
              </div>
            </div>
          </div>

          {/* Sex + Age Row */}
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <SectionLabel text="SEX"/>
              <PillRow opts={['MALE', 'FEMALE']} val={sex} onPick={setSex}/>
            </div>
            <div style={{ flex: 1 }}>
              <SectionLabel text="AGE"/>
              <input type="number" inputMode="numeric" placeholder="25" value={age} onChange={e => setAge(e.target.value)}
                style={{ ...inputStyle, fontSize: 12 }}/>
            </div>
          </div>

          {/* Height + Weight Row */}
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <SectionLabel text="HEIGHT"/>
              <div style={{ display: 'flex', gap: 4 }}>
                <input type="text" inputMode="decimal" placeholder={heightUnit === 'FT/IN' ? '5\'10"' : '178'} value={heightVal}
                  onChange={e => setHeightVal(e.target.value)} style={{ ...inputStyle, flex: 1, fontSize: 12, padding: '8px 10px' }}/>
                <div style={{ display: 'flex', gap: 3 }}>
                  {['FT/IN', 'CM'].map(u => (
                    <button key={u} onClick={() => setHeightUnit(u)} style={{
                      padding: '6px 8px', borderRadius: 6, minHeight: 32,
                      fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8,
                      background: u === heightUnit ? 'rgba(168,85,247,0.12)' : 'rgba(12,2,24,0.7)',
                      color: u === heightUnit ? C.neon : C.muted,
                      border: u === heightUnit ? '1.5px solid rgba(168,85,247,0.65)' : '1.5px solid rgba(255,255,255,0.07)',
                      boxShadow: u === heightUnit ? '0 0 8px rgba(168,85,247,0.2)' : 'none',
                      cursor: 'pointer', transition: 'all 0.18s',
                    }}>{u}</button>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <SectionLabel text="WEIGHT"/>
              <div style={{ display: 'flex', gap: 4 }}>
                <input type="number" inputMode="numeric" placeholder={weightUnit === 'LBS' ? '175' : '80'} value={weightVal}
                  onChange={e => setWeightVal(e.target.value)} style={{ ...inputStyle, flex: 1, fontSize: 12, padding: '8px 10px' }}/>
                <div style={{ display: 'flex', gap: 3 }}>
                  {['LBS', 'KG'].map(u => (
                    <button key={u} onClick={() => setWeightUnit(u)} style={{
                      padding: '6px 8px', borderRadius: 6, minHeight: 32,
                      fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8,
                      background: u === weightUnit ? 'rgba(168,85,247,0.12)' : 'rgba(12,2,24,0.7)',
                      color: u === weightUnit ? C.neon : C.muted,
                      border: u === weightUnit ? '1.5px solid rgba(168,85,247,0.65)' : '1.5px solid rgba(255,255,255,0.07)',
                      boxShadow: u === weightUnit ? '0 0 8px rgba(168,85,247,0.2)' : 'none',
                      cursor: 'pointer', transition: 'all 0.18s',
                    }}>{u}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        {editStep === 1 && (
        <div className="ep-train">
          <style>{segCSS}</style>
          {/* Experience */}
          <div>
            <div className="ep-head">EXPERIENCE</div>
            <Segmented label="Experience" value={LEVELS.find(l => l.id.toUpperCase() === experience.toUpperCase())?.id}
              opts={LEVELS.map(l => ({ id: l.id, label: l.id.toUpperCase() }))} onPick={setExperience}/>
          </div>

          {/* Primary Goal: one joined 3 x 2 grid. */}
          <div>
            <div className="ep-head">PRIMARY GOAL</div>
            <Segmented label="Primary goal" cols={3} value={GOALS.find(g => g.toUpperCase() === goal.toUpperCase())}
              opts={GOALS.map(g => ({ id: g, label: g.toUpperCase() }))} onPick={setGoal}/>
          </div>

          {/* Discipline — the tab Fight Mode, Practice and Combat
              Conditioning open on (the same as switching it there). */}
          <div>
            <div className="ep-head">DISCIPLINE</div>
            <Segmented label="Discipline" value={DISCIPLINE_CHOICES.find(d => d.toUpperCase() === discipline.toUpperCase())}
              opts={DISCIPLINE_CHOICES.map(d => ({ id: d, label: d.toUpperCase() }))} onPick={setDiscipline}/>
          </div>

        {/* Spec 26 — Game Plan questionnaire (free tier): stated schedule +
            window drive the Today's Bout pick. Answers save instantly. A
            section like the three above: its head carries the 1UPs and the
            TIME & MORE toggle; the two answers that matter every week (days,
            minutes) are sliders, the preferred time and the notes fold under it. */}
        <div data-ui="game-plan">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 11 }}>
            <span className="ep-head" style={{ marginBottom: 0, whiteSpace: 'nowrap' }}>GAME PLAN</span>
            {weeksOn && <OneUpMeter freezes={weekTarget.week.freezes} nextFreezeIn={weekTarget.week.nextFreezeIn}/>}
            <button type="button" aria-expanded={planMore ? 'true' : 'false'} aria-controls="ep-plan-more" onClick={() => setPlanMore(v => !v)}
              style={{ flexShrink: 0, minHeight: 44, margin: '-16px -8px -16px auto', padding: '0 8px', background: 'none', border: 'none', cursor: 'pointer', position: 'relative', zIndex: 1,
                fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8.5, letterSpacing: '0.12em', color: '#c9a6ff', whiteSpace: 'nowrap' }}>
              {planMore ? 'LESS' : 'TIME & MORE'} <span aria-hidden="true">{planMore ? '▴' : '▾'}</span>
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {weeksOn ? (
              <div data-retention="week-target">
                <StepSlider label="Days per week" head="DAYS" values={WEEK_TARGETS} value={weekTarget.chosen} onPick={pickWeekTarget} rec={4}
                  unit={() => 'days / week'} say={n => `${n} days per week${n === 4 ? ', recommended' : ''}`}/>
                {weekTarget.chosen !== weekTarget.week.thisWeek.target && (
                  <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: '#fde047', margin: '-2px 0 2px', lineHeight: 1.3 }}>
                    {weekTargetNote(weekTarget.chosen, weekTarget.week.thisWeek.target)}
                  </div>
                )}
              </div>
            ) : (
              <StepSlider label="Days per week" head="DAYS" values={[2, 3, 4, 5, 6, 7]} value={gamePlan.daysPerWeek} onPick={n => updateGamePlan('daysPerWeek', n)}
                unit={() => 'days / week'} say={n => `${n} days per week`}/>
            )}
            <StepSlider label="Minutes you can usually give" head="MINUTES" values={[10, 20, 30, 45]} value={gamePlan.sessionMinutes} onPick={n => updateGamePlan('sessionMinutes', n)}
              tick={n => (n === 45 ? '45+' : String(n))} big={n => (n === 45 ? '45+' : String(n))} unit={() => 'min'}
              say={n => (n === 45 ? '45 or more minutes' : `${n} minutes`)}/>
            {planMore && (
              <div id="ep-plan-more" ref={planMoreRef} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <Segmented label="Preferred time (seeds your reminder cue)" inline="TIME" value={gamePlan.preferredTime} onPick={k => updateGamePlan('preferredTime', k)}
                  opts={[['morning', 'AM'], ['midday', 'MIDDAY'], ['evening', 'PM'], ['varies', 'VARIES']].map(([id, label]) => ({ id, label }))}/>
                <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 11, color: C.faint, lineHeight: 1.4, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span>Tell it the time you actually have — Today&apos;s Bout picks a session that fits. The time seeds your reminder cue.</span>
                  {weeksOn && <span>{WEEK_TARGET_HINT} 1UP: {oneUpNote(weekTarget.week.nextFreezeIn)}</span>}
                </div>
                {gamePlan.setup && (
                  <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 11, fontWeight: 600, color: '#8fe8ac', lineHeight: 1.35 }}>
                    {weeksOn
                      ? `✓ Game Plan active — ${weekTarget.chosen} days/week, ~${gamePlan.sessionMinutes} min sessions. Rest days never break your streak.`
                      : <>✓ Game Plan active — {gamePlan.daysPerWeek} days/week, ~{gamePlan.sessionMinutes} min sessions. Rest days never break your combo.</>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
        )}

        {editStep === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Ghost sharing — anonymous: other players see "A Warrior" and a
              level, never a name. At most 2 of your sessions a week. */}
          <div>
            <SectionLabel text="LET OTHERS RACE MY GHOSTS"/>
            <PillRow opts={['ON', 'OFF']} val={shareGhosts ? 'ON' : 'OFF'} onPick={v => setShareGhosts(v === 'ON')}/>
            <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 11, color: '#9a90b8', lineHeight: 1.4 }}>
              When you&apos;re signed in, up to 2 of your Fight Focus sessions a week can come back as a ghost for other fighters — anonymous, just your level. Off removes any already shared.
            </div>
          </div>

          {/* Audio Settings Card */}
          <button onClick={() => setProfileView('audio')} style={{
            width: '100%', padding: '11px 14px', borderRadius: 12, border: 'none', cursor: 'pointer',
            background: 'rgba(12,2,24,0.85)',
            borderWidth: 1, borderStyle: 'solid', borderColor: 'rgba(168,85,247,0.2)',
            display: 'flex', alignItems: 'center', gap: 12,
            transition: 'all 0.2s ease',
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'rgba(168,85,247,0.1)', border: '1.5px solid rgba(168,85,247,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <Volume2 size={16} color={C.neon}/>
            </div>
            <div style={{ textAlign: 'left' }}>
              <div style={{
                fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10,
                color: C.text, letterSpacing: '0.1em',
              }}>AUDIO SETTINGS</div>
              <div style={{
                fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 11,
                color: C.muted, marginTop: 2,
              }}>Voice, music, coach, and volume controls.</div>
            </div>
            <ChevronLeft size={16} color={C.muted} style={{ marginLeft: 'auto', transform: 'rotate(180deg)' }}/>
          </button>
        {/* Account & PRO */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { emoji: '👑', title: 'TRAINING MODE PRO', sub: 'Unlock Arcade, Camp levels 4-12 & unlimited routines.', onClick: onPaywall },
            // Game Link is future work — the companion game does not exist yet.
            // "IN THE WORKS" matches how GameLink.jsx itself frames it and drops
            // the 2026 date so we are not selling a launch we cannot commit to.
            { emoji: '🎮', title: 'GAME LINK', sub: 'Connect your fighter — in the works.', onClick: onGameLink },
            { emoji: '💳', title: 'MANAGE SUBSCRIPTION', sub: 'Plan, billing & renewals.', onClick: onSubscription },
          ].filter(r => r.onClick).map(r => (
            <button key={r.title} onClick={r.onClick} style={{
              width: '100%', padding: '11px 14px', borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: 'rgba(168,85,247,0.2)', cursor: 'pointer',
              background: 'rgba(12,2,24,0.85)', display: 'flex', alignItems: 'center', gap: 12,
            }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(168,85,247,0.1)', border: '1.5px solid rgba(168,85,247,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 17 }}>{r.emoji}</div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10, color: C.text, letterSpacing: '0.1em' }}>{r.title}</div>
                <div style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 11, color: C.muted, marginTop: 2 }}>{r.sub}</div>
              </div>
              <ChevronLeft size={16} color={C.muted} style={{ marginLeft: 'auto', transform: 'rotate(180deg)' }}/>
            </button>
          ))}
        </div>
        {/* Reminders & Notifications */}
        <div style={{
          padding: '14px', borderRadius: 12,
          background: 'rgba(12,2,24,0.85)', border: '1px solid rgba(168,85,247,0.15)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Bell size={14} color={C.neon}/>
            <span style={{ fontFamily: "'Orbitron',sans-serif", fontSize: 9, color: C.muted, letterSpacing: '0.18em', fontWeight: 600 }}>REMINDERS & NOTIFICATIONS</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Master toggle */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '10px 14px',
              border: '1px solid rgba(255,255,255,0.06)',
            }}>
              <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 12, color: C.text }}>Workout Reminders</span>
              <button onClick={async () => {
                if (!reminderSettings.enabled) {
                  await requestNotificationPermission();
                  updateReminder('enabled', true);
                } else {
                  updateReminder('enabled', false);
                }
              }} style={{
                width: 38, height: 20, borderRadius: 10, border: 'none', cursor: 'pointer', position: 'relative',
                background: reminderSettings.enabled ? C.neon : 'rgba(255,255,255,0.12)',
                transition: 'background 0.2s',
              }}>
                <div style={{
                  width: 16, height: 16, borderRadius: '50%', background: '#fff',
                  position: 'absolute', top: 2,
                  left: reminderSettings.enabled ? 20 : 2,
                  transition: 'left 0.2s',
                }}/>
              </button>
            </div>

            {reminderSettings.enabled && (
              <>
                {/* Spec 23 — the if-then plan (implementation intention): what,
                    which days, what time, optional backup plan. The composed
                    sentence is the plan the nudges will echo. */}
                <div style={{ background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '10px 14px', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: C.muted, display: 'block', marginBottom: 6 }}>Your If-Then Plan</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                    {['Combo Coach', 'Fight Focus', 'Quick Mission', 'Arcade stage'].map(a => (
                      <button key={a} onClick={() => updateReminder('activity', a)} style={{
                        padding: '4px 9px', borderRadius: 6, border: 'none', cursor: 'pointer',
                        fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 10,
                        background: reminderSettings.activity === a ? C.neon : 'rgba(255,255,255,0.06)',
                        color: reminderSettings.activity === a ? '#0a0014' : C.muted,
                      }}>{a}</button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                    {[['mon', 'M'], ['tue', 'T'], ['wed', 'W'], ['thu', 'T'], ['fri', 'F'], ['sat', 'S'], ['sun', 'S']].map(([key, lbl]) => {
                      const on = Array.isArray(reminderSettings.days) && reminderSettings.days.includes(key);
                      return (
                        <button key={key} onClick={() => {
                          const cur = Array.isArray(reminderSettings.days) ? reminderSettings.days : [];
                          updateReminder('days', on ? cur.filter(d => d !== key) : [...cur, key]);
                        }} style={{
                          flex: 1, padding: '5px 0', borderRadius: 6, border: 'none', cursor: 'pointer',
                          fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 9,
                          background: on ? C.neon : 'rgba(255,255,255,0.06)', color: on ? '#0a0014' : C.muted,
                        }}>{lbl}</button>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 10, color: C.muted }}>Cue time</span>
                    <input type="time" value={reminderSettings.time || '09:00'} onChange={(e) => updateReminder('time', e.target.value || '09:00')}
                      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 6, color: '#fff', fontFamily: "'Rajdhani',sans-serif", fontSize: 11, padding: '3px 6px' }} />
                  </div>
                  <input type="text" placeholder="Backup plan (optional): If I'm exhausted, then I do 1 round." value={reminderSettings.copingPlan || ''}
                    onChange={(e) => updateReminder('copingPlan', e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6, color: '#e7ddf7', fontFamily: "'Rajdhani',sans-serif", fontSize: 10.5, padding: '6px 8px', marginBottom: 8 }} />
                  {planText() && (
                    <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10.5, fontWeight: 600, color: '#8fe8ac', lineHeight: 1.35 }}>
                      📋 {planText()}
                    </div>
                  )}
                </div>

                {/* Reminder Style */}
                <div style={{ background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '10px 14px', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: C.muted, display: 'block', marginBottom: 6 }}>Reminder Style</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {['light', 'normal', 'intense'].map(s => (
                      <button key={s} onClick={() => updateReminder('style', s)} style={{
                        flex: 1, padding: '5px 0', borderRadius: 6, border: 'none', cursor: 'pointer',
                        fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: '0.05em', textTransform: 'uppercase',
                        background: reminderSettings.style === s ? C.neon : 'rgba(255,255,255,0.06)',
                        color: reminderSettings.style === s ? '#0a0014' : C.muted,
                        transition: 'all 0.2s',
                      }}>{s}</button>
                    ))}
                  </div>
                </div>

                {/* Frequency */}
                <div style={{ background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '10px 14px', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: C.muted, display: 'block', marginBottom: 6 }}>Frequency</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {['low', 'normal'].map(s => (
                      <button key={s} onClick={() => updateReminder('frequency', s)} style={{
                        flex: 1, padding: '5px 0', borderRadius: 6, border: 'none', cursor: 'pointer',
                        fontFamily: "'Rajdhani',sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: '0.05em', textTransform: 'uppercase',
                        background: reminderSettings.frequency === s ? C.neon : 'rgba(255,255,255,0.06)',
                        color: reminderSettings.frequency === s ? '#0a0014' : C.muted,
                        transition: 'all 0.2s',
                      }}>{s}</button>
                    ))}
                  </div>
                </div>

                {/* Streak + Program toggles */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '8px 12px', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 10, color: C.muted }}>Streak</span>
                    <button onClick={() => updateReminder('streakReminders', !reminderSettings.streakReminders)} style={{
                      width: 30, height: 16, borderRadius: 8, border: 'none', cursor: 'pointer', position: 'relative',
                      background: reminderSettings.streakReminders ? C.neon : 'rgba(255,255,255,0.12)',
                    }}>
                      <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: reminderSettings.streakReminders ? 16 : 2, transition: 'left 0.2s' }}/>
                    </button>
                  </div>
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '8px 12px', border: '1px solid rgba(255,255,255,0.06)' }}>
                    <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 10, color: C.muted }}>Program</span>
                    <button onClick={() => updateReminder('programReminders', !reminderSettings.programReminders)} style={{
                      width: 30, height: 16, borderRadius: 8, border: 'none', cursor: 'pointer', position: 'relative',
                      background: reminderSettings.programReminders ? C.neon : 'rgba(255,255,255,0.12)',
                    }}>
                      <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: reminderSettings.programReminders ? 16 : 2, transition: 'left 0.2s' }}/>
                    </button>
                  </div>
                </div>

                {/* Quiet Hours */}
                <div style={{ background: 'rgba(10,0,20,0.6)', borderRadius: 8, padding: '10px 14px', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontFamily: "'Rajdhani',sans-serif", fontWeight: 600, fontSize: 11, color: C.muted }}>Quiet Hours</span>
                    <button onClick={() => updateReminder('quietHoursEnabled', !reminderSettings.quietHoursEnabled)} style={{
                      width: 30, height: 16, borderRadius: 8, border: 'none', cursor: 'pointer', position: 'relative',
                      background: reminderSettings.quietHoursEnabled ? C.neon : 'rgba(255,255,255,0.12)',
                    }}>
                      <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: reminderSettings.quietHoursEnabled ? 16 : 2, transition: 'left 0.2s' }}/>
                    </button>
                  </div>
                  {reminderSettings.quietHoursEnabled && (
                    <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted }}>
                      No reminders from {reminderSettings.quietStart}:00 to {reminderSettings.quietEnd}:00
                    </div>
                  )}
                </div>

                {/* Notification permission status */}
                <div style={{ fontFamily: "'Rajdhani',sans-serif", fontSize: 10, color: C.muted, textAlign: 'center', padding: '4px 0' }}>
                  {getNotificationPermissionStatus() === 'granted' ? 'Push notifications enabled' :
                   getNotificationPermissionStatus() === 'denied' ? 'Push notifications blocked by browser' :
                   getNotificationPermissionStatus() === 'unavailable' ? 'Push notifications unavailable - using in-app reminders' :
                   'Push notification permission not yet granted'}
                </div>
              </>
            )}
          </div>
        </div>
        {/* Beta Feedback Card */}
        <div style={{
          padding: '14px 14px 12px', borderRadius: 12,
          background: 'rgba(12,2,24,0.85)',
          border: '1px solid rgba(253,224,71,0.15)',
          boxShadow: '0 0 12px rgba(253,224,71,0.06)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <MessageSquare size={16} color={C.yellow}/>
            <span style={{
              fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10,
              color: C.yellow, letterSpacing: '0.12em',
            }}>BETA TESTER FEEDBACK</span>
          </div>
          <div style={{
            fontFamily: "'Rajdhani',sans-serif", fontWeight: 500, fontSize: 12,
            color: C.text, lineHeight: 1.45, marginBottom: 10,
          }}>
            Report bugs, confusing screens, or feature ideas. Your feedback helps shape Training Mode before launch.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 10 }}>
            {['Bug', 'Confusing Screen', 'Feature Idea', 'Workout Issue', 'Timer Issue', 'Layout Issue'].map(tag => (
              <span key={tag} style={{
                fontFamily: "'Orbitron',sans-serif", fontSize: 7, fontWeight: 700,
                color: C.yellow, padding: '2px 7px', borderRadius: 4,
                background: 'rgba(253,224,71,0.06)', border: '1px solid rgba(253,224,71,0.18)',
                letterSpacing: '0.05em',
              }}>{tag}</span>
            ))}
          </div>
          <button onClick={onBetaFeedback} style={{
            width: '100%', padding: '10px 0', borderRadius: 8, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg, rgba(253,224,71,0.15), rgba(253,224,71,0.08))',
            color: C.yellow, fontFamily: "'Orbitron',sans-serif", fontWeight: 800, fontSize: 10,
            letterSpacing: '0.12em',
            boxShadow: '0 0 10px rgba(253,224,71,0.1)',
            transition: 'all 0.18s',
          }}>
            SEND BETA FEEDBACK
          </button>
        </div>
        {/* Legal / Safety */}
        <p style={{
          fontFamily: "'Rajdhani',sans-serif", fontSize: 10, fontWeight: 500,
          color: 'rgba(255,255,255,0.6)', textAlign: 'center', marginTop: 2,
          lineHeight: 1.5, maxWidth: 300, alignSelf: 'center',
        }}>
          Training Mode provides fitness and combat-inspired training content for educational and entertainment purposes only. Not medical advice. Train safely and consult a qualified professional before starting a new program.
        </p>
        </div>
        )}
        </div>
        <ScrollCue scrollRef={editBodyRef} watch={`${editStep}:${reminderSettings.enabled ? 1 : 0}:${gamePlan.setup ? 1 : 0}:${planMore ? 1 : 0}`}/>
        </div>

        {/* Save Button: pinned above the tab bar on every step. */}
        <div style={{ flexShrink: 0, padding: '8px 16px 4px', background: 'linear-gradient(rgba(10,0,20,0), rgba(10,0,20,0.85) 35%)' }}>
          <button onClick={handleSave} style={{
            width: '100%', minHeight: 50, padding: 14, borderRadius: 12, border: 'none', cursor: 'pointer',
            background: C.yellow, color: C.bg,
            fontFamily: "'Orbitron',sans-serif", fontWeight: 900, fontSize: 14,
            letterSpacing: '0.14em',
            boxShadow: '0 0 20px rgba(253,224,71,0.35)',
          }}>
            SAVE PROFILE
          </button>
        </div>
      </div>
    </PhoneFrame>
  );
}
