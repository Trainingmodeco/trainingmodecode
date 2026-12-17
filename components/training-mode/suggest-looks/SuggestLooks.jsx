import { useState } from 'react';
import { Play, X, ChevronLeft, ChevronRight, HeartPulse, Flame, Activity, Timer, Mic, Dumbbell, Swords, CalendarDays } from 'lucide-react';
import { STYLE } from '../Styles';
import { ARC, HOME, RETENTION_CSS } from '../retention/ui/tokens';
import { suggestNext, suggestPro, athleteFacts, proHintDue, PRO_HINT } from '../data/suggestions';
import { SAMPLES, PRO_SAMPLES, HINT_SAMPLES } from './suggestSamples';

// SUGGEST LOOKS: the after-workout suggestion concept (docs/retention/
// SUGGESTION-CONCEPT.md), three looks of the card, as looks only. The REAL
// rule module (data/suggestions) picks what each card shows from sample
// sessions (./suggestSamples); nothing starts, nothing is saved, nothing is
// spoken. A hidden page (/suggest-looks, noindex, not linked from the app).
// ?s=<look>-<sample> draws one state full screen, locked (no scroll); no
// state lists them. scripts/suggest-looks-preview.mjs photographs every state.

const LOOKS = {
  a: { name: 'A · Coach sheet', note: 'A bottom sheet over the end screen: the coach line, ONE big pick with START, the others as rows, NOT NOW.' },
  b: { name: 'B · Next stage', note: 'Arcade style, centred: up to three stage tiles, the first marked RECOMMENDED; the whole tile is the button.' },
  c: { name: 'C · Slide-up strip', note: 'The quietest: one pick at a time docked at the bottom, arrows to see the others; the end screen stays readable.' },
};

const ICON = { cooldown: HeartPulse, stretch: Activity, abs: Flame, circuit: Timer, 'burpee-hell': Flame, 'pro-core': Flame, 'pro-cardio': Timer, 'pro-upper': Dumbbell, 'pro-lower': Dumbbell, 'pro-fight': Swords, 'pro-finisher': Timer };
const TONE = { cooldown: '#7fd3ff', stretch: '#8fe8ac', abs: '#fde047', circuit: '#ff9a3d', 'burpee-hell': '#ff6b6b', 'pro-core': '#fde047', 'pro-cardio': '#ff9a3d', 'pro-upper': '#c4a4ff', 'pro-lower': '#c4a4ff', 'pro-fight': '#5b9bff', 'pro-finisher': '#ff9a3d' };
const noop = () => {};

function resultFor(sample) {
  if (sample.athlete) return suggestPro(sample.session, athleteFacts({ ...sample.athlete, session: sample.session, now: sample.now }), { now: sample.now });
  if (sample.rows) return suggestNext(sample.session, { history: athleteFacts({ rows: sample.rows, now: sample.now }).history, pro: false, now: sample.now });
  return suggestNext(sample.session, { history: sample.history, pro: sample.pro, now: sample.now, sessionsToday: sample.sessionsToday || 0 });
}

