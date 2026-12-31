// What a fight sends back, and what the app does with it. Pure. The game sends counts only; the app checks them (checkResult)
// and works out the XP itself (awardFor). The game never names an XP number.
const MODES = ['side', 'eyes'], INPUTS = ['buttons', 'camera'], OUTCOMES = ['win', 'loss', 'draw'], HOWS = ['KO', 'TIME'];
export const LIMITS = { round: 45, age: 10 * 60e3, perSecond: 6 };
// Buttons: a small thank-you for a finished fight, a few times a day. It must not raise the fighter's stats, or thumbs could train a fighter.
// Camera: Pad Work's rate, 30 XP a minute for up to three minutes a day. Seconds only count while the player is striking.
export const PAY = { button: 2, buttonFights: 5, buttonSeconds: 10, minute: 30, cameraSeconds: 180, perStrike: 6 };

export function makeResult(s, tally, { id, mode, input, foe, level, endedAt }) {
  const w = s.winner; return { type: 'shift_result', v: 1, id, mode, input, foe, level, style: s.f[0].style, outcome: w === 0 ? 'win' : w === 1 ? 'loss' : 'draw', how: s.last.how,
    seconds: Math.round((s.ticks - s.clock) / 60), thrown: tally.thrown, landed: tally.landed, best: tally.best, endedAt };
}
export const newTally = () => ({ thrown: 0, landed: 0, best: 0 });
export function count(t, e) { // the player's own strikes
  if ((e.type === 'swing' || e.type === 'pov-swing') && !e.i) t.thrown++;
  if ((e.type === 'hit' || e.type === 'pov-hit') && !e.i) { if (e.move === 'ground') t.thrown++; t.landed++; if (e.combo) t.best = Math.max(t.best, e.combo); }
}
const int = n => Number.isInteger(n) && n >= 0;
export function checkResult(event, { origin, source, seen = new Set(), now = Date.now() } = {}) {
  const no = [], d = event?.data; if (!event || event.origin !== origin) no.push('origin'); if (source && event?.source !== source) no.push('source');
  if (!d || typeof d !== 'object' || d.type !== 'shift_result' || d.v !== 1) no.push('shape'); if (no.length) return { ok: false, reasons: no };
  if (typeof d.id !== 'string' || d.id.length < 8 || d.id.length > 80) no.push('id'); else if (seen.has(d.id)) no.push('duplicate');
  for (const [k, list] of Object.entries({ mode: MODES, input: INPUTS, outcome: OUTCOMES, how: HOWS })) if (!list.includes(d[k])) no.push(k);
  if (d.input === 'camera' && d.mode !== 'eyes') no.push('camera is first person only');
  for (const k of ['seconds', 'thrown', 'landed', 'best']) if (!int(d[k])) no.push(k);
  if (!no.length) { if (d.seconds > LIMITS.round) no.push('too long'); if (d.landed > d.thrown * 5) no.push('landed>thrown'); if (d.best > d.landed) no.push('best>landed'); if (d.thrown > (d.seconds + 25) * LIMITS.perSecond) no.push('too fast'); } // a super stops the clock, and one super is up to five hits
  const end = Date.parse(d.endedAt); if (!Number.isFinite(end) || end > now + 5000 || now - end > LIMITS.age) no.push('time');
  if (no.length) return { ok: false, reasons: no };
  const { id, mode, input, outcome, how, seconds, thrown, landed, best, endedAt } = d; return { ok: true, reasons: [], result: { id, mode, input, outcome, how, seconds, thrown, landed, best, endedAt } };
}
// today: { fights, seconds, credit } already paid today. Returns the XP and the new totals, so short knockouts add up instead of being lost.
export const newDay = () => ({ fights: 0, seconds: 0 });
export function awardFor(r, today = newDay()) {
  if (r.input === 'camera') { const s = Math.max(0, Math.min(r.seconds, r.thrown * PAY.perStrike, PAY.cameraSeconds - today.seconds)), worth = n => Math.round(n * PAY.minute / 60), xp = worth(today.seconds + s) - worth(today.seconds); return { xp, capped: today.seconds >= PAY.cameraSeconds, trains: xp > 0, today: { ...today, seconds: today.seconds + s } }; }
  const capped = today.fights >= PAY.buttonFights, tried = r.seconds >= PAY.buttonSeconds || r.landed >= 3; if (capped || !tried) return { xp: 0, capped, trains: false, today };
  return { xp: PAY.button, capped: false, trains: false, today: { ...today, fights: today.fights + 1 } };
}
