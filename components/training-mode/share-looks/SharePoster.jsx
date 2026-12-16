import { useEffect, useRef, useState } from 'react';
import QRCode from '../shared/QRCode';
import { levelTier } from '../retention/ui/ScoreBoard';
import { FIGHT, FIT, GOLD } from './shareSamples';

// SHARE LOOKS: the share card as a scoreboard poster (docs/retention/SHARE-CARD-CONCEPT.md).
// Drawn as DOM at the export size (1080 wide: story 1080 x 1920, post 1080 x 1350) and scaled to
// fit wherever it shows, so the preview in the app and the exported PNG are one layout. The live
// build draws this same layout on the canvas (data/shareCard.js); these looks fix its measures.
//
// The art is the owner's (2026-12-16, public/social/share-v2/): four full posters with the two
// characters and the wordmark baked into the top and the frame round the edge, everything below
// plain dark. Fight features sit on the blue frame, Fit features on the violet. Nothing is drawn
// over the art: the headline starts 1% under where the art ends, the footer ends by 94.5% (the
// frame's bottom corner brackets sit at 95-98%). The story art is 941 x 1672, scaled up about 1.15x
// to 1080; a 1080-native export of it is a later nice-to-have.

// The web address on every card (footer text and the QR's link): change it here only.
export const CARD_SITE = 'trainingmode.co';

export const pad6 = (n) => String(Math.max(0, Math.round(n))).padStart(6, '0');

export const POSTER = {
  story: { w: 1080, h: 1920, label: 'STORY', sub: '9:16' },
  post: { w: 1080, h: 1350, label: 'POST', sub: '4:5' },
};

// The art per format and side, and where its picture ends (measured, normalised: the owner's art,
// fight 0.288 / fit 0.240 story, fight 0.266 / fit 0.252 post; one safe value per format).
export const ART = {
  story: { fight: '/social/share-v2/story-fight.webp', fit: '/social/share-v2/story-fit.webp', artEnd: 0.29, w: 941, h: 1672 },
  post: { fight: '/social/share-v2/post-fight.webp', fit: '/social/share-v2/post-fit.webp', artEnd: 0.27, w: 1122, h: 1402 },
};

// The top of the story art (characters, wordmark, skyline) as a strip, for the in-app STAGE CLEAR frames.
export function ArtStrip({ side = 'fight', height, style }) {
  const a = ART.story;
  const width = Math.round(height * a.w / (a.h * a.artEnd));
  return (
    <div aria-hidden style={{
      width, height, flexShrink: 0, backgroundImage: `url(${a[side]})`, backgroundSize: '100% auto', backgroundPosition: 'top center',
      WebkitMaskImage: 'linear-gradient(#000 80%, transparent)', maskImage: 'linear-gradient(#000 80%, transparent)', ...style,
    }}/>
  );
}

const ORB = "'Orbitron',sans-serif";
const RAJ = "'Rajdhani',sans-serif";
const PIX = "'Press Start 2P',monospace";

// Measures per format, in export pixels, everything under the art (story art ends at 557, post at
// 365) and above the footer limit (story 1814, post 1276). hdr: the panel's SCOREBOARD line; rowH,
// row, val: a row at its fullest (rows shrink to fit a panel that also holds a list).
const M = {
  story: { pad: 56, headTop: 576, head: 66, featTop: 664, f1: 32, f2: 46, panelTop: 790, panelBottom: 1442, padY: 22, hdr: 50, row: 40, val: 42, rowH: 74, list: 34, listCols: 2, scoreTop: 1458, scoreH: 148, score: 66, footTop: 1624, qr: 150, ft: [40, 32, 26] },
  post: { pad: 46, headTop: 382, head: 50, featTop: 446, f1: 26, f2: 38, panelTop: 548, panelBottom: 980, padY: 14, hdr: 40, row: 32, val: 36, rowH: 60, list: 24, listCols: 3, scoreTop: 990, scoreH: 112, score: 50, footTop: 1116, qr: 118, ft: [32, 26, 21] },
};

