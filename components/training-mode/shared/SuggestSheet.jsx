import { useEffect, useMemo, useState } from 'react';
import { Play, ChevronRight, HeartPulse, Flame, Activity, Timer, MessageCircle } from 'lucide-react';
import { ARC, RETENTION_CSS } from '../retention/ui/tokens';
import { loadStats } from '../data/userStats';
import { freeSuggestion, startSuggestion } from '../data/suggestCard';
import OverlayPortal, { OVERLAY_Z } from './OverlayPortal';

// THE AFTER-WORKOUT CARD, live (look A, the coach sheet: docs/retention/
// SUGGESTION-CONCEPT.md). A bottom sheet over the end screen, opened once the
// XP count-up is over: the coach's pick with START, up to two more as rows,
// NOT NOW. The free card (at most 3 picks, never a Pro pick). TEXT ONLY: it
// says nothing out loud until the owner records its lines (the doc lists them).
// It is a sheet over the locked end screen (and its tab bar), so the screen under it never moves.
// `session`: the finished session (data/suggestCard noteFinishedSession).

const ICON = { cooldown: HeartPulse, stretch: Activity, abs: Flame, circuit: Timer };
const TONE = { cooldown: '#7fd3ff', stretch: '#8fe8ac', abs: '#fde047', circuit: '#ff9a3d' };
// The XP count-up runs 0.9 s (MissionComplete useCountUp): the sheet comes after it.
export const SUGGEST_OPEN_MS = 1300;

function Tags({ it, size = 9 }) {
  const tag = (bg, fg, border, text) => (
    <span style={{ font: `800 ${size}px ${ARC.head}`, letterSpacing: '0.08em', padding: '3px 6px', borderRadius: 6, background: bg, color: fg, border: `1px solid ${border}`, whiteSpace: 'nowrap' }}>{text}</span>
  );
  return (
    <span style={{ display: 'inline-flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
      {tag('rgba(253,224,71,0.12)', ARC.gold, 'rgba(253,224,71,0.35)', `${it.minutes} MIN`)}
      {it.needsNewRoutine && tag('rgba(127,211,255,0.1)', '#9ad8ff', 'rgba(127,211,255,0.4)', 'STAND-IN')}
    </span>
  );
}

export default function SuggestSheet({ session, delayMs = SUGGEST_OPEN_MS }) {
  const r = useMemo(() => {
    try { return session ? freeSuggestion(session, { rows: loadStats().sessions, now: Date.now() }) : null; } catch { return null; }
  }, [session]);
  const [open, setOpen] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!r?.show) return undefined;
    const id = setTimeout(() => setOpen(true), delayMs);
    return () => clearTimeout(id);
  }, [r, delayMs]);
  if (!r?.show || !open || gone) return null;

  const [top, ...rest] = r.items;
  const Icon = ICON[top.id] || Activity;
  const tone = TONE[top.id] || ARC.gold;
  // What the coach would say (shown, not spoken): the lines before "Or call it a day."
  const line = r.say.slice(0, -1).join(' ');
  const go = (it) => { if (startSuggestion(it)) setGone(true); };
  const close = () => setGone(true);

  return (
    // Portalled to the body: inside PhoneFrame the tab bar would paint over its bottom (OverlayPortal).
    <OverlayPortal>
    <div data-suggest="overlay" style={{ position: 'fixed', inset: 0, zIndex: OVERLAY_Z, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <style dangerouslySetInnerHTML={{ __html: RETENTION_CSS }}/>
      <div aria-hidden onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(3,0,8,0.62)' }}/>
      <div data-suggest="sheet" role="dialog" aria-modal="true" aria-label="What next" style={{ position: 'relative', maxHeight: '100dvh', overflowY: 'auto', boxSizing: 'border-box', padding: '12px 14px calc(14px + env(safe-area-inset-bottom, 0px))', borderRadius: '20px 20px 0 0', background: 'linear-gradient(180deg,#160628,#0a0116)', borderTop: '1px solid rgba(253,224,71,0.35)', boxShadow: '0 -18px 50px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', gap: 9, animation: 'rt-sheet .35s both', maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <div style={{ width: 40, height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.2)', alignSelf: 'center' }}/>
        <div style={{ font: `700 9px ${ARC.head}`, color: '#b06aff', letterSpacing: '0.18em' }}>WHAT&apos;S NEXT</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(176,106,255,0.2)', border: '1px solid rgba(176,106,255,0.6)' }}><MessageCircle size={13} color="#d8b4fe" aria-hidden/></span>
          <span data-suggest="line" style={{ font: `600 13px ${ARC.body}`, color: ARC.text, lineHeight: 1.25 }}>{line}</span>
        </div>
        <div data-suggest-pick={top.id} style={{ borderRadius: 14, padding: 12, background: `linear-gradient(135deg, ${tone}22, rgba(8,2,18,0.9))`, border: `1px solid ${tone}66`, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${tone}22`, border: `1px solid ${tone}88` }}><Icon size={20} color={tone} aria-hidden/></span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ font: `900 19px ${ARC.head}`, color: '#fff', letterSpacing: '0.04em', lineHeight: 1.1 }}>{top.title}</div>
              <div style={{ marginTop: 4 }}><Tags it={top}/></div>
            </div>
          </div>
          <div style={{ font: `600 14px ${ARC.body}`, color: '#d9cff0', lineHeight: 1.3 }}>{top.why}</div>
          {top.needsNewRoutine && top.standIn?.short && <div style={{ font: `600 12px ${ARC.body}`, color: '#9ad8ff', lineHeight: 1.25 }}>{top.standIn.short}. The filmed routine comes in 2027.</div>}
          <button type="button" className="rt-go" data-suggest-start={top.id} onClick={() => go(top)} style={{ width: '100%', minHeight: 50, border: 'none', borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: `900 14px ${ARC.head}`, letterSpacing: '0.06em', boxShadow: '0 0 18px rgba(253,224,71,0.3)' }}><Play size={16} strokeWidth={2.6} aria-hidden/>START</button>
        </div>
        {rest.map((it) => {
          const I = ICON[it.id] || Activity;
          return (
            <button key={it.id} type="button" className="rt-go" data-suggest-start={it.id} aria-label={`Start ${it.title}`} onClick={() => go(it)} style={{ minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '6px 12px', borderRadius: 12, cursor: 'pointer', textAlign: 'left', background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: ARC.text }}>
              <I size={17} color={TONE[it.id] || ARC.gold} aria-hidden style={{ flexShrink: 0 }}/>
              <span style={{ flex: 1, minWidth: 0, font: `900 13px ${ARC.head}`, letterSpacing: '0.05em' }}>{it.title}</span>
              <Tags it={it} size={8}/>
              <ChevronRight size={16} color={ARC.muted} aria-hidden style={{ flexShrink: 0 }}/>
            </button>
          );
        })}
        <button type="button" className="rt-go" data-suggest="not-now" onClick={close} style={{ width: '100%', minHeight: 46, borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid rgba(176,106,255,0.6)', background: 'rgba(176,106,255,0.14)', color: ARC.text, font: `900 12px ${ARC.head}`, letterSpacing: '0.06em' }}>NOT NOW</button>
      </div>
    </div>
    </OverlayPortal>
  );
}
