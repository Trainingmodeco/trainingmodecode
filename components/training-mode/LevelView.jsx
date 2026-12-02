import { useEffect, useId, useRef, useState } from 'react';
import PhoneFrame from './PhoneFrame';
import TrainingHeader from './TrainingHeader';
import CornerHUD from './CornerHUD';
import { levelStory } from './data/levelStory';
import { getStreak } from './data/userStats';
import { retentionOn } from './data/retentionFlags';
import { weekStreakCount } from './data/weekStreakStore';
import { getCurrentTier, tierImage } from './data/tiers';
import { RustyPortraitImage } from './retention/ui/RustyLook';
import ScrollCue from './shared/ScrollCue';

// The Level page: opened from Profile by tapping the avatar. It only lays out
// what data/levelStory.js works out, so the words and the maths live in one
// place (and one test suite). One screen, no page scroll: the avatar card on
// top, four stat tiles two by two, then three tabs (AT YOUR LEVEL, NEXT UNLOCK,
// DONE) with one panel at a time, and CHANGE AVATAR always in view. Orbitron and Rajdhani, purple and gold, with the
// tier's own colour for the glow and the ladder.
const GOLD = '#fde047';
const ORB = "'Orbitron',sans-serif";
const RAJ = "'Rajdhani',sans-serif";

// Ladder names: as big as 8.5px, but never wider than a step. Five steps share
// the screen minus 76px of margins and padding, and CHAMPION needs about 6.7px
// of width per px of type, so the size shrinks on a narrow phone, not the word.
const NAME_SIZE = 'min(8.5px, calc((100vw - 76px) / 33.5))';

// Text for screen readers only (the drawing it describes is aria-hidden).
const SR_ONLY = { position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0 };

// The five visible tiers as a staircase: passed tiers ticked, the current one
// lit with a marker above it, the rest dim. Little pips inside each step are
// its levels, so the exact level shows where it sits. A secret tier, for the
// athlete who is in one, is a sixth row under the stairs.
function Ladder({ nodes }) {
  const steps = nodes.filter((n) => !n.secret);
  const secret = nodes.find((n) => n.secret);
  return (
    <div>
      <ol style={{ display: 'flex', alignItems: 'flex-end', gap: 5, listStyle: 'none', margin: 0, padding: 0 }}>
        {steps.map((n, i) => {
          const lit = n.current;
          const done = n.ticked;
          const h = 52 + i * 11;
          return (
            <li key={n.id} data-tier={n.id} data-state={n.state} style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {/* The state is colour and a tick on screen, so say it in words too. */}
              <span style={SR_ONLY}>{n.say}</span>
              {n.marker && (
                <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 3 }}>
                  <span style={{ font: `900 8px ${ORB}`, color: '#0a0014', background: GOLD, borderRadius: 5, padding: '2px 5px', whiteSpace: 'nowrap', boxShadow: '0 0 10px rgba(253,224,71,0.55)' }}>{n.marker.label}</span>
                  <span style={{ width: 0, height: 0, borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: `5px solid ${GOLD}` }}/>
                </div>
              )}
              <div aria-hidden="true" style={{
                width: '100%', height: h, boxSizing: 'border-box', borderRadius: 9,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '7px 0 7px',
                background: lit ? `linear-gradient(180deg, ${n.color}, ${n.color}88)` : done ? `${n.color}26` : 'rgba(255,255,255,0.03)',
                border: lit ? '2px solid rgba(255,255,255,0.55)' : done ? `1.5px solid ${n.color}aa` : `1.5px dashed ${n.color}55`,
                boxShadow: lit ? `0 0 18px -2px ${n.color}, 0 0 34px -8px ${n.color}` : 'none',
              }}>
                <span style={{ font: `900 14px ${ORB}`, lineHeight: 1, color: lit ? '#0a0014' : done ? n.color : '#6f6690' }}>{done ? '✓' : i + 1}</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {n.pips.map((p) => {
                    const here = p.state === 'here';
                    const filled = p.state === 'done';
                    const base = lit ? '#0a0014' : done ? n.color : '#6f6690';
                    return (
                      <span key={p.level} style={{
                        width: here ? 8 : 5, height: here ? 8 : 5, boxSizing: 'border-box', borderRadius: '50%',
                        background: here ? '#fff' : filled || (done && !lit) ? base : 'transparent',
                        border: here ? '2px solid #0a0014' : `1.5px solid ${base}`,
                        boxShadow: here ? '0 0 6px #fff' : 'none',
                      }}/>
                    );
                  })}
                </span>
              </div>
              <div aria-hidden="true" style={{ marginTop: 5, maxWidth: '100%', font: `800 ${NAME_SIZE} ${ORB}`, letterSpacing: '0.02em', color: lit ? n.color : done ? '#fff' : '#9a90b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.name.toUpperCase()}</div>
              <div aria-hidden="true" style={{ font: `700 9.5px ${RAJ}`, color: lit ? '#f5e9ff' : '#9a90b8', letterSpacing: '0.02em' }}>LVL {n.levels}</div>
            </li>
          );
        })}
      </ol>
      {secret && (
        <div data-tier={secret.id} data-state="current" style={{ position: 'relative', marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, borderRadius: 10, padding: '8px 10px', border: `1.5px solid ${secret.color}aa`, background: `${secret.color}1f`, boxShadow: `0 0 18px -6px ${secret.color}` }}>
          <span style={SR_ONLY}>{secret.say}</span>
          <span aria-hidden="true" style={{ font: `900 14px ${ORB}`, color: secret.color }}>★</span>
          <span aria-hidden="true" style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', font: `900 10px ${ORB}`, color: secret.color, letterSpacing: '0.04em' }}>{secret.name.toUpperCase()}</span>
            <span style={{ display: 'block', font: `700 10px ${RAJ}`, color: '#c4a4d8' }}>Secret tier · LVL {secret.levels}</span>
          </span>
          <span aria-hidden="true" style={{ font: `900 8px ${ORB}`, color: '#0a0014', background: GOLD, borderRadius: 5, padding: '3px 6px', whiteSpace: 'nowrap' }}>{secret.marker.label}</span>
        </div>
      )}
    </div>
  );
}

