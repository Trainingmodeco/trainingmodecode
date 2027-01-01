import { useState, useEffect, useRef, useMemo } from 'react';
import { QmGold, QmGhost } from './QmButtons';
import PhoneFrame from '../PhoneFrame';
import Embers from '../Embers';
import SafeImage from '../SafeImage';
import SharePromptModal from '../SharePromptModal';
import MissionIntegrityBanner from '../MissionIntegrityBanner';
import CardioFinisherSummaryCard from '../CardioFinisherSummaryCard';
import { Trophy, ChevronLeft } from 'lucide-react';
import { loadStats, getStreak, getLevel, getLevelProgress, getWeeklySessions } from '../data/userStats';
import { getCurrentTier, tierImage, sessionMode } from '../data/tiers';
import { loadProfile } from '../data/userProfile';
import { BETA_FEEDBACK_FORM_URL, openExternalUrl } from '../data/links';
import AchievementToast from './AchievementToast';
import { retentionOn } from '../data/retentionFlags';
import { takeEndScreenStrip, markEndScreenStrip, weekStreakCount } from '../data/weekStreakStore';
import WeekMomentStrip, { WeekMomentChip } from '../retention/ui/WeekMomentStrip';
import { settleNearMiss, noteAttempt } from '../data/nearMissStore';
import NearMissPanel from '../retention/ui/NearMissPanel';
import { takeReviveMoment, markPowerMoments, loadPower } from '../data/powerStore';
import ReviveLine from '../retention/ui/ReviveLine';
import { RustyPortraitImage } from '../retention/ui/RustyLook';
import { takeFinishedSession } from '../data/suggestCard';
import SuggestSheet from './SuggestSheet';
import useEndScreenCheer from './useEndScreenCheer';
import { pressable } from './press';

// Design 24f — shared Mission Complete screen for every mode. A celebratory
// medal hero with an animated XP count-up, a mode-tinted headline, a stat
// grid, an optional extra card (round recap / muscle chips), the shared
// YOUR PROGRESS roundup, and per-mode CTAs. One look across the whole app.
const GOLD = '#fde047';

