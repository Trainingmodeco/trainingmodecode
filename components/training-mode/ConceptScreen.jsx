import { useMemo, useState } from 'react';
import SafeImage from './SafeImage';
import ProGateOverlay from './shared/ProGateOverlay';
import { proShown } from './data/entitlements';
import {
  featuredEntry, catchUpEntries, isFeatured, entryFor, vaultEntries, setPrefs, status, canPlay, rewardState, claimReward,
  fitTrainingDays, fitTotal, fightTotal, fitDayCfg, fightDayCfg, fmtEnd, daysLeft, windowState, fitDayExercises,
  settleConceptRun, runTarget, ladderState, ladderHit, ladderStep, arcadeGate, fitReplayable, fightReplayable,
} from './data/concepts';
import { addBonusXp } from './data/userStats';
import ModeTabs from './shared/ModeTabs';
import DisciplineTabs from './shared/DisciplineTabs';

// A concept drop's home: one page, three tabs — FIT (the weekly program),
// FIGHT (five days of called rounds), ARCADE (the 10-stage gauntlet). The
// sessions themselves run on the existing Fit player and Fight Focus timer;
// this page only shows the plan and hands the right cfg to them.
const H = "'Orbitron',sans-serif";
const B = "'Rajdhani',sans-serif";
const GOLD = '#fde047';
const MUTED = '#9a90b8';
// Every drop names its tiers the same way unless it sets its own.
const TIER_LABELS = { easy: 'ROOKIE', normal: 'NORMAL', hard: 'ELITE' };
const TABS = [
  { id: 'fit', label: 'FIT', color: '#b58cff' },
  { id: 'fight', label: 'FIGHT', color: '#60a5fa' },
  { id: 'arcade', label: 'ARCADE', color: GOLD },
];

const chip = (bg, border, color) => ({
  display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', padding: '4px 9px', borderRadius: 99,
  background: bg, border: `1px solid ${border}`, color, font: `800 8.5px ${H}`, letterSpacing: '0.14em',
});

// A day the athlete can start (the next one, or one already done) is a
// button: tapping it picks that day for the START / REPLAY button below.
function DayRow({ n, label, focus, body, state, accent, active, onPick, replay }) {
  const done = state === 'done', next = state === 'next', rest = state === 'rest', locked = state === 'locked';
  const Tag = onPick ? 'button' : 'div';
  return (
    // The row's own text is its accessible name; only a replayable row toggles.
    <Tag {...(onPick ? { type: 'button', onClick: onPick, ...(replay ? { 'aria-pressed': !!active } : {}) } : {})} style={{
      display: 'flex', gap: 10, alignItems: 'stretch', borderRadius: 12, padding: '10px 12px', width: '100%', textAlign: 'left',
      color: 'inherit', font: 'inherit', cursor: onPick ? 'pointer' : 'default',
      background: active ? 'rgba(40,24,8,0.9)' : 'rgba(14,4,28,0.86)', opacity: rest || locked ? 0.6 : 1,
      border: `1px solid ${active ? GOLD : 'rgba(168,85,247,0.28)'}`, boxShadow: active ? '0 0 18px rgba(253,224,71,0.18)' : 'none',
    }}>
      <div style={{
        flex: '0 0 38px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRadius: 9,
        background: done ? 'rgba(34,197,94,0.18)' : next ? 'rgba(253,224,71,0.16)' : 'rgba(168,85,247,0.14)',
        border: `1px solid ${done ? 'rgba(34,197,94,0.6)' : next ? GOLD : 'rgba(168,85,247,0.4)'}`,
      }}>
        <div style={{ font: `800 6.5px ${H}`, letterSpacing: '0.14em', color: '#c4b5fd' }}>{typeof n === 'number' ? 'DAY' : ''}</div>
        <div style={{ font: `900 16px ${H}`, color: done ? '#86efac' : next ? GOLD : '#e9d5ff' }}>{done ? '✓' : locked ? '🔒' : n}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
          <div style={{ font: `900 12px ${H}`, letterSpacing: '0.05em', color: '#fff' }}>{label}</div>
          <div style={{ font: `800 7.5px ${H}`, letterSpacing: '0.14em', color: active ? GOLD : accent || MUTED, whiteSpace: 'nowrap' }}>{replay && active ? '↻ REPLAY' : focus}</div>
        </div>
        <div style={{ font: `600 11.5px ${B}`, color: '#bfb2da', marginTop: 3, lineHeight: 1.3 }}>{body}</div>
      </div>
    </Tag>
  );
}