// One row of AT YOUR LEVEL: what a feature does for this athlete, with the level
// it reads in a small tag. Every word comes from levelStory.
function LevelRow({ row, first }) {
  return (
    <div data-at-level={row.key} style={{ padding: first ? '0 0 10px' : '10px 0 0', borderTop: first ? 'none' : '1px solid rgba(168,85,247,0.2)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
        <span style={{ font: `800 10px ${ORB}`, color: '#fff', letterSpacing: '0.1em' }}>{row.label}</span>
        <span style={{ font: `800 10px ${ORB}`, color: GOLD, letterSpacing: '0.06em', border: '1px solid rgba(253,224,71,0.5)', background: 'rgba(253,224,71,0.08)', borderRadius: 99, padding: '3px 8px', whiteSpace: 'nowrap' }}>{row.tag}</span>
      </div>
      <p style={{ margin: 0, font: `700 14px/1.4 ${RAJ}`, color: '#f5e9ff', textWrap: 'balance' }}>{row.line}</p>
      {row.sub && <p style={{ margin: '3px 0 0', font: `600 12px/1.4 ${RAJ}`, color: '#c4a4d8', textWrap: 'balance' }}>{row.sub}</p>}
    </div>
  );
}

function Fact({ label, value }) {
  return (
    <div style={{ minWidth: 0, background: 'rgba(12,2,24,0.8)', border: '1px solid rgba(168,85,247,0.22)', borderRadius: 10, padding: '7px 10px' }}>
      <div style={{ font: `700 9px ${ORB}`, color: '#9a90b8', letterSpacing: '0.08em' }}>{label}</div>
      <div style={{ font: `900 15px ${ORB}`, color: '#fff', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
    </div>
  );
}

// A section inside a tab panel: a small heading and its lines, no box of its
// own (the panel is the box). `jump` names it for the stat tile that opens it.
function Part({ label, jump, color = '#c4a4d8', first, children }) {
  const id = useId();
  return (
    <section aria-labelledby={id} data-jump={jump} style={{ marginTop: first ? 0 : 12, paddingTop: first ? 0 : 12, borderTop: first ? 'none' : '1px solid rgba(168,85,247,0.2)' }}>
      <h2 id={id} style={{ margin: '0 0 6px', font: `700 9px ${ORB}`, color, letterSpacing: '0.16em' }}>{label}</h2>
      {children}
    </section>
  );
}

// One of the four stat tiles: a label, the value and a small word after it.
// A tap opens the tab that holds the whole story behind the number.
function Tile({ tile, onOpen }) {
  return (
    <button type="button" data-tile={tile.key} onClick={() => onOpen(tile)} style={{
      minWidth: 0, minHeight: 52, boxSizing: 'border-box', textAlign: 'left', cursor: 'pointer', padding: '7px 10px 7px 11px',
      borderRadius: 12, border: '1px solid rgba(168,85,247,0.3)', background: 'rgba(12,2,24,0.82)',
      display: 'flex', alignItems: 'center', gap: 6,
    }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', font: `700 8.5px/1.25 ${ORB}`, color: '#9a90b8', letterSpacing: '0.08em' }}>{tile.label}</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 5, marginTop: 3, minWidth: 0 }}>
          <span style={{ font: `900 14px ${ORB}`, color: tile.color || '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{tile.value}</span>
          {tile.sub && <span style={{ font: `700 11px ${RAJ}`, color: '#c4a4d8', whiteSpace: 'nowrap' }}>{tile.sub}</span>}
        </span>
      </span>
      <span aria-hidden="true" style={{ font: `700 14px ${RAJ}`, color: '#a78bfa' }}>›</span>
    </button>
  );
}

const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');

// The three tabs. DONE is short for WHAT YOU'VE DONE, which its panel says in full.
const TABS = [
  { key: 'at', label: 'AT YOUR LEVEL' },
  { key: 'next', label: 'NEXT UNLOCK' },
  { key: 'done', label: 'DONE' },
];

export default function LevelView({ stats, name, sex, rusty = false, onBack, onHome, onChangeAvatar }) {
  const st = stats || { xp: 0, sessions: [] };
  // The week streak switch: the streak fact is the week streak.
  const [weeksOn] = useState(() => retentionOn('weeks'));
  const story = levelStory(st, weeksOn
    ? { weekStreak: weekStreakCount(Date.now(), Array.isArray(st.sessions) ? st.sessions : []), tier: getCurrentTier(st) }
    : { streak: getStreak(st), tier: getCurrentTier(st) });
  const t = story.tier;
  const avSex = String(sex || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const displayName = (name && String(name).trim()) ? String(name).trim().toUpperCase() : 'TRAINEE';
  const nx = story.next;
  const at = story.atYourLevel;

  // Land on the page heading, so a keyboard or screen-reader user starts at the
  // top of the new page instead of on the page body.
  const headingRef = useRef(null);
  const panelRef = useRef(null);
  const tabRefs = useRef({});
  const [tab, setTab] = useState('at');
  // A tile names a part of a panel to bring into view once that panel shows.
  const [jump, setJump] = useState(null);
  const baseId = useId();
  useEffect(() => { try { headingRef.current?.focus({ preventScroll: true }); } catch { /* nothing to focus */ } }, []);
  useEffect(() => {
    const box = panelRef.current;
    if (!box) return;
    const target = jump ? box.querySelector(`[data-jump="${jump}"]`) : null;
    const top = target ? Math.max(0, target.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 2) : 0;
    try { box.scrollTo({ top }); } catch { box.scrollTop = top; }
  }, [tab, jump]);

  const pick = (key) => { setTab(key); setJump(null); };
  // Arrow keys move along the tabs, as a tab list does.
  const onTabKey = (e) => {
    const i = TABS.findIndex((x) => x.key === tab);
    let n = null;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') n = (i + TABS.length - 1) % TABS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TABS.length - 1;
    if (n == null) return;
    e.preventDefault();
    pick(TABS[n].key);
    tabRefs.current[TABS[n].key]?.focus();
  };

  // The four stat tiles: each sums up a part of the page with the page's own
  // words and numbers, and opens the tab that tells the rest.
  const tiles = [
    { key: 'ladder', label: 'THE LADDER', value: `${t.name.toUpperCase()}${t.secret ? ' ★' : ''}`, sub: `LVL ${t.levels}`, color: t.color, tab: 'next', jump: 'ladder' },
    { key: 'means', label: story.levelTitle, value: `${fmt(story.xpInfo.levelFrom)}-${fmt(story.xpInfo.levelTo)}`, sub: 'XP', tab: 'at', jump: 'means' },
    { key: 'next', label: story.nextTitle, value: `${fmt(nx.xpToNext)} XP`, sub: `to LEVEL ${fmt(nx.nextLevel)}`, color: GOLD, tab: 'next', jump: 'next' },
    // XP is said whenever there is some, as the WHAT YOU'VE DONE facts do.
    { key: 'sessions', label: 'SESSIONS', value: fmt(story.sessions), sub: story.sessions > 0 || story.xp > 0 ? `${fmt(story.xp)} XP` : null, tab: 'done', jump: null },
  ];

  const tabId = (k) => `${baseId}-tab-${k}`;
  const panelId = (k) => `${baseId}-panel-${k}`;
  const off = (k) => k !== tab;

  return (
    <PhoneFrame useBrandBg>
      <CornerHUD color="rgba(168,85,247,0.3)" size={24} inset={12}/>
      {/* Same shell as the Profile overview: the page is one screen tall,
          above the tab bar. The avatar card, the tiles, the tabs and CHANGE
          AVATAR keep their size; the tab panel takes what is left and scrolls
          inside, with the shared ▾ MORE / ▴ UP pills, when it needs to. */}
      <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box', paddingBottom: 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))' }}>
        <TrainingHeader title="YOUR LEVEL" subtitle="Where you stand and what is next." onHome={onHome} showBack onBack={onBack}/>

        <div className="no-scrollbar" data-screen="level" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '10px 14px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>

          {/* The avatar card: portrait, name, level, rank, the promotion line and the XP bar */}
          <section aria-label="Your level" style={{ flex: 'none', position: 'relative', borderRadius: 16, overflow: 'hidden', border: `1.5px solid ${t.color}99`, background: `radial-gradient(ellipse at 18% 30%, ${t.color}3d, #0a0014 74%)`, padding: '11px 12px 10px', boxShadow: `0 0 30px -12px ${t.color}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* The art is about 2:3 and the secret tiers carry a title along the
                  bottom edge, so the box follows the image instead of cropping it. */}
              {/* `rusty` (POWER switch, from Profile): the RUSTY look on the portrait only. */}
              <div style={{ position: rusty ? 'relative' : undefined, flexShrink: 0, width: 76, minHeight: 111, borderRadius: 11, overflow: 'hidden', border: `2px solid ${t.color}`, background: '#0a0014', boxShadow: `0 0 22px -2px ${t.color}b3` }}>
                <RustyPortraitImage src={tierImage(t.id, avSex)} rusty={rusty} loading="eager" imgStyle={{ display: 'block', width: '100%', height: 'auto' }}/>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ font: `900 12px ${ORB}`, color: '#fff', letterSpacing: '0.05em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName}</div>
                <h1 ref={headingRef} tabIndex={-1} style={{ margin: '1px 0 0', outline: 'none', font: `900 28px ${ORB}`, color: GOLD, letterSpacing: '0.02em', lineHeight: 1.1, whiteSpace: 'nowrap', textShadow: '0 0 20px rgba(253,224,71,0.5), 0 0 40px rgba(168,85,247,0.35)' }}>{story.headline}</h1>
                <div style={{ display: 'inline-block', maxWidth: '100%', boxSizing: 'border-box', marginTop: 5, font: `800 9px ${ORB}`, color: t.color, letterSpacing: '0.1em', border: `1px solid ${t.color}99`, background: `${t.color}1a`, borderRadius: 99, padding: '4px 10px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{story.tierLabel}{t.secret ? ' ★' : ''}</div>
                {/* The promotion: the tier's own line for this level. */}
                <p style={{ margin: '6px 0 0', display: 'flex', gap: 6, alignItems: 'flex-start', font: `700 12px/1.3 ${RAJ}`, color: '#fff7c2' }}>
                  <span aria-hidden="true" style={{ flexShrink: 0, width: 15, height: 15, marginTop: 1, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', font: `900 8px ${ORB}`, color: '#0a0014', background: `linear-gradient(135deg,${GOLD},#f59e0b)`, boxShadow: '0 0 8px rgba(253,224,71,0.45)' }}>★</span>
                  <span>{story.promo}</span>
                </p>
              </div>
            </div>
            <div style={{ height: 7, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginTop: 10 }}>
              <div style={{ width: `${story.xpInfo.pct}%`, height: '100%', background: 'linear-gradient(90deg,#b06aff,#fde047)' }}/>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
              <span style={{ font: `600 11px ${RAJ}`, color: '#9a90b8' }}>{story.xpInfo.intoLabel}</span>
              <span style={{ font: `800 9.5px ${ORB}`, color: GOLD, letterSpacing: '0.04em' }}>{story.xpInfo.barLabel}</span>
            </div>
          </section>

          {/* The stat tiles, two by two */}
          <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 7 }}>
            {tiles.map((x) => <Tile key={x.key} tile={x} onOpen={(tl) => { setTab(tl.tab); setJump(tl.jump); }}/>)}
          </div>

          {/* The tabs: one panel at a time */}
          <div role="tablist" aria-label="About your level" onKeyDown={onTabKey} style={{ flex: 'none', display: 'flex', gap: 6 }}>
            {TABS.map((x) => {
              const on = x.key === tab;
              return (
                <button key={x.key} ref={(el) => { tabRefs.current[x.key] = el; }} type="button" role="tab" id={tabId(x.key)} aria-selected={on} aria-controls={panelId(x.key)} tabIndex={on ? 0 : -1}
                  onClick={() => pick(x.key)} style={{
                    flex: 1, minWidth: 0, minHeight: 44, padding: '0 4px', borderRadius: 10, cursor: 'pointer',
                    border: on ? `1.5px solid ${GOLD}` : '1px solid rgba(168,85,247,0.3)',
                    background: on ? 'rgba(253,224,71,0.1)' : 'rgba(12,2,24,0.82)',
                    boxShadow: on ? '0 0 12px -4px rgba(253,224,71,0.6)' : 'none',
                    font: `800 9px/1.2 ${ORB}`, letterSpacing: '0.06em', color: on ? GOLD : '#9a90b8',
                  }}>{x.label}</button>
              );
            })}
          </div>

          {/* The panel box: takes the room that is left and scrolls inside. */}
          <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 132, display: 'flex', flexDirection: 'column', borderRadius: 14, border: `1px solid ${t.color}55`, background: 'rgba(8,2,18,0.82)', overflow: 'hidden' }}>
            <div ref={panelRef} className="no-scrollbar" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '12px 14px 14px' }}>

              {/* AT YOUR LEVEL: Quick Mission and Combo Coach at this athlete's
                  level (the proof that the higher the level, the harder the
                  workouts), then what this exact level means. */}
              <div role="tabpanel" id={panelId('at')} aria-labelledby={tabId('at')} hidden={off('at')}>
                <section aria-label={at.title}>
                  <h2 style={SR_ONLY}>{at.title}</h2>
                  {at.rows.map((r, i) => <LevelRow key={r.key} row={r} first={i === 0}/>)}
                  <p style={{ margin: '8px 0 0', font: `600 11px/1.4 ${RAJ}`, color: '#9a90b8', textWrap: 'balance' }}>{at.note}</p>
                </section>
                <Part label={story.levelTitle} jump="means" color={t.color}>
                  <p style={{ margin: 0, font: `600 14px/1.4 ${RAJ}`, color: '#f5e9ff' }}>
                    <span style={{ color: '#c4a4d8' }}>{story.levelLineParts[0]}</span>{' '}
                    <span style={{ fontWeight: 700 }}>{story.levelLineParts[1]}</span>
                  </p>
                </Part>
              </div>

              {/* NEXT UNLOCK: the next workout cutoff, the next level and tier,
                  and the whole ladder. */}
              <div role="tabpanel" id={panelId('next')} aria-labelledby={tabId('next')} hidden={off('next')}>
                <section aria-label={at.nextTitle} data-at-level="next">
                  <h2 style={SR_ONLY}>{at.nextTitle}</h2>
                  <p style={{ margin: 0, font: `700 14px/1.4 ${RAJ}`, color: '#fff7c2', textWrap: 'balance' }}>{at.next.line}</p>
                </section>
                <Part label={story.nextTitle} jump="next" color={GOLD}>
                  <div style={{ font: `900 16px ${ORB}`, color: GOLD, letterSpacing: '0.02em' }}>{nx.xpLine}</div>
                  <div style={{ font: `600 13px/1.4 ${RAJ}`, color: '#f5e9ff', marginTop: 4 }}>{nx.paceLine}</div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, font: `600 13px/1.4 ${RAJ}`, color: '#c4a4d8', marginTop: 4 }}>
                    {nx.nextTier && <span aria-hidden="true" style={{ flexShrink: 0, width: 9, height: 9, borderRadius: '50%', marginTop: 5, background: nx.nextTier.color, boxShadow: `0 0 8px ${nx.nextTier.color}` }}/>}
                    <span>{nx.tierLine}</span>
                  </div>
                </Part>
                <Part label="THE LADDER" jump="ladder">
                  <Ladder nodes={story.ladder}/>
                  <div style={{ font: `600 11px ${RAJ}`, color: '#9a90b8', marginTop: 10, textAlign: 'center' }}>{story.ladderNote}</div>
                </Part>
              </div>

              {/* WHAT YOU'VE DONE: what the athlete has really done. */}
              <div role="tabpanel" id={panelId('done')} aria-labelledby={tabId('done')} hidden={off('done')}>
                <Part label={story.doneTitle} first>
                  <p style={{ margin: 0, font: `700 14px/1.4 ${RAJ}`, color: '#f5e9ff' }}>{story.recap}</p>
                  {story.facts.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 7, marginTop: 10 }}>
                      {story.facts.map((f) => <Fact key={f.key} label={f.label} value={f.value}/>)}
                    </div>
                  )}
                  {story.split.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div role="img" aria-label={story.split.map((x) => `${x.label} ${x.count}`).join(', ')} style={{ display: 'flex', height: 9, borderRadius: 99, overflow: 'hidden', gap: 2, background: 'rgba(255,255,255,0.05)' }}>
                        {story.split.map((x) => <div key={x.key} style={{ flex: x.count, minWidth: 4, background: x.color }}/>)}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 7 }}>
                        {story.split.map((x) => (
                          <span key={x.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, font: `700 11px ${RAJ}`, color: '#c4a4d8' }}>
                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: x.color }}/>{x.label} {x.count}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Part>
              </div>
            </div>
            <ScrollCue scrollRef={panelRef} watch={`${tab}|${story.tier?.label}`} itemSelector={null}/>
          </div>

          {/* Nothing is lost: the editor is one quiet tap away, always in view. */}
          <button type="button" onClick={onChangeAvatar} style={{ flex: 'none', alignSelf: 'center', minHeight: 44, padding: '0 20px', borderRadius: 11, cursor: 'pointer', background: 'transparent', border: '1px dashed rgba(168,85,247,0.45)', font: `800 10px ${ORB}`, color: '#c9a6ff', letterSpacing: '0.08em' }}>
            ⚔️ CHANGE AVATAR
          </button>
        </div>
      </div>
    </PhoneFrame>
  );
}
