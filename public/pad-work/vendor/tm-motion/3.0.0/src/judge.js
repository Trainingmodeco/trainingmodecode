/* Prompted play: did the player do what the pad or the coach asked for? The cue narrows the question, so a close second choice is still accepted. */
export const JUDGE = { min: 0.22, share: 0.45 };
const FAMILY = { STRIKE_JAB: ['arm', 'lead', 'STRAIGHT'], STRIKE_CROSS: ['arm', 'rear', 'STRAIGHT'] };
export function want(type) {
  if (FAMILY[type]) return FAMILY[type]; const m = /^(STRIKE|DEFENSE)_(LEAD|REAR)_(.+)$/.exec(type); if (!m) return null; const c = { TEMPLE_BLOCK: 'BLOCK', SHIN_CHECK: 'CHECK' }[m[3]] || m[3];
  return [['TEEP', 'ROUNDHOUSE', 'KNEE', 'CHECK', 'SIDE_KICK'].includes(c) ? 'leg' : 'arm', m[2].toLowerCase(), c];
}
/* returns 'match' | 'wrong' (a clear other technique) | null (not a technique: ignore, never punish) */
export function judge(expected, ev, opt = {}) {
  const P = { ...JUDGE, ...opt }; if (expected === ev.type) return 'match'; const w = want(expected); if (!w || !ev.scores) return ev.type.startsWith('STRIKE_') && ev.confidence > 0.5 ? 'wrong' : null;
  if (ev.limb === w[0] && ev.role === w[1]) { const near = { CHECK: ['CHECK', 'KNEE_RAISE'], KNEE: ['KNEE', 'KNEE_RAISE'] }[w[2]] || [w[2]], p = near.reduce((s, c) => s + (ev.scores[c] || 0), 0), top = Math.max(...Object.values(ev.scores)); if (p >= P.min && p >= top * P.share) return 'match'; }
  return ev.type.startsWith('STRIKE_') && ev.confidence > 0.5 ? 'wrong' : null;
}
