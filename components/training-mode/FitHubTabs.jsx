import { useState } from 'react';
import SafeImage from './SafeImage';
import FolderTabs from './shared/FolderTabs';
import { ChevronRight, Heart, Play } from 'lucide-react';
import { PROGRAMS, programDayIndex, loadCurrentProgram, startProgramDay, programMinutes, loadProgramEquipment } from './data/workoutPrograms';
import { PLAN_PROGRAMS } from './data/workoutLibrary';
import { goShineCss } from './shared/goShine';
import { loadLastSession, describeSession } from './data/lastSession';

// The simplified Fit hub's stack (switch simplify.fitHub; FitModeHub renders it
// in place of its own stack): a top card that leads with the kind of session
// the athlete did last (data/lastKind: it moves after TWO in a row), then the
// three ways to make a workout as binder tabs, QUICK | BUILD | PROGRAMS, and
// Cardio under them. Every entry opens the route the old rows opened.
const GOLD = '#F2BE45';
const VIOLET = '#C4A8FF';
const MUTED = '#A9A3C4';

const titleCase = (s) => String(s).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());

const css = `
.fh-out { transition: border-color .18s, color .18s, background .18s; }
.fh-out:hover, .fh-out:focus-visible { border-color: ${GOLD} !important; color: ${GOLD} !important; }
${goShineCss('.fm-go', 'fm-shine')}
`;