const mcCSS = `
@keyframes mc-medal-pulse {
  0%, 100% { transform: scale(1); box-shadow: 0 0 22px var(--mc-glow-a), 0 0 44px var(--mc-glow-b); }
  50%      { transform: scale(1.05); box-shadow: 0 0 30px var(--mc-glow-a), 0 0 60px var(--mc-glow-b); }
}
@keyframes mc-rays-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes mc-pop { 0% { transform: scale(0.6); opacity: 0; } 60% { transform: scale(1.08); } 100% { transform: scale(1); opacity: 1; } }
/* One screen (owner, 2026-12-09): the column is the screen's height and stops
   above the BETA / resume row over the tab bar (the router's locked frame adds
   no padding of its own). The badge is the piece that gives way: it keeps its
   size while the stack fits and shrinks (never under 52px) when it does not.
   Every other card keeps its height. */
.mc-col { display: flex; flex-direction: column; height: 100dvh; box-sizing: border-box;
  padding-bottom: calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px)); }
.mc-top { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.mc-top > * { flex-shrink: 0; }
.mc-hero { display: contents; }
.mc-hero > * { flex-shrink: 0; align-self: center; text-align: center; }
.mc-hero > .mc-hero-badge { flex: 0 1 auto; min-height: 52px; }
.mc-hero > :last-child { margin-bottom: 8px; }
.mc-more { display: flex; flex-direction: column; gap: 6px; }
/* Content sits well down from the top; badge is a big, prominent emblem. */
.mc-top { padding: 64px 16px 0; }
.mc-hero-badge { height: 160px; }
/* Short phones can't hold the full stack above the tab bar with a big badge —
   pull the top in and shrink the badge. The round recap (or the chips) shows
   on every phone (owner, 2026-11-23). Only the beta-feedback link is left
   out: the BETA pill is on every screen. Under 812px tall the badge sits
   near the top (the back button is in the corner, clear of it), the cards
   pack a little tighter and the quieter buttons share a row, two by two. */
@media (max-height: 812px) {
  .mc-top { padding: 10px 16px 0; }
  .mc-hero-badge { height: 128px; }
  .mc-beta { display: none !important; }
  .mc-top > [data-mc-gap] { margin-bottom: 5px !important; }
  .mc-more { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .mc-more > button:last-of-type:nth-of-type(odd) { grid-column: 1 / -1; }
  .mc-more > button { font-size: 10px !important; letter-spacing: 0.06em !important; padding: 0 6px !important; line-height: 1.15; }
  .mc-card { padding: 7px 12px !important; }
  .mc-card .mc-row { margin-bottom: 5px !important; }
  .mc-top [data-ui="integrity-banner"] { margin-bottom: 0 !important; }
}
/* 360 x 640: the badge may go down to 40px, and the cards, the stat tiles and
   the buttons tighten a little more (every button stays 36px or more). */
@media (max-height: 700px) {
  .mc-top { padding: 6px 16px 0; }
  .mc-hero-badge { height: 104px; }
  .mc-hero > .mc-hero-badge { min-height: 40px; }
  .mc-top > [data-mc-gap] { margin-bottom: 4px !important; }
  .mc-top [data-ui="integrity-banner"] { padding-top: 5px !important; padding-bottom: 5px !important; }
  .mc-top [data-ui="mc-stats"] > div { padding-top: 5px !important; padding-bottom: 5px !important; }
  .mc-card { padding: 5px 12px !important; }
  .mc-card .mc-row { margin-bottom: 3px !important; }
  .mc-recap-rows { gap: 2px !important; }
  .mc-primary { height: 40px !important; }
  .mc-more > button { height: 36px !important; }
}
/* compact (the Just Train, Fight Focus and Combo Coach end screens, which carry the most cards:
   the round recap, the score board line, the week strip, the share row): one screen at every
   size with every retention switch on (2026-12-13). On a tall phone they take the 812px look
   above (the badge near the top, the cards a little tighter, the quieter buttons two by two);
   under 700px the rules above already apply. */
@media (min-height: 701px) {
  .mc-compact .mc-top { padding: 10px 16px 0; }
  .mc-compact .mc-hero-badge { height: 128px; }
  .mc-compact .mc-beta { display: none !important; }
  .mc-compact .mc-top > [data-mc-gap] { margin-bottom: 5px !important; }
  .mc-compact .mc-more { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .mc-compact .mc-more > button:last-of-type:nth-of-type(odd) { grid-column: 1 / -1; }
  .mc-compact .mc-more > button { font-size: 10px !important; letter-spacing: 0.06em !important; padding: 0 6px !important; line-height: 1.15; }
  .mc-compact .mc-card { padding: 7px 12px !important; }
  .mc-compact .mc-card .mc-row { margin-bottom: 5px !important; }
  .mc-compact .mc-top [data-ui="integrity-banner"] { margin-bottom: 0 !important; }
}
@media (max-height: 700px) {
  .mc-compact .mc-top > [data-mc-gap] { margin-bottom: 3px !important; }
  .mc-compact .mc-card { padding: 4px 12px !important; }
  .mc-compact .mc-hero > .mc-hero-badge { min-height: 28px; }
  .mc-compact .mc-share-row button { height: 36px !important; }
  .mc-compact .rcm-more.rcm-side { min-height: 40px; }
}
`;

function Stat({ value, label, color = '#fff', highlight }) {
  return (
    <div style={{ background: highlight ? 'rgba(253,224,71,0.08)' : 'rgba(8,2,18,0.88)', border: `1px solid ${highlight ? 'rgba(253,224,71,0.4)' : 'rgba(168,85,247,0.25)'}`, borderRadius: 10, padding: '8px 10px', textAlign: 'center' }}>
      <div style={{ font: "900 17px 'Orbitron',sans-serif", color }}>{value}</div>
      <div style={{ font: "600 7.5px 'Orbitron',sans-serif", color: highlight ? '#facc15' : '#c4a4d8', letterSpacing: '0.08em', marginTop: 1 }}>{label}</div>
    </div>
  );
}

// Animated XP count-up.
function useCountUp(target, ms = 900) {
  const [n, setN] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(target * eased));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, ms]);
  return n;
}

