import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft } from 'lucide-react';
import PhoneFrame from './PhoneFrame';
import DisciplineTabs, { useDiscipline } from './shared/DisciplineTabs';
import { FightBackdrop } from './shared/FightTimerKit';
import PracticeRound, { primeDrill } from './PracticeRound';
import PracticeMoveCard from './PracticeMoveCard';
import PracticeShadowboxing from './PracticeShadowboxing';
import PracticePadWork from './PracticePadWork';
import FolderTabs from './shared/FolderTabs';
import ScrollCue from './shared/ScrollCue';
import { warmClips } from './PracticeDrillVideo';
import { GOLD, SOFT, GREEN, GOLD_FILL, label, practiceCSS, moveLabel, LoopVideo, Thumb, Play } from './PracticeParts';
import { loadShadowClips, cachedShadowClips } from './data/shadowboxing';
import { addStartHereLesson, addPracticeSession, addPracticeWeeklyBonus } from './data/userStats';
import { loadProfile, isBeginnerLearner } from './data/userProfile';
import { PRACTICE_DISCIPLINES } from './practiceData';
import {
  movesFor, groupsOf, watchFor, getLearned, isLearned, learnMove, learnMoves, nextMove, progressFor, drillFor, groupDrill, isStanceMove,
} from './data/practiceMoves';
import { buildRound, mmss, planSeconds, tierFor } from './data/practiceRound';
import { drillSources } from './data/drillClips';
import { claimWeeklyBonus, notePracticed } from './data/practiceInvite';
import { recordKind } from './data/lastKind';
import { isOwnerPreview } from './data/concepts';

// Practice Mode: the Ladder. A discipline's MOVES in the order they are
// learned (data/practiceMoves.js), as an accordion (owner's concept
// "Practice B", 2026-12-01): the CONTINUE · UP NEXT row on top (the next move
// not yet learned, with DRILL IT and CUES), then one heading per group with
// its "n of m". One group is open at a time: the one holding UP NEXT, until
// the athlete opens another. An open group lists its moves (a row opens the
// move card: watch it, drill it, and it is LEARNED) and, while it is not
// finished, its TEST OUT (the whole group in one drill). A long group scrolls
// inside itself, with the shared MORE / UP pills. Nothing is ever locked.

// PAD WORK (PracticePadWork.jsx: the pad holder game with touch and camera rounds) is held for everyone while this
// is false: only the owner preview sees its entry, until the camera has been tested on real phones.
export const PAD_WORK = false;
// The Practice order the owner chose (docs/pad-work/PRACTICE-ORDER.md): Learn, Drill, Shadowbox, Pad Work, Combo Coach.
// Its hand-offs (the drill's SHADOWBOX, Shadowbox's PAD WORK, Pad Work's COMBO COACH) show only where PAD WORK shows.
// Where PAD WORK shows, the screen is laid out as two binder tabs under the discipline tabs (owner, 2026-12-21):
// PRACTICE (the Ladder) | PAD WORK (the Pad Work page at its menu, the same discipline tabs on top). Everyone else
// keeps the LEARN | SHADOWBOX switch. On ship day PAD_WORK = true is the one change that gives everyone the tabs.

// The Combo Coach timer (the coach calls a combination and the athlete throws it) is ON HOLD inside the tabbed
// Practice Mode (owner, 2026-12-21: "having a camera is more beneficial than just shouting out the technique"). While
// false, the tabbed layout has no way into Combo Coach: not the header's COMBO COACH (SHADOWBOX takes its place), not
// the drill end's, Shadowbox's DRILL A COMBO or Pad Work's result card. The code is kept; Combo Coach itself (Fight
// Mode's FIGHT ROUNDS) is not touched, and the layout without the tabs keeps every Combo Coach way out.
export const COMBO_TIMER_PRACTICE = false;

