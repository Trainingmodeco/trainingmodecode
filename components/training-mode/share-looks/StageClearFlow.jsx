import { useEffect, useRef, useState } from 'react';
import { Share2, Download, Link2, SlidersHorizontal, X, ChevronRight } from 'lucide-react';
import { WorkoutPoster, FitPoster, POSTER, pad6, ArtCrop, CROP } from './SharePoster';
import { FIGHT, FIT, GOLD } from './shareSamples';

// SHARE LOOKS: the STAGE CLEAR sequence after a finished session (docs/retention/SHARE-CARD-CONCEPT.md).
//
//   1 · banner     0.0 s   STAGE CLEAR slams in, the feature and what was trained under it
//   2 · stats      0.6 s   the scoreboard lines land one by one (0.22 s apart), every one a recorded number
//   3 · score      2.4 s   the tally lines, then the STAGE SCORE drum-rolls up to this session's XP and
//                          the lifetime total ticks over to the new level
//   4 · card       4.3 s   the share card slides up with SHARE, SAVE, COPY LINK, ROWS and CONTINUE
//
// Under 5 s of motion. A tap anywhere jumps to the card. With reduced motion the card shows at once
// (every number already final, one short fade). Sound: the arcade's own blips only (no spoken line).
// One screen: a full-screen layer like the arcade's stage-clear overlay, nothing scrolls.
//
// frame: 1..4 draws that frame as it stands at its end (the gallery's storyboard); 'live' plays it.
const T = { rows: 600, rowStep: 220, tally: 2400, tallyStep: 250, drum: 2900, drumEnd: 3700, totalEnd: 4100, card: 4300, end: 4700 };
const AT = { 1: 560, 2: 2380, 3: 4200, 4: 5000 };

const ORB = "'Orbitron',sans-serif";
const RAJ = "'Rajdhani',sans-serif";
const PIX = "'Press Start 2P',monospace";
const ease = (p) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
const num = (n) => Math.round(n).toLocaleString('en-US');

const CSS = `
@keyframes scf-slam { 0% { transform: scale(2.2); opacity: 0 } 50% { transform: scale(0.94); opacity: 1 } 75% { transform: scale(1.04) } 100% { transform: scale(1) } }
@keyframes scf-row { from { transform: translateX(-14px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes scf-up { from { transform: translateY(40px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes scf-pop { 0% { transform: scale(1) } 40% { transform: scale(1.12) } 100% { transform: scale(1) } }
@keyframes scf-blink { 0%, 60% { opacity: 1 } 61%, 100% { opacity: 0.25 } }
@keyframes scf-sheet { from { transform: translateY(30px); opacity: 0 } to { transform: none; opacity: 1 } }
.scf-btn { display: flex; align-items: center; justify-content: center; gap: 7px; border-radius: 11px; cursor: pointer; box-sizing: border-box; }
@media (prefers-reduced-motion: reduce) { .scf-anim { animation: none !important; } }
`;

function useReducedMotion() {
  const [r] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return r;
}

function Banner({ card, accent, small }) {
  return (
    <div style={{ textAlign: 'center', flexShrink: 0 }}>
      {!small && (
        <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: 120, margin: '0 -16px -6px' }}>
          <ArtCrop box={CROP.him} height={120} fade="left"/>
          <ArtCrop box={CROP.her} height={120} fade="right"/>
        </div>
      )}
      <div className="scf-anim" style={{ font: `400 ${small ? 18 : 26}px ${PIX}`, color: GOLD, letterSpacing: '0.04em', textShadow: '0 3px 0 #a8780a, 0 0 22px rgba(253,224,71,0.55)', animation: 'scf-slam .55s cubic-bezier(.22,1,.36,1) both', lineHeight: 1.3 }}>STAGE CLEAR</div>
      <div style={{ font: `800 ${small ? 10 : 11.5}px ${ORB}`, color: '#fff', letterSpacing: '0.08em', marginTop: small ? 4 : 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        <span style={{ color: accent === FIGHT ? '#8FB4FF' : '#C4A8FF' }}>{card.feature}</span> · {card.title}
      </div>
    </div>
  );
}

