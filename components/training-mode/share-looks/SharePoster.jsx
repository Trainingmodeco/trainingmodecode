import { useEffect, useRef, useState } from 'react';
import QRCode from '../shared/QRCode';
import { levelTier } from '../retention/ui/ScoreBoard';
import { FIGHT, FIT, GOLD } from './shareSamples';

// SHARE LOOKS: the share card as a scoreboard poster (docs/retention/SHARE-CARD-CONCEPT.md).
// Drawn as DOM at the export size (1080 wide: story 1080 x 1920, post 1080 x 1350) and scaled to
// fit wherever it shows, so the preview in the app and the exported PNG are one layout. The live
// build draws this same layout on the canvas (data/shareCard.js); these looks fix its measures.
//
// The characters and the wordmark are crops of today's poster art (public/social/
// training_mode_share_story_1.webp) standing in until the new backgrounds are made from the art
// prompts in the concept doc: same two characters, smaller, the middle left empty for the board.

export const pad6 = (n) => String(Math.max(0, Math.round(n))).padStart(6, '0');

export const POSTER = {
  story: { w: 1080, h: 1920, label: 'STORY', sub: '9:16' },
  post: { w: 1080, h: 1350, label: 'POST', sub: '4:5' },
};

const ART = '/social/training_mode_share_story_1.webp';
const ART_W = 675, ART_H = 1200;
// Normalised boxes in the story art: the thumbs-up character, the fist character, the wordmark.
export const CROP = {
  him: [0, 0.205, 0.335, 0.525],
  her: [0.665, 0.205, 1, 0.525],
  mark: [0.1, 0.015, 0.9, 0.19],
};

export function ArtCrop({ box, height, fade, style }) {
  const [x0, y0, x1, y1] = box;
  const bw = x1 - x0, bh = y1 - y0;
  const width = Math.round(height * (bw * ART_W) / (bh * ART_H));
  // Soft edges all round, so a crop never reads as a pasted rectangle: the side that faces the
  // middle fades longest, the top and the bottom fade a little.
  const side = fade === 'left' ? 'linear-gradient(90deg, #000 62%, transparent)'
    : fade === 'right' ? 'linear-gradient(270deg, #000 62%, transparent)'
      : 'linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)';
  const mask = `${side}, linear-gradient(transparent, #000 12%, #000 76%, transparent)`;
  return (
    <div aria-hidden style={{
      width, height, flexShrink: 0,
      backgroundImage: `url(${ART})`,
      backgroundSize: `${100 / bw}% ${100 / bh}%`,
      backgroundPosition: `${(x0 / (1 - bw)) * 100}% ${(y0 / (1 - bh)) * 100}%`,
      WebkitMaskImage: mask, maskImage: mask,
      WebkitMaskComposite: 'source-in', maskComposite: 'intersect',
      ...style,
    }}/>
  );
}

const ORB = "'Orbitron',sans-serif";
const RAJ = "'Rajdhani',sans-serif";
const PIX = "'Press Start 2P',monospace";

// Measures per format, in export pixels. Story keeps every number between 230 and 1700 (Instagram's
// own bars cover about the top 200 and the bottom 220); post has no bars and runs tighter.
const M = {
  story: { pad: 56, charH: 400, charTop: 120, markW: 540, markTop: 150, headTop: 548, head: 78, featTop: 650, panelTop: 790, panelBottom: 1388, row: 40, val: 42, rowH: 74, scoreTop: 1408, scoreH: 160, score: 68, footTop: 1600, qr: 150 },
  post: { pad: 44, charH: 300, charTop: 24, markW: 420, markTop: 40, headTop: 300, head: 60, featTop: 380, panelTop: 492, panelBottom: 1000, row: 32, val: 36, rowH: 60, scoreTop: 1016, scoreH: 132, score: 54, footTop: 1170, qr: 140 },
};


