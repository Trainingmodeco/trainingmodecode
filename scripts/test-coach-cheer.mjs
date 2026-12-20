// The end screen's cheer (components/training-mode/data/coachCheer.js):
//   - every line plays from ONE recorded clip (its own sentence take) in both voices;
//   - the walk: two cheers in a row never match, every line is heard before one repeats,
//     the order lives in storage (per device) and survives a broken or stale value;
//   - the cheer never echoes the coach's last line ("Session complete. Good work.").
//   node --no-warnings --import ./scripts/extensionless-loader-register.mjs scripts/test-coach-cheer.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { planClips } from '../components/training-mode/data/voiceClips.js';
import { CHEER_LINES, CHEER_KEY, nextCheer, peekCheers } from '../components/training-mode/data/coachCheer.js';

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log(`  ok  ${name}`); };
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };
const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };

ok('the pool: about ten short lines, no numbers, no repeats', () => {
  assert.ok(CHEER_LINES.length >= 8 && CHEER_LINES.length <= 12);
  assert.equal(new Set(CHEER_LINES).size, CHEER_LINES.length);
  for (const l of CHEER_LINES) { assert.ok(!/\d/.test(l), l); assert.ok(/\.$/.test(l), l); assert.ok(l.split(' ').length <= 4, l); }
});

for (const voice of ['female', 'male']) {
  const m = JSON.parse(fs.readFileSync(new URL(`../public/voice/${voice}/manifest.json`, import.meta.url), 'utf8'));
  const bank = { voice, base: `/voice/${voice}/`, clips: Object.assign(Object.create(null), m.clips), buffers: new Map() };
  ok(`${voice}: every line is one recorded clip of its own`, () => {
    for (const l of CHEER_LINES) {
      const plan = planClips(bank, l);
      assert.ok(plan, `${voice}: no plan for "${l}"`);
      assert.equal(plan.length, 1, `${voice}: "${l}" is said from ${plan.length} pieces`);
      assert.equal(plan[0].key, l.toLowerCase().replace(/\.$/, ''), `${voice}: "${l}" plays ${plan[0].key}`);
      assert.ok(fs.existsSync(new URL(`../public/voice/${voice}/${m.clips[plan[0].key].file}`, import.meta.url)));
    }
  });
}

ok('two cheers in a row never match; every line before a repeat (2000 cheers, 5 seeds)', () => {
  for (const seed of [1, 2, 3, 42, 999]) {
    const st = mem(); const rng = seeded(seed); const said = [];
    for (let i = 0; i < 2000; i++) said.push(nextCheer({ storage: st, rng }));
    for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1], `seed ${seed} at ${i}`);
    const n = CHEER_LINES.length;
    for (let c = 0; c + n <= said.length; c += n) assert.equal(new Set(said.slice(c, c + n)).size, n, `seed ${seed} walk ${c / n}`);
  }
});

ok('the walk is kept in storage: a new page (a new module state) carries on', () => {
  const st = mem(); const said = [];
  for (let i = 0; i < 4; i++) said.push(nextCheer({ storage: st, rng: seeded(7) }));
  const saved = JSON.parse(st.getItem(CHEER_KEY));
  assert.equal(saved.pos, 4);
  assert.equal(peekCheers(st, 1)[0], CHEER_LINES[saved.order[4]]);
  assert.equal(nextCheer({ storage: st, rng: seeded(8) }), CHEER_LINES[saved.order[4]]);
});

ok('a broken or stale stored value starts a fresh walk', () => {
  for (const bad of ['{', 'null', '{"order":[0,0,1],"pos":1}', JSON.stringify({ order: [0, 1, 2], pos: 0, last: 1 })]) {
    const st = mem(); st.setItem(CHEER_KEY, bad);
    assert.ok(CHEER_LINES.includes(nextCheer({ storage: st, rng: seeded(3) })));
    assert.equal(JSON.parse(st.getItem(CHEER_KEY)).order.length, CHEER_LINES.length);
  }
  // No storage at all (private mode): still a line.
  assert.ok(CHEER_LINES.includes(nextCheer({ storage: null })));
});

ok('never echoes the coach\'s last line', () => {
  for (const seed of [1, 5, 9, 11]) {
    const st = mem(); const rng = seeded(seed); let prev = null; const said = [];
    for (let i = 0; i < 300; i++) {
      const last = i % 3 === 0 ? 'Session complete. Good work.' : i % 3 === 1 ? 'Cardio complete. Great work.' : '';
      const c = nextCheer({ storage: st, rng, lastSaid: last });
      if (last.includes('Good work')) assert.notEqual(c, 'Good work.');
      if (last.includes('Great work')) assert.notEqual(c, 'Great work.');
      if (prev) assert.notEqual(c, prev);
      prev = c; said.push(c);
    }
    assert.equal(new Set(said).size, CHEER_LINES.length, 'every line still comes up');
  }
});

console.log(`\ncoach cheer: ${pass} checks passed`);