// The week at a glance, folded (owner, 2026-12-01: the page fits one screen):
// one cell per day (✓ done, the gold one next, dim for rest), and a tap opens
// every day's row. Folded, the page shows only the day START runs.
function WeekStrip({ days, open, onToggle, label }) {
  return (
    <button type="button" data-ui="concept-week" aria-expanded={open ? 'true' : 'false'} onClick={onToggle}
      aria-label={open ? `Fold the week: ${label}` : `Show every day: ${label}`} style={{
        display: 'flex', alignItems: 'center', gap: 5, width: '100%', minHeight: 44, padding: '6px 8px', marginBottom: 7, borderRadius: 12,
        cursor: 'pointer', background: 'rgba(14,4,28,0.86)', border: '1px solid rgba(168,85,247,0.28)', color: '#fff',
      }}>
      {days.map(d => {
        const done = d.state === 'done', next = d.state === 'next', rest = d.state === 'rest';
        return (
          <span key={d.n} aria-hidden="true" style={{
            flex: 1, minWidth: 0, height: 30, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center',
            font: `900 11px ${H}`, opacity: rest ? 0.5 : 1,
            background: d.active ? 'rgba(253,224,71,0.18)' : done ? 'rgba(34,197,94,0.16)' : 'rgba(168,85,247,0.12)',
            border: `1px solid ${d.active ? GOLD : done ? 'rgba(34,197,94,0.55)' : next ? 'rgba(253,224,71,0.5)' : 'rgba(168,85,247,0.35)'}`,
            color: d.active ? GOLD : done ? '#86efac' : '#e9d5ff',
          }}>{done ? '✓' : rest ? '–' : d.n}</span>
        );
      })}
      <span style={{ flexShrink: 0, marginLeft: 4, font: `800 8.5px ${H}`, letterSpacing: '0.12em', color: '#c4b5fd', whiteSpace: 'nowrap' }}>{open ? 'FOLD ▴' : 'ALL ▾'}</span>
    </button>
  );
}