function StatsPanel({ card, accent, shown, live }) {
  return (
    <div style={{ borderRadius: 12, border: `1.5px solid ${accent}`, background: 'rgba(8,2,18,0.9)', boxShadow: `0 0 22px ${accent}44`, padding: '8px 12px', flexShrink: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 6, marginBottom: 2, borderBottom: `1px solid ${accent}66` }}>
        <span style={{ font: `400 9px ${PIX}`, color: accent === FIGHT ? '#8FB4FF' : '#C4A8FF' }}>SCOREBOARD</span>
        <span style={{ font: `400 9px ${PIX}`, color: GOLD }}>1P</span>
      </div>
      {card.rows.map((r, i) => (
        <div key={r.k} className={live ? 'scf-anim' : undefined} style={{
          display: 'flex', alignItems: 'center', gap: 8, height: 27, borderBottom: i < card.rows.length - 1 ? '1px dashed rgba(196,164,216,0.16)' : 'none',
          visibility: i < shown ? 'visible' : 'hidden', animation: live && i < shown ? 'scf-row .22s ease-out both' : 'none',
        }}>
          <span style={{ font: `700 10px ${ORB}`, color: '#c4a4d8', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{r.label}</span>
          <span style={{ flex: 1 }}/>
          <span style={{ font: `900 ${r.list || (r.value || '').length > 16 ? 10 : 13}px ${ORB}`, color: GOLD, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
            {r.list ? `${r.list.length} MOVES` : r.value}
          </span>
        </div>
      ))}
    </div>
  );
}

function ScorePanel({ card, t, live }) {
  const tallyShown = t < T.tally ? 0 : Math.min(card.tally.length, Math.floor((t - T.tally) / T.tallyStep) + 1);
  const score = t < T.drum ? 0 : card.score * ease((t - T.drum) / (T.drumEnd - T.drum));
  const total = t < T.drumEnd ? card.total.before : card.total.before + (card.total.after - card.total.before) * ease((t - T.drumEnd) / (T.totalEnd - T.drumEnd));
  const landed = t >= T.drumEnd;
  return (
    <div style={{ borderRadius: 12, border: '1.5px solid rgba(253,224,71,0.7)', background: 'linear-gradient(90deg, rgba(253,224,71,0.12), rgba(8,2,18,0.92) 70%)', padding: '8px 12px', flexShrink: 0, visibility: t >= T.tally ? 'visible' : 'hidden' }}>
      {card.tally.map((x, i) => (
        <div key={x.label} className={live ? 'scf-anim' : undefined} style={{ display: 'flex', justifyContent: 'space-between', height: 18, alignItems: 'center', visibility: i < tallyShown ? 'visible' : 'hidden', animation: live && i < tallyShown ? 'scf-row .2s ease-out both' : 'none' }}>
          <span style={{ font: `700 9.5px ${ORB}`, color: '#c4a4d8', letterSpacing: '0.08em' }}>{x.label}</span>
          <span style={{ font: `400 9px ${PIX}`, color: '#fff' }}>+{x.value}</span>
        </div>
      ))}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 6, gap: 8 }}>
        <div>
          <div style={{ font: `700 8.5px ${ORB}`, color: '#facc15', letterSpacing: '0.16em', marginBottom: 6 }}>STAGE SCORE</div>
          <div className={live && landed ? 'scf-anim' : undefined} style={{ font: `400 26px ${PIX}`, color: GOLD, textShadow: '0 3px 0 #a8780a, 0 0 18px rgba(253,224,71,0.45)', animation: live && landed ? 'scf-pop .3s ease-out both' : 'none', transformOrigin: 'left center' }}>{pad6(score)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ font: `700 8.5px ${ORB}`, color: '#c4a4d8', letterSpacing: '0.12em', marginBottom: 4 }}>TOTAL XP</div>
          <div style={{ font: `900 15px ${ORB}`, color: '#fff' }}>{num(total)}</div>
          <div style={{ font: `800 9.5px ${ORB}`, color: GOLD, marginTop: 3, letterSpacing: '0.06em' }}>LV {card.total.level}</div>
          <div style={{ font: `700 8.5px ${ORB}`, color: '#c4a4d8', marginTop: 2, letterSpacing: '0.06em' }}>{card.streak}</div>
        </div>
      </div>
    </div>
  );
}

// The row picker (ROWS): every line of the card with a switch; the level and the world place too.
// Nothing about the body is on a card unless the athlete keeps it there.
function RowsSheet({ card, hidden, show, onToggle, onShow, onClose }) {
  const Item = ({ on, label, value, onClick }) => (
    <button onClick={onClick} role="switch" aria-checked={on} style={{
      display: 'flex', alignItems: 'center', gap: 10, height: 36, padding: '0 10px', width: '100%', borderRadius: 9, cursor: 'pointer',
      background: on ? 'rgba(253,224,71,0.06)' : 'transparent', border: `1px solid ${on ? 'rgba(253,224,71,0.3)' : 'rgba(168,85,247,0.2)'}`, boxSizing: 'border-box',
    }}>
      <span style={{ font: `700 10px ${ORB}`, color: on ? '#fff' : '#7d7499', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ flex: 1, minWidth: 0, font: `600 12px ${RAJ}`, color: on ? '#c4a4d8' : '#5e5677', textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</span>
      <span aria-hidden style={{ width: 30, height: 17, borderRadius: 9, flexShrink: 0, background: on ? GOLD : 'rgba(255,255,255,0.12)', position: 'relative' }}>
        <span style={{ position: 'absolute', top: 2, left: on ? 15 : 2, width: 13, height: 13, borderRadius: 7, background: on ? '#0a0014' : '#9a90b8' }}/>
      </span>
    </button>
  );
  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 20, background: 'rgba(4,0,10,0.72)', display: 'flex', alignItems: 'flex-end' }}>
      <div onClick={(e) => e.stopPropagation()} className="scf-anim" style={{
        width: '100%', boxSizing: 'border-box', padding: '12px 14px calc(14px + env(safe-area-inset-bottom, 0px))', borderRadius: '16px 16px 0 0',
        background: 'linear-gradient(180deg,#140a24,#0a0106)', borderTop: '1px solid rgba(253,224,71,0.4)', animation: 'scf-sheet .22s ease-out both',
        display: 'flex', flexDirection: 'column', gap: 6,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ font: `900 12px ${ORB}`, color: GOLD, letterSpacing: '0.1em' }}>WHAT THE CARD SHOWS</span>
          <button onClick={onClose} aria-label="Close" style={{ background: 'transparent', border: 'none', color: '#c4a4d8', cursor: 'pointer', padding: 6 }}><X size={18}/></button>
        </div>
        {card.rows.map((r) => (
          <Item key={r.k} on={!hidden.includes(r.k)} label={r.label} value={r.list ? `${r.list.length} moves` : r.value} onClick={() => onToggle(r.k)}/>
        ))}
        <Item on={show.level} label="LEVEL" value={`LV ${card.total.level} · ${card.streak.toLowerCase()}`} onClick={() => onShow('level')}/>
        {card.board && <Item on={show.board} label="WORLD PLACE" value={`${card.board.place} of ${card.board.of}`} onClick={() => onShow('board')}/>}
        <div style={{ font: `600 11px ${RAJ}`, color: '#8f86ab', textAlign: 'center', lineHeight: 1.3 }}>Your name, photo and body numbers are never on a card. Your picks are kept for next time.</div>
        <button onClick={onClose} className="scf-btn" style={{ height: 42, border: 'none', background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: `900 12px ${ORB}`, letterSpacing: '0.08em' }}>DONE</button>
      </div>
    </div>
  );
}

