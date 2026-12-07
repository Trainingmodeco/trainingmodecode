// Content-hashed clip file names: <slug>.mp3 -> <slug>.<hash8>.mp3, where hash8
// is the first 8 hex digits of the file's sha1. A clip's URL then never changes
// meaning, so the server can send it as immutable and the service worker serves
// it cache-first; a re-recorded clip is a new URL and the only thing a phone
// downloads again. Idempotent: a file already named for its content is left
// alone, and a file whose content changed under a hashed name is renamed.
// Run after place.mjs / trim-bank.mjs (place.mjs calls it):
//   node scripts/voice-takes/hash-bank.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../public/voice');
const DRY = process.argv.includes('--dry');
export const HASHED = /^(.+)\.([0-9a-f]{8})\.mp3$/;

export function hashBank(voice, { dry = DRY } = {}) {
  const dir = path.join(ROOT, voice);
  const mp = path.join(dir, 'manifest.json');
  const m = JSON.parse(fs.readFileSync(mp, 'utf8'));
  // Several keys may share one file (two spellings of a name): hash each file once.
  const map = new Map(); // current file -> hashed file
  for (const k of Object.keys(m.clips)) {
    const f = m.clips[k].file;
    if (map.has(f)) continue;
    const cur = path.join(dir, f);
    if (!fs.existsSync(cur)) throw new Error(`${voice}: ${k} -> ${f} is not on disk`);
    const h = crypto.createHash('sha1').update(fs.readFileSync(cur)).digest('hex').slice(0, 8);
    const hm = HASHED.exec(f);
    map.set(f, `${hm ? hm[1] : f.replace(/\.mp3$/, '')}.${h}.mp3`);
  }
  let renamed = 0;
  const used = new Set(map.values());
  for (const [from, to] of map) {
    if (from === to) continue;
    renamed += 1;
    if (!dry) fs.renameSync(path.join(dir, from), path.join(dir, to));
  }
  if (!dry && renamed) {
    for (const k of Object.keys(m.clips)) m.clips[k].file = map.get(m.clips[k].file);
    m.version = (Number(m.version) || 0) + 1;
    fs.writeFileSync(mp, JSON.stringify(m, null, 1) + '\n');
  }
  // Files of the folder no manifest entry names (a replaced take) are left for the owner to prune.
  const known = dry ? new Set(map.keys()) : used;
  const orphans = fs.readdirSync(dir).filter((f) => f.endsWith('.mp3') && !known.has(f));
  // A hashed file no entry names any more is a replaced take: delete it. A plain
  // orphan (never in the manifest) is not ours to delete.
  if (!dry) for (const f of orphans) if (HASHED.test(f)) { fs.unlinkSync(path.join(dir, f)); }
  return { voice, clips: Object.keys(m.clips).length, renamed, orphans: orphans.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  for (const v of ['female', 'male']) console.log(JSON.stringify(hashBank(v)));
}
