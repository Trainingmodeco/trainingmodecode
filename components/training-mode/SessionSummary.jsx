import { useState } from 'react';
import MissionComplete from './shared/MissionComplete';
import RecapAllModal from './shared/RecapAllModal';
import { C } from './Styles';
import { settleFightXp, fightSummaryCopy } from './data/fightSessionXp';
import { retentionOn } from './data/retentionFlags';
import { conceptSessionStars } from './data/pathNextUp';
import { playStarTone } from './data/audioEngine';
import StageStarsCard from './retention/ui/StageStarsCard';
import { timerRetryKey } from './data/retrySafety';
import { conceptStageBoss } from './data/nearMissStore';
import ScoreBoardSlot from './retention/ui/ScoreBoardSlot';

// Fight Focus / Combo Coach session complete — rendered by the shared
// design-24f screen, with a round-by-round recap as the extra card.
const GOLD = '#fde047';

// retry (retention feature 3): { token, onRetry, onLeave } — the same session
// again and the way home, for the near-miss panel (MissionComplete).
// board (the world score board, switch `scores`): App's finish for this
// session ({ board, value, level, handle } or { reason }), or none.
export default function SessionSummary({ discipline, rounds, cfg, completedRounds, integrityResult, fightStats, onAgain, onBack, onHome, extraActions = [], retry = null, board = null, challenge = null }) {
  const [shortPhone] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(max-height: 660px)').matches);
  const completed = typeof completedRounds === 'number' ? completedRounds : rounds.length;
  const totalPlanned = cfg.rounds || rounds.length;
  // Item 9 — the engine decides how this ended, not a round count. A session
  // can now come back fail or validation_failed, not just success/partial.
  // Settled by the same helper App.jsx banks with, so the number shown is the
  // number saved.
  const isCombo = cfg.mode === 'Combo Coach';
  const rush = fightStats?.rush || null;
  const cleanRounds = fightStats?.cleanRounds || 0;
  const cleanXp = fightStats?.cleanRoundXp || 0;
  const strong = fightStats?.strongFinish || null;
  const roundSecForRate = Math.max(1, (cfg.roundMin || 3) * 60);
  const perMin = (rate) => Math.round((rate || 0) * 60);
  const { verdict, xp, bonusXp, refused } = settleFightXp({
    completed, total: totalPlanned, difficulty: cfg.difficulty, integrityResult,
    mode: isCombo ? 'combo' : cfg.mode === 'Just Train' ? 'justTrain' : 'fight',
    bonusXp: (rush?.xp || 0) + cleanXp + (strong?.xp || 0),
  });
  const stoppedEarly = verdict.outcome !== 'pass';
  const copy = fightSummaryCopy({ verdict, xp });
  // Retention feature 2 (switch `path`): a concept saga stage run to the end
  // and passed (valid, paid XP) gets a small stars row, the stage's stars as
  // stored after this session.
  const [conceptStars] = useState(() => (retentionOn('path') && cfg.conceptKind === 'arcade'
    ? conceptSessionStars(cfg, { completed, total: totalPlanned, outcome: verdict.outcome, refused, xp })
    : null));
  // Ghost stakes: an END before the final bell against the challenge ghost
  // still pays for fighting it; say so here (no battle screen for a quit).
  const ghostLine = challenge?.stakes && challenge.lost && challenge.xp
    ? <div style={{ font: "800 10px 'Orbitron',sans-serif", color: GOLD, letterSpacing: '0.08em', textAlign: 'center' }}>{`👻 CHALLENGE · +${challenge.xp} XP FOR FIGHTING`}</div>
    : null;
  const copyNote = copy.note ? <div style={{ font: "600 10.5px 'Rajdhani',sans-serif", color: '#c9a6ff', textAlign: 'center' }}>{copy.note}</div> : null;
  const note = ghostLine && copyNote ? <>{ghostLine}<div style={{ marginTop: 6 }}>{copyNote}</div></> : (ghostLine || copyNote);
  const displayRounds = rounds.slice(0, completed);
  const totalMin = Math.round((completed * cfg.roundMin * 60 + Math.max(0, completed - 1) * cfg.restSec) / 60);
  // Just Train runs on the Fight Focus timer but is its own thing to the
  // athlete, so the summary names it as they chose it.
  const modeName = isCombo ? 'Combo Coach' : cfg.mode === 'Just Train' ? 'Just Train' : 'Fight Focus';

  // 1.5 — Combo Coach knows how many strikes it called and the best streak, so
  // it shows ROUNDS · STRIKES · STREAK. Fight Focus has no combo call-outs, so
  // it keeps ROUNDS · MINUTES.
  // 1.4 — when the accelerometer counted real thrown strikes this session, that
  // motion-verified number is shown (labelled STRIKES ✓); otherwise the called
  // count.
  const motionUsed = !!fightStats?.motionUsed;
  const strikeValue = motionUsed ? (fightStats?.thrown ?? 0) : (fightStats?.strikes ?? 0);
  const strikeLabel = motionUsed ? 'STRIKES ✓' : 'STRIKES';
  const statRow = isCombo
    ? [
        { value: `${completed}/${totalPlanned}`, label: 'ROUNDS', color: GOLD },
        { value: String(strikeValue), label: strikeLabel, color: '#fff' },
        { value: `${fightStats?.peakStreak ?? 0}`, label: 'BEST STREAK', color: '#fff' },
      ]
    : motionUsed
      ? [
          { value: `${completed}/${totalPlanned}`, label: 'ROUNDS', color: GOLD },
          { value: String(fightStats?.thrown ?? 0), label: 'STRIKES ✓', color: '#fff' },
          { value: String(totalMin), label: 'MINUTES', color: '#fff' },
        ]
      : [
          { value: `${completed}/${totalPlanned}`, label: 'ROUNDS', color: GOLD },
          { value: String(totalMin), label: 'MINUTES', color: '#fff' },
        ];

  // LT-5 — one tight line per round, capped, so a 12-round session can't push
  // the outcome screen past a single viewport.
  // A phone under 660px tall (360 x 640) lists two, so the whole screen fits
  // (owner, 2026-12-09); the line under them counts the rest and is a button
  // that opens every round in a card over the screen (RecapAllModal).
  const RECAP_MAX = 3;
  const recapMax = shortPhone ? 2 : RECAP_MAX;
  // Live verdicts — what the rushes and clean rounds did to the number.
  // A refused session pays no bonus, so none of the +XP lines are shown for it.
  const verdictLines = !refused && (bonusXp !== 0 || rush?.attempts > 0 || cleanRounds > 0) ? (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', font: "900 8.5px 'Orbitron',sans-serif", letterSpacing: '0.12em' }}>
      {rush?.attempts > 0 && <span style={{ color: '#ffd27a' }}>⚡ RUSH {rush.passes}/{rush.attempts} · +{rush.xp} XP</span>}
      {rush?.blind > 0 && rush?.attempts === 0 && <span style={{ color: '#9a90b8' }}>⚡ RUSH · PHONE COULD NOT SEE YOU</span>}
      {cleanRounds > 0 && <span style={{ color: '#8fe8ac' }}>✓ CLEAN ROUNDS {cleanRounds}/{completed} · +{cleanXp} XP</span>}
      {strong?.verdict === 'pass' && <span style={{ color: '#ffd27a' }}>🔥 STRONG FINISH · +{strong.xp} XP · {Math.round(strong.baseline / roundSecForRate * 60)}→{Math.round(strong.final / roundSecForRate * 60)}/MIN</span>}
      {strong?.verdict === 'hold' && <span style={{ color: '#9a90b8' }}>FINISH {Math.round(strong.baseline / roundSecForRate * 60)}→{Math.round(strong.final / roundSecForRate * 60)}/MIN</span>}
    </div>
  ) : null;
  // The rush log — how each rush was tracked, so a verdict is never a mystery:
  // the round, the athlete's rate before the call, the rate during it.
  const rushLog = !refused && rush?.results?.length ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 6, font: "600 9px 'Rajdhani',sans-serif", color: '#9a90b8', letterSpacing: '0.04em' }}>
      {rush.results.slice(0, 4).map((r, i) => (
        <div key={i}>
          R{r.round || '?'} · {r.verdict === 'blind' ? 'phone could not see you' : `${perMin(r.baselineRate)} → ${perMin(r.rushRate)} strikes/min · `}
          {r.verdict === 'pass' && <span style={{ color: '#8fe8ac' }}>HELD +{r.xp}</span>}
          {r.verdict === 'fail' && <span>slowed · no loss</span>}
          {r.verdict === 'hold' && <span>held steady</span>}
        </div>
      ))}
      {rush.results.length > 4 && <div>+{rush.results.length - 4} more</div>}
    </div>
  ) : null;
  const recapRow = (r, i) => (
    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flexShrink: 0, width: 18, height: 18, borderRadius: 4, background: 'rgba(10,0,20,0.8)', border: '1px solid rgba(253,224,71,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ font: "900 9px 'Orbitron',sans-serif", color: GOLD }}>{i + 1}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0, font: "700 10.5px 'Orbitron',sans-serif", color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.round_title}</div>
      <span style={{ font: "6px 'Press Start 2P',monospace", color: '#22c55e', letterSpacing: '0.05em', flexShrink: 0 }}>DONE</span>
    </div>
  );
  const recap = displayRounds.length > 0 || verdictLines || rushLog ? (
    <div className="mc-card" style={{ background: 'rgba(8,2,18,0.88)', border: '1px solid rgba(168,85,247,0.25)', borderRadius: 11, padding: '9px 12px' }}>
      {/* ROUND RECAP and the verdicts (clean rounds, rush) share one line, wrapping when long. */}
      <div className="mc-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px 10px', marginBottom: 6 }}>
        <span style={{ font: "700 8px 'Orbitron',sans-serif", color: '#c4a4d8', letterSpacing: '0.16em' }}>ROUND RECAP</span>
        {verdictLines}
      </div>
      {rushLog}
      {/* The rounds the card hides: a SEE ALL button beside the rows shown, not a line under them
          (one screen with every retention switch on, 2026-12-13). */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className="mc-recap-rows" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {displayRounds.slice(0, recapMax).map(recapRow)}
        </div>
        <RecapAllModal items={displayRounds} hidden={displayRounds.length - recapMax} renderRow={recapRow} side/>
      </div>
    </div>
  ) : null;

  return (
    <MissionComplete
      compact
      onBack={onBack}
      variant={copy.variant}
      eyebrow={copy.eyebrow}
      title={copy.title}
      subtitle={cfg.mode === 'Just Train'
        ? `${discipline} · ${modeName}`
        : `${discipline} · ${cfg.difficulty} · ${cfg.archetypeName || modeName}`}
      accent={GOLD}
      xp={xp}
      heroImage="/static/trophies/mission-complete-fight.webp"
      partialBadge="/static/trophies/good-effort.png"
      integrityResult={copy.quiet ? undefined : integrityResult}
      stats={statRow}
      extra={recap}
      summary={conceptStars
        ? <><StageStarsCard stars={conceptStars.stars} max={conceptStars.max} line={conceptStars.line} onLand={playStarTone}/>{note && <div style={{ marginTop: 6 }}>{note}</div>}</>
        : note}
      failReason={verdict.response}
      board={board ? <ScoreBoardSlot finish={board}/> : null}
      shareData={{ mode: modeName, completedCount: completed, totalCount: totalPlanned, difficulty: cfg.difficulty }}
      nearMiss={retry ? {
        key: timerRetryKey(cfg, discipline), token: retry.token,
        unit: 'rounds', done: completed, total: totalPlanned, outcome: verdict.outcome,
        boss: conceptStageBoss(cfg), onRetry: retry.onRetry, onLeave: retry.onLeave,
      } : null}
      actions={[
        { label: stoppedEarly ? 'RETRY' : 'TRAIN AGAIN', onClick: onAgain, kind: 'primary', role: 'retry' },
        ...extraActions,
        { label: 'CHANGE DISCIPLINE', onClick: onBack, kind: 'secondary' },
        { label: 'BACK TO START', onClick: onHome, kind: 'ghost', role: 'home' },
      ]}
    />
  );
}