function Row({ r, m, accent, last, size }) {
  if (r.list) {
    return (
      <div style={{ flexShrink: 0, padding: '8px 0 6px', borderBottom: last ? 'none' : '2px dashed rgba(196,164,216,0.18)' }}>
        <div style={{ font: `700 ${size.row}px ${ORB}`, lineHeight: 1.2, color: '#c4a4d8', letterSpacing: '0.08em', marginBottom: 6 }}>{r.label}</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${m.listCols}, minmax(0, 1fr))`, columnGap: 24 }}>
          {r.list.map((n, i) => (
            <div key={n} style={{ font: `600 ${m.list}px ${RAJ}`, lineHeight: 1.25, color: '#f5e9ff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ font: `700 ${m.list - 10}px ${PIX}`, color: accent, marginRight: 10 }}>{String(i + 1).padStart(2, '0')}</span>{n}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 16, height: size.rowH, borderBottom: last ? 'none' : '2px dashed rgba(196,164,216,0.18)' }}>
      <span style={{ font: `700 ${size.row}px ${ORB}`, lineHeight: 1, color: '#c4a4d8', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>{r.label}</span>
      <span style={{ flex: 1 }}/>
      <span style={{ font: `900 ${r.value.length > 14 ? Math.round(size.val * 0.74) : size.val}px ${ORB}`, lineHeight: 1, color: GOLD, whiteSpace: 'nowrap', textShadow: '0 0 18px rgba(253,224,71,0.35)' }}>{r.value}</span>
    </div>
  );
}

// The footer: a QR that scans (drawn live, like SharePromptModal's), the app's name and where to
// get it, and the card's unique line. It promotes the app and claims nothing about the body.
function Footer({ m, code }) {
  const [a, b, c] = m.ft;
  return (
    <div style={{ position: 'absolute', left: m.pad, right: m.pad, top: m.footTop, height: m.qr, display: 'flex', alignItems: 'center', gap: 30 }}>
      <div style={{ padding: 8, background: '#fff', borderRadius: 14, flexShrink: 0, boxShadow: '0 0 30px rgba(168,85,247,0.45)' }}>
        <QRCode value={`https://${CARD_SITE}/?src=card&c=${code}`} size={m.qr - 16} quiet={1} label="Scan to try Training Mode"/>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ font: `900 ${a}px ${ORB}`, lineHeight: 1.15, color: '#fff', letterSpacing: '0.12em' }}>TRAINING MODE</div>
        <div style={{ font: `600 ${b}px ${RAJ}`, lineHeight: 1.15, color: '#c4a4d8' }}>Fight and fitness training built like a game.</div>
        <div style={{ font: `700 ${c}px ${ORB}`, lineHeight: 1.15, color: '#b06aff', letterSpacing: '0.08em' }}>{CARD_SITE.toUpperCase()} · #{code}</div>
      </div>
    </div>
  );
}

function Headline({ m, text }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: m.headTop, textAlign: 'center' }}>
      <div style={{ font: `400 ${m.head}px ${PIX}`, lineHeight: 1, color: GOLD, letterSpacing: '0.04em', textShadow: '0 6px 0 #a8780a, 0 0 40px rgba(253,224,71,0.55)' }}>{text}</div>
    </div>
  );
}

