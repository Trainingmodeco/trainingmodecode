import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import SafeImage from './SafeImage';
import { bonusFor, bonusLine, ghostHunter, hauntURL, stakesOn, stakesFor } from './data/ghostChallenges';
import { createHauntCode, prettyHauntCode, setGhostOptIn } from './data/ghostCloud';
import { loadProfile } from './data/userProfile';
import { playGhostSound, prefetchGhostSounds } from './data/ghostSoundPlayer';

// The Ghost Challenge screen (Simplify revamp, GhostChallenge.dc.html), full
// screen over everything. Three views:
//
// - 'challenge': one of your own sessions is back. ACCEPT or NOT NOW — and
//   NOT NOW never makes it go away (data/ghostChallenges).
// - 'haunted': a friend's ghost arrived by link, with their name on it.
// - 'haunt': Haunt a Friend — send the session you just finished as a link
//   that opens straight into racing it.
//
// Fight ghosts glow blue, everything else violet, as in the design.
//
// With the `ghostStakes` switch on, 'challenge' is a modal you have to answer:
// who is challenging, the session to beat, what a win, a loss and a decline
// are worth, and two buttons, FIGHT THE GHOST and DECLINE (its real cost on
// it). No close button and no tap-outside: only the two buttons end it.
//
// The guides show this same screen as an example (shared/GuideDemo.jsx):
// `inline` draws it in its parent's box instead of over the whole page,
// `forceStakes` picks the stakes modal or the classic reveal regardless of the
// switch, and `stakesPreview` gives it example stakes in place of the
// athlete's own.
//
// Sounds (switch `ghostSounds`, data/ghostSoundPlayer): 'appear' as the
// challenge opens, 'accept' on the fight button, 'decline' on DECLINE, NOT
// NOW / LATER or the close button. Never for the haunt view or the guides'
// inline example. The ghost's sex is `gender`, the same as its art.

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const dayLabel = (t) => { try { return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); } catch { return 'earlier'; } };
const upper = (s) => String(s || '').toUpperCase();

const CSS = `
@keyframes gc-float { 0%, 100% { opacity: .78; transform: translateY(0) } 50% { opacity: 1; transform: translateY(-8px) } }
.gc-art { animation: gc-float 3.2s ease-in-out infinite; }
.gc-gold:hover, .gc-gold:focus-visible { filter: brightness(1.1); }
.gc-txt:hover, .gc-txt:focus-visible { color: #F2BE45 !important; }
.gc-share:hover, .gc-share:focus-visible { border-color: #F2BE45 !important; color: #F2BE45 !important; }
@media (prefers-reduced-motion: reduce) { .gc-art { animation: none !important } }
`;

// What a challenge says, from the ghost itself — never made-up numbers.
function describe(ch) {
  if (ch.kind === 'cardio') {
    const r = ch.run;
    const unit = r.unit === 'km' ? 'km' : 'mi';
    return {
      title: 'RACE YOUR GHOST',
      sub: `Your ${dayLabel(r.createdAt)} ${r.goal} ${unit} run is back. Your ghost runs beside you — stay ahead of it.`,
      stats: [[mmss(r.totalSec), 'GHOST TIME'], [`${r.goal} ${unit}`, 'DISTANCE'], [mmss(r.totalSec / r.goal), `PACE /${upper(unit)}`]],
      cta: 'START GHOST RUN',
    };
  }
  const g = ch.ghost;
  const rc = g.source?.roundsConfig || {};
  const rounds = rc.rounds && rc.roundSec ? `${rc.rounds} × ${mmss(rc.roundSec)}` : '—';
  const level = upper(g.source?.difficulty || 'normal');
  if (ch.from === 'stranger') {
    // Strangers stay anonymous — only their level shows.
    return {
      title: `A WARRIOR, LV ${ch.level || 1}`,
      sub: `Finished Fight Focus · ${rounds} on ${level.toLowerCase()}. Match the session — with surprise rushes scattered through it.`,
      stats: [[String(g.totalStrikes), 'STRIKES'], [rounds, 'ROUNDS'], [level, 'LEVEL']],
      cta: 'TAKE THE FIGHT',
    };
  }
  if (ch.from === 'friend') {
    return {
      title: `${upper(g.ownerName)} HAUNTED YOU`,
      sub: `${g.ownerName} finished Fight Focus · ${rounds} on ${level.toLowerCase()} and dared you to beat it.`,
      stats: [[String(g.totalStrikes), 'STRIKES'], [rounds, 'ROUNDS'], [level, 'LEVEL']],
      cta: 'ACCEPT HAUNT',
    };
  }
  return {
    title: 'BEAT YOUR GHOST',
    sub: `Your ${dayLabel(g.createdAt)} Fight Focus is back. Same rounds — with surprise rushes scattered through it.`,
    stats: [[String(g.totalStrikes), 'GHOST STRIKES'], [rounds, 'ROUNDS'], [level, 'LEVEL']],
    cta: 'TAKE THE FIGHT',
  };
}