function CardFrame({ card, live, initial }) {
  const [format, setFormat] = useState(initial?.format || 'story');
  const [hidden, setHidden] = useState(initial?.hidden || []);
  const [show, setShow] = useState(initial?.show || { level: true, board: true });
  const [rows, setRows] = useState(!!initial?.rows);
  return (
    <>
      <div style={{ textAlign: 'center', font: `400 9px ${PIX}`, color: GOLD, flexShrink: 0, letterSpacing: '0.06em' }}>YOUR CARD IS READY</div>
      <div className={live ? 'scf-anim' : undefined} style={{ flex: 1, minHeight: 0, display: 'flex', animation: live ? 'scf-up .4s cubic-bezier(.22,1,.36,1) both' : 'none' }}>
        <FitPoster format={format}>
          <WorkoutPoster card={card} format={format} hidden={hidden} show={show}/>
        </FitPoster>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7, flexShrink: 0 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {Object.entries(POSTER).map(([id, f]) => (
            <button key={id} onClick={() => setFormat(id)} className="scf-btn" aria-pressed={format === id} style={{
              flex: 1, height: 34, background: format === id ? GOLD : 'rgba(16,4,30,0.85)', border: format === id ? 'none' : '1px solid rgba(168,85,247,0.35)',
              color: format === id ? '#0a0014' : '#d9d1ef', font: `800 10px ${ORB}`, letterSpacing: '0.08em',
            }}>{f.label} <span style={{ font: `600 11px ${RAJ}`, opacity: 0.8 }}>{f.sub}</span></button>
          ))}
          <button onClick={() => setRows(true)} className="scf-btn" style={{ flex: 1, height: 34, background: 'rgba(16,4,30,0.85)', border: '1px solid rgba(168,85,247,0.35)', color: '#d9d1ef', font: `800 10px ${ORB}`, letterSpacing: '0.08em' }}>
            <SlidersHorizontal size={13}/> ROWS
          </button>
        </div>
        <button className="scf-btn" style={{ height: 46, border: 'none', background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: `900 13px ${ORB}`, letterSpacing: '0.1em', boxShadow: '0 0 18px rgba(253,224,71,0.35)' }}>
          <Share2 size={16}/> SHARE
        </button>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="scf-btn" style={{ flex: 1, height: 38, background: 'rgba(176,106,255,0.1)', border: '1px solid rgba(176,106,255,0.45)', color: '#c9a6ff', font: `800 10px ${ORB}`, letterSpacing: '0.06em' }}><Download size={13}/> SAVE IMAGE</button>
          <button className="scf-btn" style={{ flex: 1, height: 38, background: 'transparent', border: '1px solid rgba(253,224,71,0.35)', color: GOLD, font: `800 10px ${ORB}`, letterSpacing: '0.06em' }}><Link2 size={13}/> COPY LINK</button>
          <button className="scf-btn" style={{ flex: 1, height: 38, background: 'transparent', border: '1px solid rgba(255,255,255,0.14)', color: '#c4a4d8', font: `800 10px ${ORB}`, letterSpacing: '0.06em' }}>CONTINUE <ChevronRight size={13}/></button>
        </div>
      </div>
      {rows && (
        <RowsSheet card={card} hidden={hidden} show={show}
          onToggle={(k) => setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k]))}
          onShow={(k) => setShow((s) => ({ ...s, [k]: !s[k] }))}
          onClose={() => setRows(false)}/>
      )}
    </>
  );
}