// The top of the shared end screen (MissionComplete), as the card's backdrop.
function EndBackdrop({ end, dim }) {
  return (
    <div aria-hidden={dim} style={{ position: 'absolute', inset: 0, padding: '28px 16px', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'stretch', background: 'radial-gradient(ellipse at 50% 0%, rgba(124,58,237,0.35), transparent 60%), #080012' }}>
      <div style={{ font: "700 8px 'Press Start 2P',monospace", color: '#c9a6ff', letterSpacing: '0.16em', textAlign: 'center' }}>◈ {end.eyebrow} ◈</div>
      <div style={{ width: 92, height: 92, borderRadius: '50%', alignSelf: 'center', margin: '6px 0', background: `radial-gradient(circle, ${end.tone}55, ${end.tone}11 65%, transparent 70%)`, border: `2px solid ${end.tone}88`, boxShadow: `0 0 30px ${end.tone}55` }}/>
      <div style={{ font: `900 22px ${ARC.head}`, color: '#fff', textAlign: 'center', lineHeight: 1.05 }}>{end.title}</div>
      <div style={{ font: `600 13px ${ARC.body}`, color: '#c4a4d8', textAlign: 'center' }}>{end.sub}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
        <div style={{ borderRadius: 10, border: `1px solid ${end.tone}73`, background: `linear-gradient(135deg, ${end.tone}24, rgba(8,2,18,0.6))`, padding: '9px 10px', textAlign: 'center' }}>
          <div style={{ font: `900 19px ${ARC.head}`, color: end.tone }}>{end.xp}</div>
          <div style={{ font: `600 8px ${ARC.head}`, color: '#c9a6ff', letterSpacing: '0.08em' }}>XP EARNED</div>
        </div>
        <div style={{ borderRadius: 10, border: '1px solid rgba(168,85,247,0.25)', background: 'rgba(8,2,18,0.88)', padding: '9px 10px', textAlign: 'center' }}>
          <div style={{ font: `900 19px ${ARC.head}`, color: ARC.gold }}>{end.stat[0]}</div>
          <div style={{ font: `600 8px ${ARC.head}`, color: '#c4a4d8', letterSpacing: '0.08em' }}>{end.stat[1]}</div>
        </div>
      </div>
      <div style={{ height: 48, borderRadius: 12, marginTop: 8, background: 'rgba(176,106,255,0.16)', border: '1px solid rgba(176,106,255,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `900 12px ${ARC.head}`, color: ARC.text, letterSpacing: '0.06em' }}>DONE</div>
      {dim && <div style={{ position: 'absolute', inset: 0, background: 'rgba(3,0,8,0.62)' }}/>}
    </div>
  );
}

// The small tags under a pick: minutes, a stand-in, Pro.
function Tags({ it, size = 9 }) {
  const tag = (bg, fg, border, text) => (
    <span style={{ font: `800 ${size}px ${ARC.head}`, letterSpacing: '0.08em', padding: '3px 6px', borderRadius: 6, background: bg, color: fg, border: `1px solid ${border}`, whiteSpace: 'nowrap' }}>{text}</span>
  );
  return (
    <span style={{ display: 'inline-flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
      {tag('rgba(253,224,71,0.12)', ARC.gold, 'rgba(253,224,71,0.35)', `${it.minutes} MIN`)}
      {it.needsNewRoutine && tag('rgba(127,211,255,0.1)', '#9ad8ff', 'rgba(127,211,255,0.4)', 'STAND-IN')}
      {it.pro && tag('rgba(242,190,69,0.16)', HOME.gold, 'rgba(242,190,69,0.55)', 'PRO')}
    </span>
  );
}

const goldBtn = (h) => ({
  width: '100%', minHeight: h, border: 'none', borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: `900 14px ${ARC.head}`, letterSpacing: '0.06em', boxShadow: '0 0 18px rgba(253,224,71,0.3)',
});
const ghostBtn = (h) => ({
  width: '100%', minHeight: h, borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
  border: '1px solid rgba(176,106,255,0.6)', background: 'rgba(176,106,255,0.14)', color: ARC.text, font: `900 12px ${ARC.head}`, letterSpacing: '0.06em',
});

// What the coach says, as the caption the app shows when a line plays.
function CoachLine({ r }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(176,106,255,0.2)', border: '1px solid rgba(176,106,255,0.6)' }}><Mic size={13} color="#d8b4fe" aria-hidden/></span>
      <span style={{ font: `600 13px ${ARC.body}`, color: ARC.text, lineHeight: 1.25 }}>&ldquo;{r.say.slice(0, -1).join(' ')}&rdquo;</span>
    </div>
  );
}

// A · Coach sheet.
function LookA({ r, hint }) {
  const [top, ...rest] = r.items;
  const Icon = ICON[top.id] || Activity;
  return (
    <div className="rt-anim" role="dialog" aria-label="What next" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 14px calc(14px + env(safe-area-inset-bottom, 0px))', borderRadius: '20px 20px 0 0', background: 'linear-gradient(180deg,#160628,#0a0116)', borderTop: '1px solid rgba(253,224,71,0.35)', boxShadow: '0 -18px 50px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: 10, animation: 'rt-sheet .35s both' }}>
      <div style={{ width: 40, height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.2)', alignSelf: 'center' }}/>
      <div style={{ font: `700 9px ${ARC.head}`, color: '#b06aff', letterSpacing: '0.18em' }}>WHAT&apos;S NEXT</div>
      <CoachLine r={r}/>
      <div style={{ borderRadius: 14, padding: 12, background: `linear-gradient(135deg, ${TONE[top.id]}22, rgba(8,2,18,0.9))`, border: `1px solid ${TONE[top.id]}66`, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${TONE[top.id]}22`, border: `1px solid ${TONE[top.id]}88` }}><Icon size={20} color={TONE[top.id]} aria-hidden/></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ font: `900 19px ${ARC.head}`, color: '#fff', letterSpacing: '0.04em', lineHeight: 1.1 }}>{top.title}</div>
            <div style={{ marginTop: 4 }}><Tags it={top}/></div>
          </div>
        </div>
        <div style={{ font: `600 14px ${ARC.body}`, color: '#d9cff0', lineHeight: 1.3 }}>{top.why}</div>
        {top.needsNewRoutine && <div style={{ font: `600 12px ${ARC.body}`, color: '#9ad8ff', lineHeight: 1.25 }}>{top.standIn.short}. The filmed routine comes in 2027.</div>}
        <button type="button" className="rt-go" onClick={noop} style={goldBtn(52)}><Play size={16} strokeWidth={2.6} aria-hidden/>START</button>
      </div>
      {rest.map((it) => {
        const I = ICON[it.id] || Activity;
        return (
          <button key={it.id} type="button" className="rt-go" onClick={noop} style={{ minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: ARC.text }}>
            <I size={17} color={TONE[it.id]} aria-hidden style={{ flexShrink: 0 }}/>
            <span style={{ flex: 1, minWidth: 0, font: `900 13px ${ARC.head}`, letterSpacing: '0.05em' }}>{it.title}</span>
            <Tags it={it} size={8}/>
            <ChevronRight size={16} color={ARC.muted} aria-hidden style={{ flexShrink: 0 }}/>
          </button>
        );
      })}
      <button type="button" className="rt-go" onClick={noop} style={ghostBtn(46)}>NOT NOW</button>
      {hint && <ProHint/>}
    </div>
  );
}

// The quiet note a free card may carry (data/suggestions proHintDue): one
// line of text, not a button, at most every 14 days.
function ProHint() {
  return <div style={{ font: `600 12px ${ARC.body}`, color: '#8d84aa', textAlign: 'center', lineHeight: 1.25 }}>{PRO_HINT}</div>;
}

// B · Next stage.
function LookB({ r, hint }) {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="rt-anim" role="dialog" aria-label="Next stage" style={{ width: '100%', maxWidth: 360, borderRadius: 18, padding: '16px 14px 14px', background: 'linear-gradient(180deg,#140425,#0a0116)', border: '1px solid rgba(253,224,71,0.45)', boxShadow: '0 0 40px rgba(124,58,237,0.35), 0 20px 50px rgba(0,0,0,0.55)', display: 'flex', flexDirection: 'column', gap: 10, animation: 'rt-pop .4s both' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ font: "700 8px 'Press Start 2P',monospace", color: '#c9a6ff', letterSpacing: '0.16em' }}>◈ NEXT STAGE ◈</div>
          <div style={{ font: `900 20px ${ARC.head}`, letterSpacing: '0.05em', marginTop: 6, background: ARC.goldGradient, WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: 'transparent' }}>{r.restOnly ? 'TIME TO RECOVER' : 'PICK YOUR FINISHER'}</div>
          <div style={{ font: `600 13px ${ARC.body}`, color: ARC.muted, marginTop: 4 }}>{r.say.slice(0, -1).join(' ')}</div>
        </div>
        {r.items.map((it, i) => {
          const I = ICON[it.id] || Activity;
          return (
            <button key={it.id} type="button" className="rt-go" onClick={noop} style={{
              position: 'relative', minHeight: i === 0 ? 76 : 60, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left',
              background: i === 0 ? `linear-gradient(135deg, ${TONE[it.id]}2e, rgba(8,2,18,0.92))` : 'rgba(14,11,24,0.95)',
              border: i === 0 ? `1.5px solid ${ARC.gold}` : '1px solid rgba(176,106,255,0.35)', color: ARC.text,
              boxShadow: i === 0 ? '0 0 16px rgba(253,224,71,0.25)' : 'none',
            }}>
              {i === 0 && <span style={{ position: 'absolute', top: -8, right: 10, font: `900 8px ${ARC.head}`, letterSpacing: '0.12em', padding: '3px 7px', borderRadius: 6, background: ARC.gold, color: '#0a0014' }}>RECOMMENDED</span>}
              <span style={{ width: 38, height: 38, flexShrink: 0, clipPath: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', background: `${TONE[it.id]}33`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><I size={18} color={TONE[it.id]} aria-hidden/></span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ font: `900 ${i === 0 ? 16 : 13}px ${ARC.head}`, letterSpacing: '0.05em' }}>{it.title}</span>
                {i === 0 && <span style={{ font: `600 12px ${ARC.body}`, color: '#d9cff0', lineHeight: 1.2 }}>{it.needsNewRoutine ? it.standIn.short : it.why}</span>}
                <Tags it={it} size={8}/>
              </span>
              <Play size={i === 0 ? 20 : 16} color={i === 0 ? ARC.gold : ARC.muted} aria-hidden style={{ flexShrink: 0 }}/>
            </button>
          );
        })}
        <button type="button" className="rt-go" onClick={noop} style={ghostBtn(46)}>CALL IT A DAY</button>
        {hint && <ProHint/>}
      </div>
    </div>
  );
}

// ── PRO: the personal card (data/suggestions suggestPro) ───────────────────
const PRO_HEAD = { build: "COACH'S PICK FOR YOU", late: "COACH'S PICK FOR YOU", recover: 'YOUR BODY NEEDS THIS', comeback: 'WELCOME BACK', learning: "WHAT'S NEXT" };

function ProBadge() {
  return <span style={{ font: `900 9px ${ARC.head}`, letterSpacing: '0.1em', padding: '3px 6px', borderRadius: 6, background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', flexShrink: 0 }}>PRO</span>;
}

// The athlete's own numbers, as small chips.
function Chips({ r }) {
  if (!r.chips?.length) return null;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {r.chips.map((c) => <span key={c} style={{ font: `800 10px ${ARC.head}`, letterSpacing: '0.06em', padding: '4px 7px', borderRadius: 8, background: 'rgba(176,106,255,0.12)', border: '1px solid rgba(176,106,255,0.4)', color: '#e9d5ff', whiteSpace: 'nowrap' }}>{c}</span>)}
    </div>
  );
}

// Tomorrow, in one line (not a button: a plan, nothing to start).
function Tomorrow({ t }) {
  if (!t) return null;
  return (
    <div style={{ display: 'flex', gap: 9, alignItems: 'center', padding: '7px 10px', borderRadius: 12, background: t.streak ? 'rgba(253,224,71,0.08)' : 'rgba(127,211,255,0.06)', border: `1px dashed ${t.streak ? 'rgba(253,224,71,0.45)' : 'rgba(127,211,255,0.35)'}` }}>
      <CalendarDays size={16} color={t.streak ? ARC.gold : '#9ad8ff'} aria-hidden style={{ flexShrink: 0 }}/>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ font: `900 11px ${ARC.head}`, letterSpacing: '0.06em', color: '#fff' }}>TOMORROW · {t.title}</div>
        <div style={{ font: `600 12px ${ARC.body}`, color: '#bfb6dc', lineHeight: 1.2, marginTop: 1 }}>{t.why}</div>
      </div>
    </div>
  );
}

// A smaller pick, as a row: its title, its reason in the athlete's numbers.
function ProRow({ it }) {
  const I = ICON[it.id] || Activity;
  return (
    <button type="button" className="rt-go" onClick={noop} style={{ minHeight: 46, display: 'flex', alignItems: 'center', gap: 10, padding: '5px 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: ARC.text }}>
      <I size={17} color={TONE[it.id]} aria-hidden style={{ flexShrink: 0 }}/>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ font: `900 13px ${ARC.head}`, letterSpacing: '0.05em' }}>{it.title}</span>
        {it.tag && <span style={{ font: `600 11px ${ARC.body}`, color: '#bfb6dc' }}>{it.tag}</span>}
      </span>
      <Tags it={it} size={8}/>
      <ChevronRight size={16} color={ARC.muted} aria-hidden style={{ flexShrink: 0 }}/>
    </button>
  );
}

// A · Coach sheet, Pro.
function LookAPro({ r }) {
  const [top, ...rest] = r.items;
  const Icon = ICON[top.id] || Activity;
  const tone = TONE[top.id] || ARC.gold;
  return (
    <div className="rt-anim" role="dialog" aria-label="Coach's pick" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '12px 14px calc(12px + env(safe-area-inset-bottom, 0px))', borderRadius: '20px 20px 0 0', background: 'linear-gradient(180deg,#160628,#0a0116)', borderTop: '1px solid rgba(253,224,71,0.45)', boxShadow: '0 -18px 50px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: 8, animation: 'rt-sheet .35s both' }}>
      <div style={{ width: 40, height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.2)', alignSelf: 'center' }}/>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ font: `700 9px ${ARC.head}`, color: '#b06aff', letterSpacing: '0.16em', flex: 1 }}>{PRO_HEAD[r.mode] || "WHAT'S NEXT"}</span>
        <ProBadge/>
      </div>
      <Chips r={r}/>
      <CoachLine r={r}/>
      <div style={{ borderRadius: 14, padding: 11, background: `linear-gradient(135deg, ${tone}22, rgba(8,2,18,0.9))`, border: `1px solid ${tone}66`, display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 38, height: 38, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${tone}22`, border: `1px solid ${tone}88` }}><Icon size={19} color={tone} aria-hidden/></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ font: `900 18px ${ARC.head}`, color: '#fff', letterSpacing: '0.04em', lineHeight: 1.1 }}>{top.title}</div>
            <div style={{ marginTop: 4 }}><Tags it={top}/></div>
          </div>
        </div>
        <div style={{ font: `700 14px ${ARC.body}`, color: '#fff3c4', lineHeight: 1.3 }}>{top.because}</div>
        {top.needsNewRoutine && <div style={{ font: `600 12px ${ARC.body}`, color: '#9ad8ff', lineHeight: 1.25 }}>{top.standIn.short}. The filmed routine comes in 2027.</div>}
        <button type="button" className="rt-go" onClick={noop} style={goldBtn(50)}><Play size={16} strokeWidth={2.6} aria-hidden/>START</button>
      </div>
      {rest.map((it) => <ProRow key={it.id} it={it}/>)}
      <Tomorrow t={r.tomorrow}/>
      {r.learning && <div style={{ font: `600 12px ${ARC.body}`, color: '#bfb6dc', textAlign: 'center' }}>{r.learning.line}</div>}
      <button type="button" className="rt-go" onClick={noop} style={ghostBtn(44)}>NOT NOW</button>
    </div>
  );
}

// B · Next stage, Pro.
function LookBPro({ r }) {
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div className="rt-anim" role="dialog" aria-label="Next stage" style={{ width: '100%', maxWidth: 370, borderRadius: 18, padding: '14px 12px 12px', background: 'linear-gradient(180deg,#140425,#0a0116)', border: '1px solid rgba(253,224,71,0.5)', boxShadow: '0 0 40px rgba(124,58,237,0.35), 0 20px 50px rgba(0,0,0,0.55)', display: 'flex', flexDirection: 'column', gap: 8, animation: 'rt-pop .4s both' }}>
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ font: "700 8px 'Press Start 2P',monospace", color: '#c9a6ff', letterSpacing: '0.14em' }}>◈ NEXT STAGE ◈</span>
            <ProBadge/>
          </div>
          <div style={{ font: `900 19px ${ARC.head}`, letterSpacing: '0.05em', background: ARC.goldGradient, WebkitBackgroundClip: 'text', backgroundClip: 'text', WebkitTextFillColor: 'transparent', color: 'transparent' }}>{r.mode === 'recover' ? 'TIME TO RECOVER' : r.mode === 'comeback' ? 'WELCOME BACK' : 'BUILT FOR YOU'}</div>
          <Chips r={r}/>
        </div>
        {r.items.map((it, i) => {
          const I = ICON[it.id] || Activity;
          const tone = TONE[it.id] || ARC.gold;
          return (
            <button key={it.id} type="button" className="rt-go" onClick={noop} style={{
              position: 'relative', minHeight: i === 0 ? 74 : 50, display: 'flex', alignItems: 'center', gap: 11, padding: i === 0 ? '9px 11px' : '5px 11px', borderRadius: 12, cursor: 'pointer', textAlign: 'left',
              background: i === 0 ? `linear-gradient(135deg, ${tone}2e, rgba(8,2,18,0.92))` : 'rgba(14,11,24,0.95)',
              border: i === 0 ? `1.5px solid ${ARC.gold}` : '1px solid rgba(176,106,255,0.35)', color: ARC.text,
              boxShadow: i === 0 ? '0 0 16px rgba(253,224,71,0.25)' : 'none', marginTop: i === 0 ? 6 : 0,
            }}>
              {i === 0 && <span style={{ position: 'absolute', top: -8, right: 10, font: `900 8px ${ARC.head}`, letterSpacing: '0.12em', padding: '3px 7px', borderRadius: 6, background: ARC.gold, color: '#0a0014' }}>COACH&apos;S PICK</span>}
              <span style={{ width: i === 0 ? 38 : 32, height: i === 0 ? 38 : 32, flexShrink: 0, clipPath: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', background: `${tone}33`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><I size={i === 0 ? 18 : 15} color={tone} aria-hidden/></span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ font: `900 ${i === 0 ? 16 : 13}px ${ARC.head}`, letterSpacing: '0.05em' }}>{it.title}</span>
                  <Tags it={it} size={8}/>
                </span>
                {i === 0 ? <span style={{ font: `700 12px ${ARC.body}`, color: '#fff3c4', lineHeight: 1.25 }}>{it.because}</span>
                  : it.tag && <span style={{ font: `600 11px ${ARC.body}`, color: '#bfb6dc' }}>{it.tag}</span>}
              </span>
              <Play size={i === 0 ? 20 : 15} color={i === 0 ? ARC.gold : ARC.muted} aria-hidden style={{ flexShrink: 0 }}/>
            </button>
          );
        })}
        <Tomorrow t={r.tomorrow}/>
        {r.learning && <div style={{ font: `600 12px ${ARC.body}`, color: '#bfb6dc', textAlign: 'center' }}>{r.learning.line}</div>}
        <button type="button" className="rt-go" onClick={noop} style={ghostBtn(44)}>CALL IT A DAY</button>
      </div>
    </div>
  );
}

// C · Slide-up strip (the arrows show the others; START opens the one shown).
function LookC({ r }) {
  const [i, setI] = useState(0);
  const it = r.items[i];
  const n = r.items.length;
  const I = ICON[it.id] || Activity;
  const arrow = { width: 44, height: 44, flexShrink: 0, borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(176,106,255,0.12)', border: '1px solid rgba(176,106,255,0.4)', color: ARC.text };
  return (
    <div className="rt-anim" role="dialog" aria-label="What next" style={{ position: 'absolute', left: 10, right: 10, bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))', borderRadius: 16, padding: 12, background: 'rgba(16,6,30,0.97)', border: `1px solid ${TONE[it.id]}77`, boxShadow: '0 -10px 40px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: 9, animation: 'rt-sheet .35s both' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ font: `700 9px ${ARC.head}`, color: '#b06aff', letterSpacing: '0.18em', flex: 1 }}>COACH SUGGESTS · {i + 1}/{n}</span>
        <button type="button" aria-label="Not now" onClick={noop} style={{ ...arrow, width: 44, height: 44, background: 'transparent', border: 'none' }}><X size={18} aria-hidden/></button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${TONE[it.id]}22`, border: `1px solid ${TONE[it.id]}99` }}><I size={20} color={TONE[it.id]} aria-hidden/></span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ font: `900 17px ${ARC.head}`, color: '#fff', letterSpacing: '0.04em' }}>{it.title}</div>
          <div style={{ font: `600 13px ${ARC.body}`, color: '#d9cff0', lineHeight: 1.25, marginTop: 2 }}>{it.needsNewRoutine ? it.standIn.short : it.why}</div>
        </div>
      </div>
      <Tags it={it}/>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button type="button" aria-label="Previous idea" disabled={n < 2} onClick={() => setI((i + n - 1) % n)} style={{ ...arrow, opacity: n < 2 ? 0.35 : 1 }}><ChevronLeft size={18} aria-hidden/></button>
        <button type="button" className="rt-go" onClick={noop} style={goldBtn(48)}><Play size={16} strokeWidth={2.6} aria-hidden/>START · {it.minutes} MIN</button>
        <button type="button" aria-label="Next idea" disabled={n < 2} onClick={() => setI((i + 1) % n)} style={{ ...arrow, opacity: n < 2 ? 0.35 : 1 }}><ChevronRight size={18} aria-hidden/></button>
      </div>
      <div aria-hidden style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
        {r.items.map((x, k) => <span key={x.id} style={{ width: k === i ? 16 : 6, height: 6, borderRadius: 6, background: k === i ? ARC.gold : 'rgba(255,255,255,0.25)' }}/>)}
      </div>
    </div>
  );
}

const LOOK_COMPONENT = { a: LookA, b: LookB, c: LookC };
const PRO_LOOK = { a: LookAPro, b: LookBPro };

export const STATES = [
  ...Object.keys(LOOKS).flatMap((look) => Object.keys(SAMPLES).map((key) => ({ s: `${look}-${key}`, look, key }))),
  ...Object.keys(PRO_LOOK).flatMap((look) => Object.keys(HINT_SAMPLES).map((key) => ({ s: `${look}-hint-${key}`, look, key, hint: true }))),
  ...Object.keys(PRO_LOOK).flatMap((look) => Object.keys(PRO_SAMPLES).map((key) => ({ s: `${look}-pro-${key}`, look, key, pro: true }))),
];

function State({ look, sample, pro, hint }) {
  const r = resultFor(sample);
  // The note shows only when the real rule says so (proHintDue).
  const showHint = !!hint && proHintDue({ result: r, rows: sample.rows, now: sample.now });
  const L = pro ? PRO_LOOK[look] : LOOK_COMPONENT[look];
  return (
    <div data-sgl-state={`${look}`} style={{ position: 'relative', width: '100%', height: '100dvh', overflow: 'hidden', background: '#080012', color: ARC.text }}>
      <style dangerouslySetInnerHTML={{ __html: RETENTION_CSS }}/>
      <EndBackdrop end={sample.end} dim={look !== 'c'}/>
      {r.show ? <L r={r} hint={showHint}/> : null}
    </div>
  );
}

function Gallery() {
  return (
    <div data-sgl-state="gallery" style={{ minHeight: '100vh', background: '#080012', color: '#fff' }}>
      <main style={{ maxWidth: 460, margin: '0 auto', padding: '20px 16px 60px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ font: `700 10px ${ARC.head}`, letterSpacing: '0.18em', color: ARC.gold }}>CONCEPT · LOOKS ONLY · SAMPLE DATA</span>
          <h1 style={{ margin: 0, font: `900 22px ${ARC.head}`, letterSpacing: '0.06em', lineHeight: 1.15 }}>WHAT&apos;S NEXT</h1>
          <p style={{ margin: 0, font: `600 15px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.4 }}>
            When a session ends, the coach suggests what to do next, one tap into a workout the app already has. Three looks of the card; each sample session is run through the real rule module. Cool-down and stretch carry a stand-in until their routines are filmed (2027). Nothing here is wired up.
          </p>
        </header>
        {Object.entries(LOOKS).map(([look, l]) => (
          <section key={look} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.12em', color: '#e9d5ff' }}>{l.name.toUpperCase()}</span>
            <span style={{ font: `600 13px ${ARC.body}`, color: '#a9a3c4' }}>{l.note}</span>
            {Object.entries(SAMPLES).map(([key, smp]) => {
              const r = resultFor(smp);
              return (
                <a key={key} href={`?s=${look}-${key}`} style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: '10px 12px', borderRadius: 12, textDecoration: 'none', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: '#fff', minHeight: 44, boxSizing: 'border-box' }}>
                  <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.08em' }}>{smp.label.toUpperCase()} <span style={{ color: '#c9a6ff', fontWeight: 600 }}>· {r.show ? r.items.map((x) => x.title).join(' / ') : `no card (${r.gate})`}</span></span>
                  <span style={{ font: `600 13px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.35 }}>{smp.note}</span>
                </a>
              );
            })}
          </section>
        ))}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.12em', color: '#e9d5ff' }}>FREE CARD + QUIET PRO NOTE</span>
          <span style={{ font: `600 13px ${ARC.body}`, color: '#a9a3c4' }}>The free card as built. A free athlete who trains often (about a session a day, 4+ days a week, for 2 weeks) sees one quiet line, then not again for 30 days. Text only, no button.</span>
          {Object.keys(PRO_LOOK).flatMap((look) => Object.entries(HINT_SAMPLES).map(([key, smp]) => (
            <a key={`${look}-${key}`} href={`?s=${look}-hint-${key}`} style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: '10px 12px', borderRadius: 12, textDecoration: 'none', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: '#fff', minHeight: 44, boxSizing: 'border-box' }}>
              <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.08em' }}>{LOOKS[look].name.toUpperCase()} · {smp.label.toUpperCase()}</span>
              <span style={{ font: `600 13px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.35 }}>{smp.note}</span>
            </a>
          )))}
        </section>
        {Object.keys(PRO_LOOK).map((look) => (
          <section key={`pro-${look}`} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.12em', color: ARC.gold }}>PRO · {LOOKS[look].name.toUpperCase()}</span>
            <span style={{ font: `600 13px ${ARC.body}`, color: '#a9a3c4' }}>Different athletes, different cards: each sample athlete&apos;s rows, goal and gear run through the real Pro rules (suggestPro).</span>
            {Object.entries(PRO_SAMPLES).map(([key, smp]) => {
              const r = resultFor(smp);
              return (
                <a key={key} href={`?s=${look}-pro-${key}`} style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: '10px 12px', borderRadius: 12, textDecoration: 'none', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(253,224,71,0.3)', color: '#fff', minHeight: 44, boxSizing: 'border-box' }}>
                  <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.08em' }}>{smp.label.toUpperCase()} <span style={{ color: '#fde68a', fontWeight: 600 }}>· {r.items.map((x) => x.title).join(' / ')}</span></span>
                  <span style={{ font: `600 13px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.35 }}>{smp.note}</span>
                </a>
              );
            })}
          </section>
        ))}
      </main>
    </div>
  );
}

export default function SuggestLooks({ s }) {
  const st = STATES.find((x) => x.s === s);
  return (
    <>
      <style>{STYLE}</style>
      {st ? <State look={st.look} sample={(st.pro ? PRO_SAMPLES : st.hint ? HINT_SAMPLES : SAMPLES)[st.key]} pro={st.pro} hint={st.hint}/> : <Gallery/>}
    </>
  );
}
