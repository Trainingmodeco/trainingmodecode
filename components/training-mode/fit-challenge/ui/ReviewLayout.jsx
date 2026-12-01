import { useRef } from 'react';
import { ChevronLeft, ArrowRightLeft, RefreshCw, Folder, SlidersHorizontal, Minus, Plus } from 'lucide-react';
import { HEAD, BODY, MUTED, GOLD, VIOLET_TEXT } from '../../shared/FitSetupKit';
import { QmGold, QmStyle, qmRaised } from '../../shared/QmButtons';
import ScrollCue from '../../shared/ScrollCue';
import QuickBolt from '../../shared/QuickBolt';

// THE REVIEW: what the Fit hub's START opens (the owner's layout C 'Rounds',
// 2026-12-01). The whole workout on one screen, to look over before a second
// START begins it. Top to bottom:
//
//   ‹  QUICK MISSION                  ALL OPTIONS ›   (the full page)
//   TODAY'S MISSION · built for you in seconds
//   MIN · MOVES · LEVEL · EQUIPMENT             (chips)
//   the round: − N + and every move, ⇄ on each (the list scrolls inside, with
//   ScrollCue's ▾ N MORE / ▴ UP, when it is longer than the room)
//   the hint · NEW WORKOUT | CHOOSE | ADJUST
//   START                                        (pinned above the BETA lane)
//
// No explainer (the owner, 2026-12-01): the title, the one line under it,
// the chips and the visible moves say what this is.
// Plain props only: FitCardSetup owns every choice and hands the rows in.
// Every tap target is 44px or more.

// The lane above the tab bar (the BETA pill, the resume pill): START stops
// above it, as the Fit hub's stack does.
const BOTTOM_LANE = 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';

const CSS = `
@keyframes rv-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.rv-row { animation: rv-in .35s both; }
.rv-act { transition: filter .18s ease; } .rv-act:hover, .rv-act:focus-visible { filter: brightness(1.15); }
@media (prefers-reduced-motion: reduce) { .rv-row { animation: none !important; } }
/* A shorter phone (360x740 and the like): the hero, chips and START pack tighter. */
@media (max-height: 760px) {
  .rv-hero { padding: 7px 12px 8px 70px !important; margin-top: 0 !important; }
  .rv-hero h2 { font-size: 18px !important; }
  .rv-hero .rv-full { display: none; }
  .rv-hero p { font-size: 11.5px !important; letter-spacing: -0.01em; margin-top: 3px !important; }
  .rv-start button { height: 46px !important; }
  .rv-list { margin-top: 6px !important; }
  .rv-chips > div { padding: 4px 2px !important; }
  .rv-hint { font-size: 11px !important; padding-top: 4px !important; padding-bottom: 4px !important; }
  .rv-top { padding-top: 2px !important; padding-bottom: 0 !important; }
}
@media (max-width: 370px) { .rv-acts button { letter-spacing: 0.06em !important; font-size: 11.5px !important; gap: 5px !important; } }
`;

