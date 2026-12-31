import { useState, useCallback, useEffect, useMemo, useRef, Suspense } from 'react';
import { STYLE, C, fixedColumnLeft } from './Styles';
import ScreenRouter from './ScreenRouter';
import { addFightFocusSession, addComboCoachSession, addFitModeSession, addQuickMissionSession, quickMissionXp, addQuickMissionSoloSession, addCombatConditioningSession, addDailyMissionBonus, addHybridTrainingBonus, addCampSession, addBonusXp, loadStats, getLevel, stampLastSession } from './data/userStats';
import { suggestCardOn, noteFinishedSession, clearFinishedSession, setSuggestStarter, rowStamp, fightSession, comboSession, fitSession, questSession, conditioningSession, justTrainCfg, cardioEntry as suggestCardioEntry } from './data/suggestCard';
import { quickMissionConfig } from './data/quickMissionConfig';
import { buildNamedMission } from './data/namedWorkouts';
import { withoutGameLink } from './data/holdBacks';
import { stakesFor } from './data/xpStakes';
import { pickXpBanner } from './data/xpBanners';
import { settleFightXp } from './data/fightSessionXp';
import { consumeLabCode } from './data/strikeLab';
import { completeCampLevel, markCampComplete, loadCampProgress, isCampComplete, campDisc } from './data/campProgress';
import { campSessionState, markCampSessionDone } from './data/campSessions';
import { campSessionXp } from './protocol/content';
import { clearArcadeStage } from './data/arcadeCampaignProgress';
import { onStageClear, onSessionComplete } from './data/achievementTriggers';
import { completeStage as completeArcadeStage, recordBossAttempt, getBossRecord } from './data/arcadeProgress';
import { arcadeCfg, isFinalBoss } from './protocol/campaigns';
import { resolveFitPrescription, announcerLine, stageFinishers } from './data/arcadeSession';
import { packIdForCampaign } from './data/voicePacks';
import { recordFightSession } from './data/fightStats';
import { loadProfile, saveProfile } from './data/userProfile';
import { generateCombatConditioningMission } from './data/combatConditioningGenerator';
import { stopVoiceSession, setVoiceGender } from './voiceCoach';
import { initPersistentStorage } from './data/persistentStorage';
import { trackEvent, setErrorScreen, trackSessionStart, reportError } from './data/analytics';
import { safeStorage, safeSetItem, runStorageCheck, markOnboarded } from './data/storageHealth';
import StorageNotice from './shared/StorageNotice';
import { refreshEntitlement } from './data/entitlements';
import ScreenGuide from './shared/ScreenGuide';
import { SCREEN_GUIDES, withFavorites, withGhostStakes, withoutQuick, withFitTabs, withFightHub, withFightRounds, withCardio, withPracticeTabs, hubGuide, FIRST_TIPS, FIRST_INTRO } from './shared/screenGuides';
import { guidePageEntry, hubGuideCloseScreen } from './shared/guideFlow';
import GuideDemo from './shared/GuideDemo';
import { scrollGuideTarget } from './shared/hubScroll';
import FeedbackChip from './shared/FeedbackChip';
import { bankOnce } from './shared/lifecycleGuards';
// Already in the main bundle via HomeDashboard's Continue Challenge card, so
// this import adds nothing to the entry chunk.
import { TRAINING_ARCADE_SERIES, isSeriesPlayable, getSeriesById } from './data/trainingArcadeData';
import { preloadCriticalArt } from './shared/preloadImages';
import { challengeFromLocation, resolveChallenge, clearChallengeFromURL } from './data/challengeCodes';
import { migrateArcadeIds } from './data/arcadeIdMigration';
import ChallengeInboundModal from './shared/ChallengeInboundModal';
import ParQSheet from './shared/ParQSheet';
import FirstTip from './shared/FirstTip';
import { tipsSeen, markTipSeen } from './data/firstTips';
import { loadParq, saveParq } from './data/parq';
import { startCloudSync } from './data/cloudSync';
import { rememberSession, loadLastSession, programFor } from './data/lastSession';
import { recordKind } from './data/lastKind';
import { startProgramDay, completeProgramDay } from './data/workoutPrograms';
import { completePlanDay } from './data/workoutLibrary';
import { qmV2Enabled } from './data/qmV2';
import { settleSoloXp, settleGuidedXp, guidedRunRefused, combatRunRefused, roundSplits, hasRoundTimer } from './data/missionSolo';
import { resolveQuickMissionRun, missionRunsAtYourPace, isGeneratedMission } from './data/soloFromGenerated';
import { loadShelfPrefs } from './data/loadoutMissions';
import PracticeInvite from './PracticeInvite';
import ConceptDropPopup from './shared/ConceptDropPopup';
import { PAD_WORK } from './PracticeMode';
import { duePopup as dueConceptPopup, markPopupSeen as markConceptPopupSeen, recordConceptSession, setOwnerPreview, entryFor as conceptEntryFor, stageCfg as conceptStageCfg, featuredEntry, isOwnerPreview } from './data/concepts';
import { tapesEnabled, pendingTape } from './data/tapes';
import { conceptSaga } from './data/concepts/saga';
import HauntWelcome from './HauntWelcome';
import { shouldShowIntro, markIntroShown, shouldShowWeekly, markWeeklyShown } from './data/practiceInvite';
import GhostChallenge from './GhostChallenge';
import Comeback from './Comeback';
import { maybeOfferChallenge, declineChallenge, settleChallenge, getActiveChallenge, hauntFromLocation, takeHaunt, unseenHaunt, markChallengeSeen, prefetchStranger, acceptChallenge, settleAbandoned } from './data/ghostChallenges';
import { dueComeback, markComebackShown, remindComebackNextWeek } from './data/comeback';
import { getLastBattle } from './data/ghostBattles';
import { ghostSexFromProfile } from './data/ghostSounds';
import { prefetchGhostSounds } from './data/ghostSoundPlayer';
import { retentionOn, simplifyOn } from './data/retentionFlags';
import { goTosReady } from './data/favorites';
import { cardRunDone, cardRowFields } from './data/fitCard';
import { rememberCardRun } from './data/fitCardStore';
import { dueRustyPopup } from './data/powerStore';
import { settleTodaysBout, releaseBoutArm, holdBoutArm, resumeBoutArm } from './data/dailyMission';
import { fightBoardStart, fightBoardFinish, missionBoardStart, missionBoardFinish } from './data/scoreBoardRules';
import { startBoardRun, flushBoardQueue } from './data/scoreBoardCloud';

// 2.10 — v2 campaign stars: completion-quality is the gate (you only earn stars
// by fully + validly clearing), difficulty sets the count. FULL ARC gets +1 for
// doing both blocks. Recorded via completeArcadeStage so the ladder (which reads
// arcadeProgress) unlocks the next stage and lights up the ★.
const STAR_BY_DIFF = { easy: 1, normal: 2, hard: 3 };

if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  const _imgPaths = [
    '/static/brand/background-w-logo.png',
    '/static/brand/tm-logo-gold.png',
    '/static/fitmode/cardio-mode-banner.webp',
    '/static/fitmode/cardio-finisher-sub-banner.png',
  ];
  _imgPaths.forEach(p => {
    const img = new Image();
    img.onerror = () => console.warn('Missing Training Mode image:', p);
    img.src = p;
  });
}

// Every screen that can have a clock running on it. Being in this set is what
// makes a session survive the OS: it is stashed on the way out and comes back
// on the next launch. Leaving a player out of it is invisible until the day the
// phone rings mid-session and the athlete lands on the splash screen.
//
// Training Camp (single and full) and the post-workout Cardio Finisher were
// both outside it — they rebuild from campCtx / cardioContext, which the
// snapshot did not carry, so a camp round lost to a phone call was gone. Both
// now stash with the context they need to come back.
const TAPE_RETURN_SCREENS = new Set(['home', 'fit_hub', 'fight_hub']);
const ACTIVE_SESSION_SCREENS = new Set([
  'timer', 'combo_active', 'qm_active', 'fit_workout', 'cc_active', 'arcade_session', 'cardio_mode',
  'camp_session', 'camp_full', 'cardio_finisher',
]);
// cardio_mode is a setup screen most of the time and a session only while a
// run is live. The run player reports { live: true } through onSessionState;
// without it the screen is not stashed and the boot restore leaves it alone.
// AT YOUR PACE's warm-up and WORKOUTS screen come before the clock: they
// report { preRun: true } and leaving them leaves nothing to resume.
function isSessionScreenLive(screen, internalState) {
  if (screen === 'cardio_mode') return !!internalState?.live;
  if (screen === 'qm_active' && internalState?.preRun === true) return false;
  return true;
}

// Whether a program / plan day counts as done, so its rotation moves on:
// finished outright, or at least three quarters of the exercises done (one
// skipped move is not a quit). Quitting halfway keeps the same day up next.
function dayCounts(done, total, completed) {
  if (completed) return true;
  return total > 0 && done >= Math.ceil(total * 0.75);
}

// Stable per-combo key so the Hybrid Training Bonus is awarded only once for a
// given workout + cardio finisher, even across double-fires, refresh, or reopen.
function makeHybridBonusKey(mode) {
  const sid = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  return `tm_hybrid_bonus_${mode}_${sid}`;
}

// Called inside the end-of-session handlers, before the screen changes: it must never throw.
function tryCompleteDailyMission(completedActionType) {
  try { completeDailyMissionIfDue(completedActionType); } catch (e) { reportError(e, 'daily-mission'); }
}
function completeDailyMissionIfDue(completedActionType) {
  if (typeof localStorage === 'undefined') return;
  const today = new Date().toISOString().slice(0, 10);
  const isActive = localStorage.getItem('dailyMissionActive') === 'true';
  const alreadyDone = localStorage.getItem('dailyMissionCompleted') === 'true';
  const missionDate = localStorage.getItem('dailyMissionDate');
  if (!isActive || alreadyDone || missionDate !== today) return;

  let missionData;
  try { missionData = JSON.parse(localStorage.getItem('dailyMissionActiveData') || 'null'); }
  catch { return; }
  if (!missionData || !missionData.action) return;

  const actionMap = {
    quickMission: 'quickMission',
    fightFocus: 'fightFocus',
    comboCoach: 'comboCoach',
    fitSetup: 'fitMode',
    practice: 'startHere',
    startHere: 'startHere',
    combatConditioning: 'combatConditioning',
  };
  const expectedType = actionMap[missionData.action];
  if (completedActionType !== expectedType) return;

  // The first flag decides: if it cannot be saved the bonus would be paid again on the next completion,
  // so nothing is paid. The other two writes cannot take the bonus away.
  if (!safeSetItem('dailyMissionCompleted', 'true')) return;
  safeSetItem('dailyMissionActive', 'false');
  try { localStorage.removeItem('dailyMissionActiveData'); } catch { /* best effort */ }
  addDailyMissionBonus();
  trackEvent('daily_mission_complete', { action: completedActionType });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('training-mode-stats-updated'));
  }
}

const ONBOARDING_KEY = 'trainingModeOnboardingComplete';
// Set while a haunt-link newcomer is doing their battle before setup; the
// welcome page takes over as soon as they leave the battle screens.
const HAUNT_NEWCOMER_KEY = 'tm_haunt_newcomer';
const HAUNT_BATTLE_SCREENS = new Set(['start', 'onboarding', 'setup', 'timer', 'summary', 'level_up']);
const TOUR_KEY = 'trainingModeTourComplete';
// The session starts the health check goes in front of (simplify.onboarding).
const PARQ_FIRST = ['goQuickMissionActive', 'goFitWorkout', 'goTimer', 'goComboActive', 'goCombatCondActive', 'goCampSession', 'goArcadeSession', 'goStartHere', 'goCardioMode'];

// Arcade ids were renamed off their source franchises (ARC_BAKI → ARC_GRAPPLER,
// `berserk-struggler` → `struggler-protocol`, and the stage ids inside them).
// Those ids are ALSO progress keys, so stored progress has to be rewritten
// before anything reads it — hence module scope, which runs before the first
// render rather than after it. Idempotent, so this is free on every later boot.
migrateArcadeIds();

const PAUSED_SESSION_KEY = 'trainingModePausedSession';
// A paused session older than this gets dropped instead of offered as
// "Continue." Ninety minutes is a middle-ground between the athlete's
// 1-2 hour ask and what other fitness apps do: Peloton auto-ends after
// 2 h idle, Fitbod at 3 h, Nike Run Club auto-pauses at 15 min but the
// session itself persists. Ninety minutes catches "left it up overnight"
// cleanly and still gives room for a legitimately long session — a 60
// min strength block plus a stretch and a shower is under it.
const PAUSED_SESSION_MAX_AGE_MS = 90 * 60 * 1000;
// How often a running session writes itself to storage. The OS can kill a
// backgrounded PWA without warning (memory pressure during a phone call is the
// common one), and no lifecycle event is guaranteed to fire first — so the
// session also saves on a timer. At 5s the worst case is losing five seconds.
const SESSION_AUTOSAVE_MS = 5000;

// Two paused sessions can wait at once — a Quick Mission AND a Build Workout
// — one per kind of session (its screen). Pausing a third of a new kind
// drops the older one; pausing the same kind again replaces it. Slot 0 is
// the most recent: it drives the Continue card, the floating pill and the
// boot restore; slot 1 shows as "also paused" on Home.
const PAUSED_SLOTS = 2;

function loadPausedSessions() {
  try {
    if (typeof localStorage === 'undefined') return [];
    // The single-session key from before the second slot migrates once.
    let raw = localStorage.getItem(PAUSED_SESSION_KEY);
    if (raw && raw.trim().startsWith('{')) raw = `[${raw}]`;
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = (Array.isArray(parsed) ? parsed : [parsed])
      .filter(x => x && x.timestamp && Date.now() - x.timestamp <= PAUSED_SESSION_MAX_AGE_MS)
      .slice(0, PAUSED_SLOTS);
    if (!list.length) localStorage.removeItem(PAUSED_SESSION_KEY);
    return list;
  } catch {
    return [];
  }
}

function savePausedSessions(list) {
  try { if (typeof localStorage === 'undefined') return; } catch { return; } // blocked site data throws on access
  if (list && list.length) {
    try { localStorage.setItem(PAUSED_SESSION_KEY, JSON.stringify(list.slice(0, PAUSED_SLOTS))); }
    catch { /* quota or serialization error */ }
  } else {
    localStorage.removeItem(PAUSED_SESSION_KEY);
  }
}

// A new snapshot goes to the front; an older one of the SAME kind is replaced.
function mergePaused(snap, list) {
  return [snap, ...list.filter(x => x.screen !== snap.screen)].slice(0, PAUSED_SLOTS);
}

// Storage-only write from the lifecycle saver: keeps the other slot intact.
function stashPausedSession(snap) {
  savePausedSessions(mergePaused(snap, loadPausedSessions()));
}

