import { useEffect, useMemo, useState } from 'react';
import { Play, ChevronRight, HeartPulse, Flame, Activity, Timer, MessageCircle, Dumbbell, Swords, CalendarDays } from 'lucide-react';
import { ARC, HOME, RETENTION_CSS } from '../retention/ui/tokens';
import { loadStats } from '../data/userStats';
import { loadProfile } from '../data/userProfile';
import { loadGamePlan } from '../data/gamePlan';
import { weekSettings } from '../data/weekStreakStore';
import { retentionOn } from '../data/retentionFlags';
import { cardKind, suggestionFor, freeSuggestion, storedEquipment, hintLastShown, markHintShown, startSuggestion } from '../data/suggestCard';
import { PRO_HINT, SAY } from '../data/suggestions';
import OverlayPortal, { OVERLAY_Z } from './OverlayPortal';
import OpenCapsule, { capsuleOn, reducedMotion } from './OpenCapsule';
import { NAV_H } from '../Styles';

// THE AFTER-WORKOUT CARD, live (look A, the coach sheet: docs/retention/
// SUGGESTION-CONCEPT.md). A card resting just above the tab bar (owner,
// 2026-12-18: the tab bar stays in sight and tappable, only the page above is
// dimmed), opened once the XP count-up is over: a WHAT'S NEXT pill comes up
// above the tab bar, flashes gold twice (PILL_MS) and opens by itself into the
// card with the app's capsule (shared/OpenCapsule, card, `bottomGap`). Without
// the capsule switch the same card slides up; reduced motion: it shows at once.
// The card: the coach's pick with START, the others as rows, NOT NOW.
//  - FREE (stage 1): at most 3 picks, never a Pro pick; with the Pro layer open,
//    a free athlete who trains often may see one quiet grey line of what Pro
//    adds (proHintDue: then not again for 30 days).
//  - PRO (stage 2, data/suggestCard SUGGEST_PRO, owner preview): up to 5 picks
//    from the athlete's own stored training, each with its reason in their own
//    numbers, up to 3 chips, tomorrow's line; "learning" under 3 sessions.
// TEXT ONLY: it says nothing out loud (the Pro lines are late 2027; the doc lists them).
// It is an overlay over the locked end screen (portalled), so the screen under it never moves.
// `session`: the finished session (data/suggestCard noteFinishedSession).

const ICON = { cooldown: HeartPulse, stretch: Activity, abs: Flame, circuit: Timer, 'burpee-hell': Flame, 'pro-core': Flame, 'pro-cardio': Timer, 'pro-upper': Dumbbell, 'pro-lower': Dumbbell, 'pro-fight': Swords, 'pro-finisher': Timer };
const TONE = { cooldown: '#7fd3ff', stretch: '#8fe8ac', abs: '#fde047', circuit: '#ff9a3d', 'burpee-hell': '#ff6b6b', 'pro-core': '#fde047', 'pro-cardio': '#ff9a3d', 'pro-upper': '#c4a4ff', 'pro-lower': '#c4a4ff', 'pro-fight': '#5b9bff', 'pro-finisher': '#ff9a3d' };
const PRO_HEAD = { build: "COACH'S PICK FOR YOU", late: "COACH'S PICK FOR YOU", recover: 'YOUR BODY NEEDS THIS', comeback: 'WELCOME BACK', learning: "WHAT'S NEXT" };
// The XP count-up runs 0.9 s (MissionComplete useCountUp): the sheet comes after it.
export const SUGGEST_OPEN_MS = 1300;
// Then the pill's pop and its two gold flashes, before the capsule opens.
export const PILL_MS = 500;
const PILL_CSS = '@keyframes sgPop{from{opacity:0;transform:translateY(8px) scale(.9)}to{opacity:1;transform:none}}'
  + '@keyframes sgGlow{0%,100%{box-shadow:0 0 0 0 rgba(253,224,71,0);background-color:#1a0a2e}50%{box-shadow:0 0 22px 6px rgba(253,224,71,.8),inset 0 0 10px rgba(253,224,71,.4);background-color:#3b2410}}'
  + '@keyframes sgRise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}'
  + '.sg-flash{animation:sgPop .12s ease-out both,sgGlow .18s ease-in-out .12s 2}'
  + '@media (prefers-reduced-motion: reduce){.sg-flash{animation:none}}'
  // A short phone (360x640): the tallest Pro card tightens so it fits above the tab bar without scrolling.
  + '@media (max-height: 700px){.sg-body{gap:5px!important;padding-top:4px!important;padding-bottom:4px!important}.sg-top{padding:9px!important;gap:6px!important}'
  + '.sg-body .sg-start{min-height:46px!important}.sg-body .sg-row,.sg-body .sg-out{min-height:44px!important}.sg-body .sg-tmr{padding:5px 10px!important}}';