export default function StageClearFlow({ card, frame = 'live', initial }) {
  const reduced = useReducedMotion();
  const live = frame === 'live' && !reduced;
  const [t, setT] = useState(() => (frame === 'live' ? (reduced ? T.end : 0) : AT[frame] ?? T.end));
  const start = useRef(0);
  useEffect(() => {
    if (!live) return undefined;
    let raf = 0;
    start.current = performance.now();
    const tick = (now) => {
      const e = now - start.current;
      setT(e);
      if (e < T.end) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  const skip = () => { if (t < T.card) { start.current = performance.now() - T.end; setT(T.end); } };
  const accent = card.side === 'fight' ? FIGHT : FIT;
  const rowsShown = t < T.rows ? 0 : Math.min(card.rows.length, Math.floor((t - T.rows) / T.rowStep) + 1);
  const onCard = t >= T.card;
  return (
    <div data-scf-frame={onCard ? 4 : t >= T.tally ? 3 : t >= T.rows ? 2 : 1} onClick={onCard ? undefined : skip} style={{
      position: 'relative', width: '100%', maxWidth: 440, height: '100dvh', margin: '0 auto', overflow: 'hidden', boxSizing: 'border-box',
      padding: 'calc(14px + env(safe-area-inset-top, 0px)) 16px calc(14px + env(safe-area-inset-bottom, 0px))',
      display: 'flex', flexDirection: 'column', gap: onCard ? 10 : 12, justifyContent: onCard ? 'flex-start' : 'center',
      background: `radial-gradient(ellipse at 50% 0%, ${accent}33 0%, transparent 55%), radial-gradient(ellipse at center, rgba(34,197,94,0.06) 0%, #030008 72%)`,
      cursor: onCard ? 'default' : 'pointer',
    }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }}/>
      <div aria-hidden style={{ position: 'absolute', inset: 8, borderRadius: 16, border: `1px solid ${accent}55`, pointerEvents: 'none' }}/>
      {onCard ? <CardFrame card={card} live={live} initial={initial}/> : (
        <>
          <Banner card={card} accent={accent}/>
          <StatsPanel card={card} accent={accent} shown={rowsShown} live={live}/>
          <ScorePanel card={card} t={t} live={live}/>
          <div className={live ? 'scf-anim' : undefined} style={{ textAlign: 'center', font: `400 8px ${PIX}`, color: '#8f86ab', animation: live ? 'scf-blink 1s steps(1) infinite' : 'none' }}>TAP TO SKIP</div>
        </>
      )}
    </div>
  );
}
