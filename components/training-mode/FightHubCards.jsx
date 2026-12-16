import { useState } from 'react';
import SafeImage from './SafeImage';
import { ChevronRight, Play } from 'lucide-react';
import { loadLastSession, describeSession } from './data/lastSession';
import { simplifyOn } from './data/retentionFlags';
import { goShineCss } from './shared/goShine';

// The simplified Fight hub's stack (switch simplify.fightHub; FightModeHub
// renders it in place of its banners and tiles): a top card that leads with
// the kind of session the athlete did last (data/lastKind: it moves after TWO
// in a row), then OR START SOMETHING ELSE with the other three as compact rows.
// FIGHT ROUNDS opens the Just Train setup for now (slice 2b merges the three
// timers); Fight Focus and Combo Coach stay one tap away as two small buttons
// on the Rounds card, so their ghost battle and challenge keep their way in.
// Every entry goes through the hub's own goMode, gate and tap priming included.
// The guide anchors are the old rows' (fh-just-train, fh-camp, ...), so the
// hub guide finds each one wherever it sits.
const GOLD = '#F2BE45';
const MUTED = '#A9B4D6';

const css = `
.fhc-pill { transition: border-color .18s, color .18s; -webkit-tap-highlight-color: transparent; }
.fhc-pill:hover, .fhc-pill:focus-visible { border-color: ${GOLD} !important; color: ${GOLD} !important; }
.fhc-top .fhc-go:hover, .fhc-top .fhc-go:focus-visible { filter: brightness(1.08); }
${goShineCss('.fhc-go', 'fhc-shine')}
`;