function Row({ r, m, accent, last }) {
  if (r.list) {
    return (
      <div style={{ padding: '10px 0 6px', borderBottom: last ? 'none' : '2px dashed rgba(196,164,216,0.18)' }}>
        <div style={{ font: `700 ${m.row - 6}px ${ORB}`, color: '#c4a4d8', letterSpacing: '0.08em', marginBottom: 8 }}>{r.label}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 28, rowGap: 4 }}>
          {r.list.map((n, i) => (
            <div key={n} style={{ font: `600 ${m.row - 4}px ${RAJ}`, color: '#f5e9ff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ font: `700 ${m.row - 14}px ${PIX}`, color: accent, marginRight: 12 }}>{String(i + 1).padStart(2, '0')}</span>{n}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: m.rowH, borderBottom: last ? 'none' : '2px dashed rgba(196,164,216,0.18)' }}>
      <span style={{ font: `700 ${m.row}px ${ORB}`, color: '#c4a4d8', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{r.label}</span>
      <span style={{ flex: 1 }}/>
      <span style={{ font: `900 ${r.value.length > 14 ? m.val - 12 : m.val}px ${ORB}`, color: GOLD, whiteSpace: 'nowrap', textShadow: '0 0 18px rgba(253,224,71,0.35)' }}>{r.value}</span>
    </div>
  );
}

// The footer: a QR that scans (drawn live, like SharePromptModal's), the app's name and where to
// get it, and the card's unique line. It promotes the app and claims nothing about the body.
function Footer({ m, code, format }) {
  const story = format === 'story';
  return (
    <div style={{ position: 'absolute', left: m.pad, right: m.pad, top: m.footTop, display: 'flex', alignItems: 'center', gap: 30 }}>
      <div style={{ padding: 8, background: '#fff', borderRadius: 14, flexShrink: 0, boxShadow: '0 0 30px rgba(168,85,247,0.45)' }}>
        <QRCode value={`https://trainingmode.co/?src=card&c=${code}`} size={m.qr - 16} quiet={1} label="Scan to try Training Mode"/>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: story ? 8 : 6 }}>
        <div style={{ font: `900 ${story ? 40 : 34}px ${ORB}`, color: '#fff', letterSpacing: '0.12em' }}>TRAINING MODE</div>
        <div style={{ font: `600 ${story ? 32 : 28}px ${RAJ}`, color: '#c4a4d8', lineHeight: 1.15 }}>Fight and fitness training built like a game.</div>
        <div style={{ font: `700 ${story ? 26 : 22}px ${ORB}`, color: '#b06aff', letterSpacing: '0.08em' }}>TRAININGMODE.CO · #{code}</div>
      </div>
    </div>
  );
}

function Header({ m, format, accent }) {
  return (
    <>
      <ArtCrop box={CROP.him} height={m.charH} fade="left" style={{ position: 'absolute', left: 0, top: m.charTop }}/>
      <ArtCrop box={CROP.her} height={m.charH} fade="right" style={{ position: 'absolute', right: 0, top: m.charTop }}/>
      <div style={{ position: 'absolute', left: '50%', top: m.markTop, transform: 'translateX(-50%)' }}>
        <ArtCrop box={CROP.mark} height={Math.round(m.markW * (0.175 * ART_H) / (0.8 * ART_W))} fade="none"/>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: m.headTop, textAlign: 'center' }}>
        <div style={{ font: `400 ${m.head}px ${PIX}`, color: GOLD, letterSpacing: '0.04em', textShadow: `0 6px 0 #a8780a, 0 0 40px rgba(253,224,71,0.55), 0 0 4px ${accent}` }}>STAGE CLEAR</div>
      </div>
    </>
  );
}

function Backdrop({ accent, children, format }) {
  const P = POSTER[format];
  return (
    <div style={{
      position: 'relative', width: P.w, height: P.h, overflow: 'hidden', background: '#080012',
      backgroundImage: `radial-gradient(ellipse at 50% 0%, ${accent}44 0%, transparent 55%), radial-gradient(ellipse at 50% 100%, rgba(217,70,239,0.22) 0%, transparent 60%), linear-gradient(rgba(168,85,247,0.07) 2px, transparent 2px), linear-gradient(90deg, rgba(168,85,247,0.07) 2px, transparent 2px)`,
      backgroundSize: '100% 100%, 100% 100%, 72px 72px, 72px 72px',
    }}>
      <div aria-hidden style={{ position: 'absolute', inset: 18, border: `3px solid ${accent}88`, borderRadius: 34, boxShadow: `inset 0 0 60px ${accent}22` }}/>
      {children}
    </div>
  );
}

// The workout card. `hidden`: the row keys the athlete turned off (ROWS); `show`: { level, board }.
export function WorkoutPoster({ card, format = 'story', hidden = [], show = { level: true, board: true } }) {
  const m = M[format];
  const accent = card.side === 'fight' ? FIGHT : FIT;
  const rows = card.rows.filter((r) => !hidden.includes(r.k));
  const board = show.board && card.board;
  const tier = levelTier(card.total.level);
  const panelH = m.panelBottom - m.panelTop;
  return (
    <Backdrop accent={accent} format={format}>
      <Header m={m} format={format} accent={accent}/>
      <div style={{ position: 'absolute', left: m.pad, right: m.pad, top: m.featTop, textAlign: 'center' }}>
        <div style={{ font: `800 ${format === 'story' ? 32 : 28}px ${ORB}`, color: accent === FIGHT ? '#8FB4FF' : '#C4A8FF', letterSpacing: '0.12em', whiteSpace: 'nowrap' }}>
          {card.feature} <span style={{ color: '#c4a4d8', fontWeight: 600 }}>· {card.date}</span>
        </div>
        <div style={{ font: `900 ${Math.min(format === 'story' ? 46 : 40, Math.floor((1080 - 2 * m.pad) / (card.title.length * 0.92)))}px ${ORB}`, color: '#fff', letterSpacing: '0.06em', marginTop: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.title}</div>
      </div>
      {/* The scoreboard: every line the session recorded, as the stage-clear screen counted them. */}
      <div style={{
        position: 'absolute', left: m.pad, right: m.pad, top: m.panelTop, height: panelH, boxSizing: 'border-box',
        padding: format === 'story' ? '22px 34px' : '16px 28px', borderRadius: 26,
        background: 'rgba(8,2,18,0.9)', border: `3px solid ${accent}`, boxShadow: `0 0 40px ${accent}55, inset 0 0 40px rgba(0,0,0,0.6)`,
        display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, borderBottom: `3px solid ${accent}66` }}>
          <span style={{ font: `400 ${format === 'story' ? 26 : 22}px ${PIX}`, color: accent === FIGHT ? '#8FB4FF' : '#C4A8FF' }}>SCOREBOARD</span>
          <span style={{ font: `400 ${format === 'story' ? 26 : 22}px ${PIX}`, color: GOLD }}>1P</span>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {rows.map((r, i) => <Row key={r.k} r={r} m={m} accent={accent} last={i === rows.length - 1}/>)}
        </div>
      </div>
      {/* The score line: this session's stage score (its XP, the number the app banked), the level,
          and the world board's place when it posted there. */}
      <div style={{
        position: 'absolute', left: m.pad, right: m.pad, top: m.scoreTop, height: m.scoreH, boxSizing: 'border-box',
        padding: '0 30px', borderRadius: 22, display: 'flex', alignItems: 'center', gap: 24,
        background: 'linear-gradient(90deg, rgba(253,224,71,0.16), rgba(8,2,18,0.92) 70%)', border: '3px solid rgba(253,224,71,0.7)',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ font: `700 ${format === 'story' ? 24 : 20}px ${ORB}`, color: '#facc15', letterSpacing: '0.16em' }}>STAGE SCORE</span>
          <span style={{ font: `400 ${m.score}px ${PIX}`, color: GOLD, textShadow: '0 5px 0 #a8780a, 0 0 30px rgba(253,224,71,0.5)' }}>{pad6(card.score)}</span>
        </div>
        <span style={{ flex: 1 }}/>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, textAlign: 'right' }}>
          {show.level && <span style={{ font: `900 ${format === 'story' ? 32 : 28}px ${ORB}`, color: tier.color, whiteSpace: 'nowrap' }}>LV {card.total.level} · {tier.name.toUpperCase()}</span>}
          {board
            ? <span style={{ font: `800 ${format === 'story' ? 28 : 24}px ${ORB}`, color: '#fff', whiteSpace: 'nowrap' }}>WORLD {board.place} OF {board.of}</span>
            : show.level && <span style={{ font: `700 ${format === 'story' ? 26 : 22}px ${ORB}`, color: '#c4a4d8', whiteSpace: 'nowrap' }}>{card.streak}</span>}
          {board && <span style={{ font: `600 ${format === 'story' ? 26 : 22}px ${RAJ}`, color: '#c4a4d8', whiteSpace: 'nowrap' }}>{board.name}</span>}
        </div>
      </div>
      <Footer m={m} code={card.code} format={format}/>
    </Backdrop>
  );
}

// The SCORE BOARD card: one board, your place and score, the top three and your neighbours, like
// an arcade HIGH SCORES screen. Your name shows only when you turn it on (and only your board
// name, never the profile or Google name).
export function BoardPoster({ b, format = 'story', showName = false }) {
  const m = M[format];
  const accent = b.side === 'fight' ? FIGHT : FIT;
  const story = format === 'story';
  const rowH = story ? 74 : 58;
  const line = (r) => (
    <div key={r.place} style={{
      display: 'flex', alignItems: 'center', gap: 22, height: rowH, padding: '0 22px', borderRadius: 14,
      background: r.you ? 'rgba(253,224,71,0.14)' : 'transparent', border: r.you ? '3px solid rgba(253,224,71,0.85)' : '3px solid transparent',
    }}>
      <span style={{ width: story ? 120 : 100, font: `400 ${story ? 28 : 22}px ${PIX}`, color: r.you ? GOLD : r.cpu ? '#a9a3c4' : '#f5e9ff' }}>{r.place}</span>
      <span style={{ flex: 1, minWidth: 0, font: `800 ${story ? 36 : 30}px ${ORB}`, color: r.you ? GOLD : r.cpu ? '#a9a3c4' : '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {r.you ? (showName ? b.name : 'YOU') : r.name}
        {r.cpu && <span style={{ marginLeft: 14, font: `800 ${story ? 20 : 18}px ${ORB}`, color: '#a9a3c4', border: '2px solid rgba(169,163,196,0.5)', borderRadius: 8, padding: '2px 8px', verticalAlign: 'middle' }}>CPU</span>}
        {r.best && <span style={{ marginLeft: 14, font: `800 ${story ? 20 : 18}px ${ORB}`, color: '#0a0014', background: GOLD, borderRadius: 8, padding: '3px 8px', verticalAlign: 'middle' }}>NEW BEST</span>}
      </span>
      <span style={{ font: `700 ${story ? 26 : 22}px ${ORB}`, color: levelTier(r.level).color, width: story ? 96 : 80, textAlign: 'right' }}>LV{r.level}</span>
      <span style={{ font: `900 ${story ? 38 : 32}px ${ORB}`, color: r.you ? GOLD : '#fff', width: story ? 170 : 140, textAlign: 'right' }}>{r.value}</span>
    </div>
  );
  return (
    <Backdrop accent={accent} format={format}>
      <ArtCrop box={CROP.him} height={m.charH} fade="left" style={{ position: 'absolute', left: 0, top: m.charTop }}/>
      <ArtCrop box={CROP.her} height={m.charH} fade="right" style={{ position: 'absolute', right: 0, top: m.charTop }}/>
      <div style={{ position: 'absolute', left: '50%', top: m.markTop, transform: 'translateX(-50%)' }}>
        <ArtCrop box={CROP.mark} height={Math.round(m.markW * (0.175 * ART_H) / (0.8 * ART_W))} fade="none"/>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: m.headTop, textAlign: 'center' }}>
        <div style={{ font: `400 ${m.head}px ${PIX}`, color: GOLD, textShadow: '0 6px 0 #a8780a, 0 0 40px rgba(253,224,71,0.55)' }}>HIGH SCORES</div>
      </div>
      <div style={{ position: 'absolute', left: m.pad, right: m.pad, top: m.featTop, textAlign: 'center' }}>
        <div style={{ font: `900 ${story ? 44 : 36}px ${ORB}`, color: '#fff', letterSpacing: '0.1em' }}>
          <span style={{ color: '#8FB4FF' }}>{b.feature}</span> · {b.board}
        </div>
        <div style={{ font: `600 ${story ? 32 : 28}px ${RAJ}`, color: '#c4a4d8', marginTop: 6, letterSpacing: '0.06em' }}>WORLD BOARD · {b.unit} · {b.date}</div>
      </div>
      <div style={{
        position: 'absolute', left: m.pad, right: m.pad, top: m.panelTop, height: m.panelBottom - m.panelTop, boxSizing: 'border-box',
        padding: story ? '24px 20px' : '14px 16px', borderRadius: 26, background: 'rgba(8,2,18,0.9)', border: `3px solid ${accent}`,
        boxShadow: `0 0 40px ${accent}55`, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: story ? 6 : 2,
      }}>
        {b.top.map(line)}
        <div aria-hidden style={{ textAlign: 'center', font: `400 ${story ? 28 : 22}px ${PIX}`, color: '#6f6790', letterSpacing: '0.4em', padding: story ? '8px 0' : '2px 0' }}>···</div>
        {b.near.map(line)}
      </div>
      <div style={{
        position: 'absolute', left: m.pad, right: m.pad, top: m.scoreTop, height: m.scoreH, boxSizing: 'border-box', padding: '0 30px',
        borderRadius: 22, display: 'flex', alignItems: 'center', gap: 24,
        background: 'linear-gradient(90deg, rgba(253,224,71,0.16), rgba(8,2,18,0.92) 70%)', border: '3px solid rgba(253,224,71,0.7)',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ font: `700 ${story ? 24 : 20}px ${ORB}`, color: '#facc15', letterSpacing: '0.16em' }}>MY PLACE</span>
          <span style={{ font: `400 ${m.score}px ${PIX}`, color: GOLD, textShadow: '0 5px 0 #a8780a' }}>{b.place}</span>
        </div>
        <span style={{ flex: 1 }}/>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <span style={{ font: `900 ${story ? 40 : 32}px ${ORB}`, color: '#fff', whiteSpace: 'nowrap' }}>{b.value} {b.unit}</span>
          <span style={{ font: `700 ${story ? 28 : 24}px ${ORB}`, color: '#c4a4d8', whiteSpace: 'nowrap' }}>OF {b.of}</span>
        </div>
      </div>
      <Footer m={m} code={b.code} format={format}/>
    </Backdrop>
  );
}

// Scales a 1080-wide poster to fit the box it sits in (contain), so a preview is the export itself.
export function FitPoster({ format, children, maxW = Infinity, style }) {
  const box = useRef(null);
  const [scale, setScale] = useState(0);
  const P = POSTER[format];
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const fit = () => {
      const r = el.getBoundingClientRect();
      setScale(Math.min(r.width / P.w, r.height / P.h, maxW / P.w));
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [P.w, P.h, maxW]);
  return (
    <div ref={box} style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
      <div style={{ width: P.w * scale, height: P.h * scale, overflow: 'hidden', borderRadius: 12 * (scale ? 1 : 0), boxShadow: '0 10px 40px rgba(0,0,0,0.6), 0 0 24px rgba(168,85,247,0.3)', flexShrink: 0 }}>
        <div style={{ width: P.w, height: P.h, transform: `scale(${scale})`, transformOrigin: '0 0' }}>{children}</div>
      </div>
    </div>
  );
}
