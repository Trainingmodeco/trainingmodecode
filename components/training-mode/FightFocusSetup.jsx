import { useEffect, useState } from 'react';
import VoiceStateChip from './shared/VoiceStateChip';
import { getEffectiveArsenal } from './data/arsenal';
import PhoneFrame from './PhoneFrame';
import ScreenGuide from './shared/ScreenGuide';
import CodeEntryModal from './shared/CodeEntryModal';
import { SCREEN_GUIDES } from './shared/screenGuides';
import { getMyBestGhost, importGhostCode } from './data/ghostBattles';
import { GhostBattleRow, GhostChallengeRow } from './shared/GhostBattleRow';
import { canRunRounds, GATES } from './data/entitlements';
import ProGateOverlay from './shared/ProGateOverlay';
import { primeSpeech, setVoiceGender, warmCoachLines } from './voiceCoach';
import TrainingCTA from './shared/TrainingCTA';
import { StepperRow, TotalRow } from './shared/Stepper';
import RushModeRow from './shared/RushMode';
import WarmupRow, { loadWarmup } from './shared/WarmupRow';
import { FightBackdrop, FightHeader, FightDifficulty, fightTimerCSS } from './shared/FightTimerKit';

// Fight Focus setup — the Simplify revamp reskin (royal blue + gold, no
// banner, one screen). The session it starts is unchanged: same config, same
// FightFocusTimer.

const DIFFICULTIES = ['Easy', 'Normal', 'Hard'];
// Kept from before rather than the mock's copy: the mock's Hard line promises
// "less recovery", but rest is whatever ROUND REST is set to.
const DIFF_DESC = {
  Easy: 'Fundamental focuses — clean technique, one cue at a time.',
  Normal: 'Balanced focuses & combinations across your discipline.',
  Hard: 'Tougher focuses, faster combinations — sharper pace.',
};

const fmtMin = (v) => `${Math.floor(v)}:${String(Math.round((v - Math.floor(v)) * 60)).padStart(2, '0')}`;
const toInt = (s) => parseInt(s, 10);

// A ghost challenge (data/ghostChallenges) opens this screen with the ghost
// already chosen: its rounds and level preset, and surprise rushes locked on
// in place of the Rush Mode row, per the design.
const levelOf = (d) => {
  const v = String(d || '').charAt(0).toUpperCase() + String(d || '').slice(1).toLowerCase();
  return DIFFICULTIES.includes(v) ? v : 'Normal';
};
const SURPRISE_RUSH = { on: true, pattern: 'random', mix: 'explosive' };

