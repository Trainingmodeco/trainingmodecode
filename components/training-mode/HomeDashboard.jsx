import { useState, useEffect, useLayoutEffect, useMemo, useRef, startTransition } from 'react';
import { Play, ChevronRight, X } from 'lucide-react';
import PhoneFrame from './PhoneFrame';
import { sessionLabel } from './FloatingResumeButton';
import HomeHeader from './shared/HomeHeader';
import NudgeToast from './shared/NudgeToast';
import HomeNoticeModal from './shared/HomeNoticeModal';
import ComingSoonPoster from './shared/ComingSoonPoster';
import ScreenGuide from './shared/ScreenGuide';
import { homeGuide } from './shared/screenGuides';
import SafeImage from './SafeImage';
import ReminderCard from './shared/ReminderCard';
import { loadStats, getLevel, getLevelProgress } from './data/userStats';
import { getCurrentTier } from './data/tiers';
import { syncCombo, consumeComboFlash, getComboNudge, snoozeNudge, dismissNudgeToday } from './data/comboStreak';
import { getTodayBout } from './data/gamePlan';
import { firstPick } from './data/recommendations';
import { loadLastSession, describeSession } from './data/lastSession';
import { quickMissionConfig } from './data/quickMissionConfig';
import { qmV2Enabled } from './data/qmV2';
import { loadShelfPrefs } from './data/loadoutMissions';
import { startsAtYourPace } from './data/soloFromGenerated';
import { primeSpeech, setVoiceGender } from './voiceCoach';
import { getActiveChallenge, consumeGhostNudge, GHOST_CHANGE_EVENT } from './data/ghostChallenges';
import HomeModePicker from './shared/HomeModePicker';
import { arcadeBannerFor, comingSoonPosterDue, loadProgress as loadConceptProgress, status as conceptStatus } from './data/concepts';
import { retentionOn, simplifyOn } from './data/retentionFlags';
import { resolveFavorites, candidate, FAVORITES_KEY, goTosReady } from './data/favorites';
import { loadWeekStreak, takeHomeNotice, markWeekMoments } from './data/weekStreakStore';
import { noticeCopy, localIso, MAX_FREEZES } from './data/weekStreak';
import { todaysBout, holdBout, pickTodaysBout, boutMeta, armTodaysBout } from './data/dailyMission';
import WeekChip from './retention/ui/WeekChip';
import TodaysBoutCard from './retention/ui/TodaysBoutCard';
import { SIDES } from './retention/ui/tokens';
import { loadNextUp } from './data/pathNextUp';
import { nextUpLine } from './data/pathStars';
import { loadPower, takePowerNotice, markPowerMoments, dueRustyPopup } from './data/powerStore';
import { powerNoticeCopy } from './data/power';
import PowerLine from './retention/ui/PowerLine';
import RustyPopup from './retention/ui/RustyPopup';
import GuideDemo from './shared/GuideDemo';
import { useTapFx } from './shared/TapFx';
import { capsuleOn, openScreen, useCapsuleReturn } from './shared/OpenCapsule';

// Home — the Simplify revamp hub.
//
// One thing to do, then everywhere else to go. The Continue card at the top is
// the one gold button: the session you have paused, else the last one you
// started (one tap runs it again with the same settings), else today's pick
// for someone with no history. Under it, the two modes (the Joined Tabs
// picker, shared/HomeModePicker), the Arcade banner, and three shortcuts.
//
// Everything Arcade lives in the one Arcade banner (owner, 2026-12-01), in
// priority order (data/concepts arcadeBannerState):
//   - NEW CAMPAIGN: while a concept drop is newly out and untouched (its first
//     7 days, until a first workout in it counts), bigger and glowing; it
//     opens the drop;
//   - COMING SOON: the next drop starts within 14 days ("Starts Jan 26 ·
//     6 days"), calmer (no glow); a tap opens its announcement poster
//     (shared/ComingSoonPoster), and closing that opens the Training Arcade
//     (the drop's own page for the owner preview, the only one who can play
//     it early);
//   - TRAINING ARCADE: with the path's next-up line under it ("Next: One
//     Hundred · Stage 6 · The Standard Hundred") when the saga or camp has a
//     next node the top card does not already open; it then opens that node.
// The drop has no card of its own on Home any more; the Fit and Fight hubs
// keep theirs. The separate NEXT UP row is gone.
//
// With the week streak switch on, that card (when nothing is paused) is
// TODAY'S BOUT: the same pick, held for the day, with the daily bonus and a
// done state (data/dailyMission, retention/ui/TodaysBoutCard).
//
// With the POWER switch on (data/power): a slim POWER line under the header
// once the fighter is below full, a notice when it runs low (once per drain)
// and after a revive, and, on the open App gives it the turn for, the RUSTY
// pop-up (once per rusty spell) whose REVIVE is the top card's START.
//
// The 1UP and POWER notices (owner, 2026-12-01) open as a pop-up in the
// middle of the hub, the hub dimmed behind it (shared/HomeNoticeModal, the
// "neon ticket"): an overlay, so the locked hub's layout never changes.
//
// What moved rather than vanished: the paused-session banner is now the
// Continue card itself (it turns into RESUME); the come-back reminder and the
// streak nudge show one at a time as a toast over the header, the way the
// design shows its nudges; weekly progress lives on the PROGRESS tab. The
// Arcade card is always shown now — it used to appear only after a saga was
// started, and with "Choose Your Path" gone it would otherwise have been the
// only way in.

const FIT = SIDES.fit;
const FIGHT = SIDES.fight;
const ARCADE = { accent: '#5FE3FF', accentText: '#5FE3FF', label: 'Training Arcade', art: '/static/bout-bg.png', filter: 'none' };

// Which side of the app a paused session belongs to, for the card's colour.
const FIT_SCREENS = new Set(['qm_active', 'fit_workout', 'cardio_mode', 'cardio_finisher']);
const sideOfScreen = (screen) => (screen === 'arcade_session' ? ARCADE : FIT_SCREENS.has(screen) ? FIT : FIGHT);

const MUTED = '#A9A3C4';

// TODAY'S BOUT (week streak switch): the day's held bout, or a fresh pick from
// Home's own pick engine when none is held yet (holdBout saves it, from an
// effect). The same order as the card: the last session (folded with the
// path's NEXT UP), else the Game Plan, else the setup's first pick; on every
// other day (after a repeat day) someone with a last session is dealt
// something fresh instead (data/dailyMission freshBout).
function readTodaysBout({ at, stats, profile, pathOn }) {
  const t = todaysBout({ now: at, stats });
  if (t.bout) return t;
  const last = loadLastSession();
  const next = pathOn ? loadNextUp(last) : null;
  return {
    ...t,
    bout: pickTodaysBout({
      date: t.date, last, lastInfo: describeSession(last), next, nextLine: nextUpLine(next),
      plan: getTodayBout({ ignoreTrainedToday: true }),
      suggestion: firstPick({ profile: profile || {}, stats, dailyMission: null }),
      prevTurn: t.prevTurn, profile: profile || {}, stats,
    }),
  };
}

// The locked hub (owner, 2026-11-24: Home must fit one screen, never slide).
// Layout B3 (owner, 2026-11-30): every block is set apart by the same gap,
// 20px on a screen 800px tall or more, 14px from 700px, smaller under that;
// the mode picker is the one block that gives height back. The other sizes
// are fixed (the approved numbers at 390x844); tighter steps (hm-l1..hm-l3)
// are taken one at a time only while the hub does not fit.
const lockCSS = (u) => `.hm-col {
  height: 100${u};
  --hm-top: clamp(8px, 1.6${u}, 14px);
  --hm-gap-base: clamp(6px, calc(2.4${u} - 4px), 12px);
}`;
// The lane above the tab bar belongs to the BETA pill (FitModeHub's rule).
const BOTTOM_LANE = 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';