const goldBtn = {
  height: 44, padding: '0 16px', borderRadius: 11, border: 'none', cursor: 'pointer', flexShrink: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  background: 'linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%)', color: '#1A1204',
  font: "700 14px 'Chakra Petch',sans-serif", letterSpacing: '0.16em',
  boxShadow: '0 0 22px rgba(242,190,69,0.35), inset 0 1px 0 rgba(255,255,255,0.6)',
};
const pill = {
  height: 32, padding: '0 10px', borderRadius: 9, cursor: 'pointer', flex: '1 1 0', minWidth: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, whiteSpace: 'nowrap',
  background: 'rgba(7,11,28,0.72)', border: '1px solid rgba(126,166,255,0.5)', color: '#8FB4FF',
  font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.12em',
};
const lbl = { font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.16em', textTransform: 'uppercase', color: '#6F7699' };
const gap = (basis, min = 4) => <div aria-hidden="true" style={{ flex: `0 4 ${basis}`, minHeight: min, pointerEvents: 'none' }}/>;

export default function FightHubCards({ top, campStage, fx, goMode, primeAtTap, loadCampMap }) {
  // The last session's own words for the Rounds and Conditioning cards, when it was one.
  const [last] = useState(() => {
    const s = loadLastSession();
    if (s?.kind === 'timer' || s?.kind === 'combo') return { rounds: describeSession(s) };
    if (s?.kind === 'cc') return { cond: describeSession(s) };
    return {};
  });
  const lastLine = (d, fallback) => (d ? [d.sub, d.time].filter(Boolean).join(' · ') || fallback : fallback);
  const camp = `Stage ${campStage} / 12 · Title path`;
  // FIGHT ROUNDS (simplify.fightRounds) holds the coached timers, so their two buttons go.
  const [merged] = useState(() => simplifyOn('fightRounds'));
  const roundsSub = merged ? 'Timer · coach on or off · ghost' : 'Round timer · Saved presets';

  const CARDS = {
    rounds: { key: 'just_train', guide: 'fh-just-train', title: 'FIGHT ROUNDS', label: last.rounds ? 'Last used' : 'Your top card', line: lastLine(last.rounds, roundsSub), sub: roundsSub, go: 'START', art: '/static/revamp/just-train-banner.png', pos: '80% 50%' },
    camp: { key: 'training_camp', guide: 'fh-camp', tour: 'mode-camp', title: 'TRAINING CAMP', label: 'Next up', line: camp, sub: camp, go: 'CONTINUE', art: '/static/fight-hub/training-camp.webp', pos: '60% 50%', ready: loadCampMap },
    cond: { key: 'conditioning', guide: 'fh-conditioning', title: 'FIGHT CONDITIONING', label: last.cond ? 'Last used' : 'Your top card', line: lastLine(last.cond, 'Fit × fight circuits'), sub: 'Fit × fight circuits', go: 'START', art: '/static/revamp/combat-hero.webp', pos: '100% 35%', noShift: true },
    prac: { key: 'practice', guide: 'fh-practice', title: 'PRACTICE', label: 'Learn the moves', line: 'Learn & drill techniques', sub: 'Learn & drill techniques', go: 'OPEN', art: '/static/fight-hub/practice.webp', pos: '82% 50%', noShift: true },
  };
  const order = ['rounds', 'camp', 'cond', 'prac'];
  const head = CARDS[top] ? top : 'rounds';
  const go = (c) => fx.wrap('fight', () => goMode(c.key), { onTap: () => primeAtTap(c.key), ready: c.ready });
  // The top card's own go button lights like Fit's: the 'fit' effect on the whole card.
  const goTop = (c) => fx.wrap('fit', () => goMode(c.key), { glow: '[data-guide="fh-top"]', onTap: () => primeAtTap(c.key), ready: c.ready });

  // Fight Focus and Combo Coach: the coached timers, until 2b folds them into Rounds.
  const coached = merged ? null : (
    <div style={{ display: 'flex', gap: 8, position: 'relative' }}>
      <button type="button" className="fhc-pill" data-guide="fh-fight-focus" onClick={go({ key: 'fight_focus' })} style={pill}>FIGHT FOCUS<ChevronRight size={13}/></button>
      <button type="button" className="fhc-pill" data-guide="fh-combo" onClick={go({ key: 'combo_coach' })} style={pill}>COMBO COACH<ChevronRight size={13}/></button>
    </div>
  );

  const t = CARDS[head];
  const hero = (
    <section className="fhc-top" data-guide="fh-top" style={{
      position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column',
      minHeight: 'clamp(104px, 15dvh, 150px)', borderRadius: 16, overflow: 'hidden',
      border: '1px solid rgba(61,123,255,.45)', background: '#070B1C',
    }}>
      <SafeImage src={t.art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: t.pos, opacity: 0.7, filter: t.noShift ? 'brightness(.85)' : 'hue-rotate(-48deg) saturate(1.15) brightness(.85)' }}/>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(5,8,20,.96) 0%, rgba(5,8,20,.8) 52%, rgba(5,8,20,.18) 100%)' }}/>
      <div style={{ position: 'relative', flex: '1 0 auto', padding: '8px 14px 10px', display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ ...lbl, color: GOLD }}>{t.label}</span>
        <h1 style={{ margin: 0, paddingBottom: 2, font: "700 19px 'Chakra Petch',sans-serif", letterSpacing: '0.04em', lineHeight: 1.12, color: '#fff', textShadow: '0 0 14px rgba(61,123,255,0.7)' }}>{t.title}</h1>
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 12.5, color: '#C9D4EE', lineHeight: 1.2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.line}</div>
            {head === 'camp' && (
              <span style={{ width: '100%', maxWidth: 140, height: 4, background: 'rgba(255,255,255,0.12)', borderRadius: 2, overflow: 'hidden' }}>
                <span style={{ display: 'block', width: `${Math.round((campStage / 12) * 100)}%`, height: '100%', background: GOLD }}/>
              </span>
            )}
          </div>
          <button type="button" className="fhc-go" data-guide={t.guide} data-tour={t.tour} onClick={goTop(t)} style={goldBtn}>
            <Play size={14} fill="currentColor" strokeWidth={0}/>{t.go}
          </button>
        </div>
        {head === 'rounds' && coached && <div style={{ marginTop: 6 }}>{coached}</div>}
      </div>
    </section>
  );

  // The other three: the old banner rows (.fb in FightModeHub), number-free.
  const row = (k) => {
    const c = CARDS[k];
    return (
      <button type="button" className={`fb${c.noShift ? ' no-shift' : ''}`} data-guide={c.guide} data-tour={c.tour} onClick={go(c)} style={{ flex: '0 1 clamp(52px, 7.6dvh, 72px)', minHeight: 48 }}>
        <SafeImage src={c.art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: c.pos }}/>
        <div className="scrim"/>
        <div style={{ position: 'relative', height: '100%', boxSizing: 'border-box', padding: '0 12px 0 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ font: "700 16px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', color: '#fff', textShadow: '0 0 14px rgba(61,123,255,0.7)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.title}</span>
            <span style={{ fontSize: 12, color: '#C9D4EE', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.sub}</span>
          </span>
          <ChevronRight className="fb-go" size={20} color="#8FB4FF"/>
        </div>
      </button>
    );
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }}/>
      {hero}
      {gap('clamp(10px, 1.8dvh, 16px)', 6)}
      <div style={{ ...lbl, flexShrink: 0, marginBottom: 6, color: MUTED }}>Or start something else</div>
      {order.filter((k) => k !== head).map((k, i) => (
        <div key={k} style={{ display: 'contents' }}>
          {i > 0 && gap('7px')}
          {row(k)}
          {k === 'rounds' && coached && <div style={{ flexShrink: 0, marginTop: 6 }}>{coached}</div>}
        </div>
      ))}
    </>
  );
}