export default function FightFocusSetup({ discipline, onBack, onStart, onPaywall, profile, challenge = null }) {
  const [helpOpen, setHelpOpen] = useState(false);
  // Ghost Battles — the chosen opponent (null = plain session).
  const [ghost, setGhost] = useState(() => challenge?.ghost || null);
  const [ghostCodeOpen, setGhostCodeOpen] = useState(false); // in-app code entry (RN Web has no prompt)
  const myBest = getMyBestGhost('fight_focus', discipline);
  // Decode the strike names now so the first focus call of round 1 does not wait (warmCoachLines).
  useEffect(() => { warmCoachLines(getEffectiveArsenal(discipline)); }, [discipline]);
  const [proGateOpen, setProGateOpen] = useState(false);
  const [cfg, setCfg] = useState(() => {
    const rc = challenge?.ghost?.source?.roundsConfig;
    return {
      difficulty: challenge ? levelOf(challenge.ghost.source?.difficulty) : 'Normal', mode: 'Technical',
      rounds: rc?.rounds || 3,
      roundMin: rc?.roundSec ? rc.roundSec / 60 : 3,
      restSec: rc?.restSec ?? 60, voiceOn: true,
      rush: challenge ? SURPRISE_RUSH : { on: false, pattern: 'endRound' },
      encouragement: profile?.encouragement || 'normal',
      warmupMin: loadWarmup('fightFocus'),
    };
  });
  const set = (k, v) => setCfg(c => ({ ...c, [k]: v }));

  const totalEst = Math.round((cfg.rounds * (cfg.roundMin * 60 + cfg.restSec)) / 60);

  return (
    <PhoneFrame useBrandBg>
      <FightBackdrop/>
      <style dangerouslySetInnerHTML={{ __html: fightTimerCSS }}/>

      <div className="ftk-col" style={{
        position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', gap: 12,
        padding: '10px 16px 0', '--ftk-gap-short': '7px',
        paddingBottom: 'calc(max(96px, var(--tm-resume-top, 0px)) + env(safe-area-inset-bottom, 0px))',
      }}>
        <FightHeader title="FIGHT FOCUS" sub={`${discipline} · round timer with focus calls`} onBack={onBack} onHelp={() => setHelpOpen(true)}/>

        <FightDifficulty levels={DIFFICULTIES} value={cfg.difficulty} onChange={v => set('difficulty', v)} desc={DIFF_DESC[cfg.difficulty]} guide="ff-difficulty"/>

        {/* Stacked steppers — WARM-UP first, since it's the first thing that
            happens in the session. */}
        <div data-guide="ff-steppers" className="ftk-stack" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <WarmupRow feature="fightFocus" value={cfg.warmupMin} onChange={v => set('warmupMin', v)}/>
          <StepperRow label="ROUNDS" value={cfg.rounds} min={1} max={12} step={1} parse={toInt} onChange={v => set('rounds', v)}/>
          <StepperRow label="ROUND LENGTH" value={cfg.roundMin} min={0.5} max={8} step={0.5} display={fmtMin} editDisplay={v => String(v)} parse={parseFloat} onChange={v => set('roundMin', v)}/>
          <StepperRow label="ROUND REST" value={cfg.restSec} unit="S" min={0} max={120} step={5} parse={toInt} onChange={v => set('restSec', v)}/>
          <TotalRow label="TOTAL" value={`${totalEst} MIN`}/>
        </div>

        {/* Rush mode (opens the flame popup) — unchanged, per the design.
            A ghost challenge takes its place: surprise rushes, locked on. */}
        {challenge ? (
          <GhostChallengeRow challenge={challenge} guide="ff-rush"/>
        ) : (
          <div data-guide="ff-rush">
            <RushModeRow rush={cfg.rush} onChange={r => set('rush', r)} discipline={discipline}/>
          </div>
        )}

        {/* Ghost Battles (specs 18/24) — race the replay of a verified past
            session. MY BEST is always available once one exists; a friend's
            challenge code pastes in. The battle inherits this session's format. */}
        {!challenge && <GhostBattleRow ghost={ghost} myBest={myBest} onPick={setGhost} onCode={() => setGhostCodeOpen(true)}/>}

        <VoiceStateChip/>
        {/* Start — inline, right under Rush Mode so it's never hidden */}
        <div data-guide="ff-start">
        <TrainingCTA
          variant="gold" label="START SESSION" icon="🎯" height={50}
          style={{ width: '100%', fontSize: 13, letterSpacing: '0.1em' }}
          onClick={async () => {
            if (!canRunRounds(cfg.rounds)) { setProGateOpen(true); return; }
            setVoiceGender(profile?.voiceCoach || 'FEMALE');
            await primeSpeech();
            onStart({
              difficulty: cfg.difficulty, mode: cfg.mode, rounds: cfg.rounds,
              roundMin: cfg.roundMin, restSec: cfg.restSec, voiceOn: true,
              rushMode: cfg.rush.on, rushPattern: cfg.rush.pattern, rushMix: cfg.rush.mix || 'explosive', rushBeat: !!cfg.rush.beat,
              encouragement: cfg.encouragement,
              warmupMin: cfg.warmupMin,
              ghost,
              ghostChallengeId: challenge?.id || null,
            });
          }}
        />
        </div>

      </div>
      {helpOpen && <ScreenGuide steps={SCREEN_GUIDES.fight_focus_setup} onClose={() => setHelpOpen(false)}/>}
      {ghostCodeOpen && (
        <CodeEntryModal
          title="👻 PASTE A GHOST CODE"
          label="Paste a friend's ghost challenge code to race their run."
          submitLabel="LOAD GHOST"
          onSubmit={(code) => { const g = importGhostCode(code); if (!g) return false; setGhost(g); return true; }}
          onClose={() => setGhostCodeOpen(false)}
        />
      )}

      <ProGateOverlay
        open={proGateOpen}
        title={`${cfg.rounds}-round session is Pro.`}
        body={`Free members train up to ${GATES.freeRoundsPerSession} rounds of Fight Focus. Pro removes the cap so a full 12-round card runs end to end.`}
        freeLine={`Up to ${GATES.freeRoundsPerSession} rounds per session.`}
        proLine={`Any round count. Any format.`}
        onGoPro={() => { setProGateOpen(false); onPaywall?.(); }}
        onClose={() => setProGateOpen(false)}
      />
    </PhoneFrame>
  );
}
