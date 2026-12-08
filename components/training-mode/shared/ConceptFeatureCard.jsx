import SafeImage from '../SafeImage';
import { featuredEntry, loadProgress, status, fmtEnd } from '../data/concepts';
import { useTapFx } from './TapFx';

// The featured-drop card on Home and at the top of the Fit and Fight hubs.
// Renders nothing when no drop is featured. A hub that also needs to know
// whether the card is there (a spacer beside it, a guide step that points at
// it) reads featuredEntry() once and passes it as `entry`, so the card and that
// decision can never disagree.
const H = "'Orbitron',sans-serif";
const B = "'Rajdhani',sans-serif";
const GOLD = '#fde047';

export default function ConceptFeatureCard({ mode = 'home', onOpen, style, entry: given, center = false }) {
  // On the Fit and Fight hubs a tap glows, pixelates and flashes into the
  // concept (switch tapFx, shared/TapFx); Home's card opens at once.
  const fx = useTapFx();
  const entry = given === undefined ? featuredEntry() : given;
  if (!entry) return null;
  const c = entry.concept;
  const prog = loadProgress(c.id);
  const st = status(c, prog);
  const fight = mode === 'fight';
  const ring = fight ? '#60a5fa' : c.accent;
  const title = mode === 'fight' ? `${c.title} · FIGHT` : c.title;
  const sub = mode === 'home'
    ? `Fit · Fight · Arcade — ${st.partsDone} of 3 done`
    : mode === 'fight' ? c.fight.blurb : c.fit.blurb;
  const cta = st.partsDone ? 'CONTINUE ›' : 'START ›';
  // On a hub the card gives height back on a short phone (88 down to 76), so its
  // text is centred in whatever height it gets instead of hanging from the top
  // and landing on the bottom edge at the floor.
  // Home's locked hub passes `center` for the same reason: there the card gives
  // height back too (92 down to 60 on a short phone).
  const hub = mode !== 'home' || center;
  return (
    // The guide anchor is per mode: the Fit and Fight hubs' "?" end on this card.
    <button type="button" data-guide={mode === 'fight' ? 'fight-concept' : mode === 'home' ? 'home-concept' : 'fit-concept'} onClick={mode === 'home' ? () => onOpen?.('fit') : fx.wrap('arcade', () => onOpen?.(mode), { ready: () => import('../ConceptScreen') })} style={{
      position: 'relative', display: 'block', width: '100%', height: mode === 'home' ? 92 : 88, padding: 0, border: 0, cursor: 'pointer',
      borderRadius: 14, overflow: 'hidden', textAlign: 'left', color: '#fff', background: '#0c0218',
      boxShadow: `0 0 0 1.5px ${ring}aa, 0 0 22px ${ring}44`, ...style,
    }}>
      <SafeImage src={fight ? c.art.poster : c.art.wide} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '60% 30%' }} />
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg,${fight ? 'rgba(4,8,26,.95)' : 'rgba(10,0,22,.94)'} 0%,rgba(10,0,22,.68) 55%,rgba(10,0,22,.12) 100%)` }} />
      <div style={hub
        ? { position: 'absolute', left: 14, right: 14, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }
        : { position: 'absolute', left: 14, top: 11, right: 14 }}>
        {/* On the Fit and Fight hubs the ENDS / START block sits on the pill's row (top right), not bottom right: a long title
            ("THE DESTROYER · FIGHT") ran into it on a phone. Home keeps its START at the bottom right. */}
        <div style={mode === 'home' ? undefined : { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ display: 'inline-block', alignSelf: hub ? 'flex-start' : undefined, padding: '4px 9px', borderRadius: 99, background: ring, color: fight ? '#03122e' : '#2a0034', font: `800 8.5px ${H}`, letterSpacing: '0.14em' }}>
            ◆ {mode === 'home' ? 'NEW DROP' : 'CONCEPT PROGRAM'}
          </span>
          {mode !== 'home' && (
            <div style={{ textAlign: 'right', flexShrink: 0, marginTop: 1, textShadow: '0 0 4px #000, 0 1px 3px #000' }}>
              <div style={{ font: `800 7.5px ${H}`, letterSpacing: '0.14em', color: '#cfc3e8' }}>ENDS {fmtEnd(entry)}</div>
              <div style={{ font: `900 10px ${H}`, letterSpacing: '0.14em', color: GOLD }}>{cta}</div>
            </div>
          )}
        </div>
        <div style={{ font: `900 ${mode === 'home' ? 20 : 19}px ${H}`, lineHeight: hub ? 1.15 : undefined, letterSpacing: '0.04em', marginTop: 4 }}>{title}</div>
        <div style={{ font: `600 12px ${B}`, color: fight ? '#cfe0ff' : '#f0d6ff', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: mode === 'home' ? 70 : 0 }}>{sub}</div>
      </div>
      {mode === 'home' && (
        <div style={{ position: 'absolute', right: 12, bottom: 10, textAlign: 'right' }}>
          <div style={{ font: `900 10px ${H}`, letterSpacing: '0.14em', color: GOLD }}>{cta}</div>
        </div>
      )}
    </button>
  );
}
