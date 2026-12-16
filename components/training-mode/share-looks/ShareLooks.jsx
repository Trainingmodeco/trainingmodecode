import { STYLE } from '../Styles';
import { ARC } from '../retention/ui/tokens';
import StageClearFlow from './StageClearFlow';
import { WorkoutPoster, BoardPoster, FitPoster, POSTER, ART } from './SharePoster';
import { SAMPLES, BOARD_SAMPLE } from './shareSamples';

// SHARE LOOKS: the share card concept (docs/retention/SHARE-CARD-CONCEPT.md), as looks only.
// Sample data; nothing is wired into a session, nothing is shared or sent anywhere, no switch turns
// it on for anyone. A hidden page (/share-looks, noindex, not linked from the app). With ?s=<state>
// it draws ONE state full screen; with no state it lists them. ?raw=1 on a poster state draws the
// poster at its export size (1080 wide) for a full-size photo. scripts/share-looks-preview.mjs
// photographs every state.

const FEATURES = [
  ['jt', 'justTrain', 'Just Train · 30 min boxing', 'Warm-up 5:00, 6 rounds × 3:00, rest 1:00, 1,284 strikes the phone counted, 6th on the BAG 6×3 world board.'],
  ['combo', 'comboCoach', 'Combo Coach', 'Muay Thai, Hard: 5 × 3:00, cadence 3.0 s, 412 strikes called, best streak 18. No board (called strikes do not post).'],
  ['fit', 'fit', 'Fit workout (Workout Builder)', 'Upper body with dumbbells: 8 of 8 exercises, the moves listed by name.'],
  ['qm', 'quickMission', 'Quick Mission', 'FULL BODY WARRIOR at your pace: 5 rounds, 495 reps, 38:12, fastest round 7:02.'],
  ['arcade', 'arcade', 'Arcade stage', 'Stage 4 cleared in 4:52, three stars, a new best, 4th on the stage board.'],
  ['cardio', 'cardio', 'Cardio run', '5 km GPS run: 27:41, 5:32 a km, every km split.'],
];

const posterStates = FEATURES.flatMap(([id, key, title, note]) => Object.keys(POSTER).map((f) => ({
  s: `card-${id}-${f}`, group: `B · The card, one per feature (${POSTER[f].label} ${POSTER[f].sub})`, title: `${title} · ${POSTER[f].label}`, note,
  poster: f, render: () => <WorkoutPoster card={SAMPLES[key]} format={f}/>,
})));

export const STATES = [
  { s: 'flow-1', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: '1 · Banner', note: '0.0 s: STAGE CLEAR slams in, the feature and what was trained under it.', render: () => <StageClearFlow card={SAMPLES.justTrain} frame={1}/> },
  { s: 'flow-2', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: '2 · Stats land', note: '0.6 s: the scoreboard lines land one by one, 0.22 s apart. Every line is a number the session recorded.', render: () => <StageClearFlow card={SAMPLES.justTrain} frame={2}/> },
  { s: 'flow-3', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: '3 · Score drum-roll', note: '2.4 s: the tally lines, then STAGE SCORE rolls up to this session\'s XP and TOTAL XP ticks over.', render: () => <StageClearFlow card={SAMPLES.justTrain} frame={3}/> },
  { s: 'flow-4', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: '4 · The card + SHARE', note: '4.3 s: the card slides up, ready: SHARE, SAVE IMAGE, COPY LINK, ROWS, CONTINUE. A tap at any point jumps here.', render: () => <StageClearFlow card={SAMPLES.justTrain} frame={4}/> },
  { s: 'flow-live', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: 'Play it', note: 'The whole sequence, live (under 5 s; tap to skip; reduced motion shows the card at once).', render: () => <StageClearFlow card={SAMPLES.justTrain} frame="live"/> },
  { s: 'flow-post', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: '4 · POST format chosen', note: 'The same card in 4:5 for a feed post.', render: () => <StageClearFlow card={SAMPLES.justTrain} frame={4} initial={{ format: 'post' }}/> },
  { s: 'flow-rows', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: 'ROWS: what the card shows', note: 'Every line has a switch; the level and the world place too. Here TOTAL TIME is off.', render: () => <StageClearFlow card={SAMPLES.justTrain} frame={4} initial={{ rows: true, hidden: ['time'] }}/> },
  { s: 'flow-fit', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: 'Fit workout, stats', note: 'The same sequence for a Workout Builder session.', render: () => <StageClearFlow card={SAMPLES.fit} frame={3}/> },
  { s: 'flow-cardio', group: 'A · STAGE CLEAR, the sequence (Just Train)', title: 'Cardio run, card', note: 'The card frame for a 5 km run.', render: () => <StageClearFlow card={SAMPLES.cardio} frame={4}/> },
  ...posterStates,
  ...Object.keys(POSTER).map((f) => ({
    s: `board-${f}`, group: 'C · The SCORE BOARD card', title: `High scores · ${POSTER[f].label}`, poster: f,
    note: 'One world board: your place and score, the top three and your neighbours. Others show their opt-in board names; you show as YOU unless you turn your board name on.',
    render: () => <BoardPoster b={BOARD_SAMPLE} format={f}/>,
  })),
];

