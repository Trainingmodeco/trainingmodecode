import { useState, useRef, Fragment } from 'react';
import PhoneFrame from './PhoneFrame';
import SafeImage from './SafeImage';
import { ChevronRight, ChevronLeft, Home } from 'lucide-react';
import { hasCompletedFirstLesson } from './data/recommendations';
import { loadProfile } from './data/userProfile';
import { loadCampProgress } from './data/campProgress';
import { primeSpeech, setVoiceGender } from './voiceCoach';
import { FightBackdrop } from './shared/FightTimerKit';
import ModeTabs from './shared/ModeTabs';
import DisciplineTabs, { useDiscipline } from './shared/DisciplineTabs';
import { HelpButton } from './shared/WorkoutHelpPanel';
import ConceptFeatureCard from './shared/ConceptFeatureCard';
import { featuredEntry } from './data/concepts';
import { useScrollFade } from './shared/hubScroll';
import { useTapFx } from './shared/TapFx';
import { simplifyOn } from './data/retentionFlags';
import { useCapsuleSource } from './shared/OpenCapsule';
import { topCardFor } from './data/lastKind';
import FightHubCards from './FightHubCards';

// Fight Mode hub — the Simplify revamp layout, royal blue and gold.
//
// Four numbered ways to train, ordered from least to most structure: a plain
// round timer, coached rounds, called combos, then the 12-stage camp. Practice
// Mode sits under them as its own card because it teaches rather than trains.
//
// The discipline tabs above drive every row: the choice persists to the
// profile and each mode reads it.
const RED = '#ef4444';

// The vertical budget, the same idea as the Fit hub: the stack under the tabs is
// one flex column whose blocks size from the REAL height left (dvh clamps for
// the comfortable size, flex-shrink down to floors that still read), the gaps
// and the concept card first, the ladder and the tiles after. Only on a very
// short phone, where the floors cannot fit (about 660px tall on a plain day,
// 715 with Coach's Tapes on), does it scroll, and it scrolls fully clear of the
// tab bar with a fade on its lower edge as the hint. Banner floors: 48 (the
// text is 37 tall), the camp banner 56 (its text and progress bar are 52).
const BANNER_BASIS = 'clamp(56px, 8.6dvh, 68px)';
const TILE_BASIS = 'clamp(96px, 15dvh, 114px)';
// The lane above the tab bar belongs to the floating BETA chip and, while a
// session is paused, the resume pill (--tm-resume-top). The stack stops above it.
const BOTTOM_LANE = 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))';

const BANNERS = [
  { key: 'just_train', n: '01', title: 'JUST TRAIN', sub: 'Flexible fight timer · Fast start · Saved presets', art: '/static/revamp/just-train-banner.png', pos: '80% 50%', guide: 'fh-just-train' },
  { key: 'fight_focus', n: '02', title: 'FIGHT FOCUS', sub: 'Timer + guided round objectives', art: '/static/revamp/fight-focus-banner.png', pos: '50% 30%', guide: 'fh-fight-focus' },
  // The combo-coach art is already blue, so it skips the hue shift the other
  // violet-toned banners get.
  { key: 'combo_coach', n: '03', title: 'COMBO COACH', sub: 'Called combos · Defense · Movement · Footwork', art: '/static/revamp/combo-coach-banner.png', pos: '100% 35%', noShift: true, guide: 'fh-combo' },
  { key: 'training_camp', n: '04', title: 'TRAINING CAMP', sub: 'Structured fight progression · Stages · Title path', art: '/static/fight-hub/training-camp.webp', pos: '60% 50%', camp: true, guide: 'fh-camp', tour: 'mode-camp' },
];
// Coach's Tapes — joins the ladder only while the shelf is owner-only (data/tapes).
const TAPES_BANNER = { key: 'tapes', n: '05', title: "COACH'S TAPES", sub: 'Follow along · bag · shadow · on YouTube', art: '/static/hub/fight.webp', pos: '85% 40%', noShift: true, guide: 'fh-tapes', badge: 'NEW' };

