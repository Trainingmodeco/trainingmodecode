import { useState } from 'react';
import { exportGhostCode } from '../data/ghostBattles';

// Ghost Battles (specs 18/24) — race the replay of a verified past session.
// MY BEST is always available once one exists; a friend's challenge code pastes
// in (onCode opens the code entry). The battle inherits the session's format.
// Shared by Fight Focus and Fight Rounds (simplify.fightRounds).
export function GhostBattleRow({ ghost, myBest, onPick, onCode }) {
  const [toast, setToast] = useState('');
  return (
    <div data-tour="ghost-battle" data-guide="ff-ghost" style={{ borderRadius: 12, border: `1px solid ${ghost ? 'rgba(176,106,255,0.65)' : 'rgba(168,85,247,0.28)'}`, background: ghost ? 'linear-gradient(90deg,rgba(88,28,135,0.35),rgba(16,4,30,0.85))' : 'rgba(16,4,30,0.8)', padding: '10px 13px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <span style={{ fontSize: 15 }}>👻</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ font: "800 10px 'Orbitron',sans-serif", color: '#c9a6ff', letterSpacing: '0.06em' }}>
            {ghost ? `VS ${ghost.ownerName} · ${ghost.totalStrikes} STRIKES` : 'GHOST BATTLE'}
          </div>
          <div style={{ font: "600 8.5px 'Rajdhani',sans-serif", color: '#9a90b8', marginTop: 1 }}>
            {ghost ? 'Race is on — most verified strikes wins.' : myBest ? 'Race your best verified run — or paste a friend’s code.' : 'Finish a session to create your first ghost, then race it.'}
          </div>
        </div>
        {ghost ? (
          <button onClick={() => onPick(null)} style={{ background: 'none', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 7, color: '#9a90b8', cursor: 'pointer', font: "800 8px 'Orbitron',sans-serif", padding: '5px 8px' }}>CLEAR</button>
        ) : (
          <>
            {myBest && <button onClick={() => onPick(myBest)} style={{ background: 'rgba(176,106,255,0.16)', border: '1px solid rgba(176,106,255,0.5)', borderRadius: 7, color: '#c9a6ff', cursor: 'pointer', font: "800 8px 'Orbitron',sans-serif", padding: '5px 8px' }}>MY BEST</button>}
            <button onClick={onCode} style={{ background: 'none', border: '1px solid rgba(168,85,247,0.4)', borderRadius: 7, color: '#9a90b8', cursor: 'pointer', font: "800 8px 'Orbitron',sans-serif", padding: '5px 8px' }}>CODE</button>
          </>
        )}
      </div>
      {myBest && !ghost && (
        <button onClick={() => {
          const code = exportGhostCode(myBest);
          if (code && typeof navigator !== 'undefined' && navigator.clipboard) { navigator.clipboard.writeText(code).catch(() => {}); }
          setToast(code ? 'Challenge code copied — send it to a friend so they can race YOUR ghost.' : 'Couldn’t copy the code.');
          setTimeout(() => setToast(''), 3200);
        }} style={{ marginTop: 7, width: '100%', background: 'none', border: '1px dashed rgba(176,106,255,0.35)', borderRadius: 8, color: '#8b83a8', cursor: 'pointer', font: "700 8px 'Orbitron',sans-serif", letterSpacing: '0.06em', padding: '6px 0' }}>⚔️ SET MY BEST AS A CHALLENGE (COPY CODE)</button>
      )}
      {toast && <div style={{ marginTop: 7, font: "600 9px 'Rajdhani',sans-serif", color: '#c9a6ff', textAlign: 'center' }}>{toast}</div>}
    </div>
  );
}

// A friend's ghost challenge (data/ghostChallenges): its rounds and level are
// preset and surprise rushes are locked on.
export function GhostChallengeRow({ challenge, guide }) {
  return (
    <div data-guide={guide} style={{
      display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, padding: '8px 12px', borderRadius: 12, boxSizing: 'border-box',
      background: 'linear-gradient(90deg, rgba(36,88,224,.28), rgba(11,15,34,.92))', border: '1px solid rgba(110,155,255,.6)',
      boxShadow: '0 0 16px rgba(61,123,255,.25)',
    }}>
      <span style={{ fontSize: 22 }}>👻</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ font: "700 13px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#fff' }}>GHOST CHALLENGE</div>
        <div style={{ fontSize: 12, color: '#A9B4D6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          VS {challenge.ghost.ownerName} · {challenge.ghost.totalStrikes} strikes · surprise rushes locked on
        </div>
      </div>
      <span style={{ font: "700 10px 'Chakra Petch',sans-serif", letterSpacing: '0.12em', color: '#F2BE45', border: '1px solid rgba(242,190,69,.55)', borderRadius: 6, padding: '4px 7px', flexShrink: 0 }}>⚡ ON</span>
    </div>
  );
}