// Item 9 — the four outcomes every mode can now end on. `fail` and
// `validation_failed` use the same colour language as the Arcade overlay
// (red / amber) so an outcome reads the same wherever it appears.
const VARIANT = {
  success:           { label: 'MISSION COMPLETE',  accent: '#fde047', eyebrowColor: '#facc15', glow: 'rgba(253,224,71,0.45)', pulse: true  },
  partial:           { label: 'GOOD EFFORT',       accent: '#a855f7', eyebrowColor: '#c9a6ff', glow: 'rgba(168,85,247,0.40)', pulse: false },
  fail:              { label: 'MISSION FAILED',    accent: '#ef4444', eyebrowColor: '#fca5a5', glow: 'rgba(239,68,68,0.40)',  pulse: false },
  validation_failed: { label: 'VALIDATION FAILED', accent: '#f59e0b', eyebrowColor: '#fcd34d', glow: 'rgba(245,158,11,0.40)', pulse: false },
  // A session the athlete chose to stop before anything was done. Not a
  // failure: no red, no failure art, just a quiet card that says it ended.
  ended:             { label: 'SESSION ENDED',     accent: '#a8b3c7', eyebrowColor: '#cbd5e1', glow: 'rgba(148,163,184,0.28)', pulse: false },
};

export default function MissionComplete({
  variant = 'success',      // 'success' | 'partial' | 'fail' | 'validation_failed' | 'ended'
  eyebrow,                  // optional override for the ◈ … ◈ line
  title,
  subtitle,
  accent = GOLD,
  xp = 0,
  integrityResult,
  stats = [],               // [{ value, label, color, highlight }]
  extra = null,             // optional ReactNode (recap / chips), under the summary
  summary = null,           // optional ReactNode right under the stats (Quick
                            // Mission SOLO's round splits). Both show on every phone.
  cardioResult,
  shareData,
  heroImage,                // badge art for a completed session
  partialBadge,             // badge art for a stopped/partial (GOOD EFFORT) session
  onHero,                   // optional: tap the badge to leave (e.g. arcade → saga select)
  onBack,                   // beta TM-16: optional pinned top-left back — the body CTAs
                            // sit below the fold on short phones, so every completion
                            // screen gets a header-level way out
  failReason,               // engine's guidance line, shown on fail / validation_failed
  achievements = [],        // item 10b — newly unlocked, shown as a toast on top
  actions = [],             // [{ label, onClick, kind: 'primary'|'secondary'|'ghost', role?: 'retry'|'home' }]
  ctas = null,              // optional ReactNode drawn in place of the actions' buttons
  raised = false,           // Quick Mission's raised buttons (shared/QmButtons) for the actions; off = as before
                            // (the Fit looks' end screen, in the Fit kit's buttons)
  board = null,             // the world score board (switch `scores`): the session's
                            // board slot (retention/ui/ScoreBoardSlot), drawn under the
                            // summary; App hands one only with the switch on
  nearMiss = null,          // retention feature 3 (switch `nearMiss`): this session's facts
                            // { key, token, unit, done, total, outcome, boss?, maxEffort?,
                            //   onRetry, onLeave, retryLabel? } (data/nearMissStore), or a
                            // settled { miss, gate, show } (the gallery)
  cheer = true,             // the coach's recorded cheer on a real finish (shared/useEndScreenCheer)
  compact = false,          // the fight end screens (SessionSummary): the tighter look at every
                            // height, the week strip's title as a chip in YOUR PROGRESS's
                            // header, the share card as one row (see .mc-compact)
}) {
  const v = VARIANT[variant] || VARIANT.success;
  const failed = variant === 'fail' || variant === 'validation_failed';
  const ended = variant === 'ended';
  // Nothing was earned: the failure variants and a session stopped at the start.
  const unpaid = failed || ended;
  // `partial` still drives the muted layout (no rays, no pulse, ribbon badge);
  // the failure variants and an ended session share that quieter treatment.
  const partial = variant === 'partial' || unpaid;
  const label = eyebrow || v.label;
  // A win uses the accent it was handed (modes have their own gold/violet); the
  // failure variants force their own so red always reads as red.
  const tone = unpaid ? v.accent : (accent || v.accent);
  // Each variant shows its own emblem: the MISSION COMPLETE badge on a win, the
  // GOOD EFFORT badge on a stopped session. Failure reuses the Arcade art the
  // app already ships. No art → the medal.
  const badge = variant === 'fail' ? '/static/arcade/mission-failure.webp'
    : variant === 'validation_failed' ? '/static/arcade/validation-fail.webp'
    : ended ? null
    : partial ? partialBadge : heroImage;
  const displayXp = useCountUp(xp);
  // A finished workout (MISSION COMPLETE / GOOD WORK) gets the coach's cheer as
  // the count-up starts: audio only, never on a stop, a failure or an END.
  useEndScreenCheer(cheer && variant === 'success');

  // Retention feature 1 (week streak switch): the one quiet strip in YOUR
  // PROGRESS when this session filled a training day, completed the week,
  // earned a freeze or paid Today's Bout's bonus. Worked out once, marked shown.
  // A cardio finisher (cardioResult) banked a Cardio row of its own after the session's.
  const [weeksOn] = useState(() => retentionOn('weeks'));
  const [weekStrip] = useState(() => (!unpaid && weeksOn ? takeEndScreenStrip(Date.now(), { finisher: !!cardioResult }) : null));
  useEffect(() => { markEndScreenStrip(weekStrip); }, [weekStrip]);

  // POWER (switch on): the first valid finished session after the fighter
  // was low or RUSTY shows one REVIVED line, once per revive. A session that
  // earned nothing leaves a RUSTY fighter rusty, and the portrait says so.
  const [powerOn] = useState(() => retentionOn('power'));
  const [revive] = useState(() => (!unpaid && powerOn ? takeReviveMoment(Date.now(), { finisher: !!cardioResult }) : null));
  useEffect(() => { if (revive) markPowerMoments([revive.id]); }, [revive]);
  const [rusty] = useState(() => powerOn && loadPower().state === 'rusty');

  // Retention feature 3 (near-miss switch): on a partial or failed end, how
  // close it came and RETRY / COME BACK FRESH TOMORROW, under the stats; on a
  // session ended with nothing done (the quiet SESSION ENDED card), what was
  // left. Worked out once; a finished, valid session counts as one try at its
  // stage or session today (one with nothing done never does).
  // With the panel up, it is the screen's retry and its way home: the screen's
  // own retry and home buttons step aside and its main button goes quiet.
  const [nearMissOn] = useState(() => retentionOn('nearMiss'));
  const [nm] = useState(() => (!nearMiss ? null : nearMiss.gate ? nearMiss : nearMissOn ? settleNearMiss(nearMiss) : null));
  useEffect(() => { if (nm && nm !== nearMiss) noteAttempt(nm); }, [nm]); // eslint-disable-line react-hooks/exhaustive-deps
  const showNearMiss = !!nm?.show;
  // The after-workout card (data/suggestCard): the finished session App handed
  // over (only with the card on), taken once. Only on a win, never with the
  // near-miss panel up; a finished cardio add-on counts as cardio done.
  const [suggest] = useState(() => takeFinishedSession());
  const suggestFor = useMemo(() => (suggest && variant === 'success' && !showNearMiss ? { ...suggest, cardioDone: !!(suggest.cardioDone || cardioResult?.completed) } : null), [suggest, variant, showNearMiss, cardioResult]);
  const shownActions = showNearMiss
    ? actions.filter((a) => a.role !== 'retry' && a.role !== 'home').map((a) => (a.kind === 'primary' ? { ...a, kind: 'secondary' } : a))
    : actions;
  // The quieter buttons (secondary, then ghost, in their order): one column,
  // or two by two on a shorter phone (.mc-more).
  const quietActions = shownActions.filter((a) => a.kind === 'ghost' || a.kind === 'secondary');

  const [stats0] = useState(() => loadStats());
  // The share card's streak: the week streak with the switch on (WEEK STREAK on the card).
  const streak = weeksOn ? weekStreakCount(Date.now(), stats0.sessions) : getStreak(stats0);
  const level = getLevel(stats0.xp);
  const lp = getLevelProgress(stats0.xp);
  const sex = String(loadProfile()?.sex || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const tier = getCurrentTier(stats0);
  // With the week streak on, Today's Bout's bonus row is an award, not a
  // session or a mode of its own (tiers.sessionMode 'bonus').
  const weekSess = weeksOn ? getWeeklySessions(stats0).filter((s) => sessionMode(s) !== 'bonus') : getWeeklySessions(stats0);
  const weekXp = (weeksOn ? getWeeklySessions(stats0) : weekSess).reduce((a, s) => a + (s.xpEarned || 0), 0);
  const weekModes = new Set(weekSess.map(s => s.type)).size;
  const pct = lp.needed ? Math.round((lp.current / lp.needed) * 100) : 100;

  const glowA = unpaid ? v.glow : partial ? 'rgba(168,85,247,0.4)' : hexA(tone, 0.5);
  const glowB = unpaid ? hexA(tone, 0.18) : partial ? 'rgba(168,85,247,0.18)' : hexA(tone, 0.22);

  return (
    <PhoneFrame useBrandBg>
      <style dangerouslySetInnerHTML={{ __html: mcCSS }}/>
      {achievements.length > 0 && <AchievementToast unlocked={achievements}/>}
      <Embers count={5}/>
      <div className={compact ? 'mc-col mc-compact' : 'mc-col'} style={{ position: 'relative', zIndex: 10 }}>
        {onBack && (
          <button onClick={onBack} aria-label="Back" style={{
            position: 'absolute', top: 10, left: 10, zIndex: 20,
            background: 'rgba(8,2,18,0.55)', border: '1px solid rgba(168,85,247,0.3)',
            borderRadius: 10, padding: 8, color: '#f5e9ff',
            display: 'flex', alignItems: 'center', cursor: 'pointer',
          }}>
            <ChevronLeft size={20}/>
          </button>
        )}
        {/* LT-5 — no scroll container of our own: ScreenRouter already scrolls
            and already reserves 110px under every screen for the tab bar. The
            old minHeight:100dvh + 12dvh padding here double-counted that and
            left the screen scrollable past its own content. */}
        {/* GOOD EFFORT (partial) and MISSION COMPLETE (success) share one
            layout — same top spacing (.mc-top) and badge size (.mc-hero-badge,
            both responsive) — so every outcome screen reads at the same scale. */}
        <div className="mc-top">

          {/* Medal hero */}
          <div className="mc-hero">
            {badge ? (
              // Mode badge art (transparent PNG/WebP) — a ~1.2in emblem sized via
              // .mc-hero-badge; a soft accent glow grounds it and a pop plays it in.
              <div {...pressable(onHero, 'Continue')} className="mc-hero-badge" style={{ position: 'relative', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'mc-pop 0.5s ease both', cursor: onHero ? 'pointer' : 'default' }}>
                {/* maxWidth keeps wide emblems (GOOD EFFORT ribbon) in the same
                    visual footprint as the square badges — every trophy renders
                    at a similar size. */}
                <SafeImage src={badge} alt="" style={{ height: '100%', width: 'auto', maxWidth: 210, objectFit: 'contain', filter: `drop-shadow(0 0 16px ${hexA(tone, 0.45)}) drop-shadow(0 4px 10px rgba(0,0,0,0.5))` }}/>
              </div>
            ) : (
            <div style={{ position: 'relative', width: 76, height: 76, marginBottom: 6, flexShrink: 0 }}>
              {!partial && (
                <div aria-hidden style={{ position: 'absolute', inset: -14, borderRadius: '50%', background: `conic-gradient(from 0deg, transparent 0deg, ${hexA(tone, 0.28)} 20deg, transparent 40deg, transparent 180deg, ${hexA(tone, 0.28)} 200deg, transparent 220deg)`, animation: 'mc-rays-spin 9s linear infinite', filter: 'blur(1px)' }}/>
              )}
              <div style={{
                position: 'relative', width: 76, height: 76, borderRadius: '50%',
                background: 'radial-gradient(circle at 50% 35%, rgba(30,10,50,0.95), rgba(8,2,18,0.95))',
                border: `2px solid ${unpaid ? tone : partial ? 'rgba(168,85,247,0.5)' : tone}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                ['--mc-glow-a']: glowA, ['--mc-glow-b']: glowB,
                animation: partial ? 'none' : 'mc-medal-pulse 2.5s ease-in-out infinite',
              }}>
                <Trophy size={36} color={unpaid ? tone : partial ? '#b06aff' : tone} strokeWidth={1.6}/>
              </div>
            </div>
            )}
            <div style={{ flexShrink: 0, font: "700 7px 'Press Start 2P',monospace", color: v.eyebrowColor, letterSpacing: '0.16em', marginBottom: 4 }}>◈ {label} ◈</div>
            <div style={{ flexShrink: 0, font: "900 18px 'Orbitron',sans-serif", color: '#fff', letterSpacing: '0.03em', textAlign: 'center', lineHeight: 1.08 }}>{title}</div>
            {subtitle && <div style={{ flexShrink: 0, font: "600 9.5px 'Rajdhani',sans-serif", color: '#c4a4d8', marginTop: 2, textAlign: 'center' }}>{subtitle}</div>}
            {unpaid && failReason && (
              <div style={{ flexShrink: 0, font: "500 10px 'Rajdhani',sans-serif", color: hexA(tone, 0.85), marginTop: 5, textAlign: 'center', maxWidth: 260, lineHeight: 1.45 }}>{failReason}</div>
            )}
          </div>

          {integrityResult && <div data-mc-gap="" style={{ marginBottom: 6 }}><MissionIntegrityBanner integrityResult={integrityResult}/></div>}

          {/* XP + session stats, one row (LT-5). The XP hero card used to sit
              above the stat grid saying much the same thing; merged, it costs a
              third of the height. */}
          <div data-ui="mc-stats" data-mc-gap="" style={{ display: 'grid', gridTemplateColumns: `repeat(${1 + stats.length}, 1fr)`, gap: 7, marginBottom: 6, animation: 'mc-pop 0.5s ease both' }}>
            <div style={{ borderRadius: 10, border: `1px solid ${hexA(tone, 0.45)}`, background: `linear-gradient(135deg, ${hexA(tone, 0.14)}, rgba(8,2,18,0.6))`, padding: '8px 10px', textAlign: 'center' }}>
              <div style={{ font: "900 17px 'Orbitron',sans-serif", color: tone, textShadow: `0 0 14px ${hexA(tone, 0.5)}` }}>{unpaid ? '0' : `+${displayXp}`}</div>
              <div style={{ font: "600 7.5px 'Orbitron',sans-serif", color: v.eyebrowColor, letterSpacing: '0.08em', marginTop: 1 }}>{unpaid ? 'NO XP AWARDED' : 'XP EARNED'}</div>
            </div>
            {stats.map((s, i) => <Stat key={i} {...s}/>)}
          </div>

          {showNearMiss && (
            <div data-mc-gap="" style={{ marginBottom: 6 }}>
              <NearMissPanel miss={nm.miss} gate={nm.gate} onRetry={nearMiss?.onRetry} retryLabel={nearMiss?.retryLabel} onLeave={nearMiss?.onLeave} raised={raised}/>
            </div>
          )}
          {summary && <div data-mc-gap="" style={{ marginBottom: 6 }}>{summary}</div>}
          {board && <div data-mc-gap="" style={{ marginBottom: 6 }}>{board}</div>}
          {extra && <div className="mc-extra" data-mc-gap="" style={{ marginBottom: 6 }}>{extra}</div>}

          <CardioFinisherSummaryCard cardioResult={cardioResult}/>

          {/* Your progress */}
          <div className="mc-card" data-mc-gap="" style={{ background: 'rgba(8,2,18,0.88)', border: '1px solid rgba(176,106,255,0.3)', borderRadius: 11, padding: '9px 12px', marginBottom: 6 }}>
            {compact && weekStrip?.moment ? (
              <div className="mc-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '4px 8px', marginBottom: 7 }}>
                <span style={{ font: "700 8px 'Orbitron',sans-serif", color: '#b06aff', letterSpacing: '0.16em' }}>YOUR PROGRESS</span>
                <WeekMomentChip moment={weekStrip.moment}/>
              </div>
            ) : <div className="mc-row" style={{ font: "700 8px 'Orbitron',sans-serif", color: '#b06aff', letterSpacing: '0.16em', marginBottom: 7 }}>YOUR PROGRESS</div>}
            <div className="mc-row" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 7 }}>
              <div style={{ position: rusty ? 'relative' : undefined, width: 30, height: 30, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(253,224,71,0.5)', flexShrink: 0 }}>
                <RustyPortraitImage src={tierImage(tier.id, sex)} rusty={rusty} imgStyle={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%' }}/>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', font: "700 10px 'Orbitron',sans-serif", color: tier.secret ? tier.color : '#fde047', marginBottom: 3 }}><span>LEVEL {level} · {tier.label.toUpperCase()}</span><span style={{ color: '#c4a4d8', fontWeight: 600 }}>{lp.current}/{lp.needed} XP</span></div>
                <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.05)', overflow: 'hidden' }}><div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg,#b06aff,#fde047)' }}/></div>
              </div>
            </div>
            {revive && <ReviveLine sex={sex}/>}
            {weekStrip && <WeekMomentStrip moment={weekStrip.moment} missionXp={weekStrip.missionXp} compact={compact}/>}
            <div style={{ font: "600 9px 'Rajdhani',sans-serif", color: '#9a90b8' }}>This week: <span style={{ color: '#fff', fontWeight: 700 }}>{weekSess.length} session{weekSess.length === 1 ? '' : 's'}</span> · <span style={{ color: '#fde047', fontWeight: 700 }}>{weekXp.toLocaleString()} XP</span> · <span style={{ color: '#fff', fontWeight: 700 }}>{weekModes} mode{weekModes === 1 ? '' : 's'}</span></div>
          </div>

          {/* Share your win — sits right under YOUR PROGRESS (LT-5) so the
              athlete sees it without scrolling past the CTAs. Never on a
              failure: a failed session still banks a little XP (the ruleset's
              0.15), which is enough for the share prompt to think it has a win
              to offer. It does not. */}
          {shareData && !unpaid && (
            <div data-mc-gap="" style={{ marginBottom: 6 }}>
              <SharePromptModal placement={compact ? 'row' : 'inline'} shareData={{ ...shareData, xpEarned: xp, streak, ...(weeksOn ? { streakUnit: 'week' } : {}), level }}/>
            </div>
          )}

          {/* CTAs */}
          {ctas || (raised ? (
            // Quick Mission (2026-11-25, docs/quick-mission/UNIFIED-LOOK.md): the
            // same raised buttons as the rest of Quick Mission, gold the loudest.
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {shownActions.filter((a) => a.kind !== 'ghost' && a.kind !== 'secondary').map((a, i) => (
                <QmGold key={i} label={a.label} onClick={a.onClick} height={50} style={{ fontSize: 16, letterSpacing: '0.14em' }}/>))}
              {quietActions.length > 0 && <div className="mc-more">
                {quietActions.map((a, i) => (a.kind === 'ghost'
                  ? <QmGhost key={i} label={a.label} onClick={a.onClick} height={42} style={{ fontSize: 12, color: '#CFC7E8' }}/>
                  : <QmGhost key={i} label={a.label} onClick={a.onClick} height={46} style={{ fontSize: 13, fontWeight: 700, color: '#D9C8FF' }}/>))}
              </div>}
            </div>
          ) : <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {shownActions.filter((a) => a.kind !== 'ghost' && a.kind !== 'secondary').map((a, i) => (
              <button key={i} className="mc-primary" onClick={a.onClick} style={{ width: '100%', height: 44, border: 'none', borderRadius: 11, background: 'linear-gradient(135deg,#fde047,#f59e0b)', color: '#0a0014', font: "900 13px 'Orbitron',sans-serif", letterSpacing: '0.08em', cursor: 'pointer', boxShadow: '0 0 20px rgba(253,224,71,0.35)' }}>{a.label}</button>))}
            {quietActions.length > 0 && <div className="mc-more">
              {quietActions.map((a, i) => (a.kind === 'ghost'
                ? <button key={i} onClick={a.onClick} style={{ width: '100%', height: 38, border: '1px solid rgba(255,255,255,0.12)', borderRadius: 11, background: 'transparent', color: '#9a90b8', font: "700 11px 'Orbitron',sans-serif", letterSpacing: '0.08em', cursor: 'pointer' }}>{a.label}</button>
                : <button key={i} onClick={a.onClick} style={{ width: '100%', height: 40, border: '1px solid rgba(176,106,255,0.4)', borderRadius: 11, background: 'rgba(176,106,255,0.08)', color: '#b06aff', font: "800 12px 'Orbitron',sans-serif", letterSpacing: '0.08em', cursor: 'pointer' }}>{a.label}</button>))}
            </div>}
          </div>)}

          <button className="mc-beta" onClick={() => openExternalUrl(BETA_FEEDBACK_FORM_URL)} style={{ margin: '6px auto 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '5px 12px', borderRadius: 8, border: 'none', background: 'rgba(253,224,71,0.06)', cursor: 'pointer' }}>
            <span style={{ font: "700 8px 'Orbitron',sans-serif", color: GOLD, letterSpacing: '0.08em' }}>💬 GIVE BETA FEEDBACK</span>
          </button>
        </div>
      </div>
      {suggestFor && <SuggestSheet session={suggestFor}/>}
    </PhoneFrame>
  );
}

// Small helper: turn a #rrggbb into rgba() with the given alpha (falls back to gold).
function hexA(hex, a) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  if (!m) return `rgba(253,224,71,${a})`;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})`;
}