// Art sits dimmed and shifted toward blue until the row is pointed at, then
// brightens and the border turns gold. The banners were painted violet for the
// old theme; the hue shift is the design's way of reusing them.
const hubCSS = `
.fb { position: relative; flex: 0 1 ${BANNER_BASIS}; min-height: 48px; border-radius: 14px; overflow: hidden; border: 1px solid rgba(61,123,255,.4); background: #070B1C; display: block; width: 100%; padding: 0; text-align: left; cursor: pointer;
  transition: border-color .2s, box-shadow .2s, transform .12s; -webkit-tap-highlight-color: transparent; }
.fb img { opacity: .5; filter: hue-rotate(-48deg) saturate(1.15) brightness(.75); transition: opacity .25s, filter .25s, transform .25s; }
.fb.no-shift img { filter: brightness(.75); }
.fb.camp { min-height: 56px; }
.fb .scrim { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(5,8,20,.97) 0%, rgba(5,8,20,.82) 50%, rgba(5,8,20,.15) 100%); transition: opacity .25s; }
.fb:hover, .fb:focus-visible { border-color: #F2BE45; box-shadow: 0 0 0 1px rgba(242,190,69,.35), 0 0 22px rgba(61,123,255,.55), 0 0 14px rgba(242,190,69,.3); }
.fb:hover img, .fb:focus-visible img { opacity: 1; filter: hue-rotate(-48deg) saturate(1.3) brightness(1.1); transform: scale(1.03); }
.fb.no-shift:hover img, .fb.no-shift:focus-visible img { filter: saturate(1.2) brightness(1.1); }
.fb:hover .scrim, .fb:focus-visible .scrim { opacity: .75; }
.fb:hover .fb-n, .fb:focus-visible .fb-n, .fb:hover .fb-go, .fb:focus-visible .fb-go { color: #F2BE45 !important; }
.fb:active { transform: scale(.99); }
/* The two skill tiles under the ladder. Practice's art stays dimmed even when
   pointed at (owner call) — only the frame answers the hover. */
.ft { position: relative; overflow: hidden; border-radius: 14px; cursor: pointer; text-align: left; padding: 0; display: block; width: 100%; height: 100%;
  transition: border-color .2s, box-shadow .2s, transform .12s; -webkit-tap-highlight-color: transparent; }
.ft img { transition: opacity .25s, filter .25s, transform .25s; }
.ft:hover, .ft:focus-visible { border-color: #F2BE45 !important; box-shadow: 0 0 0 1px rgba(242,190,69,.3), 0 0 18px rgba(61,123,255,.4); }
.ft:active { transform: scale(.985); }
.ft.prac img { opacity: .35; filter: brightness(.7) saturate(.85); }
/* Highlight lifts the art, but only part way: it stays a backdrop for the book. */
.ft.prac:hover img, .ft.prac:focus-visible img { opacity: .62; filter: brightness(.85) saturate(.95); transform: scale(1.03); }
.ft-book { height: min(60px, calc(100% - 42px)); aspect-ratio: 1; } /* shrinks with the tile so it never sits on the title */
.fh-stack [data-guide] { scroll-margin-bottom: 32px; }
.ft.prac .ft-book img { opacity: 1; filter: drop-shadow(0 0 8px rgba(168,85,247,.6)); transition: transform .25s, filter .25s; }
.ft.prac:hover .ft-book img, .ft.prac:focus-visible .ft-book img { transform: scale(1.08); filter: drop-shadow(0 0 10px rgba(168,85,247,.8)) drop-shadow(0 0 6px rgba(242,190,69,.5)); }
.ft.cond img { opacity: .45; filter: brightness(.7); }
.ft.cond:hover img, .ft.cond:focus-visible img { opacity: .85; filter: brightness(1); transform: scale(1.03); }
.ft:hover .ft-go, .ft:focus-visible .ft-go { color: #F2BE45 !important; }
.fh-q { transition: color .18s; }
.fh-q:hover, .fh-q:focus-visible { color: #F2BE45 !important; }
`;