// Who is challenging, for the stakes modal.
function challenger(ch) {
  const what = ch.kind === 'cardio' ? `${ch.run?.goal} ${ch.run?.unit === 'km' ? 'km' : 'mi'} run` : 'Fight Focus';
  if (ch.from === 'stranger') return { name: `A WARRIOR, LV ${ch.level || 1}`, sub: [what, ch.disc].filter(Boolean).join(' · ') };
  if (ch.from === 'friend') return { name: upper(ch.ghost?.ownerName || 'A FRIEND'), sub: `${what} · sent to you` };
  const at = ch.kind === 'cardio' ? ch.run?.createdAt : ch.ghost?.createdAt;
  return { name: 'YOUR OWN GHOST', sub: `${what} from ${dayLabel(at)}` };
}

const Trophy = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 15, height: 15, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>
  </svg>
);
const SHARE_ICONS = {
  MESSAGES: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  'COPY LINK': 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  SHARE: 'M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5',
};

// The one time the app asks about ghost sharing has been used.
const ASKED_KEY = 'tm_ghost_optin_asked';
const askDue = () => {
  try { return loadProfile()?.ghostOptIn === undefined && !localStorage.getItem(ASKED_KEY); } catch { return false; }
};

// Below this window height the stakes modal drops the ghost art.
const SHORT_SCREEN = 560;