function Chip({ value, label }) {
  return (
    <div style={{ flex: 1, minWidth: 0, textAlign: 'center', padding: '7px 2px', borderRadius: 10, background: '#150F26', border: '1px solid #33285A', font: `700 12px ${HEAD}`, letterSpacing: '0.04em', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
      {value}
      <small style={{ display: 'block', font: `600 8.5px ${HEAD}`, letterSpacing: '0.16em', color: '#9A8FC0', marginTop: 1 }}>{label}</small>
    </div>
  );
}

function StepButton({ label, onClick, disabled, children }) {
  return (
    <button type="button" aria-label={label} onClick={disabled ? undefined : onClick} aria-disabled={disabled ? 'true' : undefined} style={{
      width: 44, height: 44, flexShrink: 0, padding: 0, border: 'none', background: 'transparent', cursor: disabled ? 'default' : 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1,
    }}>
      <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: 8, background: '#2A1D55', border: '1px solid #4B3A8A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</span>
    </button>
  );
}

function Move({ row, index, onSwap, onUndo }) {
  const undo = !!(row.undoable && onUndo);
  return (
    <li data-cue-item="" className="rv-row" style={{ listStyle: 'none', animationDelay: `${index * 30}ms`, borderTop: '1px solid #241A45' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 38, padding: '0 2px 0 12px' }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
            {row.prefix && <span style={{ flexShrink: 0, font: `600 10px ${HEAD}`, letterSpacing: '0.1em', color: MUTED }}>{row.prefix}</span>}
            <span style={{ minWidth: 0, font: `600 14.5px ${HEAD}`, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.name}</span>
          </span>
          {undo && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: -2 }}>
              <span style={{ font: `700 8px ${HEAD}`, letterSpacing: '0.12em', padding: '2px 4px', borderRadius: 4, background: 'rgba(157,108,255,0.22)', color: VIOLET_TEXT }}>SWAPPED</span>
              <button type="button" onClick={() => onUndo(row)} aria-label={`Undo swap ${row.name}`} style={{
                height: 28, padding: '0 6px', margin: '-4px 0', background: 'transparent', border: 'none', cursor: 'pointer',
                font: `700 10px ${HEAD}`, letterSpacing: '0.14em', color: GOLD,
              }}>UNDO</button>
            </span>
          )}
        </span>
        {row.dose && <span style={{ flexShrink: 0, font: `700 14px ${HEAD}`, color: GOLD, whiteSpace: 'nowrap' }}>{row.dose}</span>}
        {onSwap ? (
          <button type="button" onClick={row.canSwap ? () => onSwap(row) : undefined} disabled={!row.canSwap} aria-label={`Swap ${row.name}`} style={{
            width: 44, height: 44, margin: '-3px 0', flexShrink: 0, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'transparent', border: 'none', cursor: row.canSwap ? 'pointer' : 'default',
          }}>{row.canSwap && <ArrowRightLeft size={18} color={VIOLET_TEXT}/>}</button>
        ) : <span style={{ width: 10 }}/>}
      </div>
      {row.note && <div style={{ padding: '0 12px 6px', marginTop: -4, font: `500 11px ${BODY}`, color: MUTED, lineHeight: 1.35 }}>{row.note}</div>}
    </li>
  );
}

export default function ReviewLayout({
  title, eyebrowAction, notice, chips, round, rows, onSwap, onUndo, balance, details, extras,
  onShuffle, onChoose, onAdjust, onStart, onBack, onAllOptions,
}) {
  const listRef = useRef(null);
  const act = { ...qmRaised('slate', { lift: 3, radius: 12 }), flex: '1 1 0', minWidth: 0, height: 44, padding: '0 6px', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, whiteSpace: 'nowrap', font: `700 12.5px ${HEAD}`, letterSpacing: '0.1em', color: '#E6DCFF' };
  return (
    <div data-fc="review" style={{
      position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box', overflow: 'hidden',
      paddingBottom: BOTTOM_LANE,
    }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }}/>
      <QmStyle/>
      <div className="rv-top" style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6, padding: '10px 12px 4px' }}>
        <button type="button" onClick={onBack} aria-label="Back" style={{ width: 44, height: 44, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: '#C4A4D8' }}><ChevronLeft size={22}/></button>
        <span style={{ flex: 1, minWidth: 0, font: `700 15px ${HEAD}`, letterSpacing: '0.22em', color: '#fff', whiteSpace: 'nowrap' }}>QUICK MISSION</span>
        {/* The full page: GEAR, TIME, the PULL-UP BAR, BONUS TRAINING, YOUR WORKOUTS. */}
        {onAllOptions && (
          <button type="button" data-fc="all-options" onClick={onAllOptions} style={{
            height: 44, flexShrink: 0, padding: '0 8px', background: 'transparent', border: 'none', cursor: 'pointer',
            font: `600 10.5px ${HEAD}`, letterSpacing: '0.14em', color: MUTED, whiteSpace: 'nowrap',
          }}>ALL OPTIONS ›</button>
        )}
      </div>

      <section className="rv-hero" aria-label="Today's mission" style={{ flexShrink: 0, margin: '4px 16px 0', padding: '10px 14px 10px 74px', borderRadius: 16, background: 'linear-gradient(135deg,#2A1858,#120A26 70%)', border: '1px solid #4B3A8A', position: 'relative', overflow: 'hidden' }}>
        <QuickBolt size={50} style={{ left: 14, top: '50%', marginTop: -25 }}/>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 16 }}>
          <span style={{ minWidth: 0, font: `600 10.5px ${HEAD}`, letterSpacing: '0.18em', textTransform: 'uppercase', color: GOLD, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
          {eyebrowAction && (
            <button type="button" onClick={eyebrowAction.onClick} aria-label={eyebrowAction.aria || eyebrowAction.label} style={{
              flexShrink: 0, display: 'flex', alignItems: 'center', gap: 2, height: 44, padding: '0 8px', margin: '-14px -8px -14px 0',
              background: 'transparent', border: 'none', cursor: 'pointer', font: `700 10px ${HEAD}`, letterSpacing: '0.12em', color: VIOLET_TEXT,
            }}><ChevronLeft size={14}/>{eyebrowAction.label}</button>
          )}
        </div>
        <h2 style={{ margin: '2px 0 0', font: "900 20px/1.05 'Orbitron',sans-serif", letterSpacing: '0.03em', color: '#fff' }}>TODAY’S <span style={{ color: GOLD }}>MISSION</span></h2>
        {notice
          ? <p role="status" style={{ margin: '5px 0 0', font: `600 13px/1.35 ${BODY}`, color: GOLD }}>{notice}</p>
          : <p style={{ margin: '5px 0 0', font: `500 13px/1.35 ${BODY}`, color: '#D6CDF2' }}><span className="rv-full">Built for you in seconds. </span>Look it over, change it, then start.</p>}
      </section>

      <div className="rv-chips" style={{ flexShrink: 0, display: 'flex', gap: 6, padding: '8px 16px 0' }}>
        {chips.map((c) => <Chip key={c.label} value={c.value} label={c.label}/>)}
      </div>

      {/* The list: the one part that scrolls, with its arrows inside its box. */}
      <div className="rv-list" style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', marginTop: 8 }}>
        <div ref={listRef} className="no-scrollbar" data-fc="review-list" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '0 16px 4px' }}>
          <div data-guide="fc-rounds" style={{ borderRadius: 14, background: '#140E26', border: '1px solid #2D2350', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 44, padding: '0 4px 0 12px', background: '#1F1542' }}>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span style={{ font: `700 12px ${HEAD}`, letterSpacing: '0.16em', color: VIOLET_TEXT }}>{round.label}</span>
                {round.sum && <span style={{ font: `500 11.5px ${BODY}`, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{round.sum}</span>}
              </span>
              {round.stepper ? (
                <span role="group" aria-label="Rounds" style={{ display: 'flex', alignItems: 'center' }}>
                  <StepButton label="One round less" onClick={() => round.stepper.onStep(-1)} disabled={round.stepper.rounds <= round.stepper.min}><Minus size={16}/></StepButton>
                  <span aria-live="polite" style={{ minWidth: 40, textAlign: 'center', font: `700 15px ${HEAD}`, color: GOLD, whiteSpace: 'nowrap' }}>× {round.stepper.rounds}</span>
                  <StepButton label="One round more" onClick={() => round.stepper.onStep(1)} disabled={round.stepper.rounds >= round.stepper.max}><Plus size={16}/></StepButton>
                </span>
              ) : round.right ? <span style={{ font: `700 12px ${HEAD}`, color: GOLD, paddingRight: 8 }}>{round.right}</span> : null}
            </div>
            <ol id="fc-moves" aria-label="Moves" style={{ margin: 0, padding: 0 }}>
              {rows.map((row, i) => <Move key={row.swapKey} row={row} index={i} onSwap={onSwap} onUndo={onUndo}/>)}
            </ol>
          </div>
          {balance && (
            <div style={{ padding: '6px 2px 0', font: `500 11.5px ${BODY}`, color: MUTED, lineHeight: 1.4 }}>
              <span style={{ font: `600 10px ${HEAD}`, letterSpacing: '0.14em', color: VIOLET_TEXT }}>BALANCED </span>{balance}
            </div>
          )}
          {details && <div style={{ padding: '6px 2px 0' }}>{details}</div>}
          {extras}
        </div>
        <ScrollCue scrollRef={listRef} watch={`${rows.map((r) => r.name).join('|')}${extras ? 1 : 0}`}/>
      </div>

      <div className="rv-hint" style={{ flexShrink: 0, padding: '6px 16px 6px', font: `500 11.5px/1.3 ${BODY}`, color: MUTED }}>
        Not your day? <b style={{ color: VIOLET_TEXT, fontWeight: 600 }}>NEW WORKOUT</b> deals a different set{onSwap ? <>, or tap <b style={{ color: VIOLET_TEXT, fontWeight: 600 }}>⇄</b> to swap one move</> : null}.
      </div>
      <div className="rv-acts" data-guide="fc-deal" style={{ flexShrink: 0, display: 'flex', gap: 8, padding: '0 16px 4px' }}>
        <button type="button" className="qm-raised rv-act" onClick={onShuffle} style={{ ...act, flex: '1.35 1 0' }}><RefreshCw size={15} color={VIOLET_TEXT} style={{ flexShrink: 0 }}/>NEW WORKOUT</button>
        <button type="button" className="qm-raised rv-act" onClick={onChoose} aria-haspopup="dialog" style={act}><Folder size={15} color={VIOLET_TEXT} style={{ flexShrink: 0 }}/>CHOOSE</button>
        {onAdjust && <button type="button" className="qm-raised rv-act" data-guide="qm-adjust" onClick={onAdjust} aria-haspopup="dialog" style={act}><SlidersHorizontal size={15} color={VIOLET_TEXT} style={{ flexShrink: 0 }}/>ADJUST</button>}
      </div>
      <div data-guide="fc-start" className="rv-start" style={{ flexShrink: 0, padding: '4px 16px 0' }}>
        <QmGold label="START" icon="play" onClick={onStart} height={52} style={{ fontSize: 17, letterSpacing: '0.22em' }}/>
      </div>
    </div>
  );
}
