import { useEffect, useRef, useState } from 'react';
import HighScoresCard from './HighScoresCard';
import ArcadeBoard from './ArcadeBoard';
import { ARC } from './tokens';
import { finishBoardRun, postAfterJoin, skipAfterAsk, joinBoards, setBoardProfile, reportBoardName, loadBoardState, dayOf, previewView } from '../../data/scoreBoardCloud';
import { startBoxName } from '../../data/boardName';
import { loadProfile } from '../../data/userProfile';

// The world score board on an end screen (switch `scores`; App hands the
// session's `finish` only with the switch on). It never holds the screen up:
// the end screen draws at once and this fills in when the server answers.
// The arcade flow (owner, 2026-12-09; retention/ui/ArcadeBoard):
//
//   - a one-line reason when the session cannot go on a board (a setting off
//     the board, signed out, started offline, NOT NOW before);
//   - the first time: the end screen shows for a moment (GLIDE_AFTER_MS), then
//     the board glides in, parked on the athlete's blinking row with five
//     letter boxes from the profile's name; OK joins and posts this session
//     in one step, NOT NOW goes on (no tickets until Profile's JOIN);
//   - joined: the same glide to the board with the saved name on the row and
//     CHANGE NAME, when the server answers while the athlete is still looking
//     (NEWS_WINDOW_MS from the end screen opening). CONTINUE goes back to the
//     end screen, which keeps the HIGH SCORES card (top 3, your row, VIEW
//     BOARD) for a late answer, a score waiting to go up, and a second look.
const NEWS_WINDOW_MS = 4000;
const GLIDE_AFTER_MS = 1500;

// The two capital letters the phone's language settings carry ("en-US"), or null.
export function phoneCountry() {
  try {
    const tags = [Intl.DateTimeFormat().resolvedOptions().locale, ...(typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [])];
    for (const t of tags) {
      const m = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(String(t || ''));
      if (m) return m[1].toUpperCase();
    }
  } catch { /* no Intl */ }
  return null;
}
// The display name to start from: the profile's name, cut to what the board takes.
export function startName() {
  const n = String(loadProfile()?.name || '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
  return n.length >= 3 ? n : '';
}

// The board for the first ask when the server's copy could not be read: the
// house rows of this board with this session in its place.
const fallbackBoard = (finish) => previewView(finish, null);

export function BoardLine({ line }) {
  return (
    <div data-retention="board-line" style={{
      background: 'rgba(8,2,18,0.85)', border: '1px solid rgba(176,106,255,0.25)', borderRadius: 10, padding: '8px 12px',
      font: `600 12px ${ARC.body}`, color: '#cbc6e0', lineHeight: 1.35, textAlign: 'center', textWrap: 'balance',
    }}>{line}</div>
  );
}

// Which sessions already glided to the board (a second mount of the same end
// screen does not take the athlete there again).
const SHOWN = new Set();

export default function ScoreBoardSlot({ finish }) {
  const [res, setRes] = useState(() => (finish && !finish.handle ? (finish.reason ? { kind: 'line', line: finish.reason } : { kind: 'none' }) : null));
  const [open, setOpen] = useState(false);
  const [savedName, setSavedName] = useState(() => loadBoardState().name || '');
  const [joined, setJoined] = useState(null); // the line after OK on the first ask (the board stays on screen)
  const mountedAt = useRef(Date.now());
  const id = finish?.handle?.sessionId || null;

  useEffect(() => {
    if (!finish?.handle) return undefined;
    let alive = true;
    let timer = null;
    finishBoardRun(finish).then((r) => {
      if (!alive) return;
      setRes(r);
      setSavedName(loadBoardState().name || '');
      const since = Date.now() - mountedAt.current;
      // The first ask always comes; a board only while the athlete is still
      // looking at the end screen (an answer later than the window stays on the
      // card, VIEW BOARD opens it); a score waiting to go up stays on the card.
      const go = r.kind === 'optin' || (r.kind === 'card' && !r.line && since < NEWS_WINDOW_MS && !SHOWN.has(id));
      if (go) timer = setTimeout(() => { if (alive) { if (id) SHOWN.add(id); setOpen(true); } }, Math.max(0, GLIDE_AFTER_MS - since));
    });
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [finish, id]);

  if (!res || res.kind === 'none') return null;
  if (res.kind === 'line') return <BoardLine line={res.line}/>;

  // A name change on the board's row: the server's rule (free the first day,
  // then once a week) answers too_soon with the day it opens.
  const onRename = async (name) => {
    const r = await setBoardProfile(name, loadBoardState().country || null);
    if (!r.ok) {
      const when = r.reason === 'too_soon' && r.renameAt ? dayOf(r.renameAt) : null;
      return { ok: false, line: when ? `You can change your name again on ${when}.` : r.line };
    }
    setSavedName(r.name);
    return { ok: true, name: r.name };
  };

  if (res.kind === 'optin') {
    // OK joins with the boxes' name (country off) and posts this very session.
    const onJoin = async (name) => {
      const j = await joinBoards(name, null);
      if (!j.ok) return { ok: false, line: j.line };
      setSavedName(j.name);
      setJoined(`Saved. You're on the world board as ${j.name}.`);
      const r = await postAfterJoin(finish, res.ticket);
      setRes(r);
      if (r.kind !== 'card') setOpen(false);
      return { ok: true, name: j.name };
    };
    const onLater = () => { setOpen(false); setRes(skipAfterAsk(finish)); };
    if (!open) return null;
    return (
      <ArcadeBoard key="join" board={res.board || fallbackBoard(finish)} mode="join" startName={startBoxName(loadProfile()?.name)}
        onJoin={onJoin} onLater={onLater}/>
    );
  }

  return (
    <div data-retention="board-slot" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <HighScoresCard board={res.board} onView={() => setOpen(true)}/>
      {res.line && <BoardLine line={res.line}/>}
      {open && (
        <ArcadeBoard key="saved" board={res.board} mode="saved" savedName={savedName} onRename={onRename} onReport={reportBoardName} onContinue={() => { setOpen(false); setJoined(null); }}
          note={joined || res.line || null} noteTone={joined ? 'ok' : 'info'} glide={!joined}/>
      )}
    </div>
  );
}