export default function FightModeHub({ onGuide, onHome, onBack, onFitMode, onJustTrain, onFightFocus, onComboCoach, onPractice, onStartHere, onCombatConditioning, onTrainingCamp, onOpenConcept, onTapes }) {
  useCapsuleSource('fight'); // opened as a capsule from Home: closes back into it (shared/OpenCapsule)
  const profile = loadProfile();
  const isBeginner = !profile?.experience || profile.experience === 'Beginner';
  const needsGate = isBeginner && !hasCompletedFirstLesson();

  // The chosen discipline persists to the profile and drives every feature
  // below (call sets, opponent art, lesson lists).
  const [disc, pickDisc] = useDiscipline();
  // The simplified hub (switch simplify.fightHub, owner only while it is built):
  // the top card follows the kind of session done last (data/lastKind), the
  // other three under it (FightHubCards); Coach's Tapes wait. Off: as before.
  const [simple] = useState(() => simplifyOn('fightHub'));
  const [top] = useState(() => (simple ? topCardFor('fight') : 'rounds'));

  const [toast, setToast] = useState(false);
  // The tap effect on the rows (switch tapFx, shared/TapFx): off, fx.wrap
  // hands each handler back as it is.
  const fx = useTapFx();
  // With the effect on, the three timers start priming speech at the tap, so
  // that wait runs under the glow instead of after it. goMode does not wait
  // for it then: the screen opens at ARRIVE (a slow or silent engine would
  // hold it ~350 ms past the glow), and each setup screen primes again
  // itself before it speaks (primeSpeech shares the one in flight). With no
  // tap-time priming (switch off, or a stale one), goMode awaits it as before.
  const tapPrime = useRef(null);
  const primesSpeech = (key) => (key === 'just_train' || key === 'fight_focus' || key === 'combo_coach') && !needsGate;
  const primeAtTap = (key) => {
    if (!primesSpeech(key)) return;
    setVoiceGender(profile?.voiceCoach || 'FEMALE');
    tapPrime.current = { p: primeSpeech().catch(() => {}), at: Date.now() };
  };

  // The camp map is a lazy screen: with the effect on, its chunk loads at the
  // tap (TapFx `ready`), so it opens at ARRIVE without 'LOADING…'.
  const loadCampMap = () => import('./TrainingCampMap');

  const campStage = Math.min(loadCampProgress(), 12);

  const banners = onTapes && !simple ? [...BANNERS, TAPES_BANNER] : BANNERS;
  // The guide's concept step points at the concept card; with no drop live the
  // card is not there, so the step goes too (a step with no target stalls).
  // Read on every render and handed to the card, so a drop that starts or ends
  // while the hub is open can never leave the card, its gap and the guide
  // disagreeing.
  const concept = featuredEntry();
  const hasConcept = !!concept;
  // The stack scrolls only on a very short phone; the fade says so.
  const { ref: stackRef, fade } = useScrollFade(`${hasConcept ? 1 : 0}${banners.length}`);
  // A gap is a flex item that gives back first when the column runs short.
  // pointerEvents none: it is a later sibling and must not sit on a tap.
  const gap = (k, basis, min = 4) => <div key={k} aria-hidden="true" style={{ flex: `0 4 ${basis}`, minHeight: min, pointerEvents: 'none' }}/>;
  const goMode = async (key) => {
    if (key === 'tapes') { onTapes?.(); return; }
    if (key === 'training_camp') { onTrainingCamp?.(disc); return; }
    if (key === 'conditioning') { onCombatConditioning?.(); return; }
    if (key === 'practice') {
      if (onPractice) onPractice(disc);
      else { setToast('Practice Mode preview — coming soon.'); setTimeout(() => setToast(false), 2200); }
      return;
    }
    // Beginners who haven't done their first lesson go to Start Here first —
    // the same rule for all three timers, Just Train included.
    if (needsGate) { onStartHere?.(disc); return; }
    const early = tapPrime.current;
    tapPrime.current = null;
    if (!(early && Date.now() - early.at < 3000)) {
      setVoiceGender(profile?.voiceCoach || 'FEMALE');
      await primeSpeech().catch(() => {});
    }
    if (key === 'just_train') onJustTrain?.(disc);
    else if (key === 'fight_focus') onFightFocus?.(disc);
    else if (key === 'combo_coach') onComboCoach?.(disc);
  };

  return (
    <PhoneFrame useBrandBg>
      <FightBackdrop/>
      <style dangerouslySetInnerHTML={{ __html: hubCSS }}/>

      <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', height: '100dvh', boxSizing: 'border-box', overflow: 'hidden', paddingBottom: BOTTOM_LANE }}>

        {/* The same header as the Fit hub: back · wordmark · ? · home. The
            TT logo and its subtitle line are gone; the discipline tabs below
            already say which discipline you're on. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px 12px', flexShrink: 0 }}>
          {/* The three header buttons are 44px taps that lay out as before: padding
              out, margin back in. Home reaches to the screen edge, and sits 4px
              further from "?" so the two taps do not overlap. */}
          <button onClick={onBack} aria-label="Back" className="fh-q" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#a9bff0', display: 'flex', padding: 11, margin: -11 }}><ChevronLeft size={22}/></button>
          <div style={{ flex: 1 }}><SafeImage src="/static/title-fight.png" alt="Fight Mode" style={{ height: 30, width: 'auto', maxWidth: '100%', display: 'block' }}/></div>
          {/* The "?" walks both tabs, so App.jsx hosts it (a tab step switches the screen). */}
          <HelpButton dataGuide="help-icon" hitSlop={6} onClick={() => onGuide?.()}/>
          <button onClick={onHome} aria-label="Home" className="fh-q" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#a9bff0', display: 'flex', padding: '13px 16px 13px 10px', margin: '-13px -16px -13px -6px' }}><Home size={18}/></button>
        </div>

        {/* Fit / Fight is a tab switch now, not a screen you back out to. */}
        <div style={{ flexShrink: 0, padding: '0 14px' }}>
          <ModeTabs active="fight" onFit={onFitMode}/>
        </div>

        {/* The stack ends above the lane (the container's bottom padding) and
            sizes its blocks to fit it; only on a very short phone does it scroll. */}
        <div ref={stackRef} className="no-scrollbar fh-stack" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', padding: '10px 14px 4px', WebkitMaskImage: fade, maskImage: fade }}>

        <DisciplineTabs value={disc} onChange={pickDisc} guide="fh-disciplines"/>
        {gap('g-tabs', '12px', 6)}

        {hasConcept && (
          <>
            <ConceptFeatureCard mode="fight" entry={concept} onOpen={onOpenConcept} style={{ flex: '0 2 88px', height: 'auto', minHeight: 76 }}/>
            {gap('g-concept', '7px')}
          </>
        )}

        {simple ? (
          <FightHubCards top={top} campStage={campStage} fx={fx} goMode={goMode} primeAtTap={primeAtTap} loadCampMap={loadCampMap}/>
        ) : (<>
        {banners.map((b, i) => (
          <Fragment key={b.key}>
            {i > 0 && gap('g-' + b.key, '7px')}
            <button type="button" className={`fb${b.noShift ? ' no-shift' : ''}${b.camp ? ' camp' : ''}`} data-tour={b.tour} data-guide={b.guide} onClick={fx.wrap('fight', () => goMode(b.key), { onTap: () => primeAtTap(b.key), ready: b.key === 'training_camp' ? loadCampMap : undefined })}>
              <SafeImage src={b.art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: b.pos }}/>
              <div className="scrim"/>
              <div style={{ position: 'relative', height: '100%', boxSizing: 'border-box', padding: '0 12px 0 16px', display: 'flex', alignItems: 'center', gap: 14 }}>
                <span className="fb-n" style={{ font: "700 13px 'Chakra Petch',sans-serif", color: '#3D7BFF', alignSelf: 'flex-start', marginTop: 12 }}>{b.n}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ font: "700 17px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', color: '#fff', textShadow: '0 0 14px rgba(61,123,255,0.7)' }}>{b.title}</span>
                  <span style={{ fontSize: 12, color: '#C9D4EE', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.sub}</span>
                  {b.camp && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 120, height: 4, background: 'rgba(255,255,255,0.12)', borderRadius: 2, overflow: 'hidden' }}>
                        <span style={{ display: 'block', width: `${Math.round((campStage / 12) * 100)}%`, height: '100%', background: '#F2BE45' }}/>
                      </span>
                      <span style={{ fontSize: 11, color: '#F2BE45' }}>Stage {campStage} / 12</span>
                    </span>
                  )}
                </span>
                {b.badge && <span style={{ padding: '2px 7px', borderRadius: 99, background: '#F2BE45', color: '#1a1204', font: "700 9.5px 'Chakra Petch',sans-serif", letterSpacing: '0.14em', flexShrink: 0 }}>{b.badge}</span>}
                <ChevronRight className="fb-go" size={20} color="#8FB4FF"/>
              </div>
            </button>
          </Fragment>
        ))}

        {/* Clear air between the four ways to train and the two skill tiles —
            stacked straight under Training Camp they read as one dense list.
            The air is two spacers, so it gives back before anything is cut. */}
        {gap('g-skills', 'clamp(10px, 2.4dvh, 18px)')}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 2px', flexShrink: 0 }}>
          <span style={{ font: "600 10px 'Chakra Petch',sans-serif", letterSpacing: '0.2em', color: '#6F7699' }}>SKILLS &amp; CONDITIONING</span>
          <span style={{ flex: 1, height: 1, background: 'linear-gradient(90deg, rgba(61,123,255,0.35), transparent)' }}/>
        </div>
        {gap('g-tiles', 'clamp(6px, 1.4dvh, 10px)', 3)}

        {/* Practice teaches, Combat Conditioning builds the engine: two
            side-by-side tiles, a step quieter than the ladder above. */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, flex: `0 1 ${TILE_BASIS}`, minHeight: 84 }}>
          <button type="button" className="ft prac" data-guide="fh-practice" onClick={fx.wrap('fight', () => goMode('practice'))} style={{ background: '#0B0F1F', border: '1px dashed rgba(143,180,255,0.55)' }}>
            <SafeImage src="/static/fight-hub/practice.webp" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '82% 50%' }}/>
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,8,20,0.1) 0%, rgba(5,8,20,0.85) 70%)' }}/>
            {/* The book, top-middle — Practice's mark. Full strength while the
                art behind it stays dimmed. */}
            <span className="ft-book" style={{ position: 'absolute', top: 3, left: '50%', transform: 'translateX(-50%)' }}>
              <SafeImage src="/static/revamp/practice-book.webp" alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }}/>
            </span>
            <span style={{ position: 'absolute', left: 12, right: 10, bottom: 10, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ flex: 1, font: "700 14px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', color: '#fff' }}>PRACTICE</span>
                <ChevronRight className="ft-go" size={16} color="#8FB4FF"/>
              </span>
              <span style={{ fontSize: 11.5, color: '#A9B4D6' }}>Learn &amp; drill techniques</span>
            </span>
          </button>
          <button type="button" className="ft cond" data-guide="fh-conditioning" onClick={fx.wrap('fight', () => goMode('conditioning'))} style={{ background: '#120A14', border: '1px solid rgba(239,68,68,0.45)' }}>
            <SafeImage src="/static/revamp/combat-hero.webp" alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '100% 35%' }}/>
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(18,6,10,0.1) 0%, rgba(18,6,10,0.85) 70%)' }}/>
            <span style={{ position: 'absolute', left: 12, right: 10, bottom: 10, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ flex: 1, font: "700 14px 'Chakra Petch',sans-serif", letterSpacing: '0.06em', color: RED }}>CONDITIONING</span>
                <ChevronRight className="ft-go" size={16} color={RED}/>
              </span>
              <span style={{ fontSize: 11.5, color: '#D4B0B0' }}>Fit × fight circuits</span>
            </span>
          </button>
        </div>
        </>)}
        </div>
      </div>

      {toast && <div style={{ position: 'absolute', left: '50%', bottom: 120, transform: 'translateX(-50%)', background: 'rgba(20,8,36,0.96)', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 10, padding: '10px 16px', font: "700 10px 'Orbitron',sans-serif", color: '#c9a6ff', zIndex: 20, whiteSpace: 'nowrap' }}>{toast}</div>}

    </PhoneFrame>
  );
}