// What the card shows for this session, from the stored data (never throws:
// a Pro card that cannot be built falls back to the free card, no note).
function cardFor(session) {
  const now = Date.now();
  const rows = loadStats().sessions;
  let kind = { pro: false, note: false };
  try { kind = cardKind(); } catch { /* stage 1 */ }
  try {
    if (!kind.pro) return suggestionFor(session, { kind, rows, now, lastHintAt: kind.note ? hintLastShown() : null });
    const gp = loadGamePlan();
    return suggestionFor(session, {
      kind, rows, now, profile: loadProfile(), gamePlan: gp, equipment: storedEquipment(), weekSettings: weekSettings(gp),
      features: { weeks: retentionOn('weeks'), power: retentionOn('power') },
    });
  } catch {
    return { ...freeSuggestion(session, { rows, now }), pro: false, note: false };
  }
}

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

// The athlete's own numbers, as small chips (Pro).
function Chips({ chips }) {
  if (!chips?.length) return null;
  return (
    <div data-suggest="chips" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {chips.map((c) => <span key={c} style={{ font: `800 10px ${ARC.head}`, letterSpacing: '0.06em', padding: '4px 7px', borderRadius: 8, background: 'rgba(176,106,255,0.12)', border: '1px solid rgba(176,106,255,0.4)', color: '#e9d5ff', whiteSpace: 'nowrap' }}>{c}</span>)}
    </div>
  );
}

// Tomorrow, in one line (a plan, not a button: nothing to start).
function Tomorrow({ t }) {
  if (!t) return null;
  return (
    <div data-suggest="tomorrow" className="sg-tmr" style={{ display: 'flex', gap: 9, alignItems: 'center', padding: '7px 10px', borderRadius: 12, background: t.streak ? 'rgba(253,224,71,0.08)' : 'rgba(127,211,255,0.06)', border: `1px dashed ${t.streak ? 'rgba(253,224,71,0.45)' : 'rgba(127,211,255,0.35)'}` }}>
      <CalendarDays size={16} color={t.streak ? ARC.gold : '#9ad8ff'} aria-hidden style={{ flexShrink: 0 }}/>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ font: `900 11px ${ARC.head}`, letterSpacing: '0.06em', color: '#fff' }}>TOMORROW · {t.title}</div>
        <div style={{ font: `600 12px ${ARC.body}`, color: '#bfb6dc', lineHeight: 1.2, marginTop: 1 }}>{t.why}</div>
      </div>
    </div>
  );
}