const homeCSS = `
@keyframes hm-ghost { 0%, 100% { opacity: 0; transform: translateY(0) } 50% { opacity: 1; transform: translateY(-4px) } }
.hm-ghost { animation: hm-ghost 3.2s ease-in-out infinite; transition: filter .2s; }
.hm-ghost:hover, .hm-ghost:focus-visible { animation-play-state: paused; opacity: 1; filter: drop-shadow(0 0 8px rgba(196,168,255,.9)); }
@media (prefers-reduced-motion: reduce) { .hm-ghost { animation: none; opacity: 1; } }
.hm-go { transition: filter .18s ease, box-shadow .18s ease, transform .1s ease; }
.hm-go:hover, .hm-go:focus-visible { filter: brightness(1.1); box-shadow: 0 0 30px rgba(242,190,69,.55) !important; }
.hm-go:active { transform: scale(0.985); }
.hm-quiet { transition: color .18s ease; }
.hm-quiet:hover, .hm-quiet:focus-visible { color: #FFFFFF !important; }
.hm-tile { transition: border-color .2s, box-shadow .2s; }
.hm-tile:hover, .hm-tile:focus-visible { border-color: #F2BE45 !important; box-shadow: 0 0 0 1px rgba(242,190,69,.3), 0 0 18px rgba(157,108,255,.4); }
.hm-arcade, .hm-camp, .hm-soon { transition: border-color .2s, box-shadow .2s; }
.hm-arcade:hover, .hm-arcade:focus-visible, .hm-camp:hover, .hm-camp:focus-visible, .hm-soon:hover, .hm-soon:focus-visible { border-color: #F2BE45 !important; box-shadow: 0 0 22px rgba(242,190,69,.35); outline: none; }
/* The Arcade banner rests dimmed — art and title alike — and wakes on hover,
   when the STAGES · BOSSES · XP line also appears. Same idea as the mode
   cards' silhouette → reveal. */
.hm-arcade img { opacity: .45; filter: brightness(.7); transition: opacity .3s ease, filter .3s ease, transform .4s ease; }
.hm-arcade .hm-arcade-title { opacity: .55; transition: opacity .3s ease, filter .3s ease; }
.hm-arcade .hm-arcade-sub { max-height: 0; opacity: 0; overflow: hidden; transition: max-height .3s ease, opacity .3s ease; }
.hm-arcade:hover img, .hm-arcade:active img, .hm-arcade:focus-visible img { opacity: 1; filter: brightness(1.05) saturate(1.15); transform: scale(1.03); }
.hm-arcade:hover .hm-arcade-title, .hm-arcade:active .hm-arcade-title, .hm-arcade:focus-visible .hm-arcade-title { opacity: 1; }
.hm-arcade:hover .hm-arcade-sub, .hm-arcade:active .hm-arcade-sub, .hm-arcade:focus-visible .hm-arcade-sub { max-height: 14px; opacity: 1; }
@media (hover: none) { .hm-arcade .hm-arcade-title { opacity: .8; } }
/* With a next-up line the banner is awake (it names something to do): full art, title and line. */
.hm-arcade.hm-arc-next img { opacity: .8; filter: none; }
.hm-arcade.hm-arc-next .hm-arcade-title { opacity: 1; }
.hm-scan { position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 1px, transparent 1px 3px); }
/* NEW CAMPAIGN: bigger, a pulsing orange edge and a slow sheen (still under reduced motion). */
.hm-camp { border: 1.5px solid #ffb04a !important; animation: hm-glow 1.6s ease-in-out infinite; }
.hm-camp .hm-sheen { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(105deg, transparent 35%, rgba(255,240,200,.28) 50%, transparent 65%); transform: translateX(-100%); animation: hm-sheen 2.8s ease-in-out infinite; }
@keyframes hm-glow { 0%,100% { box-shadow: 0 0 0 1px rgba(255,176,74,.4), 0 0 14px rgba(255,138,58,.35) } 50% { box-shadow: 0 0 0 2px rgba(255,208,120,.9), 0 0 30px rgba(255,138,58,.75) } }
@keyframes hm-sheen { 0%, 40% { transform: translateX(-100%) } 80%, 100% { transform: translateX(100%) } }
/* COMING SOON: the NEW banner's shape, calm: a dim edge, no pulse, no sheen. */
.hm-soon { border: 1px solid rgba(255,176,74,.4) !important; }
@media (prefers-reduced-motion: reduce) { .hm-camp { animation: none; box-shadow: 0 0 0 1px rgba(255,176,74,.6), 0 0 18px rgba(255,138,58,.5); } .hm-camp .hm-sheen { animation: none; display: none; } }
${lockCSS('vh')}
@supports (height: 100dvh) { ${lockCSS('dvh')} }
.hm-col { display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden; position: relative; z-index: 10;
  padding: var(--hm-top) 16px ${BOTTOM_LANE};
  --hm-gap: var(--hm-gap-base); --hm-tap: 44px;
  --hm-card-min: 0px; --hm-card-pt: 9px; --hm-card-pb: 9px; --hm-card-gap: 3px; --hm-title: 22px; --hm-go-h: 44px;
  --hm-tabs-h: 50px; --hm-arc-h: 56px; --hm-camp-h: 74px; --hm-soon-h: 64px; --hm-quick-h: 48px; }
@media (min-height: 700px) { .hm-col { --hm-gap-base: 14px; } }
@media (min-height: 800px) { .hm-col { --hm-gap-base: 20px; } }
.hm-stack { flex: 1; min-height: 0; overflow-x: hidden; overflow-y: auto; display: flex; flex-direction: column; gap: var(--hm-gap); }
.hm-stack > * { flex-shrink: 0; }
.hm-top { display: flex; flex-direction: column; gap: var(--hm-gap); }
/* The smaller START (and RESUME): 44px, about 148px wide, from the left. */
.hm-col section[data-guide="home-continue"] .hm-go { flex: 0 0 auto !important; align-self: flex-start; min-width: 148px; width: auto !important;
  padding: 0 18px; box-sizing: border-box; font-size: 15px !important; letter-spacing: .18em !important; }
/* The mode picker: the one block that gives height back (its tabs stay). */
.hm-stack > .hm-picker { flex: 1 1 0; min-height: calc(var(--hm-tabs-h) + 44px); }
.hm-arcade { height: var(--hm-arc-h); }
.hm-camp { height: var(--hm-camp-h); }
.hm-soon { height: var(--hm-soon-h); }
.hm-arcade-big { font-size: 22px; }
.hm-quick-grid { height: var(--hm-quick-h); margin-bottom: max(0px, calc(var(--hm-gap) - 6px)); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
/* Tighter steps, taken one at a time only while the hub still does not fit
   (HomeDashboard's fit check): */
/* 1. Smaller gaps; the Arcade banner and Quick Access a little shorter. */
.hm-l1 { --hm-gap: min(var(--hm-gap-base), 10px); --hm-arc-h: 50px; --hm-camp-h: 66px; --hm-soon-h: 58px; --hm-quick-h: 44px; }
.hm-l1 .hm-arcade .hm-arcade-sub { display: none; }
/* 2. The card at its tightest; the tabs slimmer. */
.hm-l2 { --hm-card-pt: 7px; --hm-card-pb: 7px; --hm-card-gap: 2px; --hm-title: 20px; --hm-gap: min(var(--hm-gap-base), 6px); --hm-top: 6px;
  --hm-tabs-h: 44px; }
/* 3. The Arcade banner at its smallest (any state, its lines closer), 4px gaps, the card's padding 5px. */
.hm-l3 { --hm-arc-h: 44px; --hm-camp-h: 44px; --hm-soon-h: 44px; --hm-gap: min(var(--hm-gap-base), 4px); --hm-card-pt: 5px; --hm-card-pb: 5px; --hm-top: 4px; }
.hm-l3 :is(.hm-camp, .hm-soon) .hm-camp-title { font-size: 15px !important; }
.hm-l3 :is(.hm-camp, .hm-soon) .hm-camp-text { gap: 1px !important; }
.hm-l3 :is(.hm-camp, .hm-soon) .hm-camp-pill { padding: 2px 8px !important; line-height: 1 !important; }
.hm-l3 :is(.hm-camp, .hm-soon) .hm-camp-line { font-size: 10px !important; line-height: 1.15 !important; }
.hm-l3 .hm-arc-next .hm-arc-lines { gap: 1px !important; }
`;