const goldBtn = {
  height: 44, padding: '0 16px', borderRadius: 11, border: 'none', cursor: 'pointer', flexShrink: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  background: 'linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%)', color: '#1A1204',
  font: "700 14px 'Chakra Petch',sans-serif", letterSpacing: '0.16em',
  boxShadow: '0 0 22px rgba(242,190,69,0.35), inset 0 1px 0 rgba(255,255,255,0.6)',
};
const outBtn = {
  width: '100%', height: 44, borderRadius: 11, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  background: 'transparent', border: '1px solid rgba(196,168,255,0.45)', color: VIOLET,
  font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.14em',
};
const lbl = { font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.16em', textTransform: 'uppercase', color: MUTED };

// The program the athlete is on (or the first one), its next day and the line under it.
function programPick() {
  const current = loadCurrentProgram();
  const p = current || PROGRAMS[0];
  const idx = programDayIndex(p);
  const equipment = loadProgramEquipment();
  const day = p.days.length > 1 ? `Next: ${titleCase(p.days[idx].label)} day · ` : '';
  return { p, current: !!current, equipment, line: `${day}Day ${idx + 1} of ${p.days.length} · ~${programMinutes(p, equipment)} min` };
}

export default function FitHubTabs({ top, quickHero, concept, ghostPill, fx, onQuickMission, onWorkoutBuilder, onPrograms, onStartProgramDay, onCardioMode }) {
  const [tab, setTab] = useState(top === 'build' || top === 'prog' ? top : 'quick');
  const [prog] = useState(programPick);
  // The last session's own words for the Build and Cardio cards, when it was one.
  const [last] = useState(() => {
    const s = loadLastSession();
    if (s?.kind === 'fit' && !s.cfg.programId && !s.cfg.conceptId) return { build: describeSession(s) };
    if (s?.kind === 'cardio') return { cardio: describeSession(s) };
    return {};
  });
  const startDay = () => onStartProgramDay?.(startProgramDay(prog.p, { equipment: prog.equipment }));

  const lastLine = (d, fallback) => (d ? [d.sub, d.time].filter(Boolean).join(' · ') || fallback : fallback);
  const CARDS = {
    build: { label: 'Build Workout · last used', title: 'Build Workout', line: lastLine(last.build, 'Customize everything'), go: 'START', art: '/static/fitmode/banner-gym-builder.webp', onClick: onWorkoutBuilder },
    prog: { label: prog.current ? 'Program · next day' : 'Start a program', title: titleCase(prog.p.title), line: prog.line, go: prog.current ? 'CONTINUE' : 'START', art: '/static/fitmode/banner-gym-programs.webp', onClick: startDay },
    cardio: { label: 'Cardio · last used', title: last.cardio?.title || 'Cardio', line: lastLine(last.cardio, 'Run · Jog · Machine · GPS'), go: 'START', art: '/static/fitmode/banner-gym-quick.webp', onClick: onCardioMode, guide: 'fit-cardio' },
  };

  const hero = () => {
    if (top === 'quick' || !CARDS[top]) return <div data-guide="fit-top" style={{ flexShrink: 0, display: 'flex', flexDirection: 'column' }}>{quickHero}</div>;
    const c = CARDS[top];
    return (
      <section className="fm-hero" data-guide="fit-top" style={{
        position: 'relative', flexShrink: 0, display: 'flex', flexDirection: 'column',
        minHeight: 'clamp(104px, 14dvh, 124px)', borderRadius: 16, overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.08)', background: '#0D0A18',
      }}>
        <SafeImage src={c.art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '70% 50%' }}/>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(7,6,12,0.96) 0%, rgba(7,6,12,0.8) 52%, rgba(7,6,12,0.18) 100%)' }}/>
        <div style={{ position: 'relative', flex: '1 0 auto', padding: '8px 14px 10px', display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ ...lbl, color: GOLD }}>{c.label}</span>
            {top === 'cardio' && ghostPill}
          </div>
          <h1 style={{ margin: 0, paddingBottom: 2, font: "700 19px 'Chakra Petch',sans-serif", lineHeight: 1.12, color: '#fff', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.title}</h1>
          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: MUTED, lineHeight: 1.2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.line}</div>
            <button type="button" className="fm-go" data-guide={c.guide} onClick={fx.wrap('fit', c.onClick, { glow: '[data-guide="fit-top"]' })} style={goldBtn}>
              <Play size={14} fill="currentColor" strokeWidth={0}/>{c.go}
            </button>
          </div>
        </div>
      </section>
    );
  };

  const panel = () => {
    if (tab === 'build') return (
      <>
        <div style={{ fontSize: 14, lineHeight: 1.3, color: '#DCD7EE' }}>Pick muscles, gear and time. It builds the workout for you.</div>
        <button type="button" className="fh-out" onClick={fx.wrap('fit', onWorkoutBuilder)} style={{ ...outBtn, marginTop: 'auto' }}>NEW WORKOUT<ChevronRight size={16}/></button>
      </>
    );
    if (tab === 'prog') return (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: "700 15px 'Chakra Petch',sans-serif", color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titleCase(prog.p.title)}</div>
            <div style={{ fontSize: 12, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{prog.line}</div>
          </div>
          <button type="button" className="fm-go" onClick={fx.wrap('fit', startDay)} aria-label="Start today's day" style={{ ...goldBtn, padding: '0 14px' }}>
            <Play size={14} fill="currentColor" strokeWidth={0}/>START
          </button>
        </div>
        <button type="button" className="fh-out" onClick={fx.wrap('fit', onPrograms)} style={{ ...outBtn, marginTop: 'auto' }}>SEE ALL PROGRAMS · {PROGRAMS.length + PLAN_PROGRAMS.length}<ChevronRight size={16}/></button>
      </>
    );
    return (
      <>
        <div style={{ fontSize: 14, lineHeight: 1.3, color: '#DCD7EE' }}>A fresh workout picked for you. Choose the time, level and gear.</div>
        <button type="button" className="fh-out" onClick={fx.wrap('fit', () => onQuickMission?.())} style={{ ...outBtn, marginTop: 'auto' }}>
          {top === 'quick' ? 'CHANGE TIME, LEVEL, GEAR' : 'OPEN QUICK MISSION'}<ChevronRight size={16}/>
        </button>
      </>
    );
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }}/>
      {hero()}
      {concept && (
        <>
          <div aria-hidden="true" style={{ flex: '0 4 clamp(8px, 1.4dvh, 12px)', minHeight: 6, pointerEvents: 'none' }}/>
          {concept}
        </>
      )}
      <div aria-hidden="true" style={{ flex: '0 4 clamp(8px, 1.4dvh, 14px)', minHeight: 6, pointerEvents: 'none' }}/>
      <div style={{ ...lbl, flexShrink: 0, marginBottom: 4 }}>Or start something else</div>
      <FolderTabs
        label="Ways to train" guide="fit-tabs" active={tab} onPick={setTab}
        items={[{ id: 'quick', label: 'QUICK' }, { id: 'build', label: 'BUILD' }, { id: 'prog', label: 'PROGRAMS' }]}
      />
      <div role="tabpanel" style={{
        flexShrink: 0, height: 112, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px',
        background: 'linear-gradient(180deg,#120B24,#0E0B18)', border: '1px solid rgba(183,148,255,0.35)', borderTop: 'none',
        borderRadius: '0 0 14px 14px',
      }}>{panel()}</div>
      {top !== 'cardio' && (
        <>
          <div aria-hidden="true" style={{ flex: '0 4 clamp(8px, 1.4dvh, 14px)', minHeight: 6, pointerEvents: 'none' }}/>
          <button type="button" className="fm-row" data-guide="fit-cardio" onClick={fx.wrap('fit', onCardioMode)} style={{
            flexShrink: 0, height: 56, boxSizing: 'border-box', borderRadius: 14, background: '#0E0B18',
            border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: 14,
            padding: '0 8px 0 16px', cursor: 'pointer', textAlign: 'left', width: '100%', WebkitTapHighlightColor: 'transparent',
          }}>
            <Heart size={20} color={VIOLET}/>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="fm-t">Cardio</span>
              <span className="fm-s">Run · Jog · Machine · GPS</span>
            </span>
            <span className="fm-cardio-go" style={{ padding: '0 4px 0 8px', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, color: VIOLET, font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.16em' }}>
              <Play size={13} fill="currentColor" strokeWidth={0}/>START
            </span>
          </button>
        </>
      )}
    </>
  );
}