function Backdrop({ side, children, format }) {
  const P = POSTER[format];
  return (
    <div style={{
      position: 'relative', width: P.w, height: P.h, overflow: 'hidden', backgroundColor: '#080012',
      backgroundImage: `url(${ART[format][side === 'fight' ? 'fight' : 'fit']})`, backgroundSize: '100% 100%',
    }}>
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
  // Rows share what the panel has left after a list (moves); a row never grows past its fullest.
  const list = rows.find((r) => r.list);
  const listH = list ? Math.round(m.row * 1.2 + 20 + Math.ceil(list.list.length / m.listCols) * m.list * 1.25) : 0;
  const plain = rows.length - (list ? 1 : 0);
  const rowH = Math.min(m.rowH, Math.floor((panelH - 2 * m.padY - m.hdr - listH) / Math.max(1, plain)));
  const size = { rowH, row: Math.min(m.row, Math.round(rowH * 0.56)), val: Math.min(m.val, Math.round(rowH * 0.62)) };
  return (
    <Backdrop side={card.side} format={format}>
      <Headline m={m} text="STAGE CLEAR"/>
      <div style={{ position: 'absolute', left: m.pad, right: m.pad, top: m.featTop, textAlign: 'center' }}>
        <div style={{ font: `800 ${m.f1}px ${ORB}`, lineHeight: 1.2, color: accent === FIGHT ? '#8FB4FF' : '#C4A8FF', letterSpacing: '0.12em', whiteSpace: 'nowrap' }}>
          {card.feature} <span style={{ color: '#c4a4d8', fontWeight: 600 }}>· {card.date}</span>
        </div>
        <div style={{ font: `900 ${Math.min(m.f2, Math.floor((1080 - 2 * m.pad) / (card.title.length * 0.92)))}px ${ORB}`, lineHeight: 1.2, color: '#fff', letterSpacing: '0.06em', marginTop: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.title}</div>
      </div>
      {/* The scoreboard: every line the session recorded, as the stage-clear screen counted them. */}
      <div style={{
        position: 'absolute', left: m.pad, right: m.pad, top: m.panelTop, height: panelH, boxSizing: 'border-box',
        padding: `${m.padY}px ${format === 'story' ? 34 : 28}px`, borderRadius: 26,
        background: 'rgba(8,2,18,0.9)', border: `3px solid ${accent}`, boxShadow: `0 0 40px ${accent}55, inset 0 0 40px rgba(0,0,0,0.6)`,
        display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ height: m.hdr, flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `3px solid ${accent}66` }}>
          <span style={{ font: `400 ${format === 'story' ? 26 : 22}px ${PIX}`, lineHeight: 1, color: accent === FIGHT ? '#8FB4FF' : '#C4A8FF' }}>SCOREBOARD</span>
          <span style={{ font: `400 ${format === 'story' ? 26 : 22}px ${PIX}`, lineHeight: 1, color: GOLD }}>1P</span>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {rows.map((r, i) => <Row key={r.k} r={r} m={m} size={size} accent={accent} last={i === rows.length - 1}/>)}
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
          <span style={{ font: `400 ${m.score}px ${PIX}`, lineHeight: 1, color: GOLD, textShadow: '0 5px 0 #a8780a, 0 0 30px rgba(253,224,71,0.5)' }}>{pad6(card.score)}</span>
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
      <Footer m={m} code={card.code}/>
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
  const rowH = story ? 74 : 50;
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
    <Backdrop side={b.side} format={format}>
      <Headline m={m} text="HIGH SCORES"/>
      <div style={{ position: 'absolute', left: m.pad, right: m.pad, top: m.featTop, textAlign: 'center' }}>
        <div style={{ font: `900 ${story ? 44 : 36}px ${ORB}`, lineHeight: 1.2, color: '#fff', letterSpacing: '0.1em' }}>
          <span style={{ color: '#8FB4FF' }}>{b.feature}</span> · {b.board}
        </div>
        <div style={{ font: `600 ${story ? 32 : 28}px ${RAJ}`, lineHeight: 1.2, color: '#c4a4d8', marginTop: 8, letterSpacing: '0.06em' }}>WORLD BOARD · {b.unit} · {b.date}</div>
      </div>
      <div style={{
        position: 'absolute', left: m.pad, right: m.pad, top: m.panelTop, height: m.panelBottom - m.panelTop, boxSizing: 'border-box',
        padding: story ? '24px 20px' : '12px 16px', borderRadius: 26, background: 'rgba(8,2,18,0.9)', border: `3px solid ${accent}`,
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
          <span style={{ font: `400 ${m.score}px ${PIX}`, lineHeight: 1, color: GOLD, textShadow: '0 5px 0 #a8780a' }}>{b.place}</span>
        </div>
        <span style={{ flex: 1 }}/>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <span style={{ font: `900 ${story ? 40 : 32}px ${ORB}`, color: '#fff', whiteSpace: 'nowrap' }}>{b.value} {b.unit}</span>
          <span style={{ font: `700 ${story ? 28 : 24}px ${ORB}`, color: '#c4a4d8', whiteSpace: 'nowrap' }}>OF {b.of}</span>
        </div>
      </div>
      <Footer m={m} code={b.code}/>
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