export default function SuggestSheet({ session, delayMs = SUGGEST_OPEN_MS }) {
  const r = useMemo(() => {
    try { return session ? cardFor(session) : null; } catch { return null; }
  }, [session]);
  // null → 'pill' (it flashes above the tab bar) → 'card' (the capsule opens out of it).
  const [phase, setPhase] = useState(null);
  const [gone, setGone] = useState(false);
  const [pill, setPill] = useState(null);
  const [motion] = useState(() => capsuleOn() && !reducedMotion());
  useEffect(() => {
    if (!r?.show) return undefined;
    const ids = [setTimeout(() => setPhase(motion ? 'pill' : 'card'), delayMs)];
    if (motion) ids.push(setTimeout(() => setPhase('card'), delayMs + PILL_MS));
    return () => ids.forEach(clearTimeout);
  }, [r, delayMs, motion]);
  const open = phase === 'card';
  // The quiet note's 30-day timer starts when it is really seen.
  useEffect(() => { if (open && r?.note) markHintShown(); }, [open, r]);
  if (!r?.show || !phase || gone) return null;

  const pro = !!r.pro;
  const [top, ...rest] = r.items;
  const Icon = ICON[top.id] || Activity;
  const tone = TONE[top.id] || ARC.gold;
  // What the coach would say (shown, not spoken), without "Or call it a day.".
  const line = (pro ? r.say.filter((l) => l !== SAY.out) : r.say.slice(0, -1)).join(' ');
  const go = (it) => { if (startSuggestion(it)) setGone(true); };
  const head = pro ? PRO_HEAD[r.mode] || "WHAT'S NEXT" : "WHAT'S NEXT";
  const proMark = <span style={{ font: `900 9px ${ARC.head}`, letterSpacing: '0.1em', padding: '3px 6px', borderRadius: 6, background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', flexShrink: 0 }}>PRO</span>;

  return (
    // Portalled to the body: inside PhoneFrame the tab bar would paint over it (OverlayPortal).
    <OverlayPortal>
    <style dangerouslySetInnerHTML={{ __html: RETENTION_CSS + PILL_CSS }}/>
    {motion && (
      // The attention pill, just above the tab bar: the capsule's origin (its halves become the card's bars).
      <div ref={setPill} data-suggest="pill" aria-hidden="true" className={phase === 'pill' ? 'sg-flash' : undefined} style={{ position: 'fixed', left: 0, right: 0, bottom: `calc(${NAV_H} + 10px)`, margin: '0 auto', width: 'fit-content', zIndex: OVERLAY_Z, height: 40, boxSizing: 'border-box', padding: '0 18px', borderRadius: 20, backgroundColor: '#1a0a2e', border: '1px solid rgba(253,224,71,0.75)', display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
        <span style={{ font: `900 11px ${ARC.head}`, letterSpacing: '0.16em', color: '#fff' }}>WHAT&apos;S NEXT</span>
        {pro && proMark}
      </div>
    )}
    {open && (
    <OpenCapsule card bottomGap={NAV_H} origin={motion ? pill : null} onClosed={() => setGone(true)} label={pro ? "Coach's pick" : 'What next'} z={OVERLAY_Z}
      panelStyle={{ width: 'min(440px, 100%)', background: 'linear-gradient(180deg,#160628,#0a0116)', border: `1px solid rgba(253,224,71,${pro ? 0.5 : 0.4})`, borderRadius: 18, boxShadow: '0 18px 50px rgba(0,0,0,0.6)', ...(motion ? null : { animation: 'sgRise .3s ease-out both' }) }}>
      {({ close }) => (
    <div data-suggest="overlay" style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div data-suggest="sheet" data-suggest-kind={pro ? `pro-${r.mode}` : 'free'} className="no-scrollbar sg-body" style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', boxSizing: 'border-box', padding: `${motion ? 6 : 12}px 14px ${motion ? 6 : 12}px`, display: 'flex', flexDirection: 'column', gap: pro ? 8 : 9 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ font: `700 9px ${ARC.head}`, color: '#b06aff', letterSpacing: pro ? '0.16em' : '0.18em', flex: 1 }}>{head}</span>
          {pro && proMark}
        </div>
        {pro && <Chips chips={r.chips}/>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(176,106,255,0.2)', border: '1px solid rgba(176,106,255,0.6)' }}><MessageCircle size={13} color="#d8b4fe" aria-hidden/></span>
          <span data-suggest="line" style={{ font: `600 13px ${ARC.body}`, color: ARC.text, lineHeight: 1.25 }}>{line}</span>
        </div>
        <div data-suggest-pick={top.id} className="sg-top" style={{ borderRadius: 14, padding: pro ? 11 : 12, background: `linear-gradient(135deg, ${tone}22, rgba(8,2,18,0.9))`, border: `1px solid ${tone}66`, display: 'flex', flexDirection: 'column', gap: pro ? 7 : 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: pro ? 38 : 40, height: pro ? 38 : 40, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${tone}22`, border: `1px solid ${tone}88` }}><Icon size={pro ? 19 : 20} color={tone} aria-hidden/></span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ font: `900 ${pro ? 18 : 19}px ${ARC.head}`, color: '#fff', letterSpacing: '0.04em', lineHeight: 1.1 }}>{top.title}</div>
              <div style={{ marginTop: 4 }}><Tags it={top}/></div>
            </div>
          </div>
          {pro
            ? <div data-suggest="because" style={{ font: `700 14px ${ARC.body}`, color: '#fff3c4', lineHeight: 1.3 }}>{top.because}</div>
            : <div style={{ font: `600 14px ${ARC.body}`, color: '#d9cff0', lineHeight: 1.3 }}>{top.why}</div>}
          {top.needsNewRoutine && top.standIn?.short && <div style={{ font: `600 12px ${ARC.body}`, color: '#9ad8ff', lineHeight: 1.25 }}>{top.standIn.short}. The filmed routine comes in 2027.</div>}
          <button type="button" className="rt-go sg-start" data-suggest-start={top.id} onClick={() => go(top)} style={{ width: '100%', minHeight: 50, border: 'none', borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: `900 14px ${ARC.head}`, letterSpacing: '0.06em', boxShadow: '0 0 18px rgba(253,224,71,0.3)' }}><Play size={16} strokeWidth={2.6} aria-hidden/>START</button>
        </div>
        {rest.map((it) => {
          const I = ICON[it.id] || Activity;
          return (
            <button key={it.id} type="button" className="rt-go sg-row" data-suggest-start={it.id} aria-label={`Start ${it.title}`} onClick={() => go(it)} style={{ minHeight: pro ? 46 : 48, display: 'flex', alignItems: 'center', gap: 10, padding: pro ? '5px 12px' : '6px 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: ARC.text }}>
              <I size={17} color={TONE[it.id] || ARC.gold} aria-hidden style={{ flexShrink: 0 }}/>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ font: `900 13px ${ARC.head}`, letterSpacing: '0.05em' }}>{it.title}</span>
                {pro && it.tag && <span style={{ font: `600 11px ${ARC.body}`, color: '#bfb6dc' }}>{it.tag}</span>}
              </span>
              <Tags it={it} size={8}/>
              <ChevronRight size={16} color={ARC.muted} aria-hidden style={{ flexShrink: 0 }}/>
            </button>
          );
        })}
        {pro && <Tomorrow t={r.tomorrow}/>}
        {pro && r.learning && <div data-suggest="learning" style={{ font: `600 12px ${ARC.body}`, color: '#bfb6dc', textAlign: 'center' }}>{r.learning.line}</div>}
        <button type="button" className="rt-go sg-out" data-suggest="not-now" onClick={close} style={{ width: '100%', minHeight: pro ? 44 : 46, borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(176,106,255,0.6)', background: 'rgba(176,106,255,0.14)', color: ARC.text, font: `900 12px ${ARC.head}`, letterSpacing: '0.06em' }}>NOT NOW</button>
        {!pro && r.note && <div data-suggest="note" style={{ font: `600 12px ${ARC.body}`, color: '#8d84aa', textAlign: 'center', lineHeight: 1.25 }}>{PRO_HINT}</div>}
      </div>
    </div>
      )}
    </OpenCapsule>
    )}
    </OverlayPortal>
  );
}