const headBtn = {
  height: 40, padding: '0 10px', borderRadius: 9, flexShrink: 0, cursor: 'pointer', background: 'transparent',
  border: '1px solid rgba(143,180,255,.3)', color: '#8FB4FF',
};
// The tabbed layout on a short screen (360x640): the same sizes as the PAD WORK tab's (PracticePadWork's TABS_CSS).
const TABBED_CSS = '@media (max-height: 699px){'
  + '[data-testid="practice-ladder"][data-tabs]{padding-top:4px!important}'
  + '[data-testid="practice-ladder"][data-tabs]>header,[data-testid="practice-ladder"][data-tabs]>header>button{height:38px!important}'
  + '[data-testid="practice-ladder"][data-tabs] [role="tablist"][aria-label="Discipline"]{height:28px!important}'
  + '[data-testid="practice-ladder"][data-tabs] .ftb{height:30px!important;margin-top:-5px!important}}';
const small = { font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', whiteSpace: 'nowrap' };

export default function PracticeMode({ openLesson = false, onBack, onComboCoach }) {
  const profile = loadProfile();
  // A "beginner learner" (new, and here to learn combat) has Combo Coach
  // limited to what they have learned: the Ladder tells them so.
  const beginner = isBeginnerLearner(profile);

  // The discipline shared with the Fight hub and Combat Conditioning. A
  // caller that wants one saves it to the profile first (App's
  // goPracticeLesson).
  const [stored, pickStored] = useDiscipline();
  const discipline = PRACTICE_DISCIPLINES.includes(stored) ? stored : 'Boxing';

  const [learned, setLearned] = useState(() => getLearned());
  const [cardId, setCardId] = useState(null);   // the open move card
  const [drill, setDrill] = useState(null);     // the open drill
  // The group opened by hand: undefined follows UP NEXT, null is all shut.
  const [picked, setPicked] = useState(undefined);
  // The shadowboxing clips (public/static/practice/shadow/index.json): the
  // SHADOWBOX side of the switch, and the watch video of many moves.
  const [shadowClips, setShadowClips] = useState(cachedShadowClips);
  const [shadowOpen, setShadowOpen] = useState(false);
  const [padWork] = useState(() => PAD_WORK || isOwnerPreview());
  // The binder tab: 'practice' (the Ladder) or 'pad' (Pad Work). Only where padWork is true.
  const [tab, setTab] = useState('practice');
  // Combo Coach from here: always without the tabs, and with them only once COMBO_TIMER_PRACTICE is true.
  const combo = !padWork || COMBO_TIMER_PRACTICE;
  const toCombo = combo ? onComboCoach : undefined;
  useEffect(() => {
    let live = true;
    loadShadowClips().then((list) => { if (live) setShadowClips(list); });
    return () => { live = false; };
  }, []);

  const moves = useMemo(() => movesFor(discipline), [discipline]);
  const groups = useMemo(() => groupsOf(moves), [moves]);
  const watches = useMemo(() => new Map(moves.map(m => [m.id, watchFor(m, discipline, shadowClips)])), [moves, discipline, shadowClips]);
  const { done, total } = progressFor(moves, learned);
  const upNext = nextMove(moves, learned);
  const card = cardId ? moves.find(m => m.id === cardId) || null : null;

  // How long a move's drill is, rests included: "1:00" on DRILL IT.
  const clockFor = (move) => mmss(planSeconds(buildRound(drillFor(moves, move, learned)).plan));

  const pickDiscipline = (d) => { pickStored(d); setCardId(null); setPicked(undefined); };
  const listRef = useRef(null);
  const groupRef = useRef(null);
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = 0; }, [discipline]);
  const openGroup = picked === undefined ? (upNext ? upNext.group : null) : picked;
  // A group opens at its top, or at its UP NEXT row when that is further down.
  useEffect(() => {
    const box = groupRef.current;
    if (!box) return;
    const next = box.querySelector('[data-state="next"]');
    box.scrollTop = next ? Math.max(0, next.offsetTop - 4) : 0;
  }, [discipline, openGroup]);

  // Home's Start Here, the Practice invite and the weekly reminder open
  // Practice straight onto the next move's card.
  const opened = useRef(false);
  useEffect(() => {
    if (!openLesson || opened.current) return;
    opened.current = true;
    if (upNext) setCardId(upNext.id);
  }, [openLesson, upNext]);

  // The strike clips of the drill most likely to come next are fetched ahead,
  // so its first call already has its picture.
  const ahead = card || upNext;
  useEffect(() => {
    if (!ahead) return;
    const input = drillFor(moves, ahead, learned);
    const round = buildRound(input);
    warmClips(drillSources(round.groups.flatMap(g => g.calls), { discipline, focus: input.focus, callMs: round.callMs }));
  }, [ahead, moves, learned, discipline]);

  // DRILL IT: the drill opens with round 1 running. The tap wakes the sound.
  // A drill is a Practice session for the Fight hub's top card (data/lastKind).
  const startDrill = (move) => {
    const ready = primeDrill(profile);
    recordKind('fight', 'prac');
    setCardId(null);
    setDrill({ key: Date.now(), ready, move, input: drillFor(moves, move, getLearned()), points: isStanceMove(move) ? move.steps : move.cues });
  };
  // TEST OUT: one drill of a whole group's calls.
  const startGroup = (group) => {
    const ready = primeDrill(profile);
    recordKind('fight', 'prac');
    const input = groupDrill(moves, group, getLearned());
    setDrill({ key: Date.now(), ready, move: null, input, points: input.moves.map(m => m.cues[0]).filter(Boolean) });
  };

  // The drill ran to the bell: the move (or the whole group) is learned.
  // Answers with what the done view shows.
  const finishDrill = useCallback(({ xp, rounds }) => {
    if (!drill) return null;
    const { input, move } = drill;
    addPracticeSession(input.focus.name, rounds, rounds, xp);
    notePracticed();
    const out = move ? learnMove(move, discipline) : learnMoves(input.moves, discipline);
    const fresh = move ? out.fresh : out.fresh.length > 0;
    // A move learned for the first time is a lesson done: its own XP, and the
    // weekly reminder's bonus when one is waiting.
    let earned = xp, bonus = 0;
    if (fresh) {
      earned += addStartHereLesson(input.focus.name);
      bonus = claimWeeklyBonus();
      if (bonus) addPracticeWeeklyBonus(bonus);
    }
    const after = getLearned();
    setLearned(after);
    const last = move || input.moves[input.moves.length - 1];
    return {
      fresh, xp: earned, bonus, told: beginner && out.gained.length > 0,
      ...progressFor(moves, after), next: nextMove(moves, after, last.id),
    };
  }, [drill, discipline, moves, beginner]);

  const sectionTabs = (
    <FolderTabs label="Practice section" guide="pm-section" tone="blue" active={tab} onPick={setTab} style={{ height: 34 }} items={[
      { id: 'practice', label: 'PRACTICE', testid: 'practice-entry' }, { id: 'pad', label: 'PAD WORK', testid: 'pad-work-entry' },
    ]}/>
  );

  // PAD WORK: the page opens at its menu. Its BACK TO PRACTICE is the PRACTICE tab; the back arrow leaves Practice Mode.
  if (padWork && tab === 'pad') {
    return (
      <PracticePadWork
        discipline={discipline} tier={tierFor(done)} onBack={() => setTab('practice')} onLeave={onBack} onDiscipline={pickDiscipline}
        onComboCoach={toCombo ? () => toCombo(discipline) : undefined} title="PRACTICE MODE" tabs={sectionTabs}
      />
    );
  }

  if (shadowOpen && shadowClips.length) {
    return (
      <PracticeShadowboxing
        clips={shadowClips} discipline={discipline} onBack={() => setShadowOpen(false)} onComboCoach={toCombo}
        onDiscipline={pickDiscipline}
        onPadWork={padWork ? () => { setShadowOpen(false); setTab('pad'); } : undefined}
      />
    );
  }

  const openNextCard = (move) => {
    const i = moves.findIndex(m => m.id === move.id);
    const n = nextMove(moves, learned, move.id);
    setCardId((n && n.id !== move.id ? n : moves[(i + 1) % moves.length]).id);
  };

  return (
    <PhoneFrame useBrandBg>
      <FightBackdrop/>
      <style dangerouslySetInnerHTML={{ __html: practiceCSS }}/>

      {padWork && <style>{TABBED_CSS}</style>}
      <div data-testid="practice-ladder" data-tabs={padWork ? 'true' : undefined} style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', gap: 10,
        height: '100dvh', boxSizing: 'border-box', padding: '10px 16px 0',
        // Clears the tab bar and the BETA chip that floats just above it.
        paddingBottom: 'calc(max(108px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))', color: '#fff', fontFamily: 'Barlow, system-ui, sans-serif',
      }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 8, height: 48, flexShrink: 0 }}>
          <button type="button" className="pm-txt" aria-label="Back to Fight Mode" onClick={onBack} style={{
            width: 40, height: 44, marginLeft: -10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'none', border: 'none', color: '#fff', cursor: 'pointer',
          }}><ChevronLeft size={22}/></button>
          <div style={{ flexGrow: 1, minWidth: 0, font: "700 clamp(15px, 4.8vw, 20px) 'Chakra Petch',sans-serif", letterSpacing: '0.06em', lineHeight: 1, whiteSpace: 'nowrap' }}>PRACTICE MODE</div>
          {combo ? (
            <button type="button" className="pm-hit pm-txt" data-testid="pm-combo-coach" data-guide="pm-combo" onClick={() => onComboCoach?.(discipline)} style={{ ...headBtn, ...small, letterSpacing: '0.12em' }}>COMBO COACH ›</button>
          ) : shadowClips.length > 0 && (
            <button type="button" className="pm-hit pm-txt" data-testid="shadow-entry" onClick={() => setShadowOpen(true)} style={{ ...headBtn, ...small, letterSpacing: '0.12em' }}>SHADOWBOX ›</button>
          )}
        </header>

        {/* With the binder tabs, the top of the screen is laid out as on the PAD WORK tab (30 px discipline tabs under
            the header), so nothing moves when the athlete switches between PRACTICE and PAD WORK. */}
        <DisciplineTabs value={discipline} onChange={pickDiscipline} style={padWork ? { height: 30, marginTop: -10 } : undefined}/>

        {padWork ? sectionTabs : shadowClips.length > 0 && (
          <div role="group" aria-label="Practice section" style={{ display: 'flex', flexShrink: 0, padding: 3, gap: 3, borderRadius: 10, background: '#0B0F22', border: '1px solid rgba(143,180,255,.18)' }}>
            <button type="button" aria-pressed="true" style={{
              flex: 1, height: 34, borderRadius: 7, border: 0, cursor: 'default', background: GOLD_FILL, color: '#1A1204',
              font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.14em',
            }}>LEARN</button>
            <button type="button" className="pm-txt" aria-pressed="false" data-testid="shadow-entry" onClick={() => setShadowOpen(true)} style={{
              flex: 1, height: 34, borderRadius: 7, border: 0, cursor: 'pointer', background: 'transparent', color: '#8E98BC',
              font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.14em',
            }}>SHADOWBOX</button>
          </div>
        )}

        {/* The ladder fits the screen: the open group gives way first and
            scrolls inside. Only when the headings alone do not fit (a small
            phone, a discipline with many groups) does the ladder scroll, in
            its own box. Both carry the shared ▾ MORE / ▴ UP pills (owner,
            2026-12-01: an arrow wherever a page scrolls). */}
        <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div ref={listRef} className="pm-scroll" data-testid="pm-scroll" style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 4 }}>
          <div data-testid="pm-progress" style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
            <span style={{ ...label, color: '#fff' }}>{done} OF {total} LEARNED</span>
            <div role="progressbar" aria-label="Moves learned" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,.1)', overflow: 'hidden' }}>
              <div style={{ width: `${total ? (done / total) * 100 : 0}%`, height: '100%', borderRadius: 3, background: GOLD, transition: 'width .3s ease' }}/>
            </div>
            {beginner && upNext && <span data-testid="pm-rule" style={{ fontSize: 12, color: SOFT, lineHeight: 1.3 }}>Drill a strike once and Combo Coach starts calling it.</span>}
          </div>

          {upNext ? (
            <div data-testid="pm-upnext" data-guide="pm-upnext" data-move={upNext.id} style={{ flexShrink: 0, borderRadius: 12, background: '#0B0F22', border: `1px solid ${GOLD}`, display: 'flex', alignItems: 'center', gap: 8, padding: 7 }}>
              {/* The picture opens the move card, as CUES does: a looping
                  video when the move has one, else the GUIDE tile. */}
              <button type="button" className="pm-hit" aria-label={`Open ${upNext.name}`} onClick={() => setCardId(upNext.id)} style={{
                flexShrink: 0, padding: 0, border: '1px solid transparent', borderRadius: 7, background: 'none', cursor: 'pointer', display: 'flex', overflow: 'hidden',
              }}>
                {watches.get(upNext.id)
                  ? <LoopVideo bare watch={watches.get(upNext.id)} title={upNext.name} active={!card && !drill} style={{ width: 58, height: 44, aspectRatio: 'auto', borderRadius: 6 }}/>
                  : <Thumb watch={null}/>}
              </button>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flexGrow: 1 }}>
                <span style={{ ...label, fontSize: 9, letterSpacing: '0.12em', color: GOLD, lineHeight: 1.2 }}>CONTINUE · <span style={{ whiteSpace: 'nowrap' }}>UP NEXT</span></span>
                <span style={{ font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.03em', lineHeight: 1.12, overflowWrap: 'anywhere' }}>{moveLabel(upNext).toUpperCase()}</span>
              </div>
              <button type="button" className="pm-gold" data-testid="pm-drill" onClick={() => startDrill(upNext)} style={{
                flexShrink: 0, height: 44, padding: '0 10px', border: 0, cursor: 'pointer', color: '#1A1204', background: GOLD_FILL,
                clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)',
                font: "700 12px 'Chakra Petch',sans-serif", letterSpacing: '0.08em', whiteSpace: 'nowrap',
              }}>DRILL IT · {clockFor(upNext)}</button>
              <button type="button" className="pm-hit pm-txt" data-testid="pm-cues" onClick={() => setCardId(upNext.id)} style={{
                width: 52, height: 44, flexShrink: 0, borderRadius: 9, background: 'transparent', cursor: 'pointer', padding: 0,
                border: '1px solid rgba(143,180,255,.3)', color: '#8FB4FF', font: "700 11px 'Chakra Petch',sans-serif", letterSpacing: '0.1em',
              }}>CUES</button>
            </div>
          ) : (
            <div data-testid="pm-all-learned" data-guide="pm-upnext" style={{ flexShrink: 0, borderRadius: 12, padding: '12px', background: '#0B0F22', border: `1px solid ${GREEN}`, display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'center' }}>
              <span style={{ font: "700 17px 'Chakra Petch',sans-serif", letterSpacing: '0.1em', color: GREEN }}>ALL {total} LEARNED</span>
              <button type="button" className="pm-gold" onClick={() => (combo ? onComboCoach?.(discipline) : setTab('pad'))} style={{
                height: 46, border: 0, cursor: 'pointer', color: '#1A1204', background: GOLD_FILL,
                clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)',
                font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.14em',
              }}>{combo ? 'TAKE IT TO COMBO COACH' : 'TAKE IT TO PAD WORK'}</button>
            </div>
          )}

          {groups.map(({ group, moves: list }, gi) => {
            const n = list.filter(m => isLearned(learned, m)).length;
            const all = n === list.length;
            const open = group === openGroup;
            const rowsId = `pm-rows-${group.replace(/\W+/g, '-').toLowerCase()}`;
            return (
              <section key={group} aria-label={group} data-testid="pm-group" data-guide={gi === 0 ? 'pm-group' : undefined} data-group={group} data-folded={open ? 'false' : 'true'} style={{
                display: 'flex', flexDirection: 'column', borderRadius: 12, background: '#0B0F22', overflow: 'hidden',
                border: `1px solid ${open ? 'rgba(143,180,255,.38)' : all ? 'rgba(74,222,128,.3)' : 'rgba(61,123,255,.22)'}`,
                // The open group gives way when the screen is short (its rows
                // scroll inside), but keeps room for about two rows.
                ...(open ? { flex: '0 1 auto', minHeight: Math.min(160, 52 + list.length * 52) } : { flexShrink: 0 }),
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, paddingRight: open && !all ? 6 : 0 }}>
                  <button type="button" className="pm-txt" data-testid="pm-group-fold" aria-expanded={open} aria-controls={open ? rowsId : undefined}
                    onClick={() => setPicked(open ? null : group)} style={{
                      flex: 1, minWidth: 0, height: 44, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', border: 0, background: 'none', color: '#fff', textAlign: 'left', cursor: 'pointer',
                    }}>
                    <span style={{ ...label, color: open ? '#fff' : SOFT, fontSize: 11, flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{group}</span>
                    <span style={{ ...small, color: all ? GREEN : SOFT }}>{n} of {list.length}{all ? ' ✓' : ''}</span>
                    <span aria-hidden="true" style={{ color: '#A78BFA', fontSize: 13, width: 10, textAlign: 'center', display: 'inline-block', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .18s ease' }}>›</span>
                  </button>
                  {open && !all && (
                    <button type="button" className="pm-hit pm-txt" data-testid="pm-test-out" aria-label={`Test out ${group}`} onClick={() => startGroup(group)} style={{
                      height: 44, padding: '0 10px', borderRadius: 8, flexShrink: 0, cursor: 'pointer', background: 'transparent',
                      border: '1px solid rgba(143,180,255,.3)', color: '#8FB4FF', ...small,
                    }}>TEST OUT</button>
                  )}
                </div>
                {open && (
                  <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                    <div ref={groupRef} id={rowsId} className="pm-scroll" data-testid="pm-group-rows" style={{
                      position: 'relative', flex: '1 1 auto', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', gap: 4, padding: '0 6px 6px',
                    }}>
                      {list.map((m) => {
                        const watch = watches.get(m.id);
                        const isDone = isLearned(learned, m);
                        const isNext = !!upNext && upNext.id === m.id;
                        return (
                          <button key={m.id} type="button" className="pm-row" data-cue-item="" data-testid="pm-move" data-move={m.id} data-state={isDone ? 'learned' : isNext ? 'next' : watch ? 'video' : 'guide'} onClick={() => setCardId(m.id)} style={{
                            minHeight: 50, display: 'flex', alignItems: 'center', gap: 10, padding: '2px 8px 2px 2px', borderRadius: 9, boxSizing: 'border-box', flexShrink: 0,
                            background: 'rgba(255,255,255,.025)', border: `1px solid ${isNext ? GOLD : 'rgba(61,123,255,.16)'}`, color: '#fff', textAlign: 'left', cursor: 'pointer',
                          }}>
                            <Thumb watch={watch}/>
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flexGrow: 1 }}>
                              <span style={{ font: "700 14px 'Chakra Petch',sans-serif", lineHeight: 1.15, overflowWrap: 'anywhere' }}>{moveLabel(m)}</span>
                              <span style={{ font: "700 9px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: SOFT }}>{m.kind}</span>
                            </span>
                            {isDone ? <span style={{ ...small, color: GREEN }}>✓ LEARNED</span>
                              : isNext ? <span style={{ ...small, color: GOLD }}>UP NEXT</span>
                                : watch ? <span role="img" aria-label="has a video" style={{ color: '#C4A8FF', display: 'flex', flexShrink: 0, padding: '0 4px' }}><Play size={12}/></span>
                                  : <span style={{ ...small, color: '#7E88AC' }}>GUIDE</span>}
                          </button>
                        );
                      })}
                    </div>
                    <ScrollCue scrollRef={groupRef} watch={`${discipline}:${group}:${done}`}/>
                  </div>
                )}
              </section>
            );
          })}
        </div>
        <ScrollCue scrollRef={listRef} watch={`${discipline}:${done}:${openGroup}`} itemSelector={null}/>
        </div>
      </div>

      {card && !drill && (
        <PracticeMoveCard
          key={card.id} move={card} watch={watches.get(card.id)} learned={isLearned(learned, card)} drillClock={clockFor(card)} profile={profile}
          onClose={() => setCardId(null)}
          onDrill={() => startDrill(card)}
          onNext={() => openNextCard(card)}
        />
      )}

      {drill && (
        <PracticeRound
          key={drill.key} discipline={discipline} drill={drill.input} move={drill.move} watch={drill.move ? watches.get(drill.move.id) : null}
          points={drill.points} ready={drill.ready} profile={profile}
          onClose={() => setDrill(null)}
          onFinish={finishDrill}
          onNext={(m) => { setDrill(null); setCardId(m.id); }}
          onComboCoach={combo ? () => { setDrill(null); onComboCoach?.(discipline); } : undefined}
          onShadowbox={padWork && shadowClips.length > 0 ? () => { setDrill(null); setShadowOpen(true); } : undefined}
        />
      )}
    </PhoneFrame>
  );
}