export default function GhostChallenge({ view = 'challenge', challenge, ghost, xpLine, gender = 'male', onAccept, onDecline, onClose, inline = false, forceStakes, stakesPreview }) {
  const haunt = view === 'haunt';
  const fight = haunt || challenge?.kind === 'fight';
  const accent = fight ? '#8FB4FF' : '#C4A8FF';
  const d = haunt ? null : describe(challenge);
  const [copied, setCopied] = useState('');
  // A short code when signed in (the server makes it); otherwise the long
  // link, which carries the whole ghost. undefined = still asking.
  const [code, setCode] = useState(haunt ? undefined : null);
  useEffect(() => {
    if (!haunt) return undefined;
    let live = true;
    createHauntCode(ghost).then(c => { if (live) setCode(c); });
    return () => { live = false; };
  }, [haunt, ghost]);

  // Asked once, only here and only of a signed-in player (a short code means signed in). Never again after.
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!code || inline || !askDue()) return;
    setAsk(true);
    try { localStorage.setItem(ASKED_KEY, '1'); } catch { /* quota */ }
  }, [code, inline]);
  const answerAsk = (on) => () => { setGhostOptIn(on); setAsk(false); };

  const link = !haunt || code === undefined ? null
    : code ? `${window.location.origin}/?h=${code}` : hauntURL(ghost);
  const bonus = haunt ? 0 : bonusFor(challenge);
  const hunter = ghostHunter();
  // Read once per mount (data/retentionFlags).
  const [stakesMode] = useState(() => !haunt && (forceStakes ?? stakesOn()));
  const [stakes] = useState(() => (stakesMode ? (stakesPreview || stakesFor(challenge)) : null));
  // The stakes modal has no close button, so its two answers must always be
  // reachable: on a short screen (landscape, a small window, big text) the
  // art goes and the sheet scrolls rather than clipping DECLINE.
  const [shortScreen, setShortScreen] = useState(() => typeof window !== 'undefined' && window.innerHeight < SHORT_SCREEN);
  useEffect(() => {
    if (!stakesMode || typeof window === 'undefined') return undefined;
    const onResize = () => setShortScreen(window.innerHeight < SHORT_SCREEN);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [stakesMode]);
  const who = stakesMode ? challenger(challenge) : null;
  // One answer only: a second tap on either button does nothing.
  const [answered, setAnswered] = useState(false);
  const answer = (fn) => () => { if (answered) return; setAnswered(true); fn?.(); };
  const sounds = !inline && !haunt;
  // Once, as it opens.
  useEffect(() => {
    if (!sounds) return;
    prefetchGhostSounds(gender);
    playGhostSound('appear', gender);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The answer sound plays once, even if the classic buttons are tapped twice.
  const answerSound = useRef(false);
  const sayAnswer = (event) => { if (!sounds || answerSound.current) return; answerSound.current = true; playGhostSound(event, gender); };
  const fightIt = () => { sayAnswer('accept'); onAccept?.(); };
  const declineIt = () => { sayAnswer('decline'); onDecline?.(); };
  const kicker = haunt ? `SESSION COMPLETE${xpLine ? ` · ${xpLine}` : ''}`
    : challenge.from === 'friend' ? 'YOU’VE BEEN HAUNTED'
      : `${challenge.kind === 'cardio' ? 'GHOST RUN' : 'GHOST CHALLENGE'} · ${bonusLine(challenge)}`;

  const shareText = 'I left my ghost in Training Mode. Beat it if you can:';
  const doShare = async (kind) => {
    if (!link) return;
    if (kind === 'COPY LINK') {
      try { await navigator.clipboard.writeText(link); setCopied('Link copied'); } catch { setCopied('Couldn’t copy — press and hold the link'); }
      setTimeout(() => setCopied(''), 2600);
    } else if (kind === 'MESSAGES') {
      window.location.href = `sms:?&body=${encodeURIComponent(`${shareText} ${link}`)}`;
    } else if (navigator.share) {
      navigator.share({ title: 'Training Mode ghost', text: shareText, url: link }).catch(() => {});
    }
  };
  const shares = ['MESSAGES', 'COPY LINK', ...(typeof navigator !== 'undefined' && navigator.share ? ['SHARE'] : [])];

  const sheet = (
    <div role={stakesMode ? 'alertdialog' : 'dialog'} aria-modal="true" aria-label={haunt ? 'Haunt a friend' : stakesMode ? `Ghost challenge from ${who.name}` : d.title} style={{
      position: inline ? 'absolute' : 'fixed', inset: 0, maxWidth: 440, margin: '0 auto', zIndex: inline ? undefined : 900, boxSizing: 'border-box',
      ...(stakesMode ? { overflowX: 'hidden', overflowY: 'auto', overscrollBehavior: 'contain' } : { overflow: 'hidden' }),
      padding: '14px 20px calc(18px + env(safe-area-inset-bottom, 0px))', color: '#fff', fontFamily: 'Barlow, system-ui, sans-serif',
      background: `radial-gradient(90% 50% at 50% 30%, ${fight ? 'rgba(36,88,224,.35)' : 'rgba(107,61,240,.35)'} 0%, #07060C 70%), #07060C`,
      display: 'flex', flexDirection: 'column', gap: 14,
    }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }}/>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, height: 44, flexShrink: 0 }}>
        <span style={{ font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.18em', color: accent }}>{kicker}</span>
        {!stakesMode && <button type="button" className="gc-txt" aria-label="Close" onClick={haunt ? onClose : declineIt} style={{
          width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,.06)', border: 0, color: '#CFC9E4', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}><X size={16}/></button>}
      </header>

      {!(stakesMode && shortScreen) && <div style={{ position: 'relative', flex: '0 1 auto', height: haunt ? 250 : stakesMode ? 240 : 330, minHeight: stakesMode ? 90 : 140, display: 'flex', justifyContent: 'center' }}>
        <SafeImage className="gc-art" src={`/static/revamp/ghost-${gender === 'female' ? 'female' : 'male'}.webp`} alt="Ghost" style={{
          height: '100%', width: 'auto', objectFit: 'contain',
          filter: `drop-shadow(0 0 28px ${fight ? 'rgba(61,123,255,.55)' : 'rgba(157,108,255,.6)'})`,
        }}/>
      </div>}

      {stakesMode ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center', flexShrink: 0 }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.18em', color: '#A9A3C4' }}>CHALLENGED BY</span>
          <div style={{ font: "700 26px 'Chakra Petch',sans-serif", letterSpacing: '0.04em', lineHeight: 1.05, textWrap: 'pretty', overflowWrap: 'anywhere' }}>{who.name}</div>
          <div style={{ fontSize: 14, color: '#A9A3C4' }}>{who.sub}</div>
        </div>
      ) : (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', flexShrink: 0 }}>
        <div style={{ font: "700 28px 'Chakra Petch',sans-serif", letterSpacing: '0.04em', lineHeight: 1.05, textWrap: 'pretty' }}>{haunt ? 'HAUNT A FRIEND' : d.title}</div>
        <div style={{ fontSize: 14, color: '#A9A3C4', lineHeight: 1.4, maxWidth: 300, textWrap: 'pretty' }}>
          {haunt ? 'Send your ghost. Whoever opens the link races this exact session.' : d.sub}
        </div>
      </div>
      )}

      {!haunt && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 6, flexShrink: 0 }}>
            {d.stats.map(([val, lab], i) => (
              <div key={lab} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '10px 4px', borderRadius: 10, background: '#0E0B18', border: '1px solid rgba(255,255,255,.08)' }}>
                <span style={{ font: "700 18px 'Chakra Petch',sans-serif", color: i === 0 ? '#F2BE45' : '#fff', whiteSpace: 'nowrap' }}>{val}</span>
                <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: '#8E88A8', textAlign: 'center' }}>{lab}</span>
              </div>
            ))}
          </div>
          {stakesMode ? (
            <div aria-label="Stakes" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', borderRadius: 10, overflow: 'hidden', border: '1px solid rgba(242,190,69,.35)', flexShrink: 0 }}>
              {[
                ['WIN', stakes.win ? `+${stakes.win} XP` : 'PRIDE', '#5FE08A'],
                ['LOSE', `+${stakes.lose} XP`, '#F2BE45'],
                ['DECLINE', `−${stakes.decline} XP`, stakes.decline ? '#FF7A7A' : '#A9A3C4'],
              ].map(([lab, val, col], i) => (
                <div key={lab} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 4px', background: 'rgba(242,190,69,.06)', borderLeft: i ? '1px solid rgba(242,190,69,.2)' : 0 }}>
                  <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: '#8E88A8' }}>{lab}</span>
                  <span style={{ font: "700 16px 'Chakra Petch',sans-serif", color: col, whiteSpace: 'nowrap' }}>{val}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 13, color: '#F2BE45', flexShrink: 0 }}>
              <Trophy/>{bonus ? `+${bonus} BONUS XP` : 'FOR PRIDE'} · Ghost Hunter {hunter.beaten} / {hunter.next}
            </div>
          )}
        </>
      )}

      {haunt && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 14, borderRadius: 12, border: '1px dashed rgba(196,168,255,.55)', background: 'rgba(157,108,255,.08)', flexShrink: 0 }}>
            <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.18em', color: '#A9A3C4' }}>
              {code ? 'YOUR HAUNT CODE' : `YOUR GHOST · ${ghost.totalStrikes} STRIKES`}
            </span>
            {code ? (
              <span style={{ font: "700 30px 'Chakra Petch',sans-serif", letterSpacing: '0.22em', color: '#F2BE45' }}>{prettyHauntCode(code)}</span>
            ) : (
              <span style={{ font: "700 13px 'Chakra Petch',sans-serif", color: '#F2BE45', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {code === undefined ? 'Making your code…' : link ? link.replace(/^https?:\/\//, '').slice(0, 38) + '…' : 'Link unavailable'}
              </span>
            )}
            <span style={{ fontSize: 12, color: '#8E88A8', textAlign: 'center' }}>
              {copied || (code
                ? `${window.location.host}/?h=${code} · expires in 7 days`
                : code === null ? 'Sign in with Google in Profile for a short code' : 'Opens straight into racing your session')}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${shares.length}, minmax(0,1fr))`, gap: 6, flexShrink: 0 }}>
            {shares.map(k => (
              <button key={k} type="button" className="gc-share" onClick={() => doShare(k)} disabled={!link} style={{
                height: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 10,
                background: '#0E0B18', border: '1px solid rgba(255,255,255,.1)', color: '#fff', cursor: 'pointer',
                font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.14em', transition: 'border-color .18s, color .18s',
              }}>
                <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }}><path d={SHARE_ICONS[k]}/></svg>{k}
              </button>
            ))}
          </div>
          {ask && (
            <div role="group" aria-label="Let others race my ghosts" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px', borderRadius: 12, background: '#0E0B18', border: '1px solid rgba(255,255,255,.1)', textAlign: 'center', flexShrink: 0 }}>
              <span style={{ fontSize: 13, lineHeight: 1.35, color: '#CFC9E4' }}>Let others race your ghosts? Anonymous, just your level. Change it in Profile.</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 6 }}>
                {[['YES', true], ['NOT NOW', false]].map(([label, on]) => (
                  <button key={label} type="button" className="gc-share" onClick={answerAsk(on)} style={{
                    height: 44, borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,.3)', color: '#fff', cursor: 'pointer',
                    font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.14em',
                  }}>{label}</button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div style={{ flexGrow: 1 }}/>
      <button type="button" className="gc-gold" onClick={haunt ? onClose : stakesMode ? answer(fightIt) : fightIt} style={{
        height: 56, flexShrink: 0, border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)',
        background: 'linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%)', color: '#1A1204',
        font: "700 16px 'Chakra Petch',sans-serif", letterSpacing: '0.18em', boxShadow: '0 0 28px rgba(242,190,69,.35)',
      }}>{haunt ? 'DONE' : stakesMode ? 'FIGHT THE GHOST' : d.cta}</button>
      {stakesMode && (
        <button type="button" className="gc-txt" onClick={answer(declineIt)} style={{
          height: 48, flexShrink: 0, borderRadius: 10, cursor: 'pointer', background: 'transparent',
          border: '1px solid rgba(255,255,255,.18)', color: '#CFC9E4',
          font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.16em',
        }}>{stakes.decline ? `DECLINE · −${stakes.decline} XP` : 'DECLINE'}</button>
      )}
      {!haunt && !stakesMode && <div style={{ textAlign: 'center', fontSize: 12, color: '#7F789C', marginBottom: -6, flexShrink: 0 }}>It won&rsquo;t leave until you beat it.</div>}
      {!haunt && !stakesMode && (
        <button type="button" className="gc-txt" onClick={declineIt} style={{
          height: 40, flexShrink: 0, background: 'none', border: 0, cursor: 'pointer', color: '#A9A3C4',
          font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.16em',
        }}>{challenge.from === 'friend' ? 'LATER' : 'NOT NOW'}</button>
      )}
    </div>
  );
  return inline ? sheet : createPortal(sheet, document.body);
}
