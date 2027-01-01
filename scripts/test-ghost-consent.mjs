// Ghost sharing is opt-in (owner, 2026-12-27): nothing reaches the pool without `ghostOptIn: true`, and
// the old default-on `shareGhosts` field counts for nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const calls = [];
globalThis.fetch = async (url) => { calls.push(String(url).split('/rpc/')[1]); return { ok: true, json: async () => 0 }; };

const { sharesGhosts, shareToPool } = await import('../components/training-mode/data/ghostCloud.js');
const ghost = { verified: true, buckets: [1], totalStrikes: 1 };
let n = 0;
const ok = (name, cond) => { assert.ok(cond, name); n += 1; console.log('  ok  ', name); };

for (const [name, profile] of [['a new profile', {}], ['the old stored default', { shareGhosts: true }], ['an explicit no', { ghostOptIn: false }]]) {
  ok(`${name} does not share`, !sharesGhosts(profile));
}
ok('only an explicit yes shares', sharesGhosts({ ghostOptIn: true }));
mem.set('tm_user_profile', JSON.stringify({ shareGhosts: true }));
shareToPool(ghost, 'Boxing');
await new Promise((r) => setTimeout(r, 50));
ok('a finished session uploads nothing to the pool without the opt-in', !calls.includes('add_pool_ghost'));
const src = fs.readFileSync(new URL('../components/training-mode/data/ghostCloud.js', import.meta.url), 'utf8');
ok('add_pool_ghost has one caller, behind the consent check', src.split("'add_pool_ghost'").length === 2 && /if \(!ghost \|\| !sharesGhosts\(\)\) return;/.test(src));
console.log(`\n${n} passed, 0 failed`);