export default function App() {
  // Retention feature 1 (weekly streak + daily mission), behind its switch.
  const [weeksOn] = useState(() => retentionOn('weeks'));
  const [favoritesOn] = useState(() => retentionOn('favorites'));
  // The intro tour's ghost example shows the stakes modal while they are on.
  const [ghostStakesOn] = useState(() => retentionOn('ghostStakes'));
  // POWER, RUSTY and REVIVE (data/power), behind their own switch: the RUSTY
  // pop-up takes a turn in the open's one-interstitial queue (goAfterSplash)
  // and Home shows it (its REVIVE is Home's top START).
  const [powerOn] = useState(() => retentionOn('power'));
  // The world score board (switch `scores`): a ticket at START for a session
  // that could go on a board, its score at FINISH (data/scoreBoardRules,
  // data/scoreBoardCloud). Off: no ticket, no network call, nothing shown.
  // Read when it is needed, not held from the first render: the owner preview
  // is turned on by the lab link after the app has opened (and from Strike
  // Lab), and a value held from the first render kept every board off until
  // the app was closed and opened again.
  const scoresOn = () => retentionOn('scores');
  const boardRunRef = useRef(null);
  // A score that finished offline waits on the phone and goes up when the app
  // opens or the phone comes back online (its ticket is good for 24 hours).
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const flush = () => { if (scoresOn()) flushBoardQueue(); };
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, []);
  // The path + stars (switch `path`): a replayed Session 1 of a cleared split
  // level ends on its own SESSION 1 COMPLETE screen (a run is S1 then S2).
  const [pathOn] = useState(() => retentionOn('path'));
  const [rustyTurn, setRustyTurn] = useState(false);
  const rustyTurnRef = useRef(false); // the turn is out with Home (answered once)
  const [screen,   setScreen  ] = useState('start');
  const [disc,     setDisc    ] = useState('Boxing');
  const [cfg,      setCfg     ] = useState(null);
  const [session,  setSession ] = useState(null);
  const [campCtx,    setCampCtx   ] = useState(null);   // 2.4 — active camp session ctx
  const [campResult, setCampResult] = useState(null);   // 2.4 — camp completion result
  const [comboCfg, setComboCfg] = useState(null);
  const [fitCfg,   setFitCfg  ] = useState(null);
  const [qmCfg,    setQmCfg   ] = useState(null);
  const [qmResult, setQmResult] = useState(null);
  // How Quick Mission setup was opened: Build Workout's MAX OUT opens it on the Mission Library.
  const [qmEntry,  setQmEntry ] = useState(null);
  const [ccMission, setCcMission] = useState(null);
  const [ccResult,  setCcResult ] = useState(null);
  const [cardioContext, setCardioContext] = useState(null);
  const [cardioEntry,   setCardioEntry  ] = useState(null); // e.g. { ghost: 'best' } from the hub
  const [cardioResult,  setCardioResult ] = useState(null);
  const [arcadeSeries, setArcadeSeries] = useState(null);
  const [arcadeStage,  setArcadeStage ] = useState(null);
  const [arcadeMode,   setArcadeMode  ] = useState(null);
  const [arcadeOrder,  setArcadeOrder ] = useState(null);
  const [arcadeSettings, setArcadeSettings] = useState(null);
  const [profile,  setProfile ] = useState(() => loadProfile());
  const [pausedSlots, setPausedSlots] = useState(() => loadPausedSessions());
  const pausedSession = pausedSlots[0] || null;
  const pausedAlt = pausedSlots[1] || null;
  // Drop the paused session of one kind (the screen it ran on), keep the other.
  const dropPausedFor = useCallback((scr) => {
    setPausedSlots(list => {
      if (!list.some(x => x.screen === scr)) return list;
      const next = list.filter(x => x.screen !== scr);
      savePausedSessions(next);
      return next;
    });
  }, []);
  // A session that ENDED (finished, or stopped to its summary) is gone for
  // good: drop its slot and also the lifecycle saver's storage-only snapshot
  // of it. The slot list usually lacks that snapshot (arriving on the screen
  // already dropped the slot, and the saver never touches the list), so
  // dropPausedFor alone left it in storage. The next launch then restored the
  // finished run as a live one, and saving it again paid the XP twice.
  // endedScreenRef stops the saver from writing it back before the screen
  // changes; the saver clears it when a session screen mounts.
  const endedScreenRef = useRef(null);
  // The screen whose run has been BANKED (XP and the session row written).
  // A second end call for the same run (a double tap, a timer firing after
  // the hand-off) must not bank it again. It is set only once the end handler
  // has run to its end: a finish that threw (the stats write on a full
  // storage) banked nothing and has to be retried from the list.
  const bankedScreenRef = useRef(null);
  // The last Quick Mission run banked (QuickMissionActive's runId).
  const bankedRunIdRef = useRef(null);
  const endSessionFor = useCallback((scr) => {
    endedScreenRef.current = scr;
    const stored = loadPausedSessions();
    if (stored.some(x => x.screen === scr)) savePausedSessions(stored.filter(x => x.screen !== scr));
    dropPausedFor(scr);
  }, [dropPausedFor]);
  const [resumeData, setResumeData] = useState(null);
  const [levelUp, setLevelUp] = useState(null);
  const [showOffline, setShowOffline] = useState(false);
  // The coach never goes silent without a sign: a line that could not be said
  // shows its words for a few seconds ('tm-coach-caption', voiceCoach.js), and
  // START shows "loading coach" while it waits for the recorded clips.
  const [coachCaption, setCoachCaption] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  useEffect(() => {
    let t = null;
    const onCaption = (e) => {
      setCoachCaption(String((e && e.detail && e.detail.text) || ''));
      clearTimeout(t);
      t = setTimeout(() => setCoachCaption(''), 3500);
    };
    const onLoading = (e) => setCoachLoading(!!(e && e.detail && e.detail.on));
    window.addEventListener('tm-coach-caption', onCaption);
    window.addEventListener('tm-coach-loading', onLoading);
    return () => { clearTimeout(t); window.removeEventListener('tm-coach-caption', onCaption); window.removeEventListener('tm-coach-loading', onLoading); };
  }, []);
  useEffect(() => { initPersistentStorage(); }, []);
  // Which app-level guide is running: 'full_intro' (first-run + replay),
  // 'arcade_saga_select' (the ? on
  // the arcade), or null. Lives up here rather than inside a screen because
  // cross-screen guides navigate, and a guide rendered inside a screen dies
  // the moment that screen unmounts.
  const [pathTour, setPathTour] = useState(null);
  const pathTourLastRef = useRef(false); // reached the final step?
  // Beta ND-06 — the PAR-Q now runs once at the END of onboarding (both the
  // completed and the skipped questionnaire path), before the intro tour, so
  // every mode is covered for new users. Camp keeps its own gate and the
  // Arcade gains one as the safety net for pre-existing profiles.
  const [showParqGate, setShowParqGate] = useState(false);
  // Practice posters: 'intro' once after first-run setup, 'weekly' on open.
  const [practiceInvite, setPracticeInvite] = useState(null);
  // Concept drops: the page being viewed ({ id, tab, from }) and the once-per-drop pop-up.
  const [conceptView, setConceptView] = useState(null);
  const [conceptPopup, setConceptPopup] = useState(null);
  // Coach's Tapes: which hub opened the shelf ('fit' | 'fight' | 'all').
  const [tapesFrom, setTapesFrom] = useState('all');
  // Ghost challenge screen: { view: 'challenge' | 'haunt', challenge?, ghost?, xpLine? }.
  const [ghostView, setGhostView] = useState(null);
  // The challenge Fight Focus setup was opened for (null = a plain setup).
  const [ghostLaunch, setGhostLaunch] = useState(null);
  // A due comeback cutscene, and a Combat Conditioning preset it asked for.
  const [comeback, setComeback] = useState(null);
  // A newcomer who arrived by a friend's haunt link (no setup yet): the
  // two-page welcome, then the battle or the app, then the 'welcome' page.
  // { page: 'intro' | 'battle' | 'welcome', challenge, beaten? }
  const [hauntIntro, setHauntIntro] = useState(null);
  const [ccPreset, setCcPreset] = useState(null);
  // A friend's haunt link (?h=): it becomes the live challenge straight away.
  // Someone already set up sees it now; a first-run user after onboarding,
  // at the next open (goAfterSplash).
  // A short code (?h=HX7K2Q) is looked up on the server first, so this is
  // async. Also keeps a stranger's ghost on hand for the next challenge.
  useEffect(() => {
    // A ghost race started on an earlier open and never finished counts as a
    // loss once it can no longer be resumed (ghost stakes switch only).
    settleAbandoned();
    hauntFromLocation().then((g) => {
      if (!g) {
        // A newcomer who reloads before battling or setting up gets the
        // welcome pages back, as long as that friend's ghost is still waiting.
        try {
          const id = localStorage.getItem(HAUNT_NEWCOMER_KEY);
          const live = getActiveChallenge();
          if (id && live?.id === id && localStorage.getItem(ONBOARDING_KEY) !== 'true') setHauntIntro({ page: 'intro', challenge: live });
        } catch { /* best-effort */ }
        return;
      }
      const ch = takeHaunt(g);
      markChallengeSeen();
      prefetchGhostSounds(ghostSexFromProfile(loadProfile()), ['appear']);
      if (safeStorage()?.getItem(ONBOARDING_KEY) === 'true') {
        setGhostView({ view: 'challenge', challenge: ch });
      } else {
        // Never used the app: explain it, and the challenge, first.
        try { localStorage.setItem(HAUNT_NEWCOMER_KEY, ch.id); } catch { /* best-effort */ }
        setHauntIntro({ page: 'intro', challenge: ch });
      }
    });
    prefetchStranger(loadProfile()?.discipline || 'Boxing');
    // A live challenge pops up on this open: its sounds (switch ghostSounds)
    // are fetched now, in the background.
    if (getActiveChallenge()) prefetchGhostSounds(ghostSexFromProfile(loadProfile()), ['appear']);
  }, []);
  const afterParqRef = useRef(null);
  // Once per open, at boot (so an athlete restored straight into a session is checked too): does this
  // phone keep what the app saves? (data/storageHealth)
  useEffect(() => {
    let done = false;
    try { done = safeStorage()?.getItem(ONBOARDING_KEY) === 'true'; } catch { done = false; }
    runStorageCheck({ onboardingDone: done });
  }, []);
  useEffect(() => {
    const ls = safeStorage();
    if (hauntIntro || !ls) return;
    const id = ls.getItem(HAUNT_NEWCOMER_KEY);
    if (!id || ls.getItem(ONBOARDING_KEY) === 'true' || HAUNT_BATTLE_SCREENS.has(screen)) return;
    const live = getActiveChallenge();
    setHauntIntro({ page: 'welcome', challenge: live || null, beaten: !live || live.id !== id });
  }, [screen, hauntIntro]);
  const [pendingChallenge, setPendingChallenge] = useState(null); // inbound challenge (deep link)
  const activeSessionStateRef = useRef(null);
  // Level captured at the start of a session so the cardio finisher (which adds
  // more XP after the main block) can still detect a level-up against it.
  const sessionStartLevelRef = useRef(null);

  // After a session awards XP, show the Level Up reveal (design 6a) before the
  // completion screen when the player crossed a level boundary; otherwise go
  // straight to the completion screen.
  const routeAfterXp = (beforeLevel, nextScreen) => {
    const afterLevel = getLevel(loadStats().xp);
    if (afterLevel > beforeLevel) {
      setLevelUp({ fromLevel: beforeLevel, toLevel: afterLevel, nextScreen });
      setScreen('level_up');
    } else {
      setScreen(nextScreen);
    }
  };

  // Merged onto the STORED profile, not this component's copy: the
  // discipline tabs (and Practice) save straight to storage, and merging onto
  // a stale copy quietly put the old discipline back.
  const updateProfile = (nextProfile) => {
    const merged = { ...loadProfile(), ...nextProfile };
    saveProfile(merged);
    setProfile(merged);
  };

  // A pure snapshot of everything needed to rebuild the running session. No
  // side effects, so the lifecycle saver below can call it without stopping the
  // voice or clearing the live state ref — the session may well continue.
  // `reason` separates a deliberate exit ('nav', which leaves the resume banner
  // for later) from the OS taking the app away ('lifecycle', which comes back
  // into the player automatically on next launch).
  const buildSessionSnapshot = useCallback((reason) => {
    if (!ACTIVE_SESSION_SCREENS.has(screen)) return null;
    // A session that ended (endSessionFor) has nothing to resume, from the
    // lifecycle saver or from a tap on Home while its end screen shows.
    if (endedScreenRef.current && endedScreenRef.current === screen) return null;
    if (!isSessionScreenLive(screen, activeSessionStateRef.current)) return null;
    const internalState = activeSessionStateRef.current
      ? { ...activeSessionStateRef.current, savedAt: Date.now() }
      : null;
    return {
      screen,
      disc,
      cfg,
      comboCfg,
      fitCfg,
      qmCfg,
      ccMission,
      arcadeSeries,
      arcadeStage,
      arcadeMode,
      arcadeOrder,
      arcadeSettings,
      // camp_session / camp_full rebuild from campCtx, and cardio_finisher from
      // cardioContext. Without them in the snapshot those screens restore into
      // a router branch whose guard is false and fall through to the splash.
      campCtx,
      cardioContext,
      // cc_complete / qm_complete need their result, and the cardio finisher that follows a circuit
      // reaches them: without the result in the snapshot a reload during the finisher ended on a blank screen.
      ccResult,
      qmResult,
      session,
      internalState,
      reason: reason || 'nav',
      timestamp: Date.now(),
    };
  }, [screen, disc, cfg, comboCfg, fitCfg, qmCfg, ccMission, arcadeSeries, arcadeStage, arcadeMode, arcadeOrder, arcadeSettings, campCtx, cardioContext, ccResult, qmResult, session]);

  // Today's Bout (week streak switch): its daily bonus is settled in ONE place,
  // whatever route the card opened. Every session banks its row through
  // data/userStats, which announces each write; the first session row after
  // the card's START is the card's session (data/dailyMission settleTodaysBout).
  // A cloud restore says so on its event: its rows are another device's.
  useEffect(() => {
    if (!weeksOn || typeof window === 'undefined') return undefined;
    const onBank = (e) => { settleTodaysBout({ restored: !!e?.detail?.restored }); };
    window.addEventListener('training-mode-stats-updated', onBank);
    return () => window.removeEventListener('training-mode-stats-updated', onBank);
  }, [weeksOn]);
  // Back on Home with no session started from the card's START (none paused
  // since), that START no longer counts.
  useEffect(() => {
    if (!weeksOn || screen !== 'home') return;
    releaseBoutArm({ pausedAt: pausedSlots.map((p) => p?.timestamp) });
  }, [weeksOn, screen, pausedSlots]);

  // The setup page's opening request is used once: leaving the page clears it.
  useEffect(() => { if (screen !== 'qm_setup') setQmEntry(null); }, [screen]);

  const pauseCurrentSession = useCallback(() => {
    const paused = buildSessionSnapshot('nav');
    if (!paused) return null;
    stopVoiceSession();
    setPausedSlots(list => { const next = mergePaused(paused, list); savePausedSessions(next); return next; });
    activeSessionStateRef.current = null;
    // Today's Bout: the card's session waits paused; until it is resumed, a
    // session banked is another one's (data/dailyMission holdBoutArm).
    if (weeksOn) holdBoutArm(paused.timestamp);
    return paused;
  }, [buildSessionSnapshot, weeksOn]);

  // Resume one slot. It is promoted to the front first, so isResuming (which
  // reads slot 0) and the clear-on-arrival effect both see it.
  const resumeSlot = useCallback((ps) => {
    if (!ps) return;
    if (weeksOn) resumeBoutArm(ps.timestamp);
    setPausedSlots(list => { const next = [ps, ...list.filter(x => x !== ps)]; savePausedSessions(next); return next; });
    setDisc(ps.disc);
    setCfg(ps.cfg);
    setComboCfg(ps.comboCfg);
    setFitCfg(ps.fitCfg);
    setQmCfg(ps.qmCfg);
    setCcMission(ps.ccMission);
    setArcadeSeries(ps.arcadeSeries);
    setArcadeStage(ps.arcadeStage);
    setArcadeMode(ps.arcadeMode);
    setArcadeOrder(ps.arcadeOrder);
    setArcadeSettings(ps.arcadeSettings || null);
    if (ps.campCtx) setCampCtx(ps.campCtx);
    if (ps.cardioContext) setCardioContext(ps.cardioContext);
    if (ps.ccResult) setCcResult(ps.ccResult);
    if (ps.qmResult) setQmResult(ps.qmResult);
    if (ps.session) setSession(ps.session);
    setResumeData(ps.internalState || null);
    setScreen(ps.screen);
  }, [weeksOn]);
  const resumeSession = useCallback(() => resumeSlot(pausedSession), [resumeSlot, pausedSession]);
  const resumeAltSession = useCallback(() => resumeSlot(pausedAlt), [resumeSlot, pausedAlt]);

  // ── Surviving the OS ──────────────────────────────────────────────────────
  // The ONLY writer of the paused session used to be pauseCurrentSession(),
  // which fires from in-app navigation (goHome, goProfile…). Nothing wrote on
  // the way OUT of the app, so a phone call that got the PWA evicted lost the
  // whole session: on return the page reloaded, found an empty key, and booted
  // to the splash screen. useAutoPauseOnHidden paused the timer in memory, but
  // memory is exactly what the OS reclaims.
  //
  // So a running session now saves itself when the app is hidden, when the page
  // is being torn down, and on a timer in between (no lifecycle event is
  // guaranteed to fire before a kill). It writes storage ONLY — never
  // the paused-session state — because the state setter drives the resume banner, and
  // a session that is merely backgrounded has not been left.
  const snapshotRef = useRef(buildSessionSnapshot);
  useEffect(() => { snapshotRef.current = buildSessionSnapshot; }, [buildSessionSnapshot]);

  useEffect(() => {
    if (!ACTIVE_SESSION_SCREENS.has(screen)) return undefined;
    if (typeof document === 'undefined') return undefined;
    endedScreenRef.current = null; // a new session on this screen
    bankedScreenRef.current = null;
    const stash = () => {
      const snap = snapshotRef.current?.('lifecycle');
      // Never for a session that just ended (see endSessionFor).
      if (snap && snap.screen !== endedScreenRef.current) stashPausedSession(snap);
    };
    const onVisibility = () => { if (document.hidden) stash(); };
    stash(); // close the gap between entering a session and the first tick
    const timer = setInterval(stash, SESSION_AUTOSAVE_MS);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stash);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stash);
    };
  }, [screen]);

  // Coach's Tapes: back from YouTube — or a cold reload while a tape is
  // pending — lands on the shelf so the clear can be claimed. From Home or a
  // hub only, never out of a live session, and only on the way back in.
  const tapeBootRef = useRef(true);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    // A pending tape whose bar was already shown (seen) stops pulling the
    // athlete back on every app switch; a cold boot still lands them there.
    const claim = (force) => {
      if (document.visibilityState !== 'visible' || !TAPE_RETURN_SCREENS.has(screen)) return;
      if (!tapesEnabled()) return;
      const p = pendingTape();
      if (!p || (p.seen && !force)) return;
      setTapesFrom('all'); setScreen('tapes');
    };
    const onReturn = () => claim(false);
    if (tapeBootRef.current && TAPE_RETURN_SCREENS.has(screen)) { tapeBootRef.current = false; claim(true); }
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('pageshow', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('pageshow', onReturn);
    };
  }, [screen]);

  const discardPausedSession = useCallback(() => {
    setPausedSlots(list => { const next = list.slice(1); savePausedSessions(next); return next; });
    setResumeData(null);
  }, []);
  const discardAltSession = useCallback(() => {
    setPausedSlots(list => { const next = list.slice(0, 1); savePausedSessions(next); return next; });
  }, []);

  // Prune stale paused sessions on visibility → 'visible' and once a minute
  // while the app is open. loadPausedSessions already applies the age
  // filter on cold boot; this is the live-app equivalent so an athlete who
  // left the app open on Home doesn't keep seeing a stale Continue card
  // for a session they last touched 90 minutes ago.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const prune = () => {
      setPausedSlots(list => {
        const fresh = list.filter(x => x && x.timestamp && Date.now() - x.timestamp <= PAUSED_SESSION_MAX_AGE_MS);
        if (fresh.length === list.length) return list;   // nothing to do, keep same ref
        savePausedSessions(fresh);
        return fresh;
      });
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') prune(); };
    const timer = setInterval(prune, 60_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Boot: a session the OS interrupted comes straight back INTO its player,
  // paused, rather than dumping the athlete on the splash screen. Only for
  // 'lifecycle' stashes — a session the athlete deliberately navigated away
  // from keeps the existing resume-banner behaviour, because leaving was their
  // choice. resumeSession() feeds isResuming, which starts the player paused
  // and skips the warm-up, so they land exactly where they were with the clock
  // held and tap RESUME to carry on.
  // The athlete's coach voice, set before the boot restore below: a player
  // the app comes back into never passes a setup screen that would set it,
  // and without this it spoke in the default voice. Also follows a change.
  useEffect(() => { setVoiceGender(profile?.voiceCoach || 'FEMALE'); }, [profile?.voiceCoach]);
  const bootRestoredRef = useRef(false);
  useEffect(() => {
    if (bootRestoredRef.current) return;
    bootRestoredRef.current = true;
    const stashed = pausedSession;
    if (!stashed || stashed.reason !== 'lifecycle') return;
    if (!ACTIVE_SESSION_SCREENS.has(stashed.screen)) return;
    resumeSession();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arriving on a session screen — by RESUME or by starting fresh — retires
  // the paused session of that kind; the other slot waits on. A guide that
  // only shows a page (the CARDIO page tour) is neither, so it keeps the slot.
  useEffect(() => { if (!pathTour) dropPausedFor(screen); }, [screen, pathTour, dropPausedFor]);
  // Crash reports say which screen the athlete was on.
  useEffect(() => { setErrorScreen(screen); }, [screen]);

  // Cloud progress sync. No-ops entirely while signed out; once an account
  // exists it mirrors local progress up and restores it on a fresh device.
  useEffect(() => startCloudSync(), []);

  // Reset scroll to the top on every screen change so a new page never opens
  // mid-scroll carried over from the previous one.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo(0, 0);
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }, [screen]);

  // Real connectivity detection. The app is local-first, so going offline just
  // flashes a small bottom-left toast for ~4s rather than blocking anything.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let hideTimer;
    const flash = () => { setShowOffline(true); clearTimeout(hideTimer); hideTimer = setTimeout(() => setShowOffline(false), 4000); };
    const on = () => { setShowOffline(false); clearTimeout(hideTimer); };
    const off = () => { flash(); };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    if (navigator.onLine === false) flash();
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); clearTimeout(hideTimer); };
  }, []);

  const reportSessionState = useCallback((state) => {
    activeSessionStateRef.current = state;
  }, []);

  // Warm the cache for upcoming art (hub banners, saga posters, backdrops)
  // once, at idle priority, so screens open with images already loaded.
  useEffect(() => { preloadCriticalArt(); }, []);

  // Challenge deep link (?ch=<code>): a friend's scan-to-start link. Resolve it
  // to a real series+stage and offer to jump in; strip the param so a reload
  // doesn't re-fire. Invalid/unknown codes are ignored silently.
  useEffect(() => {
    const decoded = challengeFromLocation();
    if (!decoded) return;
    // Consume each code once per session so a persisted ?ch= (or a reload) can't
    // re-fire the prompt, even if the URL isn't cleared by the environment.
    const key = `${decoded.seriesId}|${decoded.stageId}|${decoded.mode}|${decoded.difficulty}`;
    try { if (sessionStorage.getItem('tm_challenge_seen') === key) { clearChallengeFromURL(); return; } } catch { /* noop */ }
    const resolved = resolveChallenge(decoded);
    try { sessionStorage.setItem('tm_challenge_seen', key); } catch { /* noop */ }
    clearChallengeFromURL();
    if (resolved) { setPendingChallenge(resolved); trackEvent('challenge_opened', { series: resolved.series.id, mode: resolved.mode }); }
  }, []);

  // Strike Lab — private diagnostics. Opens only from ?lab=<owner code>;
  // the code is checked against a hash and stripped from the URL. Nothing in
  // the app links here.
  useEffect(() => {
    let live = true;
    // Unlocking the lab also turns on owner preview of unreleased concept drops on this phone.
    consumeLabCode().then(ok => { if (live && ok) { setOwnerPreview(true); setScreen('strike_lab'); } }).catch(() => {});
    return () => { live = false; };
  }, []);

  // Returning from Stripe checkout (?checkout=success): re-sync the Pro
  // entitlement from Supabase and clean the query string. Purely additive —
  // does nothing on a normal load.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'success') {
      refreshEntitlement();
      trackEvent('checkout_return_success');
      params.delete('checkout');
      const qs = params.toString();
      window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : ''));
    }
  }, []);

  // ── First-run intro + cross-screen guides (spotlight coach marks) ──
  // One ScreenGuide host at app level, keyed by which guide is running.
  // 'full_intro' replaces the old FeatureTour: it fires after the
  // questionnaire and from Profile → Replay intro guide, and nowhere else.
  const markTourDone = () => { safeSetItem(TOUR_KEY, 'true'); };
  // The new intro (simplify.onboarding, Profile's INTRO GUIDE): every screen's
  // tip in turn (FIRST_INTRO), on the tip card. The camp is left out until its
  // own health check is done (it opens over the page on a first visit).
  const [tipTour, setTipTour] = useState(null);
  const goTipTour = (list, i) => { setScreen(list[i]); setTipTour({ list, i }); };
  const startTipTour = () => goTipTour(FIRST_INTRO.filter((k) => k !== 'training_camp' || loadParq().done), 0);
  const endTipTour = () => { setTipTour(null); setScreen('profile'); };
  const startFullIntro = () => { setScreen('home'); setPathTour('full_intro'); };
  // With the week streak on, the tour's Home steps name TODAY'S BOUT and the week streak.
  const tourBase = withoutGameLink(pathTour === 'full_intro' && weeksOn ? SCREEN_GUIDES.full_intro_weeks : SCREEN_GUIDES[pathTour]);
  // With Home's favourites on, the shortcut step says the row follows what you train.
  const tourFav = pathTour === 'full_intro' && favoritesOn && tourBase ? withFavorites(tourBase) : tourBase;
  const tourGhost = pathTour === 'full_intro' && ghostStakesOn && tourFav ? withGhostStakes(tourFav) : tourFav;
  // The simplified Home (simplify.home) hides the shortcut row until YOUR
  // GO-TOS are earned: the tour then has no step for it. Read when it starts.
  const tourNoQuick = useMemo(() => pathTour === 'full_intro' && simplifyOn('home') && !(retentionOn('favorites') && goTosReady(loadStats().sessions)), [pathTour]);
  const tourQuick = tourNoQuick && tourGhost ? withoutQuick(tourGhost) : tourGhost;
  // The simplified Fit hub (simplify.fitHub): its tabs replace the Build and Programs rows.
  const tourFitTabs = useMemo(() => pathTour === 'full_intro' && simplifyOn('fitHub'), [pathTour]);
  const tourFit = tourFitTabs && tourQuick ? withFitTabs(tourQuick) : tourQuick;
  // The simplified Fight hub (simplify.fightHub): a top-card step and the new names.
  const tourFightHub = useMemo(() => pathTour === 'full_intro' && simplifyOn('fightHub'), [pathTour]);
  const tourHub = tourFightHub && tourFit ? withFightHub(tourFit) : tourFit;
  // FIGHT ROUNDS (simplify.fightRounds) folds Fight Focus and Combo Coach into the Rounds setup.
  const tourFightRounds = useMemo(() => tourFightHub && simplifyOn('fightRounds'), [tourFightHub]);
  const tourRounds = tourFightRounds && tourHub ? withFightRounds(tourHub) : tourHub;
  // The simplified Cardio (simplify.cardio): tabs, style, goal and ghost in place of EFFORT.
  const tourCardio = useMemo(() => pathTour === 'full_intro' && simplifyOn('cardio'), [pathTour]);
  const tourCardioed = tourCardio && tourRounds ? withCardio(tourRounds) : tourRounds;
  // The tabbed Practice Mode (where Pad Work shows): its tabs step in place of the held COMBO COACH button.
  const tourPracticeTabs = useMemo(() => !!pathTour && (PAD_WORK || isOwnerPreview()), [pathTour]);
  const tourSteps = tourPracticeTabs && tourCardioed ? withPracticeTabs(tourCardioed) : tourCardioed;
  // The live example a tour step shows (shared/GuideDemo), cleared on close.
  const [tourDemo, setTourDemo] = useState(null);
  // The hubs' own "?" (hub_fit / hub_fight): both tabs and their pages, read
  // when it opens; a concept step only while that drop's card is on the hub.
  const [hubTour, setHubTour] = useState(null);
  const guideSteps = hubTour && pathTour === hubTour.key ? hubTour.steps : tourSteps;
  // The step on screen, so closing the guide on a page goes back to its hub.
  const pathTourStepRef = useRef(null);
  // Practice Mode's welcome poster, for new learners, once — the last step
  // of first-run setup (after the walkthrough, so the two never overlap).
  const maybePracticeIntro = () => {
    if (!shouldShowIntro(loadProfile())) return;
    markIntroShown();
    setPracticeInvite('intro');
  };
  const closePathTour = (finished) => {
    const key = pathTour;
    setPathTour(null);
    setTourDemo(null);
    if (key === 'full_intro') {
      markTourDone();
      trackEvent(finished ? 'feature_tour_complete' : 'feature_tour_skipped');
      setScreen('home');
      maybePracticeIntro();
    } else if (key === 'hub_fit' || key === 'hub_fight') {
      // However it closes (GOT IT, or the close button on any step, a page
      // step or the other tab): back on the hub tab it was opened from.
      const from = hubGuideCloseScreen(hubTour) || pathTourStepRef.current?.back;
      setHubTour(null);
      if (from) setScreen(from);
    } else if (key === 'arcade_saga_select') {
      // Per spec: however the arcade guide ends, land back on the saga page.
      setScreen('arcade');
    }
  };

  // A fresh start on a session screen retires the paused session of the screen
  // being left AND any paused session of the screen being entered. The router
  // reads "a paused slot for this screen" as "resume it", so a leftover slot
  // used to mount the new session paused: no warm-up, no count-in, no coach,
  // a RESUME button where the 3-2-1 should be (voice audit FIGHT-02).
  // START: which board this session is for (or the one line why not), and a
  // ticket asked for in the background. Kept with the session's own config
  // object, so a different session (or one restored after a reload) never
  // finishes with it.
  const beginBoardRun = (kind, c, d) => {
    boardRunRef.current = null;
    if (!scoresOn() || !c) return;
    const start = kind === 'qm' ? missionBoardStart(c) : fightBoardStart({ mode: kind, cfg: c, discipline: d });
    if (!start.board && !start.reason) return;
    boardRunRef.current = { cfg: c, board: start.board, reason: start.reason, handle: start.board ? startBoardRun(start.board) : null };
  };
  // FINISH: what the end screen's board slot gets, or null (nothing shown).
  // `finished`: the session ran to the end and passed; `score(board)` → { value, reason }.
  const finishBoardRun = (c, { finished, score }) => {
    const run = boardRunRef.current;
    boardRunRef.current = null;
    if (!scoresOn() || !run || run.cfg !== c || !finished) return null;
    if (!run.board) return run.reason ? { reason: run.reason } : null;
    const fin = score(run.board);
    if (fin.value == null) return fin.reason ? { board: run.board, reason: fin.reason } : null;
    return { board: run.board, value: fin.value, level: getLevel(loadStats().xp), handle: run.handle };
  };

  const freshStart = (dest) => {
    clearFinishedSession();
    dropPausedFor(screen);
    if (dest && dest !== screen) dropPausedFor(dest);
    setResumeData(null);
    activeSessionStateRef.current = null;
  };

  // The open's one-interstitial queue after the RUSTY pop-up's turn: a ghost
  // challenge offer, a new concept drop, a comeback, the weekly lesson.
  const openQueueRest = () => {
    const offer = maybeOfferChallenge(loadProfile()?.discipline || 'Boxing');
    if (offer) { setGhostView({ view: 'challenge', challenge: offer }); return; }
    // A new concept drop, once per drop per phone.
    const drop = dueConceptPopup();
    if (drop) { markConceptPopupSeen(drop.concept.id); setConceptPopup(drop); trackEvent('concept_popup', { concept: drop.concept.id }); return; }
    const cb = dueComeback();
    if (cb) { markComebackShown(cb.view); setComeback(cb); return; }
    // The weekly practice reminder, at most once a week, on opening the app.
    if (shouldShowWeekly(loadProfile())) { markWeeklyShown(); setPracticeInvite('weekly'); }
  };

  // The after-workout card (data/suggestCard): stamp the row a session just
  // banked with what the rules read (for everyone), and, with the card on (owner
  // preview, or SUGGEST_CARD), hand the finished session to the end screen.
  const finishedSession = (type, s) => {
    try { stampLastSession(type, rowStamp(s)); } catch { /* the stamp is best-effort */ }
    if (s?.outcome === 'pass' && suggestCardOn()) noteFinishedSession(s);
    else clearFinishedSession();
  };
  const finishedQuest = (result, pass, cardRun) => {
    const m = qmCfg?.mission;
    const classic = !qmCfg?.v2 && !!m && !m.planId && m.id !== 'generated' && !isGeneratedMission(m);
    const s = questSession({ cfg: qmCfg || {}, result: result || {}, pass, classic });
    if (m?.planId) s.kind = 'program';
    // A workout card run has its own results screen (FitCardResults): no card there.
    finishedSession('Quick Mission', cardRun ? { ...s, outcome: 'not-finished' } : s);
  };

  // START on the card: the target's existing App action, straight into the
  // workout (no setup screen). Every target of data/suggestions TARGETS.
  const startSuggested = (t) => {
    const w = t?.with || {};
    switch (t?.action) {
      case 'goQuickMissionActive': {
        // A classic (the Pro card's BURPEE HELL): started as Quick Mission's own
        // startClassic does (its workoutType, a bodyweight count, its level).
        if (w.classic) {
          const m = buildNamedMission(w.classic);
          if (!m) return false;
          actions.goQuickMissionActive({ ...quickMissionConfig({ duration: m.duration, focus: m.focus }), workoutType: m.workoutType, countType: 'Bodyweight', duration: m.duration, difficulty: m.difficulty || 'Hard', focus: m.focus, mission: m });
          return true;
        }
        if (!w.quickMissionConfig) return false;
        actions.goQuickMissionActive(quickMissionConfig(w.quickMissionConfig));
        return true;
      }
      case 'goCardioMode': {
        const entry = suggestCardioEntry(w);
        if (!entry) return false;
        actions.goCardioMode(entry);
        return true;
      }
      case 'goMobility':
        actions.goMobility();
        return true;
      case 'goJustTrain': {
        const d = w.discipline || disc;
        if (d) setDisc(d);
        actions.goTimer(justTrainCfg(w), d);
        return true;
      }
      default:
        return false;
    }
  };
  setSuggestStarter(startSuggested);

  const actions = {
    goStart:       () => setScreen('start'),
    goHome:        () => { pauseCurrentSession(); setScreen('home'); },
    goProgress:    () => { pauseCurrentSession(); setScreen('progress'); },
    startArcadeGuide: () => setPathTour('arcade_saga_select'),
    startHubGuide: (start) => {
      const live = !!featuredEntry();
      setHubTour({ key: `hub_${start}`, from: `${start}_hub`, steps: hubGuide(start, { fitConcept: live, fightConcept: live, fitTabs: simplifyOn('fitHub'), fightHub: simplifyOn('fightHub'), fightRounds: simplifyOn('fightRounds'), cardio: simplifyOn('cardio'), practiceTabs: PAD_WORK || isOwnerPreview() }) });
      setPathTour(`hub_${start}`);
    },
    goFightHub:    () => setScreen('fight_hub'),
    // 3c — backing out of a live builder/quick-mission session PAUSES it (the
    // app's normal resume flow picks it up) instead of silently abandoning it.
    goFitHub:      () => { pauseCurrentSession(); setScreen('fit_hub'); },
    goNightShift:  () => { pauseCurrentSession(); setScreen('fit_night'); },
    goFitSetup:    () => { pauseCurrentSession(); setScreen('fit_setup'); },
    goPrograms:    () => { pauseCurrentSession(); setScreen('programs'); },
    // Cardio Mode is a SETUP screen that becomes a session, so unlike every
    // other session entry it was not clearing resumeData. Now that an interval
    // session restores from it, a stale one would drop somebody who tapped
    // CARDIO MODE straight back into a Tabata they finished yesterday.
    // A Cardio run or protocol that ran to its end is over: drop the paused copy the autosaver stashed while it ran
    // (storage and slots), or the next launch restores the finished run as a paused one (and could bank it twice).
    // Not endSessionFor: that blocks the saver for the screen, and Cardio's summary can start another run.
    endCardioRun:  () => { const stored = loadPausedSessions(); if (stored.some(x => x.screen === 'cardio_mode')) savePausedSessions(stored.filter(x => x.screen !== 'cardio_mode')); dropPausedFor('cardio_mode'); },
    goCardioMode:  (opts) => { setResumeData(null); activeSessionStateRef.current = null; setCardioEntry(opts && typeof opts === 'object' ? opts : null); setScreen('cardio_mode'); },
    // Cardio records itself for Home's Continue card when a session starts.
    rememberCardio: (setup) => { rememberSession('cardio', { setup }); recordKind('fit', 'cardio'); trackSessionStart('cardio', { kind: setup?.categoryId || null }); },
    // entry: { openLibrary: true, loadout, theme, level } opens the page on the Mission Library with that
    // starting filter and level (Build Workout's MAX OUT); nothing of it is saved. A click event handed in by a button is not an entry.
    goQuickMissionSetup: (entry) => {
      const str = (v) => (typeof v === 'string' ? v : undefined);
      // The Fit hub's START (entry.review): the page opens on the mission the hub's card shows, to look over before a second START.
      const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
      if (entry && entry.review && typeof entry.review === 'object') {
        const r = entry.review;
        setQmEntry({ review: { duration: num(r.duration), focus: str(r.focus), difficulty: str(r.difficulty), workoutType: str(r.workoutType) } });
        setScreen('qm_setup');
        return;
      }
      setQmEntry(entry && entry.openLibrary === true ? { openLibrary: true, loadout: str(entry.loadout), theme: str(entry.theme), level: str(entry.level) }
        // The workout card (switch fitCard): YOUR WORKOUTS on Progress puts a kept run back on
        // the card; the card's results' NEW CHALLENGE opens it on a new deal.
        : entry && (typeof entry.cardRunId === 'string' || entry.newDeal === true) ? { cardRunId: str(entry.cardRunId), newDeal: entry.newDeal === true }
          // AT YOUR PACE's WORKOUTS screen, Back: the page opens with that library mission still picked (level and swaps kept).
          : entry && entry.reopen && typeof entry.reopen.missionId === 'string'
            ? { reopen: { missionId: entry.reopen.missionId, level: str(entry.reopen.level), swaps: entry.reopen.swaps && typeof entry.reopen.swaps === 'object' ? { ...entry.reopen.swaps } : {} } }
            : null);
      setScreen('qm_setup');
    },
    // Every Quick Mission start comes through here, so the GUIDED / AT YOUR PACE
    // choice is settled in one place: a start with no run asked for (the Fit
    // hub's and Home's START, a replay) runs today's mission the way the first
    // page last saved it (data/soloFromGenerated resolveQuickMissionRun). What
    // runs is what is remembered, so Continue repeats the same moves.
    // A guided start with no run asked for is written down as guided (stamp),
    // so Continue repeats it as guided even after AT YOUR PACE is saved.
    // `switched`: the guided brief's AT YOUR PACE INSTEAD, the same attempt, so
    // it is one switch event and not a second session start.
    goQuickMissionActive: (c0, { switched = false } = {}) => {
      const v2On = qmV2Enabled();
      const c = resolveQuickMissionRun(c0, v2On ? loadShelfPrefs().mode : 'guided', { stamp: v2On });
      rememberSession('quick_mission', c);
      // The simplified Fit hub's top card (data/lastKind): a plan day is a program session.
      if (!switched) recordKind('fit', c?.mission?.planId ? 'prog' : 'quick');
      if (switched) trackEvent('session_switch', { mode: 'quickMission', to: 'solo' });
      else trackSessionStart('quickMission', c?.v2 ? { mission: c.missionId, solo: c.mode === 'solo' } : c?.mission?.planId ? { plan: c.mission.planId } : {
        // Today's generated mission: the level it started on (EASY to ADVANCED) and the minutes asked.
        // A classic (Murph and the other named workouts) is not a level choice, so it carries neither.
        ...(c?.mode === 'solo' ? { solo: true } : {}),
        ...(!c?.mission || isGeneratedMission(c.mission) || c.mission.id === 'generated' ? { level: String(c?.difficulty || '').toUpperCase(), minutes: c?.duration } : {}),
      });
      beginBoardRun('qm', c);
      freshStart('qm_active'); setQmCfg(c); setScreen('qm_active');
    },
    // The guided runner's brief offers AT YOUR PACE INSTEAD: the same mission,
    // restarted in the other runner before anything is banked. `mission` is the
    // one the guided run dealt (a Fit hub start has none in its config).
    goQuickMissionAtPace: (mission) => {
      if (!qmCfg) return;
      const base = { ...qmCfg, mission: mission || qmCfg.mission, mode: 'solo' };
      if (!missionRunsAtYourPace(base.mission)) return;
      actions.goQuickMissionActive(base.v2 ? base : resolveQuickMissionRun(base, 'solo'), { switched: true });
    },
    goQuickMissionComplete: (result) => {
      // A run banks once: a second end of the same GUIDED run (its runId) is dropped.
      if (result?.runId) {
        if (bankedRunIdRef.current === result.runId) return;
        bankedRunIdRef.current = result.runId;
      }
      const beforeLevel = getLevel(loadStats().xp);
      endSessionFor(screen);
      setResumeData(null);
      // A workout card run (switch fitCard): its card (the run's own, after an
      // in-run SHUFFLE) adds scalar fields to the one session row, and the run
      // is kept for YOUR WORKOUTS' repeat. The XP is settled exactly as before.
      const card = result?.card || qmCfg?.card || null;
      const cardDone = card ? cardRunDone(card, { ticks: result?.ticks, exercisesCompleted: result?.exercisesCompleted }) : null;
      const cardId = card ? `card-${Date.now().toString(36)}` : null;
      const cardFields = card ? cardRowFields(card, { ...cardDone, cardId }) : null;
      if (card) rememberCardRun(cardId, card);
      if (result?.mode === 'solo') {
        // SOLO has no integrity session: the floor rule settles it (honor
        // system), and the screen shows exactly the XP banked here. v2
        // missions are never plan days, so there is no completePlanDay.
        const settle = settleSoloXp(result);
        // The round timer's splits travel with the result and the row.
        const splits = hasRoundTimer(result.mission) ? roundSplits(result.mission, result.splits) : null;
        const xp = addQuickMissionSoloSession({
          xpEarned: settle.xp, missionId: result.missionId, format: result.format, score: result.score,
          elapsedSec: result.elapsedSec, pausedSec: result.pausedSec, hiddenSec: result.hiddenSec,
          level: result.level, scaled: result.scaled, swaps: result.swaps, completed: result.completed,
          completedCount: result.exercisesCompleted, totalCount: result.totalSlots, splits,
          ...(cardFields ? { cardFields } : {}),
        });
        if (xp > 0) tryCompleteDailyMission('quickMission');
        finishedQuest(result, settle.outcome === 'pass', !!card);
        trackEvent('session_complete', { mode: 'quickMission', solo: true, mission: result.missionId, exercises: result.exercisesCompleted });
        const board = finishBoardRun(qmCfg, { finished: settle.outcome === 'pass', score: (b) => missionBoardFinish({ board: b, result: { ...result, settle } }) });
        setQmResult({ ...result, xpEarned: xp, settle, rounds: splits, ...(card ? { card, cardDone, cardId } : {}), ...(board ? { board } : {}) });
      } else {
        // A v2 GUIDED run tags its row with the mission it ran.
        // An until-the-bell-is-down run (NO CONTINUES) also stores its score (sets + reps, and the time).
        const meta = qmCfg?.v2 ? { mode: 'guided', missionId: qmCfg.missionId, level: qmCfg.level, scaled: !!qmCfg.scaled, swaps: qmCfg.swaps || [], ...(result?.score ? { score: result.score, elapsedSec: result.elapsedSec } : {}) } : undefined;
        // A v2 mission settles once (data/missionSolo settleGuidedXp): a clock
        // pays the minutes worked, and the complete screen shows this same
        // number. A generated mission or a classic banks as before.
        const settle = result?.mission?.v2 === true ? settleGuidedXp(result) : null;
        // Week streak switch: a generated mission or a classic the integrity check refused (its
        // screen reads VALIDATION FAILED) banks as before, but marked unverified, so it fills no
        // training day, and it pays no Today's Bout bonus (data/dailyMission reads the row).
        const refused = weeksOn && !settle && guidedRunRefused(result);
        // A generated mission pays its minutes at its level's rate (the sets split it), the same figure the complete screen shows.
        const rowMeta = settle && meta && settle.workedSec ? { ...meta, workedSec: settle.workedSec } : refused ? { ...(meta || {}), unverified: true } : meta;
        const xp = addQuickMissionSession(result.exercisesCompleted, result.totalExercises, result.completed,
          cardFields ? { ...(rowMeta || {}), ...cardFields } : rowMeta,
          settle ? settle.xp : quickMissionXp(result.exercisesCompleted, result.totalExercises, result.completed, result.mission));
        // A plan day only moves the rotation on once it is (mostly) done — quit
        // halfway and the same day is still up next.
        if (dayCounts(result.exercisesCompleted, result.totalExercises, result.completed)) completePlanDay(qmCfg?.mission);
        // As in SOLO, a v2 run that pays nothing (a quit) does not complete the Mission of the Day.
        if (!settle || settle.xp > 0) tryCompleteDailyMission('quickMission');
        finishedQuest({ ...result, settle }, settle ? settle.outcome === 'pass' : (!refused && !!result?.completed && result.exercisesCompleted >= result.totalExercises), !!card);
        trackEvent('session_complete', { mode: 'quickMission', exercises: result.exercisesCompleted });
        // MAX OUT run guided goes on its board too (AT YOUR PACE above).
        const board = settle ? finishBoardRun(qmCfg, { finished: settle.outcome === 'pass', score: (b) => missionBoardFinish({ board: b, result: { ...result, settle } }) }) : finishBoardRun(qmCfg, { finished: false });
        setQmResult(card ? { ...result, xpEarned: xp, ...(settle ? { settle } : {}), card, cardDone, cardId, ...(board ? { board } : {}) } : settle ? { ...result, xpEarned: xp, settle, ...(board ? { board } : {}) } : result);
      }
      const addon = qmCfg?.cardioAddon;
      if (addon?.enabled) {
        sessionStartLevelRef.current = beforeLevel;
        setCardioResult(null);
        setCardioContext({ mode: 'qm', addon, mainCompleted: !!result.completed, hybridBonusKey: makeHybridBonusKey('qm') });
        setScreen('cardio_finisher');
      } else {
        setCardioResult(null);
        routeAfterXp(beforeLevel, 'qm_complete');
      }
    },
    goCombatCondSetup: () => { setCcPreset(null); setScreen('cc_setup'); },
    // A pasted/scanned challenge code resolved to a real series+stage — surface
    // the same accept-and-start modal the deep link uses.
    startChallenge: (resolved) => setPendingChallenge(resolved),
    // 2.10 — arcade keeps its original carousel + ladder UI; the 5 campaigns are
    // adapted into it as extra series (data/arcadeCampaignSeries). START on a
    // campaign stage routes to the camp engine from goArcadeSession (below).
    goTrainingArcade: () => setScreen('arcade'),
    // 2.10 — playable series (the two originals + the v2 campaigns) go straight
    // to the stage ladder; unfinished placeholders still show the intro page.
    goArcadeSeries: (series) => { setArcadeSeries(series); setArcadeSettings(null); setScreen((series?.v2Campaign || series?.conceptId || ['one-punch-protocol', 'demon-back-protocol'].includes(series?.id)) ? 'arcade_series' : 'arcade_intro'); },
    // A concept's gauntlet saga, by concept id (concept page / Arcade strip).
    goConceptSaga: (conceptId) => { const s = conceptSaga(conceptId); if (s) actions.goArcadeSeries(s); },
    goArcadeDetail: (series, settings) => { setArcadeSeries(series); setArcadeSettings(settings || null); setScreen('arcade_series'); },
    goArcadeSession: (series, stage, mode, order, settings) => {
      freshStart('arcade_session');
      if (series?.id) trackSessionStart('arcade', { series: series.id, stage: stage?.stageNumber || null });
      if (series?.id) rememberSession('arcade', { seriesId: series.id, title: series.title || null, stageNumber: stage?.stageNumber || null, mode: mode || null, settings: settings || null });
      // 2.10 — a v2 campaign stage runs on the camp round-timer engine (not the
      // old player). PATH → fit/fight/full arc; difficulty → easy/normal/hard.
      // A concept saga stage runs the concept's own stations for the chosen path.
      if (series?.conceptId) {
        const entry = conceptEntryFor(series.conceptId);
        if (!entry) return;
        const idx = Math.max(0, (stage?.stageNumber || 1) - 1);
        const arc = mode === 'both' ? 'hybrid' : (mode === 'fit' ? 'fit' : 'fight');
        actions.startConceptFight(conceptStageCfg(entry.concept, idx, { arc }), entry.concept.fight.discipline);
        return;
      }
      if (series?.v2Campaign) {
        const campaignId = series.v2Campaign;
        const path = mode === 'both' ? 'full_arc' : (mode === 'fit' ? 'fit' : 'fight');
        const diff = ['easy', 'normal', 'hard'].includes(settings?.difficulty) ? settings.difficulty : 'normal';
        const stageNumber = stage?.stageNumber || 1;
        const arcade = { campaignId, seriesId: series.id, stageId: stage.id, stageNumber, campaignName: series.title, path: mode === 'both' ? 'both' : mode };
        // Spec 22 — each campaign speaks with its assigned voice pack.
        const voicePack = packIdForCampaign(campaignId);
        // Spec 27 — layer the Arcade session standard onto the cfg: a FIT stage
        // gets its counted prescription (+ weighted review + announcer); a FIGHT
        // stage gets per-round combos/cues (combo_spec → Combo Coach); both get
        // difficulty-scaled finishers.
        const withFit = (base) => {
          // Boss finale: the scripted 12-round burnout IS the session — no
          // prescription layer, no bolted-on finisher.
          if (base.bossFinale) return base;
          const plan = resolveFitPrescription(campaignId, stage.id, diff);
          if (plan?.exercises?.length) {
            base.prescription = plan.exercises;
            base.weighted = plan.weighted;
            base.announcer = announcerLine(campaignId, stage.id, diff, plan.exercises);
          }
          base.finishers = stageFinishers(campaignId, stage.id, 'fit', diff);
          return base;
        };
        // FIGHT round content (combos + cues) is surfaced by campaigns.ts
        // (arcadeBlockRounds) and voiced on a cadence by FightFocusTimer, so the
        // fight cfg uses arcadeCfg directly for rounds — but we still attach the
        // difficulty-scaled finishers so FightFocusTimer can run them at the end
        // (blockRounds is NOT touched — that stays arcadeBlockRounds' combos).
        const withFightFinishers = (base) => {
          // Boss finale: round 9 IS the finisher (5 minutes of hell) — skip the layer.
          if (!base.bossFinale) base.finishers = stageFinishers(campaignId, stage.id, 'fight', diff);
          return base;
        };
        // 49c — a veteran who has already put this boss down can tap the slam
        // away; a first-timer watches it.
        const markBossSeen = (base) => {
          if (base?.bossFinale) base.bossCleared = getBossRecord(series.id, stage.id).wins > 0;
          return base;
        };
        if (path === 'full_arc') {
          const cfgSkill = markBossSeen(withFightFinishers({ ...arcadeCfg(campaignId, stage.id, 'fight', diff), voicePack }));
          const cfgFit = markBossSeen(withFit({ ...arcadeCfg(campaignId, stage.id, 'fit', diff), voicePack }));
          setCampCtx({ discipline: 'Boxing', level: stageNumber, difficulty: diff, format: 'full', cfgSkill, cfgFit, arcade });
          setCfg(cfgSkill); setScreen('camp_full');
        } else {
          const cfg = markBossSeen(path === 'fit'
            ? withFit({ ...arcadeCfg(campaignId, stage.id, 'fit', diff), voicePack })
            : withFightFinishers({ ...arcadeCfg(campaignId, stage.id, 'fight', diff), voicePack }));
          setCampCtx({ discipline: 'Boxing', level: stageNumber, difficulty: diff, cfg, split: path === 'fit', slot: path === 'fit' ? 's2' : 's1', arcade });
          setCfg(cfg); setScreen('camp_session');
        }
        return;
      }
      setArcadeSeries(series); setArcadeStage(stage); setArcadeMode(mode); setArcadeOrder(order);
      setArcadeSettings(settings || arcadeSettings || null);
      setScreen('arcade_session');
    },
    goArcadeComplete: () => { endSessionFor(screen); setResumeData(null); activeSessionStateRef.current = null; setScreen('arcade_series'); },
    // The classic Arcade player stays on its screen for the result (STAGE
    // CLEARED / not cleared), so it says when its stage has banked: from then
    // on the run is ended and is never saved for a restore (a replay of its
    // last task banked it again). RETRY STAGE makes it live again.
    arcadeRunEnded: (ended) => {
      if (ended) endSessionFor('arcade_session');
      else if (endedScreenRef.current === 'arcade_session') endedScreenRef.current = null;
    },
    // Retention feature 3 (near-miss): the classic clear screen's COME BACK FRESH
    // TOMORROW / DONE FOR TODAY. The stage is over, so it ends like goArcadeComplete.
    goArcadeDoneToday: () => { endSessionFor(screen); setResumeData(null); activeSessionStateRef.current = null; setScreen('home'); },
    goCombatCondActive: (config) => {
      // The setup deals the circuit and shows it (config.mission): that same mission runs. A replay
      // (Continue on Home) has only the settings, and deals a fresh one from them, on the circuit's
      // own minutes (circuitMin) when the setup gave them.
      const { mission: dealt, ...settings } = config || {};
      rememberSession('cc', settings);
      recordKind('fight', 'cond');
      trackSessionStart('combatConditioning');
      freshStart('cc_active');
      const mission = dealt && Array.isArray(dealt.drills) && dealt.drills.length
        ? { ...dealt }
        : generateCombatConditioningMission({ ...settings, duration: settings.circuitMin ?? settings.duration });
      // The warm-up runs in front of the circuit (ScreenRouter: WithWarmup minutes={ccMission.warmupMin}).
      mission.warmupMin = Math.max(0, Number(settings.warmupMin) || 0);
      if (settings.cardioAddon?.enabled) mission.cardioAddon = settings.cardioAddon;
      setCcMission(mission);
      setScreen('cc_active');
    },
    // Retention feature 3 (near-miss): RETRY on the end screen runs the same
    // mission again (the drills it dealt, not a new deal from the setup).
    retryCombatCond: () => {
      if (!ccMission) return;
      trackSessionStart('combatConditioning');
      freshStart('cc_active');
      setScreen('cc_active');
    },
    goCombatCondComplete: (result) => {
      const beforeLevel = getLevel(loadStats().xp);
      endSessionFor(screen); setResumeData(null);
      // Week streak switch: a session the integrity check refused (its screen reads VALIDATION FAILED)
      // banks as before, but marked unverified: it fills no training day and pays no Today's Bout bonus.
      const refusedCc = weeksOn && combatRunRefused(result, ccMission?.difficulty);
      addCombatConditioningSession(result.drillsCompleted, result.totalDrills, result.roundsCompleted, result.totalRounds, result.completed, refusedCc ? { unverified: true } : undefined);
      if (result.cleanRoundXp && result.integrityResult?.awardXp !== false) addBonusXp(result.cleanRoundXp);
      finishedSession('Combat Conditioning', conditioningSession({ mission: ccMission || {}, result, pass: !refusedCc }));
      tryCompleteDailyMission('combatConditioning');
      trackEvent('session_complete', { mode: 'combatConditioning', drills: result.drillsCompleted });
      setCcResult(result);
      const addon = ccMission?.cardioAddon;
      if (addon?.enabled) {
        sessionStartLevelRef.current = beforeLevel;
        setCardioResult(null);
        setCardioContext({ mode: 'cc', addon, mainCompleted: !!result.completed, hybridBonusKey: makeHybridBonusKey('cc') });
        setScreen('cardio_finisher');
      } else {
        setCardioResult(null);
        routeAfterXp(beforeLevel, 'cc_complete');
      }
    },
    goProfile:     () => { pauseCurrentSession(); setScreen('profile'); },
    goBetaFeedback: () => setScreen('beta_feedback'),
    goPaywall:      () => setScreen('paywall'),
    goGameLink:     () => setScreen('game_link'),
    goSubscription: () => setScreen('subscription'),
    goNotifications: () => setScreen('notifications'),
    goSetup:       (d) => { setDisc(d); setGhostLaunch(null); setScreen('setup'); },
    // Home's 👻: the live challenge's screen again.
    openGhostChallenge: () => { const ch = getActiveChallenge(); if (ch) setGhostView({ view: 'challenge', challenge: ch }); },
    // Haunt a Friend, from a session summary.
    openHaunt: (ghost, xpLine) => setGhostView({ view: 'haunt', ghost, xpLine }),
    goComboSetup:  (d) => { setDisc(d); setScreen('combo_setup'); },
    goJustTrain:   (d) => { if (d) setDisc(d); setScreen('just_train'); },
    // Home's Continue card: run the last started session again with the
    // settings it ran with. A program starts its next day instead.
    // opts.adjust (ADJUST): open the setup without starting — only Cardio
    // would otherwise start by itself.
    // opts.last: the session to run instead of the stored last one (Today's
    // Bout, week streak switch, holds the one it picked for the whole day).
    replayLastSession: (opts) => {
      const last = (opts?.last?.kind && opts.last.cfg ? opts.last : null) || loadLastSession();
      if (!last) return false;
      const c = last.cfg;
      switch (last.kind) {
        case 'timer':
          if (last.disc) setDisc(last.disc);
          actions.goTimer(c, last.disc);
          // goTimer records with the discipline it closed over; the replay's
          // own discipline is the right one.
          rememberSession('timer', c, last.disc);
          return true;
        case 'combo':
          if (last.disc) setDisc(last.disc);
          actions.goComboActive(c);
          return true;
        case 'quick_mission':
          // A v2 mission (GUIDED or AT YOUR PACE) and a generated mission run
          // at your pace replay as themselves, but only while v2 is on for
          // this viewer; otherwise Setup opens instead.
          if ((c?.v2 || c?.mode === 'solo') && !qmV2Enabled()) { actions.goQuickMissionSetup(); return true; }
          actions.goQuickMissionActive(c);
          return true;
        case 'fit': {
          const p = programFor(last);
          actions.goFitWorkout(p ? startProgramDay(p, { equipment: c.equipment, difficulty: c.difficulty }) : c);
          return true;
        }
        case 'cc':
          actions.goCombatCondActive(c);
          return true;
        // Camp and Arcade continue on their own path: the map / stage ladder
        // opens on the next session rather than repeating the last one.
        case 'camp':
          actions.goTrainingCamp(last.disc || c.discipline);
          return true;
        case 'arcade': {
          const series = getSeriesById(c.seriesId);
          if (!series) return false;
          actions.goArcadeDetail(series, c.settings || null);
          return true;
        }
        case 'cardio':
          actions.goCardioMode({ setup: c.setup, autoStart: !opts?.adjust });
          return true;
        default:
          return false;
      }
    },
    goTrainingCamp: (d) => { if (d) setDisc(d); setScreen('training_camp'); },
    // 2.4 — launch a camp level's session (ctx = {discipline, level, difficulty, cfg}).
    goCampSession: (ctx) => {
      trackSessionStart('trainingCamp', { level: ctx?.level, format: ctx?.format || 'single' });
      freshStart(ctx?.format === 'full' ? 'camp_full' : 'camp_session');
      // When the session started: the camp's third star on a split level asks
      // for Session 2 four to eight hours after Session 1 (data/campStars).
      setCampCtx({ ...ctx, startedAt: new Date().toISOString() }); setDisc(ctx.discipline);
      recordKind('fight', 'camp');
      rememberSession('camp', { level: ctx.level, difficulty: ctx.difficulty, format: ctx.format || 'single', archetypeName: ctx.archetypeName || null }, ctx.discipline);
      // FULL CAMP runs both blocks in one sitting; cfg holds the skill block so
      // the warm-up wrapper still reads warmupMin.
      setCfg(ctx.format === 'full' ? ctx.cfgSkill : ctx.cfg);
      setScreen(ctx.format === 'full' ? 'camp_full' : 'camp_session');
    },
    // 2.4 — camp session finished (same onEnd shape as FightFocusTimer). Award
    // XP, then advance: single levels clear on a valid full completion; split
    // levels (L4–11) mark S1/S2 done independently and clear only at ✓✓.
    goCampComplete: (rounds, c, completed, integrityResult, fightSessionStats) => {
      const beforeLevel = getLevel(loadStats().xp);
      // Stage stakes: a cleared stage pops the crown with the XP it earned; a
      // stage the athlete stopped short of costs the tier's loss (the reaper).
      // Rush and clean-round verdicts from the block ride along. Nothing moves
      // on a session the integrity gate refused.
      const vs = fightSessionStats || {};
      const verdictXp = (vs.rush?.xp || 0) + (vs.cleanRoundXp || 0) + (vs.strongFinish?.xp || 0);
      const stagePlate = (cleared, awarded, done, total, diff, earned) => {
        if (!awarded) return { xp: earned, plate: null };
        let xp = earned + (verdictXp ? addBonusXp(verdictXp) : 0);
        if (cleared) return { xp, plate: { pass: true, xp, banner: pickXpBanner('gain', { mode: 'fight', tier: diff }) } };
        if (done < total) {
          const loss = addBonusXp(-stakesFor(diff).loss);
          xp += loss;
          return { xp, plate: { pass: false, xp: -loss, banner: pickXpBanner('loss', { mode: 'fight', tier: diff, camp: true }) } };
        }
        return { xp, plate: null };
      };
      endSessionFor(screen); setResumeData(null);
      const total = c.rounds || (Array.isArray(rounds) ? rounds.length : 1);
      const done = typeof completed === 'number' ? completed : (Array.isArray(rounds) ? rounds.length : 0);
      // 2.10 — arcade v2 stage completion reuses this pipeline but updates arcade
      // progress instead of camp progress. Same 1.6 anti-cheat gate + 2.8 XP.
      if (campCtx?.arcade) {
        const a = campCtx.arcade;
        const irA = integrityResult;
        const awardedA = !irA || irA.awardXp !== false;
        const validA = done >= total && awardedA && (!irA || irA.isFullyValid);
        const diffA = c?.difficulty || campCtx?.difficulty || 'normal';
        // Boss finale — double XP (47c "×2 XP MULT").
        const bossMultA = isFinalBoss(a.campaignId, a.stageId) ? 2 : 1;
        const xpA = awardedA ? addCampSession(a.stageNumber, done, total, campSessionXp({ difficulty: diffA, roundMin: c?.roundMin ?? 2, doneRounds: done, totalRounds: total, valid: true }) * bossMultA) : 0;
        const nextStage = validA ? clearArcadeStage(a.campaignId, a.stageNumber) : null;
        // Item 10b — achievements ride the clear that just happened. award() is
        // idempotent, so replaying a stage never re-fires the unlock toast.
        const unlockedA = validA
          ? onStageClear({ campaignId: a.campaignId, stageNumber: a.stageNumber, path: a.path || campCtx?.path, outcome: 'pass' })
          : [];
        // Record the clear + ★ in arcadeProgress (the store the ladder reads) so
        // the stage unlocks the next node and earns stars. Stars = difficulty.
        const starsA = STAR_BY_DIFF[diffA] || 2;
        if (validA && a.seriesId) completeArcadeStage(a.seriesId, a.stageId, 0, null, null, null, { stars: starsA, path: a.path || 'fight' });
        // Boss runs record win OR loss — the Answer-the-Bell gate reads this
        // for its record pill, so a failed attempt has to leave a mark too.
        if (a.seriesId && bossMultA > 1) recordBossAttempt(a.seriesId, a.stageId, { cleared: validA, roundsDone: done, roundsTotal: total });
        trackEvent('session_complete', { mode: 'arcade', campaign: a.campaignId, stage: a.stageNumber });
        const stakedA = stagePlate(validA, awardedA, done, total, diffA, xpA);
        setCampResult({ arcade: true, campaignId: a.campaignId, campaignName: a.campaignName, stageNumber: a.stageNumber, level: a.stageNumber, difficulty: diffA, discipline: 'Arcade', rounds: done, total, xpEarned: stakedA.xp, plate: stakedA.plate, integrityResult: irA, cleared: validA, stars: validA ? starsA : 0, unlockedTo: nextStage && nextStage > a.stageNumber ? nextStage : null, split: false, slot: 's1', sessionValid: validA, achievements: unlockedA });
        routeAfterXp(beforeLevel, 'camp_complete');
        return;
      }
      const level = campCtx?.level;
      // Per discipline (data/campProgress): the session's own discipline, so a
      // level cleared in MMA moves MMA's camp only.
      const campDiscipline = campCtx?.discipline;
      const split = !!campCtx?.split;
      const slot = campCtx?.slot || 's1';
      // Camp progression respects the 1.6 anti-cheat: a session flagged invalid
      // (too fast / suspicious) earns no XP and does NOT count toward the level.
      const ir = integrityResult;
      const awarded = !ir || ir.awardXp !== false;
      const fullyValid = !ir || ir.isFullyValid;
      const sessionValid = done >= total && awarded && fullyValid;
      // 2.8 — XP from the engine ruleset (active-min × difficulty × completion).
      // The anti-cheat gate is preserved: not awarded → no XP, no record.
      const diff = c?.difficulty || campCtx?.difficulty || 'normal';
      // What the camp's stars read (data/campStars): which session, every
      // round verified, rounds cut short, when it started. Recorded on every
      // camp row from this build; it never changes the XP.
      const campMeta = { camp: {
        slot: split ? slot : 'one', verified: !!fullyValid,
        cut: Number.isInteger(vs.cut) ? vs.cut : null, startedAt: campCtx?.startedAt || null,
        disc: campDisc(campDiscipline) || undefined,
      } };
      const wasCleared = level != null && (level < loadCampProgress(campDiscipline) || isCampComplete(campDiscipline));
      const xpEarned = awarded
        ? addCampSession(level, done, total, campSessionXp({
            difficulty: diff, roundMin: c?.roundMin ?? 2,
            doneRounds: done, totalRounds: total, valid: true,
          }), campMeta)
        : 0;
      let cleared;
      if (split) {
        let st = campSessionState(level, campDiscipline);
        if (sessionValid && level != null) st = markCampSessionDone(level, slot, campDiscipline);
        cleared = !!(st.s1 && st.s2);
      } else {
        cleared = sessionValid;
      }
      const unlockedTo = (cleared && level != null) ? completeCampLevel(level, campDiscipline) : null;
      // Item 13b — clearing L12 wins the title fight and finishes the camp.
      const titleWon = cleared && level === 12 && markCampComplete(campDiscipline);
      trackEvent('session_complete', { mode: 'trainingCamp', level, slot: split ? slot : undefined, rounds: done });
      const staked = stagePlate(cleared || sessionValid, awarded, done, total, diff, xpEarned);
      // A replayed Session 1 of a cleared split level (switch `path`): the run
      // waits for its Session 2, so the screen says so instead of LEVEL CLEAR.
      const replayS1 = pathOn && split && slot === 's1' && sessionValid && wasCleared;
      setCampResult({ level, difficulty: campCtx?.difficulty, discipline: campCtx?.discipline, rounds: done, total, xpEarned: staked.xp, plate: staked.plate, integrityResult, cleared, unlockedTo, split, slot, sessionValid, titleWon, ...(replayS1 ? { replayS1: true } : {}) });
      routeAfterXp(beforeLevel, 'camp_complete');
    },
    goCampMap: () => setScreen('training_camp'),
    // 2.4 — FULL CAMP finished (both blocks). Each valid block earns XP and
    // marks its slot; the level clears when both are ✓✓.
    goCampFullComplete: ({ skill, fit }) => {
      const beforeLevel = getLevel(loadStats().xp);
      endSessionFor(screen); setResumeData(null);
      const s = skill || { total: 1, done: 0, valid: false };
      const f = fit || { total: 1, done: 0, valid: false };
      // 2.10 — FULL ARC arcade stage: both blocks over the shared runner.
      if (campCtx?.arcade) {
        const a = campCtx.arcade;
        const diffA = campCtx?.difficulty || 'normal';
        const bothValidA = s.valid && f.valid;
        // Boss finale — double XP (47c "×2 XP MULT").
        const bossMultA = isFinalBoss(a.campaignId, a.stageId) ? 2 : 1;
        let xpA = 0;
        xpA += addCampSession(a.stageNumber, s.done, s.total, campSessionXp({ difficulty: diffA, roundMin: campCtx?.cfgSkill?.roundMin ?? 2, doneRounds: s.done, totalRounds: s.total, valid: s.valid, fullArc: bothValidA }) * bossMultA);
        xpA += addCampSession(a.stageNumber, f.done, f.total, campSessionXp({ difficulty: diffA, roundMin: campCtx?.cfgFit?.roundMin ?? 2, doneRounds: f.done, totalRounds: f.total, valid: f.valid, fullArc: bothValidA }) * bossMultA);
        const nextStage = bothValidA ? clearArcadeStage(a.campaignId, a.stageNumber) : null;
        const unlockedA = bothValidA
          ? onStageClear({ campaignId: a.campaignId, stageNumber: a.stageNumber, path: 'full_arc', outcome: 'pass' })
          : [];
        // FULL ARC does both blocks → completion-quality bonus of +1 star (cap 3).
        const starsA = Math.min(3, (STAR_BY_DIFF[diffA] || 2) + 1);
        if (bothValidA && a.seriesId) completeArcadeStage(a.seriesId, a.stageId, 0, null, null, null, { stars: starsA, path: 'both' });
        if (a.seriesId && bossMultA > 1) recordBossAttempt(a.seriesId, a.stageId, { cleared: bothValidA, roundsDone: s.done + f.done, roundsTotal: s.total + f.total });
        trackEvent('session_complete', { mode: 'arcade', campaign: a.campaignId, stage: a.stageNumber, format: 'full' });
        setCampResult({ arcade: true, campaignId: a.campaignId, campaignName: a.campaignName, stageNumber: a.stageNumber, level: a.stageNumber, difficulty: diffA, discipline: 'Arcade', rounds: s.done + f.done, total: s.total + f.total, xpEarned: xpA, integrityResult: null, cleared: bothValidA, stars: bothValidA ? starsA : 0, unlockedTo: nextStage && nextStage > a.stageNumber ? nextStage : null, split: false, sessionValid: bothValidA, achievements: unlockedA });
        routeAfterXp(beforeLevel, 'camp_complete');
        return;
      }
      const level = campCtx?.level;
      // Per discipline (data/campProgress): the sitting's own discipline.
      const campDiscipline = campCtx?.discipline;
      // 2.8 — real XP per block; both-block completion earns the full-arc bonus.
      const diff = campCtx?.difficulty || 'normal';
      const bothValid = s.valid && f.valid;
      let xpEarned = 0;
      // The camp's stars (data/campStars): both blocks start with the sitting,
      // so its Session 2 is never four to eight hours after its Session 1.
      const fullMeta = (slot, b) => ({ camp: { slot, verified: !!b.valid, cut: Number.isInteger(b.cut) ? b.cut : null, startedAt: campCtx?.startedAt || null, disc: campDisc(campDiscipline) || undefined } });
      if (level != null) {
        if (s.valid) { xpEarned += addCampSession(level, s.done, s.total, campSessionXp({ difficulty: diff, roundMin: campCtx?.cfgSkill?.roundMin ?? 2, doneRounds: s.done, totalRounds: s.total, valid: true, fullArc: bothValid }), fullMeta('s1', s)); markCampSessionDone(level, 's1', campDiscipline); }
        if (f.valid) { xpEarned += addCampSession(level, f.done, f.total, campSessionXp({ difficulty: diff, roundMin: campCtx?.cfgFit?.roundMin ?? 2, doneRounds: f.done, totalRounds: f.total, valid: true, fullArc: bothValid }), fullMeta('s2', f)); markCampSessionDone(level, 's2', campDiscipline); }
      }
      const st = level != null ? campSessionState(level, campDiscipline) : {};
      const cleared = !!(st.s1 && st.s2);
      const unlockedTo = cleared ? completeCampLevel(level, campDiscipline) : null;
      const titleWon = cleared && level === 12 && markCampComplete(campDiscipline);
      trackEvent('session_complete', { mode: 'trainingCamp', level, format: 'full' });
      const unlockedC = onSessionComplete({ outcome: cleared ? 'pass' : 'partial', path: 'full_arc' });
      setCampResult({ level, difficulty: campCtx?.difficulty, discipline: campCtx?.discipline, rounds: s.done + f.done, total: s.total + f.total, xpEarned, integrityResult: null, cleared, unlockedTo, split: false, sessionValid: s.valid || f.valid, achievements: unlockedC, titleWon });
      routeAfterXp(beforeLevel, 'camp_complete');
    },
    // Concept drops: the concept page, and its sessions on the existing players.
    goConcept:     (tab = 'fit', id = null, from = 'home') => { setConceptView({ id, tab, from }); setScreen('concept'); trackEvent('concept_open', { tab, from }); },
    // Coach's Tapes: the shelf of follow-along videos (owner-only until data/tapes flips it on).
    goTapes:       (from = 'all') => { pauseCurrentSession(); setTapesFrom(from); setScreen('tapes'); trackEvent('tapes_open', { from }); },
    // A concept run day opens Cardio Mode with its distance set; the run counts
    // once the concept page sees it in the run log (settleConceptRun).
    startConceptFit:   (c) => (c?.conceptRun ? actions.goCardioMode({ goal: c.goal, unit: c.unit }) : actions.goFitWorkout(c)),
    startConceptFight: (c, discipline) => { if (discipline) setDisc(discipline); actions.goTimer(c); },
    goTimer:       (c, d) => { if (d) setDisc(d); rememberSession('timer', c, d || disc); if (!c?.conceptId) recordKind('fight', 'rounds'); trackSessionStart(c?.mode === 'Just Train' ? 'justTrain' : 'fightFocus'); beginBoardRun(c?.mode === 'Just Train' ? 'jt' : 'ff', c, d || disc); freshStart('timer'); setCfg(c); setScreen('timer'); },
    goSummary:     (rounds, c, completed, integrityResult, fightSessionStats) => {
      const beforeLevel = getLevel(loadStats().xp);
      endSessionFor(screen); setResumeData(null);
      const total = c.rounds || rounds.length;
      const done = typeof completed === 'number' ? completed : rounds.length;
      // Bank what the summary will show — the outcome engine's number, not
      // the flat per-round rate (an early END used to save four times more
      // than the screen said).
      const justTrain = c.mode === 'Just Train';
      recordConceptSession(c, done, total);
      // Live verdicts (rushes held or dropped, clean rounds) ride the settled
      // number — the same helper the summary reads, so the two agree.
      const fs = fightSessionStats || {};
      const bonusXp = (fs.rush?.xp || 0) + (fs.cleanRoundXp || 0) + (fs.strongFinish?.xp || 0);
      const { xp, verdict } = settleFightXp({ completed: done, total, difficulty: c.difficulty, integrityResult, mode: justTrain ? 'justTrain' : 'fight', bonusXp });
      // A session the integrity check refused is logged (it paid 0) but counts
      // toward no trophy and no lifetime fight total.
      const unverified = verdict.outcome === 'validation_failed';
      addFightFocusSession(done, total, { justTrain, xp, unverified });
      finishedSession('Fight Focus', fightSession({ cfg: c, done, total, pass: verdict.outcome === 'pass' }));
      const board = finishBoardRun(c, { finished: verdict.outcome === 'pass' && done >= total, score: (b) => fightBoardFinish({ board: b, finished: true, fightStats: fs }) });
      // 1.4/1.5 — Fight Focus has no called combos, so any strike count comes
      // from the accelerometer (motion-verified thrown strikes) or is zero.
      if (!unverified) recordFightSession({ rounds: done, strikes: fs.motionUsed ? (fs.thrown || 0) : 0 });
      tryCompleteDailyMission('fightFocus');
      trackEvent('session_complete', { mode: justTrain ? 'justTrain' : 'fightFocus', rounds: done });
      // A win over the live ghost challenge settles it (the battle itself was
      // resolved by the timer at the final bell).
      const battle = c.ghost ? getLastBattle() : null;
      // With ghost stakes on, a race against the challenge ghost that ended any
      // other way (END before the bell) is settled as a quit; off, this is
      // exactly the old call (a non-win returns null).
      // Only a race fought to the final bell left a battle of its own
      // (fs.ghostBattled): an END before the bell must not pick up an older
      // battle of the same ghost.
      const battleHere = !!(fs.ghostBattled && battle?.ghost?.ghostId && battle.ghost.ghostId === c.ghost.ghostId);
      const challengeWin = battleHere
        ? settleChallenge('fight', c.ghost, battle.result?.outcome, { at: battle.at })
        : c.ghost ? settleChallenge('fight', c.ghost, 'quit') : null;
      setSession({ rounds, cfg: c, completedRounds: completed, sessionSource: 'fightFocus', integrityResult, fightStats: { thrown: fs.thrown || 0, motionUsed: !!fs.motionUsed, rush: fs.rush || null, cleanRounds: fs.cleanRounds || 0, cleanRoundXp: fs.cleanRoundXp || 0, strongFinish: fs.strongFinish || null }, challengeWin, ghostBattled: battleHere, ...(board ? { board } : {}) });
      routeAfterXp(beforeLevel, 'summary');
    },
    goComboActive: (c) => { if (c?.discipline) setDisc(c.discipline); rememberSession('combo', c, c?.discipline || disc); recordKind('fight', 'rounds'); trackSessionStart('comboCoach', c?.ownLevel ? { level: String(c.difficulty || '').toUpperCase(), own: c.ownLevel } : undefined); beginBoardRun('cc', c, c?.discipline || disc); freshStart('combo_active'); setComboCfg(c); setScreen('combo_active'); },
    goComboEnd:    (roundsDone, totalRounds, integrityResult, fightSessionStats) => {
      const beforeLevel = getLevel(loadStats().xp);
      endSessionFor(screen); setResumeData(null);
      const done = typeof roundsDone === 'number' ? roundsDone : 0;
      const total = typeof totalRounds === 'number' ? totalRounds : 1;
      const cs = fightSessionStats || {};
      const bonusXp = (cs.rush?.xp || 0) + (cs.cleanRoundXp || 0) + (cs.strongFinish?.xp || 0);
      const { xp, verdict } = settleFightXp({ completed: done, total, difficulty: comboCfg?.difficulty || 'Normal', integrityResult, mode: 'combo', bonusXp });
      const unverified = verdict.outcome === 'validation_failed';
      addComboCoachSession(done, total, { xp, unverified });
      finishedSession('Combo Coach', comboSession({ cfg: comboCfg || {}, done, total, pass: verdict.outcome === 'pass' }));
      const board = finishBoardRun(comboCfg, { finished: verdict.outcome === 'pass' && done >= total, score: (b) => fightBoardFinish({ board: b, finished: true, fightStats: cs }) });
      // 1.5 — Combo Coach carries strike + streak tallies; roll them into the
      // lifetime totals and hand the session numbers to the summary screen.
      // 1.4 — when the accelerometer counted real thrown strikes, that number
      // (motion-verified) is the one that counts; otherwise the called count.
      const strikeTotal = cs.motionUsed ? (cs.thrown || 0) : (cs.strikes || 0);
      if (!unverified) recordFightSession({ rounds: done, strikes: strikeTotal, peakStreak: cs.peakStreak || 0 });
      tryCompleteDailyMission('comboCoach');
      trackEvent('session_complete', { mode: 'comboCoach', rounds: done });
      const comboCfgSnapshot = comboCfg;
      setSession({
        rounds: Array.from({ length: done }, (_, i) => ({
          round_title: `${disc} Combo Round`,
          coach_prompt: `${comboCfgSnapshot?.speedLabel || 'MEDIUM'} speed combos`,
          session_type: 'Combo Coach',
        })),
        cfg: {
          rounds: total,
          roundMin: comboCfgSnapshot?.roundMin || 3,
          restSec: 60,
          difficulty: comboCfgSnapshot?.difficulty || 'Normal',
          mode: 'Combo Coach',
        },
        completedRounds: done,
        sessionSource: 'comboCoach',
        integrityResult,
        fightStats: { strikes: cs.strikes || 0, peakStreak: cs.peakStreak || 0, thrown: cs.thrown || 0, motionUsed: !!cs.motionUsed, rush: cs.rush || null, cleanRounds: cs.cleanRounds || 0, cleanRoundXp: cs.cleanRoundXp || 0, strongFinish: cs.strongFinish || null },
        ...(board ? { board } : {}),
      });
      routeAfterXp(beforeLevel, 'summary');
    },
    goFitWorkout:  (c) => { rememberSession('fit', c); if (!c?.conceptId) recordKind('fit', c?.programId ? 'prog' : 'build'); freshStart('fit_workout'); setFitCfg(c); setScreen('fit_workout'); },
    goFitComplete: (c, done, total) => {
      const beforeLevel = getLevel(loadStats().xp);
      endSessionFor(screen); setResumeData(null);
      addFitModeSession(done, total, c?.difficulty, (c?.programId || fitCfg?.programId) ? { program: true } : undefined);
      finishedSession('Fit Mode', fitSession({ cfg: { ...(c || {}), programId: c?.programId || fitCfg?.programId }, done, total }));
      if (dayCounts(done, total)) completeProgramDay(c?.programId ? c : fitCfg);
      recordConceptSession(c?.conceptId ? c : fitCfg, done, total);
      tryCompleteDailyMission('fitMode');
      trackEvent('session_complete', { mode: 'fitMode', exercises: done });
      setFitCfg(c);
      setSession({ exerciseCount: done, totalCount: total });
      const addon = c?.cardioAddon;
      if (addon?.enabled) {
        sessionStartLevelRef.current = beforeLevel;
        setCardioResult(null);
        setCardioContext({ mode: 'fit', addon, mainCompleted: total > 0 && done >= total, hybridBonusKey: makeHybridBonusKey('fit') });
        setScreen('cardio_finisher');
      } else {
        setCardioResult(null);
        routeAfterXp(beforeLevel, 'fit_complete');
      }
    },
    finishCardioFinisher: (result) => {
      const ctx = cardioContext;
      // The finisher is over: drop its saved session, or reopening the app within 90 minutes puts the
      // athlete back in it (and could pay its XP again).
      endSessionFor('cardio_finisher'); setResumeData(null); activeSessionStateRef.current = null;
      let hybridBonusXp = 0;
      // The workout card's cool-down (BONUS TRAINING, switch fitCard) is bonus work: no hybrid bonus.
      if (result?.completed && ctx?.mainCompleted && ctx?.addon?.bonus !== true) {
        const key = ctx.hybridBonusKey;
        let alreadyAwarded = false;
        try { alreadyAwarded = !!key && safeStorage()?.getItem(key) === 'true'; } catch { alreadyAwarded = false; }
        if (!alreadyAwarded) {
          hybridBonusXp = addHybridTrainingBonus();
          if (key) safeSetItem(key, 'true');
          trackEvent('hybrid_bonus', { mode: ctx?.mode });
        }
      }
      setCardioResult({ ...result, hybridBonusXp });
      const mode = ctx?.mode;
      setCardioContext(null);
      const dest = mode === 'qm' ? 'qm_complete' : mode === 'cc' ? 'cc_complete' : 'fit_complete';
      const beforeLevel = sessionStartLevelRef.current ?? getLevel(loadStats().xp);
      sessionStartLevelRef.current = null;
      routeAfterXp(beforeLevel, dest);
    },
    skipCardioFinisher: () => {
      endSessionFor('cardio_finisher'); setResumeData(null); activeSessionStateRef.current = null;
      const mode = cardioContext?.mode;
      setCardioResult(null);
      setCardioContext(null);
      const dest = mode === 'qm' ? 'qm_complete' : mode === 'cc' ? 'cc_complete' : 'fit_complete';
      const beforeLevel = sessionStartLevelRef.current ?? getLevel(loadStats().xp);
      sessionStartLevelRef.current = null;
      routeAfterXp(beforeLevel, dest);
    },
    finishLevelUp: () => {
      const dest = levelUp?.nextScreen || 'home';
      setLevelUp(null);
      setScreen(dest);
    },
    // The 90-second mobility block (shared/MobilityBlock, from the boss gate) on
    // its own: the after-workout card's STRETCH stand-in until the filmed
    // stretch exists (2027). It banks nothing; DONE or SKIP goes Home.
    goMobility:    () => { freshStart('mobility'); setScreen('mobility'); },
    goPractice:    (d) => { if (d) setDisc(d); setScreen('practice'); },
    // Practice, opened on the card of the next move of the shared discipline.
    goStartHere:   (d) => { if (d) setDisc(d); setScreen('practice_starthere'); },
    // The same, switching the shared discipline first (the Practice posters).
    goPracticeLesson: (d) => {
      if (d) { try { saveProfile({ ...loadProfile(), discipline: d }); } catch { /* best-effort */ } setDisc(d); }
      setScreen('practice_starthere');
    },
    goStartDailyMission: (mission) => {
      safeSetItem('dailyMissionActive', 'true');
      safeSetItem('dailyMissionActiveData', JSON.stringify(mission));
      if (mission.action === 'practice' || mission.action === 'startHere') {
        setDisc('Boxing');
        setScreen('practice_starthere');
      } else if (mission.action === 'fightFocus') {
        setDisc('Boxing');
        setScreen('setup');
      } else if (mission.action === 'comboCoach') {
        setDisc('Boxing');
        setScreen('combo_setup');
      } else if (mission.action === 'combatConditioning') {
        setScreen('cc_setup');
      } else if (mission.action === 'fitSetup') {
        setScreen('fit_setup');
      } else {
        setScreen('qm_setup');
      }
    },
    goOnboarding:  () => setScreen('onboarding'),
    goAfterSplash: () => {
      let done = false;
      try { done = safeStorage()?.getItem(ONBOARDING_KEY) === 'true'; } catch { done = false; }
      setScreen(done ? 'home' : 'onboarding');
      if (!done) return;
      // One full-screen interstitial per open, most personal first: a
      // friend's haunt, a ghost challenge, a comeback, the weekly lesson.
      const haunt = unseenHaunt();
      if (haunt) { markChallengeSeen(); setGhostView({ view: 'challenge', challenge: haunt }); return; }
      // Back after a month away, the fighter is RUSTY: Home's pop-up, once
      // per rusty spell (it marks itself shown). Not under an inbound challenge.
      // If Home cannot show it, the rest of the queue runs (onRustyDone).
      if (powerOn && !pendingChallenge && !ghostView && dueRustyPopup()) { rustyTurnRef.current = true; setRustyTurn(true); return; }
      openQueueRest();
    },
    completeOnboarding: ({ goal, experience, profile: onboardingProfile }) => {
      // A failed save (storage full or blocked) must not leave LET'S GO doing nothing: the athlete
      // still gets in for this visit, and the banner says the phone is not keeping it.
      safeSetItem(ONBOARDING_KEY, 'true');
      markOnboarded();
      updateProfile(onboardingProfile || { goal, experience });
      trackEvent('onboarding_complete', { goal, experience });
      // The simplified first run (simplify.onboarding): straight to Home. No
      // tour (each screen gives one tip) and no health check yet: it comes
      // right before the first workout (PARQ_FIRST below).
      if (simplifyOn('onboarding')) { markTourDone(); setScreen('home'); maybePracticeIntro(); return; }
      // Land on the REAL Home and run the one-time full walkthrough.
      // Never auto-show again.
      const finish = () => {
        const tourDone = safeStorage()?.getItem(TOUR_KEY) === 'true';
        if (!tourDone) startFullIntro(); else { setScreen('home'); maybePracticeIntro(); }
      };
      // ND-06 — PAR-Q closes out onboarding (once ever), then the tour runs.
      if (!loadParq().done) { setScreen('home'); afterParqRef.current = finish; setShowParqGate(true); }
      else finish();
    },
    startFeatureTour: () => {
      // Settings → "Replay intro guide". Under simplify.onboarding: the tips again.
      trackEvent('feature_tour_replay');
      if (simplifyOn('onboarding')) { startTipTour(); return; }
      startFullIntro();
    },
    skipOnboardingToHome: ({ goal, experience, profile: onboardingProfile }) => {
      safeSetItem(ONBOARDING_KEY, 'true');
      markOnboarded();
      updateProfile(onboardingProfile || { goal, experience });
      // The full walkthrough runs right after the questionnaire no matter how
      // it ended — skipping the wizard doesn't skip the intro (or the PAR-Q).
      const finish = () => {
        const tourDone = safeStorage()?.getItem(TOUR_KEY) === 'true';
        if (!tourDone) startFullIntro(); else { setScreen('home'); maybePracticeIntro(); }
      };
      if (!loadParq().done) { setScreen('home'); afterParqRef.current = finish; setShowParqGate(true); }
      else finish();
    },
  };
  // Each run is banked once (see bankedScreenRef).
  for (const name of ['goSummary', 'goComboEnd', 'goFitComplete', 'goCombatCondComplete']) {
    actions[name] = bankOnce(bankedScreenRef, screen, actions[name]);
  }
  // The simplified first run (simplify.onboarding): the one-time health check
  // comes right before the first workout starts, whichever way it starts (the
  // same sheet and the same saving as before). Done once, never asked again.
  if (simplifyOn('onboarding')) {
    for (const name of PARQ_FIRST) {
      const go = actions[name];
      actions[name] = (...args) => {
        if (loadParq().done) return go(...args);
        afterParqRef.current = () => go(...args);
        setShowParqGate(true);
      };
    }
  }

  // Any App-level pop-up up now: the RUSTY pop-up on Home never shows over one
  // (a friend's haunt link can resolve a moment after the open's turn).
  const appPopupOpen = !!(showParqGate || hauntIntro || ghostView || comeback || conceptPopup || practiceInvite || pathTour || pendingChallenge);
  // Home answers the RUSTY turn once: shown, or not (a paused session or the
  // guide in its way). Not shown, the turn passes down the queue, unless an
  // App pop-up is already up. The ref makes a second answer a no-op.
  // One tip per screen, the first time it is reached (simplify.onboarding).
  const [tipFor, setTipFor] = useState(null);
  // Home's own pop-ups (1UP / POWER notice, COMING SOON, RUSTY) hold the tip too (HomeDashboard onPopupChange).
  const [homePopup, setHomePopup] = useState(false);
  const tipBlocked = appPopupOpen || !!hubTour || rustyTurn || !!tipTour || (screen === 'home' && homePopup);
  useEffect(() => {
    const tip = FIRST_TIPS[screen];
    if (!simplifyOn('onboarding') || tipBlocked || !tip || tipsSeen().includes(tip.id || screen)) return;
    if (safeStorage()?.getItem(ONBOARDING_KEY) !== 'true') return;
    // The camp opens its own health check on a first visit: its tip waits for the next one.
    if (screen === 'training_camp' && !loadParq().done) return;
    markTipSeen(tip.id || screen);
    setTipFor(screen);
  }, [screen, tipBlocked]);
  const onRustyDone = (shown) => {
    if (!rustyTurnRef.current) return;
    rustyTurnRef.current = false;
    setRustyTurn(false);
    if (!shown && !appPopupOpen) openQueueRest();
  };

  return (
    <>
      <style>{STYLE}</style>
      <style>{`@keyframes tm-offline-toast{0%{opacity:0;transform:translateY(8px)}12%{opacity:1;transform:none}82%{opacity:1;transform:none}100%{opacity:0;transform:translateY(8px)}}`}</style>
      <StorageNotice />
      {/* ND-06 — one-time PAR-Q at the end of onboarding, above everything
          (the tour starts only after it closes, so no z-order contest). */}
      {showParqGate && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1300 }}>
          <ParQSheet ctaLabel="▶ CONTINUE ON EASY" onDone={(anyYes) => {
            saveParq(anyYes);
            setShowParqGate(false);
            const f = afterParqRef.current; afterParqRef.current = null;
            if (f) f();
          }}/>
        </div>
      )}
      {tipFor === screen && !tipBlocked && <FirstTip tip={FIRST_TIPS[screen]} onClose={() => setTipFor(null)}/>}
      {tipTour && tipTour.list[tipTour.i] === screen && (
        <FirstTip tip={FIRST_TIPS[screen]} step={`${tipTour.i + 1} OF ${tipTour.list.length}`} last={tipTour.i === tipTour.list.length - 1}
          onClose={endTipTour}
          onNext={() => (tipTour.i === tipTour.list.length - 1 ? endTipTour() : goTipTour(tipTour.list, tipTour.i + 1))}/>
      )}
      {hauntIntro && (
        <HauntWelcome
          page={hauntIntro.page}
          challenge={hauntIntro.challenge}
          beaten={hauntIntro.beaten}
          onNext={() => setHauntIntro(h => ({ ...h, page: 'battle' }))}
          onBack={() => setHauntIntro(h => ({ ...h, page: 'intro' }))}
          onAccept={() => {
            const ch = hauntIntro.challenge;
            setHauntIntro(null);
            const launch = () => { setDisc(ch.disc || 'Boxing'); setGhostLaunch(ch); setScreen('setup'); };
            // The one-time health check comes before a newcomer's first round.
            if (!loadParq().done) { afterParqRef.current = launch; setShowParqGate(true); }
            else launch();
          }}
          onDecline={() => setHauntIntro(h => ({ ...h, page: 'welcome', beaten: false }))}
          onExplore={() => {
            try { localStorage.removeItem(HAUNT_NEWCOMER_KEY); } catch { /* best-effort */ }
            setHauntIntro(null);
            setScreen('onboarding');
          }}
        />
      )}
      {ghostView && (
        <GhostChallenge
          view={ghostView.view}
          challenge={ghostView.challenge}
          ghost={ghostView.ghost}
          xpLine={ghostView.xpLine}
          gender={ghostSexFromProfile(loadProfile())}
          onAccept={() => {
            const ch = ghostView.challenge;
            acceptChallenge();
            setGhostView(null);
            if (ch.kind === 'cardio') {
              actions.goCardioMode({ ghost: 'best', unit: ch.run.unit, goal: ch.run.goal, surface: ch.run.surface });
            } else {
              setDisc(ch.disc || disc);
              setGhostLaunch(ch);
              setScreen('setup');
            }
          }}
          onDecline={() => { declineChallenge(); setGhostView(null); setScreen('home'); }}
          onClose={() => setGhostView(null)}
        />
      )}
      {comeback && (
        <Comeback
          comeback={comeback}
          onGo={() => {
            const v = comeback.view;
            setComeback(null);
            if (v === 'arcade') actions.goTrainingArcade();
            else if (v === 'cc') { setCcPreset('gas-tank'); setScreen('cc_setup'); }
            else actions.goTrainingCamp();
          }}
          onSkip={() => setComeback(null)}
          onRemind={() => { remindComebackNextWeek(comeback.view); setComeback(null); }}
        />
      )}
      {conceptPopup && (
        <ConceptDropPopup
          entry={conceptPopup}
          onStart={() => { const id = conceptPopup.concept.id; setConceptPopup(null); actions.goConcept('fit', id, 'home'); }}
          onClose={() => setConceptPopup(null)}
        />
      )}
      {practiceInvite && (
        <PracticeInvite
          view={practiceInvite}
          discipline={loadProfile()?.discipline || 'Boxing'}
          onStart={(d) => { setPracticeInvite(null); actions.goPracticeLesson(d); }}
          onClose={() => setPracticeInvite(null)}
        />
      )}
      {(coachCaption || coachLoading) && (
        <div role="status" aria-live="polite" data-testid="coach-caption" style={{ position: 'fixed', ...fixedColumnLeft(12), right: 12, top: 'calc(10px + env(safe-area-inset-top,0px))', zIndex: 650, margin: '0 auto', maxWidth: 420, padding: '8px 14px', borderRadius: 12, background: 'rgba(20,6,38,0.95)', border: '1px solid rgba(168,85,247,0.55)', boxShadow: '0 6px 18px -8px rgba(0,0,0,0.7)', color: '#fff', textAlign: 'center', pointerEvents: 'none', fontFamily: "'Chakra Petch',sans-serif", fontWeight: 700, fontSize: 14, letterSpacing: '0.03em' }}>
          {coachLoading && !coachCaption ? 'LOADING COACH…' : `🔊 ${coachCaption}`}
        </div>
      )}
      {showOffline && (
        <div style={{ position: 'fixed', ...fixedColumnLeft(12), bottom: 'calc(74px + env(safe-area-inset-bottom,0px))', zIndex: 600, display: 'flex', alignItems: 'center', gap: 6, padding: '6px 11px', borderRadius: 99, background: 'rgba(20,6,38,0.95)', border: '1px solid rgba(253,224,71,0.35)', boxShadow: '0 6px 18px -8px rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)', pointerEvents: 'none', animation: 'tm-offline-toast 4s ease forwards' }}>
          <span style={{ fontSize: 11 }}>📡</span>
          <span style={{ fontFamily: "'Orbitron',sans-serif", fontWeight: 700, fontSize: 8, color: '#fde047', letterSpacing: '0.08em' }}>OFFLINE</span>
        </div>
      )}
      <div style={{ minHeight: '100dvh', background: C.bg }}>
        <Suspense fallback={<div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gold, fontFamily: "'Orbitron',sans-serif", fontSize: 11, letterSpacing: '0.2em' }}>LOADING…</div>}>
          <ScreenRouter
            screen={screen} disc={disc} cfg={cfg} session={session} ghostLaunch={ghostLaunch} ccPreset={ccPreset}
            comboCfg={comboCfg} fitCfg={fitCfg} qmCfg={qmCfg} qmResult={qmResult} qmEntry={qmEntry}
            ccMission={ccMission} ccResult={ccResult}
            cardioContext={cardioContext} cardioResult={cardioResult} cardioEntry={cardioEntry}
            arcadeSeries={arcadeSeries} arcadeStage={arcadeStage} arcadeMode={arcadeMode} arcadeOrder={arcadeOrder} arcadeSettings={arcadeSettings}
            campCtx={campCtx} campResult={campResult} conceptView={conceptView} tapesFrom={tapesFrom}
            profile={profile} updateProfile={updateProfile} levelUp={levelUp}
            pausedSession={pausedSession} onResume={resumeSession} onDiscardPaused={discardPausedSession}
            pausedAlt={pausedAlt} onResumeAlt={resumeAltSession} onDiscardAlt={discardAltSession}
            rustyTurn={rustyTurn} onRustyDone={onRustyDone} appPopupOpen={appPopupOpen} onHomePopup={setHomePopup}
            reportSessionState={reportSessionState} resumeData={resumeData}
            actions={actions}
          />
        </Suspense>
        {/* Beta TM-05 — global feedback, two taps from anywhere. Hidden only
            on the entry gate and questionnaire, where there is nothing to
            report yet and the chip would read as chrome. */}
        {screen !== 'start' && screen !== 'onboarding' && !pathTour && (
          <FeedbackChip screen={screen} />
        )}
        {pathTour && tourDemo && <GuideDemo kind={tourDemo} sex={profile?.sex}/>}
        {pathTour && (
          <ScreenGuide
            steps={guideSteps}
            onClose={(finished) => closePathTour(finished || pathTourLastRef.current)}
            onStep={(i, cfg) => {
              pathTourLastRef.current = i === guideSteps.length - 1;
              pathTourStepRef.current = cfg || null;
              setTourDemo(cfg?.demo || null);
              // A hub's stack scrolls on a short phone: bring the lit tile into
              // it (after the screen switch has rendered).
              if (cfg?.target) setTimeout(() => scrollGuideTarget(i, cfg), cfg.screen && cfg.screen !== screen ? 150 : 0);
              if (!cfg?.screen) return;
              // Ladder steps need a saga loaded before the screen can
              // render — walk into the first playable one.
              if (cfg.screen === 'arcade_series') {
                const s = TRAINING_ARCADE_SERIES.find(isSeriesPlayable);
                if (s) { setArcadeSeries(s); setArcadeSettings(null); }
                setScreen(s ? 'arcade_series' : 'arcade');
                return;
              }
              // Into a page the way its tile goes in: the entry state an
              // earlier visit left is cleared first (shared/guideFlow.js).
              if (cfg.screen !== screen) {
                const entry = guidePageEntry(cfg.screen);
                for (const k of entry.clear || []) {
                  if (k === 'cardioEntry') setCardioEntry(null);
                  else if (k === 'resumeData') { setResumeData(null); activeSessionStateRef.current = null; }
                  else if (k === 'ccPreset') setCcPreset(null);
                  else if (k === 'ghostLaunch') setGhostLaunch(null);
                }
                if (entry.disc) setDisc(loadProfile()?.discipline || 'Boxing');
              }
              setScreen(cfg.screen);
            }}
          />
        )}
        {pendingChallenge && screen !== 'start' && screen !== 'onboarding' && (
          <ChallengeInboundModal
            resolved={pendingChallenge}
            onStart={() => { const c = pendingChallenge; setPendingChallenge(null); actions.goArcadeSession(c.series, c.stage, c.mode, null, { difficulty: c.difficulty, voiceCoach: true, sound: 'on' }); }}
            onDismiss={() => setPendingChallenge(null)}
          />
        )}
      </div>
    </>
  );
}