export default function HomeDashboard({
  onHome, onFightMode, onFitMode, onTrain, profile,
  onPractice, onFightFocus, onQuickMission, onStartQuickMission, onFitSetup, onComboCoach, onJustTrain, onPrograms,
  onStartHere, onCombatConditioning, onTrainingArcade, onReplayLast, onOpenGhost,
  onCardioMode, onTrainingCamp,
  pausedSession, onResume, onDiscardPaused,
  pausedAlt, onResumeAlt, onDiscardAlt, onOpenConcept, onNextUp,
  rustyTurn = false, onRustyDone, appPopupOpen = false, onPopupChange,
}) {
  // Retention feature 1 (weekly streak + daily mission), behind its switch.
  const [weeksOn] = useState(() => retentionOn('weeks'));
  // POWER, RUSTY and REVIVE (data/power), behind their own switch.
  const [powerOn] = useState(() => retentionOn('power'));
  const [stats, setStats] = useState(() => loadStats());
  // Home's shortcut row follows what the athlete trains most (data/favorites),
  // behind its switch. Picked once per mount: a new week picks from last
  // week's sessions; the same week keeps the stored pick (never mid-week).
  // The simplified Home (switch simplify.home): no shortcut row until the
  // athlete has GO_TOS_AFTER_DAYS and GO_TOS_AFTER_SESSIONS behind them, then
  // YOUR GO-TOS, picked by the favourites rule. YOUR GO-TOS is the favourites
  // feature, so it waits for its switch too (held until JAN 2027, the owner
  // 2026-12-13): until then the simplified Home has no shortcut row.
  const [simpleHome] = useState(() => simplifyOn('home'));
  const [goTos] = useState(() => simpleHome && retentionOn('favorites') && goTosReady(stats.sessions, Date.now()));
  const showQuick = !simpleHome || goTos;
  const [favorites] = useState(() => {
    if (simpleHome && !goTos) return null;
    if (!retentionOn('favorites') && !goTos) return null;
    let stored = null;
    try { stored = localStorage.getItem(FAVORITES_KEY); } catch { /* blocked */ }
    return resolveFavorites({ sessions: stats.sessions, stored, now: Date.now() });
  });
  useEffect(() => {
    if (!favorites?.save) return;
    try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites.save)); } catch { /* quota */ }
  }, [favorites]);
  const [helpOpen, setHelpOpen] = useState(false);
  // The guide's live example on screen (shared/GuideDemo): set by the guide's
  // onStep, cleared when the guide closes. The ghost example follows the
  // stakes switch, read once like the others.
  const [guideDemo, setGuideDemo] = useState(null);
  const [ghostStakesOn] = useState(() => retentionOn('ghostStakes'));
  // COMING SOON's announcement poster, open after a tap on the banner.
  const [soonPoster, setSoonPoster] = useState(null);
  // How many tighter steps the locked hub needs to fit (0 = the roomy look).
  const [fit, setFit] = useState(0);
  const stackRef = useRef(null);
  const [last] = useState(() => loadLastSession());
  // Retention feature 2 (the path): NEXT UP, the last saga's current node or
  // the camp's current level, from the last session.
  const [pathOn] = useState(() => retentionOn('path'));
  const [nextUp] = useState(() => (pathOn ? loadNextUp(last) : null));
  // The choice saved on the Quick Mission page. AT YOUR PACE ('solo') makes a
  // Quick Mission START here run the moves and a timer (App
  // goQuickMissionActive reads the same saved choice), so the card says so.
  const [savedMode] = useState(() => (qmV2Enabled() ? loadShelfPrefs().mode : 'guided'));
  // The tap effect on today's card and the Training Arcade banner (switch
  // tapFx, shared/TapFx): off, fx.wrap hands each handler back as it is. It
  // only delays the call: arming, the routes, REVIVE and the folds are the card's own.
  const fx = useTapFx();
  // OPEN CAPSULE (switch simplify.capsule, shared/OpenCapsule): the TRAINING
  // ARCADE banner splits open into the Arcade (no pixel transition), and the
  // Arcade closes back into it. The 1UP / POWER notices open quietly from a
  // small pill. Off: as before (TapFx 'arcade').
  const [capsule] = useState(capsuleOn);
  useCapsuleReturn();
  const arcadeTap = !capsule ? fx.wrap('arcade', () => onTrainingArcade?.(), { ready: () => import('./TrainingArcade') })
    : () => openScreen({
      key: 'arcade', origin: document.querySelector('[data-guide="home-arcade"][data-arcade="arcade"]'), go: () => onTrainingArcade?.(),
      ready: () => import('./TrainingArcade'),
      back: () => document.querySelector('[data-guide="home-arcade"][data-arcade="arcade"]'),
    });
  const TOP_CARD = '[data-guide="home-continue"]';

  useEffect(() => {
    const refreshStats = () => setStats(loadStats());
    refreshStats();
    if (typeof window !== 'undefined') {
      window.addEventListener('training-mode-stats-updated', refreshStats);
      window.addEventListener('storage', refreshStats);
      return () => {
        window.removeEventListener('training-mode-stats-updated', refreshStats);
        window.removeEventListener('storage', refreshStats);
      };
    }
  }, []);

  // Spec 23 — the combo outcome flash and the daily if-then nudge.
  // With the week streak on, the week chip takes the day combo's place: the
  // combo still replays (in an effect, not the render), so its XP and its
  // stored state stay as they are, but its flashes are not shown.
  const [comboFlash, setComboFlash] = useState(() => (weeksOn ? null : consumeComboFlash()));
  const [comboNudge, setComboNudge] = useState(null);
  useEffect(() => { setComboNudge(getComboNudge(profile?.name, { plain: weeksOn })); }, [profile?.name, weeksOn]);
  useEffect(() => {
    if (!weeksOn) return;
    syncCombo();
    consumeComboFlash();
  }, [weeksOn, stats]);

  // The day Home shows. A Home left open across local midnight, or brought
  // back from the background on a new day, moves on to the new day's week and
  // mission: checked when the page shows again or gets focus, and at the next
  // local midnight. Any time within the day reads the same, so it changes only
  // with the date.
  const [dayAt, setDayAt] = useState(() => Date.now());
  useEffect(() => {
    if (!(weeksOn || powerOn) || typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const check = () => setDayAt((prev) => (localIso(prev) === localIso(Date.now()) ? prev : Date.now()));
    let timer = null;
    const arm = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      timer = setTimeout(() => { check(); arm(); }, Math.max(1000, next.getTime() - now.getTime()));
    };
    arm();
    const onShow = () => { if (document.visibilityState !== 'hidden') check(); };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [weeksOn, powerOn]);

  // The week streak: recomputed from the rows (data/weekStreak), never stored.
  const week = useMemo(() => (weeksOn ? loadWeekStreak(dayAt, stats.sessions) : null), [weeksOn, stats, dayAt]);
  // A freeze that covered last week, or one earned and not yet seen: once,
  // as the notice pop-up.
  const [weekNotice, setWeekNotice] = useState(null);
  const weekNoticeShown = useRef(false);
  useEffect(() => {
    if (!weeksOn || !week) return;
    const n = takeHomeNotice(week);
    if (!n) return;
    markWeekMoments({ seen: [n.id] });
    weekNoticeShown.current = true;
    onPopupChange?.(true);
    setWeekNotice(n);
  }, [weeksOn, week]); // eslint-disable-line react-hooks/exhaustive-deps
  // POWER (switch on): recomputed from the rows, never stored. Its notice
  // (a revive not yet shown, else the low notice once per drain) is the same
  // pop-up, one notice a visit: never after a 1UP notice.
  const power = useMemo(() => (powerOn ? loadPower(dayAt, stats.sessions) : null), [powerOn, stats, dayAt]);
  const [powerNotice, setPowerNotice] = useState(null);
  useEffect(() => {
    if (!powerOn || !power || weekNoticeShown.current || powerNotice) return;
    const n = takePowerNotice(dayAt, stats.sessions);
    if (!n) return;
    markPowerMoments([n.id]);
    onPopupChange?.(true);
    setPowerNotice(n);
  }, [powerOn, power]); // eslint-disable-line react-hooks/exhaustive-deps
  // The RUSTY pop-up, on the open App gave it the turn for (App's one
  // interstitial per open, so it never stacks on another pop-up). Not over a
  // paused session, the guide or an App pop-up: it waits for an open when it
  // can show, and App passes the turn down its queue (onRustyDone(false)).
  // Marked shown when it shows: once per rusty spell. An App pop-up that
  // opens after it (a haunt link resolving late) hides it until that one closes.
  const [rustyPop, setRustyPop] = useState(null);
  useEffect(() => {
    if (!rustyTurn) return;
    const due = powerOn && !pausedSession && !helpOpen && !appPopupOpen ? dueRustyPopup() : null;
    if (due) { markPowerMoments([due.id]); onPopupChange?.(true); setRustyPop(due); }
    onRustyDone?.(!!due);
  }, [rustyTurn]); // eslint-disable-line react-hooks/exhaustive-deps
  // TODAY'S BOUT: picked once a day and held (saved from the effect); re-read
  // after every stats write, so the card turns done when its bonus is paid.
  const [today, setToday] = useState(() => (weeksOn ? readTodaysBout({ at: Date.now(), stats: loadStats(), profile, pathOn }) : null));
  useEffect(() => {
    if (!weeksOn) return;
    const t = readTodaysBout({ at: dayAt, stats, profile, pathOn });
    if (!t.saved) holdBout(t.bout);
    setToday(t);
  }, [weeksOn, pathOn, stats, profile, dayAt]);

  // A live ghost challenge haunts the Continue card until it's beaten; its
  // nudges (the decline line, then at most one a day) take the toast slot.
  const [ghostCh, setGhostCh] = useState(() => getActiveChallenge());
  const [ghostNudge, setGhostNudge] = useState(() => consumeGhostNudge());
  // Home is usually already mounted under the challenge screen, so a decline
  // there has to reach it: re-read on every change.
  useEffect(() => {
    const onChange = () => {
      setGhostCh(getActiveChallenge());
      const n = consumeGhostNudge();
      if (n) setGhostNudge(n);
    };
    window.addEventListener(GHOST_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(GHOST_CHANGE_EVENT, onChange);
  }, []);
  useEffect(() => {
    if (!ghostNudge?.auto) return undefined;
    const t = setTimeout(() => setGhostNudge(null), 4500);
    return () => clearTimeout(t);
  }, [ghostNudge]);

  const level = getLevel(stats.xp);
  const { current: levelXp, needed: levelNeeded } = getLevelProgress(stats.xp);
  const xpPercent = Math.max(3, Math.round((levelXp / levelNeeded) * 100));
  const tier = getCurrentTier(stats);
  const combo = weeksOn ? null : syncCombo();
  const disc = profile?.discipline || 'Boxing';
  // The picked shortcuts, each started by the same handler as its own entry.
  const favoriteGo = { onQuickMission, onJustTrain, onCombatConditioning, onCardioMode, onFightFocus, onComboCoach, onPractice, onPrograms, onFitSetup, onTrainingCamp, onTrainingArcade };
  const favoriteTiles = (favorites?.ids || []).map(candidate).filter(Boolean).map((c) => ({
    key: c.id, label: c.label, go: () => (c.disc ? favoriteGo[c.go]?.(disc) : favoriteGo[c.go]?.()),
  }));

  // Today's pick — the fallback when there is nothing to continue. The same
  // pick the setup questionnaire promised (data/recommendations firstPick):
  // Fit goals get a Fit workout, not a fight timer.
  const suggestion = firstPick({ profile: profile || {}, stats, dailyMission: null });
  const bout = getTodayBout();
  const routeAction = (actionType, payload) => {
    switch (actionType) {
      case 'fightFocus': onFightFocus?.(payload || disc); break;
      case 'comboCoach': onComboCoach?.(payload || disc); break;
      // A suggested mission carries its settings, so START runs exactly the
      // mission named on the card — as the Fit hub's does.
      case 'quickMission':
        if (payload && typeof payload === 'object') primeThen(() => onStartQuickMission?.(quickMissionConfig(payload)));
        else onQuickMission?.();
        break;
      case 'fitMode': onFitSetup?.(); break;
      case 'combatConditioning': onCombatConditioning?.(); break;
      case 'startHere': onStartHere?.(); break;
      case 'practice': onPractice?.(); break;
      default: onTrain?.(); break;
    }
  };
  const handleBoutStart = () => {
    if (bout?.kind === 'train') { routeAction(bout.actionType); return; }
    if (bout?.kind === 'recovery') { onQuickMission?.(); return; }
    if (!suggestion) { onTrain?.(); return; }
    routeAction(suggestion.actionType, suggestion.actionPayload);
  };
  const boutTitle = bout
    ? (bout.kind === 'train' ? bout.session.label
      : bout.kind === 'rest_day' ? 'Planned Rest Day'
      : bout.kind === 'already_trained' ? 'Trained — Nice Work'
      : 'Recovery Round')
    : (suggestion?.title || 'Fight Focus');
  const boutSub = bout
    ? (bout.kind === 'train' ? `Fits your ~${bout.gapMin} min window` : bout.reason)
    : (suggestion?.subtitle || 'Timed rounds with coaching');
  const boutCta = bout
    ? (bout.kind === 'rest_day' ? 'TRAIN ANYWAY' : bout.kind === 'already_trained' ? 'BONUS ROUND' : bout.kind === 'recovery' ? 'QUICK MISSION' : 'START')
    : 'START';

  // A session start from a tap on Home is still a user gesture, so speech can
  // be unlocked here the same way each setup screen does before it starts.
  // With the tap effect on, today's card starts that priming at the tap (so
  // the wait runs under the glow) and the route does not wait for it: the
  // screen opens at ARRIVE, not ~350 ms later on a slow or silent engine, and
  // the session screens prime again before they speak (primeSpeech shares the
  // one in flight). With no tap-time priming the route awaits it as before.
  const tapPrime = useRef(null);
  const primeThen = async (fn) => {
    const early = tapPrime.current;
    tapPrime.current = null;
    const fresh = !!early && Date.now() - early.at < 3000;
    if (!fresh) {
      setVoiceGender(profile?.voiceCoach || 'FEMALE');
      await primeSpeech().catch(() => {});
    }
    // A tap whose route lands on a lazy screen (the effect's `ready` loaded
    // its chunk under the glow) opens it as a transition: the screen after an
    // await is outside the one TapFx starts, and would flash 'LOADING…'.
    if (fresh && early.lazy) startTransition(fn); else fn();
  };
  const primeAtTap = (will, lazy) => {
    if (!will) return;
    setVoiceGender(profile?.voiceCoach || 'FEMALE');
    tapPrime.current = { p: primeSpeech().catch(() => {}), at: Date.now(), lazy: !!lazy };
  };
  // Whether a route reaches primeThen (routeAction, runBout, handleBoutStart).
  const routePrimes = (actionType, payload) => actionType === 'quickMission' && !!payload && typeof payload === 'object';
  // The lazy screen (ScreenRouter's lazy chunks) a route of the top card
  // lands on, for the tap effect's `ready`: loaded at the tap, so the screen
  // opens at ARRIVE without the 'LOADING…' fallback. null: not a lazy one.
  const chunkForNext = (n) => (!n ? null : n.kind === 'camp' ? () => import('./TrainingCampMap') : () => import('./ArcadeSeriesDetail'));
  const chunkForLast = (l) => (l?.kind === 'camp' ? () => import('./TrainingCampMap') : l?.kind === 'arcade' ? () => import('./ArcadeSeriesDetail') : null);
  const chunkForRun = (r) => (r?.type === 'next' ? chunkForNext(r.next) : r?.type === 'replay' ? chunkForLast(r.last || last) : null);

  // What the card shows, in priority order.
  const lastInfo = describeSession(last);
  const foldNext = !!(pathOn && nextUp && (last?.kind === 'arcade' || last?.kind === 'camp'));
  let card;
  if (pausedSession) {
    card = {
      kind: 'paused', eyebrow: 'Continue', side: sideOfScreen(pausedSession.screen),
      title: sessionLabel(pausedSession), parts: ['Paused — pick up where you left off'],
      cta: 'RESUME', onGo: onResume,
      chunk: pausedSession.screen === 'arcade_session' ? () => import('./ArcadeSessionPlayer') : pausedSession.screen === 'training_camp' ? () => import('./TrainingCampMap') : null,
    };
  } else if (lastInfo && foldNext) {
    // The path (switch on): the last session is the saga or the camp NEXT UP
    // names, and both open it, so NEXT UP folds in here (one card, one place):
    // the line says the node, and the tap opens the saga or camp on it (the
    // same pop-up / level card and start flow).
    const line = nextUpLine(nextUp);
    card = {
      kind: 'last', next: true, eyebrow: 'Next up', side: lastInfo.mode === 'fit' ? FIT : FIGHT,
      title: lastInfo.title, parts: line.parts, label: line.label,
      cta: lastInfo.cta || 'CONTINUE', onGo: () => primeThen(() => onNextUp?.(nextUp)), primes: true, chunk: chunkForNext(nextUp),
    };
  } else if (lastInfo) {
    card = {
      kind: 'last', eyebrow: 'Continue', side: lastInfo.mode === 'fit' ? FIT : FIGHT,
      title: lastInfo.title, parts: [lastInfo.sub, lastInfo.diff, lastInfo.time].filter(Boolean),
      cta: lastInfo.cta || 'START', onGo: () => primeThen(() => onReplayLast?.()), primes: true, chunk: chunkForLast(last),
      atPace: last.kind === 'quick_mission' && startsAtYourPace(last.cfg, savedMode),
    };
  } else {
    card = {
      kind: 'bout', eyebrow: !bout && suggestion?.mode === 'fit' ? "Today's pick" : "Today's bout",
      side: !bout && suggestion?.mode === 'fit' ? FIT : FIGHT,
      title: boutTitle, parts: [boutSub], cta: boutCta, onGo: handleBoutStart,
      primes: bout?.kind !== 'train' && bout?.kind !== 'recovery' && !!suggestion && routePrimes(suggestion.actionType, suggestion.actionPayload),
      // Only a plain Quick Mission pick starts straight away (the others open a setup screen).
      atPace: !bout && suggestion?.actionType === 'quickMission' && !!suggestion.actionPayload && typeof suggestion.actionPayload === 'object'
        && startsAtYourPace(quickMissionConfig(suggestion.actionPayload), savedMode),
    };
  }

  // TODAY'S BOUT (week streak switch): the one card at the top whenever no
  // session is paused. START runs the held bout by its own route and arms
  // the day's bonus (data/dailyMission) until it is paid.
  const b = weeksOn && !pausedSession ? today?.bout : null;
  const boutDone = !!today?.done;
  // A fresh day's Quick Mission: built here and tagged with its day, so it is
  // never stored as the last session (data/lastSession rememberSession).
  const freshQmCfg = (r) => ({ ...quickMissionConfig(r.qm), freshBout: b?.date || localIso(Date.now()) });
  const runBout = (r) => {
    if (!r) { onTrain?.(); return; }
    if (r.type === 'replay') primeThen(() => onReplayLast?.({ last: r.last }));
    else if (r.type === 'next') primeThen(() => onNextUp?.(r.next));
    else if (r.type === 'freshQm') primeThen(() => onStartQuickMission?.(freshQmCfg(r)));
    else if (r.type === 'surprise') primeThen(() => onStartQuickMission?.(r.cfg));
    else if (r.type === 'qmSetup') onQuickMission?.();
    else routeAction(r.actionType, r.payload);
  };
  const runPrimes = (r) => !!r && (['replay', 'next', 'freshQm', 'surprise'].includes(r.type)
    || (r.type !== 'qmSetup' && routePrimes(r.actionType, r.payload)));
  const armBout = () => { if (b && !boutDone) armTodaysBout({ kind: b.kind }); };
  const boutAtPace = !!b && (
    b.run?.type === 'surprise' ? startsAtYourPace(b.run.cfg, savedMode)
    : b.run?.type === 'freshQm' ? startsAtYourPace(quickMissionConfig(b.run.qm), savedMode)
    : b.run?.type === 'replay' ? b.run.last?.kind === 'quick_mission' && startsAtYourPace(b.run.last.cfg, savedMode)
    : b.run?.type === 'route' && b.run.actionType === 'quickMission' && !!b.run.payload && typeof b.run.payload === 'object'
      ? startsAtYourPace(quickMissionConfig(b.run.payload), savedMode) : false);
  const ghostButton = ghostCh ? (
    <button type="button" className="hm-ghost" data-guide="home-ghost" onClick={onOpenGhost} aria-label="Your ghost challenge" style={{
      flexShrink: 0, background: 'none', border: 0, padding: 10, margin: -8, cursor: 'pointer', fontSize: 24, lineHeight: 1,
    }}>👻</button>
  ) : null;

  // REVIVE on the RUSTY pop-up: the top card's own START (TODAY'S BOUT's,
  // so its bonus rules apply; the Continue card's with the week streak off).
  const startTop = () => {
    if (b) { armBout(); runBout(b.run); return; }
    card.onGo?.();
  };
  const sex = String(profile?.sex || 'male').toLowerCase() === 'female' ? 'female' : 'male';
  const showPower = !!power && (power.state === 'draining' || power.state === 'low' || power.state === 'rusty');

  // One nudge at a time, over the header — the combo flash first (it only
  // ever shows once), then the daily nudge, then the come-back reminder.
  // The week streak's 1UP notice and POWER's notice (switches on) open as a
  // pop-up over the hub instead; while one shows, the slot over the header
  // stays empty (one thing at a time).
  const homeNotice = weekNotice || powerNotice;
  // App's first-visit tip waits while one of Home's own pop-ups is up (the 1UP / POWER
  // notice, the COMING SOON poster, RUSTY), so two never stack on an open. Each pop-up's
  // effect above says so in the same commit it opens in; this keeps App in step after.
  const popupUp = !!(homeNotice || soonPoster || rustyPop);
  useEffect(() => { onPopupChange?.(popupUp); }, [popupUp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onPopupChange?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  const nudge = homeNotice
    ? null
    : comboFlash
    ? { icon: comboFlash.kind === 'milestone' ? '🏅' : comboFlash.kind === 'guarded' ? '🛡' : '🔁', text: comboFlash.text, onClose: () => setComboFlash(null) }
    : ghostNudge
      ? {
        icon: '👻', text: ghostNudge.text,
        onGo: ghostNudge.auto ? undefined : () => { setGhostNudge(null); onOpenGhost?.(); },
        onClose: () => setGhostNudge(null),
      }
    : comboNudge
      ? {
        icon: '⏰', text: comboNudge.text,
        onGo: () => { dismissNudgeToday(); setComboNudge(null); onTrain?.(); },
        onClose: () => { snoozeNudge(30); setComboNudge(null); },
      }
      : null;

  // The fit check: while the column does not fit the screen, take the next
  // tighter step (homeCSS: hm-l1..hm-l3). What is on the hub, or the screen's
  // size, changing starts over from the roomiest look.
  // The Arcade banner's state (data/concepts arcadeBannerState): NEW CAMPAIGN
  // (the featured drop in its first 7 days, before a first workout in it
  // counts), COMING SOON (the next drop within 14 days), else TRAINING ARCADE.
  const banner = useMemo(() => {
    const st = arcadeBannerFor(Math.max(dayAt, Date.now()));
    return st.kind === 'new' ? { ...st, done: conceptStatus(st.entry.concept, loadConceptProgress(st.entry.concept.id)).partsDone } : st;
  }, [dayAt, stats]); // eslint-disable-line react-hooks/exhaustive-deps
  // NEXT UP on the path (switch on) rides in the regular Arcade banner: the
  // saga's current node or the camp's current level, straight onto it. Not
  // when the top card already opens that saga or camp (NEXT UP folded into
  // it), nor under a paused session (the card above is the one thing to do).
  // What is left: a concept stage's last run (Continue replays that stage's
  // timer), and, under Today's Bout held from earlier in the day, a saga or
  // the camp played since.
  // COMING SOON opens the Training Arcade (the drop's own page for the owner
  // preview), after its announcement poster when one is due.
  const openSoon = (st) => (st.opens === 'concept' ? onOpenConcept?.('fit', st.entry.concept.id) : onTrainingArcade?.());
  const arcNext = pathOn && nextUp && (b ? b.kind === 'last' : card.kind === 'last' && !card.next) ? nextUpLine(nextUp) : null;
  const arcNextText = arcNext ? `Next: ${[nextUp.saga, ...arcNext.parts].filter(Boolean).join(' · ')}` : '';

  const fitKey = [banner.kind, !!b, boutDone, !!pausedAlt, card.kind, !!card.next, !!arcNext, !!ghostCh, !!showPower, String(b?.title || card.title || '').length > 18].join();
  const fitStart = useRef(fitKey);
  if (fitStart.current !== fitKey) { fitStart.current = fitKey; if (fit) setFit(0); }
  // Past the last step it still does not fit (a very large phone font):
  // then, and only then, the column scrolls rather than hide anything.
  const [tick, setTick] = useState(0);
  const over = () => { const el = stackRef.current; return !!el && el.scrollHeight > el.clientHeight; };
  const [stuck, setStuck] = useState(false);
  // FIT and FIGHT squeezed under 96px are thin strips: the next step gives
  // them height back from the other blocks.
  const slivers = () => {
    const el = stackRef.current; if (!el) return false;
    const m = el.querySelector('.hmp-stage');
    return !!m && m.offsetHeight < 96;
  };
  useLayoutEffect(() => {
    if (!over() && !slivers()) setStuck(false);
    else if (fit < 3) setFit(fit + 1);
    else setStuck(true);
  }, [fit, fitKey, tick]);
  useEffect(() => {
    const el = stackRef.current;
    if (!el) return undefined;
    let w = window.innerWidth; let h = window.innerHeight;
    const onResize = () => { if (window.innerWidth !== w || window.innerHeight !== h) { w = window.innerWidth; h = window.innerHeight; setFit(0); } };
    // A picture or a font arriving late can still make it taller.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => setTick((t) => t + 1)) : null;
    for (const c of el.children) ro?.observe(c);
    window.addEventListener('resize', onResize);
    // A step taken while a font or picture was still loading (the page was
    // taller for a moment) is not kept: once they are in, start over from
    // the roomiest look. The steps run before the screen is painted.
    let live = true;
    const settle = setTimeout(() => setFit(0), 900);
    document.fonts?.ready?.then(() => { if (live) setFit(0); });
    return () => { live = false; clearTimeout(settle); ro?.disconnect(); window.removeEventListener('resize', onResize); };
  }, [fitKey]);

  return (
    <PhoneFrame useBrandBg>
      <style dangerouslySetInnerHTML={{ __html: homeCSS }}/>

      {/* Exactly one screen tall, like the Fit and Fight hubs. The stack can
          only scroll as a last resort (a very large phone font). */}
      <div className={`hm-col${fit >= 1 ? ' hm-l1' : ''}${fit >= 2 ? ' hm-l2' : ''}${fit >= 3 ? ' hm-l3' : ''}`}>
      <div ref={stackRef} className="hm-stack no-scrollbar" style={{ overflowY: stuck ? 'auto' : 'hidden' }}>
        {/* Header: level, rank and streak. Profile lives on the tab bar. */}
        <HomeHeader
          level={level} tierName={tier?.name} levelXp={levelXp} levelNeeded={levelNeeded} xpPercent={xpPercent}
          onHome={onHome} onHelp={() => setHelpOpen(true)} compact={weeksOn} helpSlop={6}
          chip={weeksOn ? (
            <WeekChip days={week.thisWeek.days} done={week.thisWeek.done} target={week.thisWeek.target} streak={week.streak} freezes={week.freezes}/>
          ) : (
            <div aria-label={`${combo.combo} day streak`} style={{ display: 'flex', alignItems: 'center', gap: 4, height: 32, padding: '0 10px', borderRadius: 16, background: '#15110A', color: '#F2BE45', flexShrink: 0 }}>
              <span style={{ fontSize: 14 }}>🔥</span>
              <span style={{ font: "700 14px 'Chakra Petch',sans-serif" }}>{combo.combo}</span>
              {combo.guards > 0 && <span style={{ fontSize: 10, color: '#8fe8ac' }}>🛡{combo.guards}</span>}
            </div>
          )}
        />
        {/* POWER below full (switch on): one slim line, part of the level block. */}
        {showPower && <PowerLine pct={power.pct} state={power.state} style={{ marginTop: 'calc(min(8px, var(--hm-gap)) - var(--hm-gap))' }}/>}

        {/* The one thing to do. */}
        <div className="hm-top">
          {/* The second paused session — one of each kind can wait. */}
          {pausedAlt && (
            <div className="hm-tile" data-lock="alt" style={{
              order: 2, display: 'flex', alignItems: 'center', gap: 10, height: 'calc(var(--hm-tap) + 2px)', boxSizing: 'border-box', padding: '0 0 0 14px',
              borderRadius: 12, background: '#0E0B18', border: `1px solid ${sideOfScreen(pausedAlt.screen).accent}55`,
            }}>
              <span style={{ font: "600 10px 'Chakra Petch',sans-serif", letterSpacing: '0.16em', textTransform: 'uppercase', color: sideOfScreen(pausedAlt.screen).accentText, flexShrink: 0 }}>Also paused</span>
              <span style={{ flex: 1, minWidth: 0, font: "700 14px 'Chakra Petch',sans-serif", color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sessionLabel(pausedAlt)}</span>
              {/* Both taps take the row's whole height; the pill is the look. */}
              <button type="button" className="hm-quiet" onClick={onResumeAlt} style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', padding: 0, margin: '0 -4px 0 0', border: 'none', background: 'none', color: '#F2BE45', cursor: 'pointer' }}>
                <span style={{ height: 32, display: 'flex', alignItems: 'center', padding: '0 12px', boxSizing: 'border-box', borderRadius: 8, border: '1px solid rgba(242,190,69,0.5)', background: 'rgba(242,190,69,0.1)', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.14em' }}>RESUME</span>
              </button>
              <button type="button" onClick={onDiscardAlt} aria-label="Discard this paused session" style={{ alignSelf: 'stretch', width: 40, background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={14}/></button>
            </div>
          )}
          {b ? (
            <TodaysBoutCard
              side={b.side === 'fit' ? FIT : FIGHT} title={b.title} parts={b.parts || []} meta={boutMeta(b, { atPace: boutAtPace })}
              cta={b.cta || 'START'} bonusXp={b.bonusXp} done={boutDone} label={b.label}
              retention={b.kind === 'next' ? 'next-up' : 'todays-bout'} ghost={ghostButton}
              onGo={fx.wrap('top', () => { armBout(); runBout(b.run); }, { glow: TOP_CARD, onTap: () => primeAtTap(runPrimes(b.run), !!chunkForRun(b.run)), ready: chunkForRun(b.run) || undefined })}
            />
          ) : (
          <section data-guide="home-continue" data-retention={card.next ? 'next-up' : undefined} style={{
            position: 'relative', minHeight: 'var(--hm-card-min)', flexShrink: 0, borderRadius: 16, overflow: 'hidden', display: 'flex', flexDirection: 'column',
            border: '1px solid rgba(255,255,255,0.08)', background: '#0D0A18',
          }}>
            <SafeImage src={card.side.art} alt="" style={{ position: 'absolute', top: 0, right: 0, height: '100%', width: 'auto', maxWidth: 'none', opacity: 0.55, filter: card.side.filter }}/>
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(7,6,12,0.96) 0%, rgba(7,6,12,0.72) 58%, rgba(7,6,12,0.25) 100%)' }}/>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 2, background: card.side.accent }}/>
            <div style={{ position: 'relative', flex: 1, boxSizing: 'border-box', padding: 'var(--hm-card-pt) 18px var(--hm-card-pb)', display: 'flex', flexDirection: 'column', gap: 'var(--hm-card-gap)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Play size={12} color="#F2BE45" fill="#F2BE45" strokeWidth={0}/>
                <span style={{ font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.16em', textTransform: 'uppercase', color: '#F2BE45' }}>{card.eyebrow}</span>
                <span style={{ marginLeft: 'auto', font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.16em', textTransform: 'uppercase', color: card.side.accentText }}>{card.side.label}</span>
                {card.kind === 'paused' && (
                  <button type="button" onClick={onDiscardPaused} aria-label="Discard paused session" style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: 15, margin: -13, display: 'flex' }}><X size={14}/></button>
                )}
              </div>
              {/* Short titles at the design's 28px; longer picks ("Fight Focus —
                  3 Round Starter") drop a size and wrap rather than lose words.
                  Longhand, not `font`: the size changes between renders, and a
                  changing shorthand beside lineHeight makes React warn. */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <h1 style={{
                  flex: '0 1 auto', minWidth: 0,
                  margin: '2px 0 0', fontWeight: 700, fontSize: card.title.length > 18 ? 'min(22px, var(--hm-title))' : 'var(--hm-title)', fontFamily: "'Chakra Petch',sans-serif", lineHeight: 1.08, color: '#fff',
                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }}>{card.title}</h1>
                {/* The design's 👻: fades in and out beside the title while a
                    ghost challenge is live, and opens it. */}
                {ghostCh && (
                  <button type="button" className="hm-ghost" data-guide="home-ghost" onClick={onOpenGhost} aria-label="Your ghost challenge" style={{
                    flexShrink: 0, background: 'none', border: 0, padding: 10, margin: -8, cursor: 'pointer', fontSize: 24, lineHeight: 1,
                  }}>👻</button>
                )}
              </div>
              {/* With the week streak on (this card is then only a paused
                  session's) and for NEXT UP, the line takes two lines before
                  it is cut. */}
              <div style={weeksOn || card.next
                ? { fontSize: 14, lineHeight: 1.3, color: MUTED, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
                : { fontSize: 14, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{card.parts.join(' · ')}</div>
              {/* START follows the saved choice: AT YOUR PACE is the moves and a timer. */}
              {card.atPace && <div style={{ font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.16em', color: '#F2BE45' }}>AT YOUR PACE</div>}
              <div style={{ flexGrow: 1 }}/>
              <button type="button" className="hm-go" onClick={fx.wrap('top', card.onGo, { glow: TOP_CARD, onTap: () => primeAtTap(card.primes, !!card.chunk), ready: card.chunk || undefined })} aria-label={card.label} style={{
                height: 'var(--hm-go-h)', flexShrink: 0, borderRadius: 12, border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                background: 'linear-gradient(180deg,#FFE9A8 0%,#F2BE45 50%,#C98A1C 100%)', color: '#1A1204',
                font: "700 17px 'Chakra Petch',sans-serif", letterSpacing: '0.2em', boxShadow: '0 0 24px rgba(242,190,69,0.3)',
              }}><Play size={16} fill="currentColor" strokeWidth={0}/>{card.cta}</button>
            </div>
          </section>
          )}

        </div>

        {/* The two modes: FIT MODE | FIGHT MODE tabs joined to their art. */}
        <HomeModePicker onGo={(m) => (m === 'fight' ? onFightMode?.() : (onFitMode || onTrain)?.())}/>

        {/* One Arcade banner: NEW CAMPAIGN, COMING SOON, or TRAINING ARCADE (with NEXT UP). */}
        {banner.kind === 'new' ? (
          <button type="button" className="hm-camp" data-guide="home-arcade" data-arcade="new" onClick={() => onOpenConcept?.('fit')} aria-label={`New campaign: ${banner.entry.concept.title}. ${banner.done} of 3 done`} style={{
            position: 'relative', borderRadius: 14, overflow: 'hidden', padding: '0 14px', cursor: 'pointer', textAlign: 'left', color: '#fff',
            background: '#0b0718', display: 'flex', alignItems: 'center', gap: 12, width: '100%',
          }}>
            <SafeImage src={banner.entry.concept.art.wide} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '60% 30%' }}/>
            <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(10,0,22,.95) 0%, rgba(10,0,22,.7) 50%, rgba(10,0,22,.1) 100%)' }}/>
            <span className="hm-sheen"/>
            <span className="hm-camp-text" style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span className="hm-camp-pill" style={{ alignSelf: 'flex-start', padding: '3px 8px', borderRadius: 99, background: '#ff8a3a', color: '#2a0034', font: "800 8.5px 'Orbitron',sans-serif", letterSpacing: '0.14em' }}>◆ NEW CAMPAIGN</span>
              <span className="hm-camp-title" style={{ font: `900 ${banner.entry.concept.title.length > 14 ? 17 : 22}px/1 'Orbitron',sans-serif`, letterSpacing: '0.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.entry.concept.title}</span>
              <span className="hm-camp-line" style={{ font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.06em', color: '#f3e6d0', textShadow: '0 1px 6px rgba(0,0,0,.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Fit · Fight · Arcade · {banner.done} of 3 done</span>
            </span>
            <span style={{ position: 'relative', flexShrink: 0, font: "900 10px 'Orbitron',sans-serif", letterSpacing: '0.14em', color: '#F2BE45', textShadow: '0 0 6px #000, 0 1px 3px #000' }}>PLAY ▶</span>
          </button>
        ) : banner.kind === 'soon' ? (
          <button type="button" className="hm-soon" data-guide="home-arcade" data-arcade="soon"
            onClick={() => (comingSoonPosterDue(banner.entry) ? setSoonPoster(banner) : openSoon(banner))}
            aria-label={`Coming soon: ${banner.entry.concept.title}. ${banner.line}`} style={{
            position: 'relative', borderRadius: 14, overflow: 'hidden', padding: '0 14px', cursor: 'pointer', textAlign: 'left', color: '#fff',
            background: '#0b0718', display: 'flex', alignItems: 'center', gap: 12, width: '100%',
          }}>
            <SafeImage src={banner.entry.concept.art.wide} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '60% 30%', opacity: 0.6, filter: 'saturate(.8)' }}/>
            <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(10,0,22,.96) 0%, rgba(10,0,22,.78) 55%, rgba(10,0,22,.3) 100%)' }}/>
            <span className="hm-camp-text" style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span className="hm-camp-pill" style={{ alignSelf: 'flex-start', padding: '2px 8px', borderRadius: 99, border: '1px solid rgba(255,176,74,.6)', color: '#ffc58a', font: "800 8.5px 'Orbitron',sans-serif", letterSpacing: '0.14em' }}>◆ COMING SOON</span>
              <span className="hm-camp-title" style={{ font: "900 18px/1 'Orbitron',sans-serif", letterSpacing: '0.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.entry.concept.title}</span>
              <span className="hm-camp-line" style={{ font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.06em', color: '#e6dccb', textShadow: '0 1px 6px rgba(0,0,0,.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{banner.line}</span>
            </span>
            <ChevronRight size={20} color="#F2BE45" style={{ position: 'relative', flexShrink: 0, opacity: 0.8 }}/>
          </button>
        ) : (
          <button type="button" className={`hm-arcade${arcNext ? ' hm-arc-next' : ''}`} data-guide="home-arcade" data-arcade={arcNext ? 'next' : 'arcade'}
            onClick={arcNext ? () => onNextUp?.(nextUp) : arcadeTap}
            title="Training Arcade" aria-label={arcNext ? `Training Arcade. ${arcNext.label}` : 'Training Arcade'} style={{
            position: 'relative', borderRadius: 14, overflow: 'hidden', padding: '0 14px', cursor: 'pointer', textAlign: 'left',
            border: '1px solid rgba(242,190,69,0.35)', background: '#0B0718', display: 'flex', alignItems: 'center', gap: 12, width: '100%',
          }}>
            <SafeImage src="/static/revamp/arcade-banner.webp" alt="" style={{ position: 'absolute', top: 0, right: 0, height: '100%', width: 'auto', maxWidth: 'none' }}/>
            <div style={{ position: 'absolute', inset: 0, background: arcNext
              ? 'linear-gradient(90deg, #0B0718 0%, rgba(11,7,24,.95) 55%, rgba(11,7,24,.6) 78%, rgba(11,7,24,.25) 100%)'
              : 'linear-gradient(90deg, #0B0718 0%, rgba(11,7,24,.95) 38%, rgba(11,7,24,.55) 58%, rgba(11,7,24,0) 72%)' }}/>
            <div className="hm-scan"/>
            {arcNext ? (
              <span className="hm-arc-lines" style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
                  <span className="hm-arcade-title" style={{ font: "700 9px 'Orbitron',sans-serif", letterSpacing: '0.42em', color: '#5FE3FF', textShadow: '0 0 8px rgba(95,227,255,.6)', flexShrink: 0 }}>TRAINING</span>
                  <span className="hm-arcade-title" style={{
                    fontStyle: 'italic', fontWeight: 900, fontFamily: "'Orbitron',sans-serif", fontSize: 17, lineHeight: 1, letterSpacing: '0.04em', flexShrink: 0,
                    background: 'linear-gradient(180deg, #FFF6C8 0%, #FDE047 45%, #E0A21C 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
                    filter: 'drop-shadow(0 0 8px rgba(253,224,71,.3)) drop-shadow(1px 1px 0 #4C1D95)',
                  }}>ARCADE</span>
                </span>
                <span data-arcade-next="1" style={{ font: "600 12px/1.2 'Chakra Petch',sans-serif", color: '#F2EEFF', textShadow: '0 1px 6px rgba(0,0,0,.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{arcNextText}</span>
              </span>
            ) : (
              <span style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span className="hm-arcade-title" style={{ font: "700 9px 'Orbitron',sans-serif", letterSpacing: '0.42em', color: '#5FE3FF', textShadow: '0 0 8px rgba(95,227,255,.6)' }}>TRAINING</span>
                <span className="hm-arcade-title" style={{
                  fontStyle: 'italic', fontWeight: 900, fontFamily: "'Orbitron',sans-serif", lineHeight: 1, letterSpacing: '0.04em',
                  background: 'linear-gradient(180deg, #FFF6C8 0%, #FDE047 45%, #E0A21C 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
                  filter: 'drop-shadow(0 0 10px rgba(253,224,71,.35)) drop-shadow(2px 2px 0 #4C1D95)',
                }} data-big="1"><span className="hm-arcade-big">ARCADE</span></span>
                <span className="hm-arcade-sub" style={{ display: 'flex', alignItems: 'center', gap: 6, font: "700 9px 'Chakra Petch',sans-serif", letterSpacing: '0.18em', color: '#E6E2F5' }}>
                  STAGES<span style={{ color: '#5FE3FF' }}>◆</span>BOSSES<span style={{ color: '#5FE3FF' }}>◆</span>XP
                </span>
              </span>
            )}
            {arcNext
              ? <span style={{ position: 'relative', flexShrink: 0, font: "900 14px 'Orbitron',sans-serif", color: '#F2BE45', textShadow: '0 0 6px #000, 0 1px 3px #000' }}>▶</span>
              : <ChevronRight size={22} color="#F2BE45" style={{ position: 'relative', flexShrink: 0 }}/>}
          </button>
        )}

        {/* Quick Access: three shortcuts (no heading; YOUR GO-TOS when simplified). */}
        {/* Simplified Home: every block keeps today's size. Before YOUR GO-TOS
            are earned an empty, unseen row holds the tiles' place; the title
            sits on the row's top edge, so it takes no height either. */}
        {!showQuick && <div className="hm-quick-grid hm-quick-spacer" aria-hidden="true" style={{ visibility: 'hidden' }}/>}
        {showQuick && <div data-guide="home-quick" className="hm-quick hm-quick-grid" style={simpleHome ? { position: 'relative' } : undefined}>
          {simpleHome && <span className="hm-goto-title" style={{ position: 'absolute', zIndex: 1, top: -6, left: 10, padding: '0 6px', borderRadius: 6, background: '#0E0B18', font: "700 8px/12px 'Orbitron',sans-serif", letterSpacing: '0.16em', color: 'rgba(255,255,255,0.7)', pointerEvents: 'none' }}>YOUR GO-TOS</span>}
          {(favorites ? favoriteTiles : [
            { key: 'qm', label: 'QUICK MISSION', go: onQuickMission },
            { key: 'jt', label: 'JUST TRAIN', go: () => onJustTrain?.(disc) },
            { key: 'cc', label: 'COMBAT CONDITIONING', go: onCombatConditioning },
          ]).map(t => (
            <button key={t.key} type="button" className="hm-tile hm-quick-tile" onClick={t.go} style={{
              borderRadius: 14, background: '#0E0B18', border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 6px', color: '#fff',
            }}>
              <span style={{ font: "600 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', textAlign: 'center', lineHeight: 1.2 }}>{t.label}</span>
            </button>
          ))}
        </div>}
      </div>
      </div>

      {/* Nudges: one at a time, over the header, always dismissible. */}
      {!homeNotice && <div style={{ position: 'absolute', zIndex: 20, left: 16, right: 16, top: 10 }}>
        {nudge ? (
          <NudgeToast icon={nudge.icon} text={nudge.text} onGo={nudge.onGo} onClose={nudge.onClose} solid={weeksOn}/>
        ) : (
          <ReminderCard
            compact
            // The week streak (switch on): its streak case is the week streak's.
            weeks={weeksOn}
            // Opaque over the week streak's busier header, like the toast.
            style={weeksOn ? { background: '#140C26' } : undefined}
            onAction={(type) => {
              if (type === 'quickMission') onQuickMission?.();
              else if (type === 'fightFocus') onFightFocus?.(disc);
              else onTrain?.();
            }}
          />
        )}
      </div>}

      {/* The 1UP / POWER notice: a pop-up over the hub, once a visit. It waits
          while the guide, the RUSTY pop-up or an App pop-up is up. */}
      {homeNotice && !soonPoster && !helpOpen && !rustyPop && !appPopupOpen && (weekNotice ? (
        <HomeNoticeModal capsule={capsule}
          key={weekNotice.id} kind={weekNotice.kind} text={noticeCopy(weekNotice)} onClose={() => setWeekNotice(null)}
          slots={{ filled: weekNotice.freezes ?? 1, total: MAX_FREEZES }}
        />
      ) : (
        <HomeNoticeModal capsule={capsule}
          key={powerNotice.id} kind={powerNotice.kind} text={powerNoticeCopy(powerNotice)} onClose={() => setPowerNotice(null)}
          bar={powerNotice.kind === 'low' && Number.isFinite(powerNotice.pct) ? { from: Math.max(70, powerNotice.pct), to: powerNotice.pct } : undefined}
        />
      ))}
      {/* COMING SOON's announcement poster (shared/ComingSoonPoster); closing
          it opens what the banner opens. It waits like the notice does. */}
      {soonPoster && !helpOpen && !rustyPop && !appPopupOpen && (
        <ComingSoonPoster
          entry={soonPoster.entry} now={Math.max(dayAt, Date.now())}
          onClose={() => { const st = soonPoster; setSoonPoster(null); openSoon(st); }}
        />
      )}
      {helpOpen && guideDemo && <GuideDemo kind={guideDemo} sex={sex}/>}
      {helpOpen && <ScreenGuide steps={homeGuide({ weeks: weeksOn, power: powerOn, favorites: !!favorites, ghostStakes: ghostStakesOn, quick: showQuick })}
        onStep={(_i, st) => setGuideDemo(st?.demo || null)}
        onClose={() => { setGuideDemo(null); setHelpOpen(false); }}/>}
      {rustyPop && !appPopupOpen && !helpOpen && (
        <RustyPopup
          sex={sex} tierId={tier?.id} daysSince={rustyPop.daysSince}
          onRevive={() => { setRustyPop(null); startTop(); }}
          onLater={() => setRustyPop(null)}
        />
      )}
    </PhoneFrame>
  );
}