function Gallery() {
  const groups = [...new Set(STATES.map((x) => x.group))];
  return (
    <div data-shl-state="gallery" style={{ minHeight: '100vh', background: '#080012', color: '#fff' }}>
      <main style={{ maxWidth: 440, margin: '0 auto', padding: '20px 16px 60px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ font: `700 10px ${ARC.head}`, letterSpacing: '0.18em', color: ARC.gold }}>LOOKS ONLY · SAMPLE DATA</span>
          <h1 style={{ margin: 0, font: `900 22px ${ARC.head}`, letterSpacing: '0.06em', lineHeight: 1.15 }}>THE SHARE CARD</h1>
          <p style={{ margin: 0, font: `600 15px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.4 }}>
            STAGE CLEAR after every finished session: the stats land, the score rolls up, and a card with exactly what you did is ready to post. One card per feature, and one for your place on a world board. Nothing here is wired up or sent anywhere.
          </p>
        </header>
        {groups.map((g) => (
          <section key={g} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ font: `700 10px ${ARC.head}`, letterSpacing: '0.14em', color: '#a9a3c4' }}>{g.toUpperCase()}</span>
            {STATES.filter((x) => x.group === g).map((x) => (
              <a key={x.s} href={`?s=${x.s}`} style={{
                display: 'flex', flexDirection: 'column', gap: 3, padding: '10px 12px', borderRadius: 12, textDecoration: 'none',
                background: 'rgba(14,11,24,0.95)', border: '1px solid rgba(176,106,255,0.3)', color: '#fff', minHeight: 44, boxSizing: 'border-box',
              }}>
                <span style={{ font: `800 12px ${ARC.head}`, letterSpacing: '0.08em' }}>{x.title.toUpperCase()} <span style={{ color: '#c9a6ff', fontWeight: 600, whiteSpace: 'nowrap' }}>· {x.s}</span></span>
                <span style={{ font: `600 13px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.35 }}>{x.note}</span>
              </a>
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}

export default function ShareLooks({ s, raw }) {
  const st = STATES.find((x) => x.s === s);
  let body = <Gallery/>;
  if (st && st.poster && raw) {
    // body::before is the desktop frame (Styles RS-01); the export has none.
    body = (
      <div data-shl-state={st.s} data-shl-raw="1" data-art-end={ART[st.poster].artEnd} style={{ width: POSTER[st.poster].w, height: POSTER[st.poster].h }}>
        <style>{'body::before { display: none !important; }'}</style>
        {st.render()}
      </div>
    );
  } else if (st && st.poster) {
    body = (
      <div data-shl-state={st.s} style={{ width: '100%', height: '100dvh', boxSizing: 'border-box', padding: 12, display: 'flex', background: '#030008', overflow: 'hidden' }}>
        <FitPoster format={st.poster}>{st.render()}</FitPoster>
      </div>
    );
  } else if (st) {
    body = <div data-shl-state={st.s} style={{ background: '#030008' }}>{st.render()}</div>;
  }
  return (
    <>
      <style>{STYLE}</style>
      {body}
    </>
  );
}