export default function ConceptScreen({ conceptId, initialTab = 'fit', onBack, onStartFit, onStartFight, onPaywall, onOpenGauntlet }) {
  // No id: the featured drop, else a free catch-up (still free, no longer featured).
  const entry = useMemo(() => (conceptId ? entryFor(conceptId) : featuredEntry() || catchUpEntries()[0] || null), [conceptId]);
  const [tab, setTab] = useState(initialTab);
  // A run day counts once its run shows up in the run log — check on open.
  const [progress, setProgress] = useState(() => (entry ? settleConceptRun(entry.concept.id) : null));
  const [gate, setGate] = useState(false);
  const [claimed, setClaimed] = useState(null);
  // A finished day picked for a replay, per tab (null = the next day).
  const [pick, setPick] = useState({ fit: null, fight: null });
  // The week's day rows, folded behind the strip until asked for.
  const [weekOpen, setWeekOpen] = useState(false);

  if (!entry) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: MUTED, font: `700 11px ${H}`, letterSpacing: '0.16em' }}>
        NO CONCEPT DROP RIGHT NOW
      </div>
    );
  }
  const c = entry.concept;
  const st = status(c, progress);
  const win = windowState(entry);
  const reward = rewardState(entry, Date.now(), progress);
  const tier = progress.tier || 'normal';
  const play = canPlay(entry, Date.now(), progress);
  const prefs = (p) => setProgress(setPrefs(c.id, p));

  const guard = (fn) => () => { if (!play) { setGate(true); return; } fn(); };
  const fitPick = fitReplayable(c, pick.fit, progress) && pick.fit !== st.fitNext ? pick.fit : null;
  const fightPick = fightReplayable(c, pick.fight, progress) && pick.fight !== st.fightNext ? pick.fight : null;
  const startFit = guard(() => onStartFit?.(fitDayCfg(c, { tier, home: progress.home, day: fitPick })));
  const startFight = guard(() => onStartFight?.(fightDayCfg(c, { tier, day: fightPick }), c.fight.discipline));
  const pickDay = (kind, i) => setPick(p => ({ ...p, [kind]: p[kind] === i ? null : i }));
  const claim = () => {
    const xp = addBonusXp(c.reward.xp);
    setProgress(claimReward(c.id));
    setClaimed(xp);
  };

  const trainDays = fitTrainingDays(c);
  const ladders = ladderState(c, { tier, progress });
  let trainIdx = -1;
  const fitRows = c.fit.days.map((d, i) => {
    if (d.rest) return { n: i + 1, state: 'rest', node: <DayRow key={i} n={i + 1} label={d.label} focus={d.focus} body={d.intro} state="rest" /> };
    trainIdx += 1;
    const doneThisWeek = (progress.fitDone % trainDays.length) > trainIdx || st.fitComplete;
    const state = doneThisWeek ? 'done' : st.fitNext === trainIdx ? 'next' : '';
    const k = trainIdx;
    const isNext = st.fitNext === k;
    const tap = {
      active: fitPick != null ? fitPick === k : isNext,
      replay: !isNext && fitReplayable(c, k, progress),
      onPick: isNext ? () => setPick(p => ({ ...p, fit: null })) : fitReplayable(c, k, progress) ? () => pickDay('fit', k) : undefined,
    };
    if (d.run) {
      const t = runTarget(c, d, tier, st.fitWeek);
      return { n: i + 1, state, active: tap.active, node: <DayRow key={i} n={i + 1} label={d.label} focus={d.focus} state={state} {...tap} body={`${t.goal} ${t.unit} in Cardio Mode this week · ${d.intro}`} /> };
    }
    return { n: i + 1, state, active: tap.active, node: <DayRow key={i} n={i + 1} label={d.label} focus={d.focus} state={state} {...tap} body={fitDayExercises(c, k, { tier, home: progress.home, progress }).map(e => e.name).join(' · ')} /> };
  });
  const fightInWeek = st.fightComplete ? c.fight.days.length : progress.fightDone % c.fight.days.length;
  // Fight days stay short: the day and what it trains. The rounds and combos
  // are called on the timer.
  const fightRows = c.fight.days.map((d, i) => {
    const isNext = i === st.fightNext;
    const can = fightReplayable(c, i, progress);
    const active = fightPick != null ? fightPick === i : isNext;
    const state = i < fightInWeek ? 'done' : isNext ? 'next' : '';
    return { n: i + 1, state, active, node: (
      <DayRow key={i} n={i + 1} label={d.label} focus={`${d.rounds.length} ROUNDS`} accent="#93c5fd"
        state={i < fightInWeek ? 'done' : isNext ? 'next' : ''}
        active={fightPick != null ? fightPick === i : isNext} replay={!isNext && can}
        onPick={isNext ? () => setPick(p => ({ ...p, fight: null })) : can ? () => pickDay('fight', i) : undefined}
        body={(d.focus || '').toLowerCase().replace(/ · /g, ' · ')} />
    ) };
  });
  // Folded: only the day START runs (none once the program is done).
  const shown = (rows) => (weekOpen ? rows : rows.filter(r => r.active)).map(r => r.node);
  // The gauntlet opens after week 1 of Fit or Fight; stages follow workouts.
  const agate = arcadeGate(c, progress);
  const arcadeOpen = agate.open;

  const nextFitDay = st.fitNext != null ? trainDays[st.fitNext] : null;
  const nextFightDay = st.fightNext != null ? c.fight.days[st.fightNext] : null;
  const replayNote = 'Replays earn XP. Your progress stays where it is.';
  const cta = tab === 'fit'
    ? (fitPick != null ? { label: `↻ REPLAY ${trainDays[fitPick].label}`, onClick: startFit, note: replayNote }
      : st.fitComplete ? null : { label: `▶ START ${nextFitDay?.label || 'DAY'}`, onClick: startFit })
    : tab === 'fight'
      ? (fightPick != null ? { label: `↻ REPLAY DAY ${fightPick + 1} · ${c.fight.days[fightPick].label}`, onClick: startFight, note: replayNote }
        : st.fightComplete ? null : { label: `▶ START DAY ${(st.fightNext ?? 0) + 1} · ${nextFightDay?.label || ''}`, onClick: startFight })
      : null;
  // Shown under the day list once there is something to replay.
  const canReplay = tab === 'fit' ? progress.fitDone > 0 : progress.fightDone > 0;
  const tabColor = TABS.find(t => t.id === tab)?.color || GOLD;
  const vault = vaultEntries();
  // Other drops still in their free window (not this one): listed as free.
  const catchUps = catchUpEntries().filter(e => e.concept.id !== c.id);

  return (
    // The bottom room is the pinned START's (fixed, 192px up with its fade)
    // less the nav clearance the router already adds under a page that scrolls.
    <div style={{ position: 'relative', minHeight: '100dvh', background: '#07020f', color: '#fff', paddingBottom: cta ? (cta.note ? 104 : 74) : 0 }}>
      {/* hero */}
      <div className="cd-hero" style={{ position: 'relative', height: 196, overflow: 'hidden' }}>
        <SafeImage src={tab === 'fight' ? c.art.poster : c.art.wide} alt="" loading="eager" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 25%' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(7,2,15,.55),rgba(7,2,15,0) 30%,rgba(7,2,15,.45) 62%,#07020f 98%)' }} />
        <div style={{ position: 'absolute', top: 12, left: 14, right: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" onClick={onBack} aria-label="Back" style={{ width: 34, height: 34, borderRadius: 10, border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(0,0,0,0.35)', color: '#fff', fontSize: 18, cursor: 'pointer' }}>‹</button>
          <span style={chip(c.accent, c.accent, '#2a0034')}>◆ CONCEPT DROP</span>
          <span style={{ marginLeft: 'auto', ...chip('rgba(0,0,0,0.6)', 'rgba(253,224,71,0.35)', GOLD) }}>
            {win === 'live' ? `${isFeatured(entry) ? 'ENDS' : 'FREE TO'} ${fmtEnd(entry)} · ${daysLeft(entry)}D` : win === 'upcoming' ? 'PREVIEW · NOT RELEASED' : 'CONCEPT VAULT'}
          </span>
        </div>
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 10 }}>
          <div style={{ font: `900 34px ${H}`, lineHeight: 1, letterSpacing: '0.04em', textShadow: '0 2px 20px rgba(0,0,0,.8)' }}>{c.title}</div>
          <div style={{ font: `600 13px ${B}`, color: '#f5d0fe', marginTop: 4, textShadow: '0 1px 8px #000' }}>{c.tagline}</div>
        </div>
      </div>

      <div style={{ padding: '6px 16px 0' }}>
        {/* The same FIT MODE / FIGHT MODE tabs as the hubs, with sessions done. */}
        <ModeTabs active={tab === 'fight' ? 'fight' : 'fit'} onFit={() => setTab('fit')} onFight={() => setTab('fight')}
          subs={{ fit: `${progress.fitDone}/${fitTotal(c)}${st.fitComplete ? ' ✓' : ''}`, fight: `${progress.fightDone}/${fightTotal(c)}${st.fightComplete ? ' ✓' : ''}` }}
          style={{ marginBottom: 8 }}/>
        {tab === 'fight' && (
          <DisciplineTabs value={c.fight.discipline} onChange={() => {}} style={{ marginBottom: 10, pointerEvents: 'none' }}/>
        )}
        {/* Arcade: dimmed until week 1 of Fit or Fight is done. */}
        <button type="button" aria-label="Arcade gauntlet" disabled={!arcadeOpen} onClick={() => (play ? onOpenGauntlet?.(c.id) : setGate(true))} style={{
          width: '100%', marginBottom: 10, padding: '9px 12px', borderRadius: 12, cursor: arcadeOpen ? 'pointer' : 'default',
          display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left',
          background: arcadeOpen ? 'linear-gradient(90deg,rgba(253,224,71,0.16),rgba(40,6,60,.6))' : 'rgba(255,255,255,0.03)',
          border: `1.5px solid ${arcadeOpen ? GOLD : 'rgba(255,255,255,0.1)'}`, opacity: arcadeOpen ? 1 : 0.5,
        }}>
          <span style={{ font: `900 12px ${H}`, letterSpacing: '0.14em', color: arcadeOpen ? GOLD : '#bfb2da' }}>{arcadeOpen ? '▶' : '🔒'} ARCADE</span>
          <span style={{ font: `700 11px ${B}`, color: MUTED }}>{progress.cleared.length}/{c.arcade.stages.length} · {agate.allowed} open</span>
          <span style={{ marginLeft: 'auto', font: `700 10.5px ${B}`, color: arcadeOpen ? '#fde68a' : MUTED }}>{st.arcadeComplete ? '✓ cleared' : agate.nextNote || 'Open the gauntlet ›'}</span>
        </button>

        {reward === 'ready' && (
          <button type="button" onClick={claim} style={{ width: '100%', marginBottom: 10, padding: '11px 12px', borderRadius: 12, cursor: 'pointer', border: `1.5px solid ${GOLD}`, background: 'linear-gradient(90deg,rgba(120,20,140,.6),rgba(40,6,60,.85))', color: GOLD, font: `900 12px ${H}`, letterSpacing: '0.12em' }}>
            🏆 CLAIM {c.reward.title} · +{c.reward.xp} XP
          </button>
        )}
        {(reward === 'claimed' || claimed != null) && (
          <div style={{ marginBottom: 10, padding: '9px 12px', borderRadius: 12, border: '1px solid rgba(34,197,94,0.55)', background: 'rgba(34,197,94,0.12)', textAlign: 'center', font: `900 11px ${H}`, letterSpacing: '0.12em', color: '#86efac' }}>
            ✓ {c.reward.title} EARNED{claimed ? ` · +${claimed} XP` : ''}
          </div>
        )}
        {reward === 'expired' && (
          <div style={{ marginBottom: 10, font: `600 11.5px ${B}`, color: MUTED, textAlign: 'center' }}>All three done. The limited {c.reward.title} title ended with the drop.</div>
        )}

        {/* tier + (fit) gym/home */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6, marginBottom: 8 }}>
          {['easy', 'normal', 'hard'].map(t => (
            <button key={t} type="button" onClick={() => prefs({ tier: t })} style={{
              padding: '8px 0', borderRadius: 9, cursor: 'pointer', font: `800 10px ${H}`, letterSpacing: '0.12em',
              background: tier === t ? 'rgba(253,224,71,0.14)' : 'transparent', border: `1px solid ${tier === t ? GOLD : 'rgba(255,255,255,0.12)'}`, color: tier === t ? GOLD : '#bfb2da',
            }}>{(c.tierLabels?.[t] || TIER_LABELS[t]).toUpperCase()}</button>
          ))}
        </div>
        {tab === 'fit' && (
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {[[false, 'GYM'], [true, 'BODYWEIGHT']].map(([h, l]) => (
              <button key={l} type="button" onClick={() => prefs({ home: h })} style={{
                flex: 1, padding: '7px 0', borderRadius: 9, cursor: 'pointer', font: `800 9px ${H}`, letterSpacing: '0.12em',
                background: progress.home === h ? 'rgba(181,140,255,0.16)' : 'transparent', border: `1px solid ${progress.home === h ? '#b58cff' : 'rgba(255,255,255,0.12)'}`, color: progress.home === h ? '#e9d5ff' : '#9a90b8',
              }}>{l}</button>
            ))}
          </div>
        )}

        {tab === 'fit' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', margin: '2px 0 8px', font: `800 8px ${H}`, letterSpacing: '0.14em' }}>
              <span style={{ color: '#c4b5fd' }}>{st.fitComplete ? 'PROGRAM COMPLETE' : `WEEK ${st.fitWeek} OF ${c.fit.weeks}`}</span>
              <span style={{ color: MUTED }}>{c.fit.days.length - trainDays.length} REST DAYS · ~{c.fit.minutes} MIN</span>
            </div>
            <WeekStrip days={fitRows} open={weekOpen} onToggle={() => setWeekOpen(o => !o)} label={`week ${st.fitWeek} of ${c.fit.weeks}`}/>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>{shown(fitRows)}</div>
            {canReplay && weekOpen && <div style={{ marginTop: 7, font: `600 11px ${B}`, color: MUTED, textAlign: 'center' }}>Tap a finished day to do it again.</div>}
            {ladders.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div style={{ font: `800 8.5px ${H}`, letterSpacing: '0.16em', color: '#c4b5fd', marginBottom: 4 }}>SKILL LADDERS</div>
                <div style={{ font: `600 11px ${B}`, color: MUTED, marginBottom: 8 }}>{'Hit a rung\'s target twice and you move up. Tap ✓ after a session where you hit it.'}</div>
                {ladders.map(l => (
                  <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 10px', borderRadius: 10, border: '1px solid rgba(168,85,247,0.25)', background: 'rgba(20,8,36,0.6)', marginBottom: 6 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ font: `900 10px ${H}`, letterSpacing: '0.1em', color: '#e9d5ff' }}>{l.title.toUpperCase()} · RUNG {l.idx + 1}/{l.total}</div>
                      <div style={{ font: `700 12px ${B}`, color: '#fff', marginTop: 2 }}>{l.rung.name} <span style={{ color: GOLD }}>· {l.target}</span></div>
                      <div style={{ font: `600 10.5px ${B}`, color: MUTED, marginTop: 1 }}>{l.next ? `Next: ${l.next.name}` : 'Top rung'} · {'●'.repeat(l.hits)}{'○'.repeat(2 - l.hits)}</div>
                    </div>
                    <button type="button" aria-label={`Rung down: ${l.title}`} disabled={l.idx === 0} onClick={() => setProgress(ladderStep(c, l.id, -1, tier))} style={{ width: 34, height: 34, borderRadius: 9, border: '1px solid rgba(255,255,255,0.14)', background: 'transparent', color: '#bfb2da', font: `900 14px ${H}`, cursor: 'pointer', opacity: l.idx === 0 ? 0.35 : 1 }}>↓</button>
                    <button type="button" aria-label={`Hit the target: ${l.title}`} onClick={() => setProgress(ladderHit(c, l.id, tier))} style={{ height: 34, padding: '0 12px', borderRadius: 9, border: `1px solid ${GOLD}`, background: 'rgba(253,224,71,0.12)', color: GOLD, font: `900 10px ${H}`, letterSpacing: '0.1em', cursor: 'pointer' }}>✓ HIT</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        {tab === 'fight' && (
          <>
            <div style={{ margin: '2px 0 8px', font: `600 11.5px ${B}`, color: '#93a4c8' }}>
              {(c.fight.weeks || 1) > 1 && <b style={{ color: '#c4b5fd' }}>{st.fightComplete ? 'PROGRAM COMPLETE · ' : `WEEK ${st.fightWeek} OF ${c.fight.weeks} · `}</b>}
              {c.fight.discipline} · {c.fight.roundMin}:00 rounds · runs on the Fight Focus timer, the coach calls every round.
            </div>
            <WeekStrip days={fightRows} open={weekOpen} onToggle={() => setWeekOpen(o => !o)} label={`${c.fight.days.length} fight days`}/>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>{shown(fightRows)}</div>
            {canReplay && weekOpen && <div style={{ marginTop: 7, font: `600 11px ${B}`, color: MUTED, textAlign: 'center' }}>Tap a finished day to do it again.</div>}
          </>
        )}
        {catchUps.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ font: `800 8.5px ${H}`, letterSpacing: '0.16em', color: MUTED, marginBottom: 6 }}>FREE CATCH-UP</div>
            {catchUps.map(v => (
              <div key={v.concept.id} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid rgba(253,224,71,0.3)', marginBottom: 6, font: `900 11px ${H}`, color: '#fde68a' }}>{v.concept.title} · FREE UNTIL {fmtEnd(v)}</div>
            ))}
          </div>
        )}
        {vault.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ font: `800 8.5px ${H}`, letterSpacing: '0.16em', color: MUTED, marginBottom: 6 }}>CONCEPT VAULT{proShown() ? ' · PRO' : ''}</div>
            {vault.map(v => (
              <div key={v.concept.id} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid rgba(168,85,247,0.25)', marginBottom: 6, font: `900 11px ${H}`, color: '#e9d5ff' }}>{v.concept.title}</div>
            ))}
          </div>
        )}
      </div>

      {cta && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(64px + env(safe-area-inset-bottom,0px))', maxWidth: 440, margin: '0 auto', padding: '16px 16px 60px', background: 'linear-gradient(180deg,rgba(7,2,15,0),#07020f 22%)', zIndex: 5 }}>
          {cta.note && (
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
              <span style={{ padding: '4px 10px', borderRadius: 99, background: 'rgba(7,2,15,0.94)', border: '1px solid rgba(253,224,71,0.35)', font: `600 11px ${B}`, color: '#fde68a' }}>{cta.note}</span>
            </div>
          )}
          <button type="button" onClick={cta.onClick} style={{
            width: '100%', height: 52, borderRadius: 12, border: 0, cursor: 'pointer', color: '#1e1400',
            background: 'linear-gradient(180deg,#ffe574,#e7a52a)', boxShadow: `0 6px 0 #8a5a00,0 0 26px ${tabColor}55`,
            font: `900 13.5px ${H}`, letterSpacing: '0.14em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 12px',
          }}>{cta.label}</button>
        </div>
      )}

      <ProGateOverlay
        open={gate}
        title={`${c.title} IS IN THE CONCEPT VAULT`}
        body="Past concept drops stay playable with Pro. The current drop is always free."
        freeLine="Free: the current concept drop"
        proLine="Pro: every past drop in the vault, any time"
        onGoPro={() => { setGate(false); onPaywall?.(); }}
        onClose={() => setGate(false)}
      />
    </div>
  );
}
