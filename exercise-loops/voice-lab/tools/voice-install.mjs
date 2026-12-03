#!/usr/bin/env node
// voice-install.mjs: put the takes that voice-sentences.mjs picked into the app's banks.
//
//   node exercise-loops/voice-lab/tools/voice-install.mjs <work> [--dry] [--no-bump]
//
// For each voice: copies <work>/picked/<voice>/<file> into public/voice/<voice>/, sets manifest.clips[key] = { file, ms } (ms from the
// file's own length), refreshes count and builtAt, and bumps the bank version once (so the app drops its cached clips). A key the bank
// already has is REPLACED (a re-recording of a bad clip), and the run says how many were added and how many replaced. Only takes that
// passed their numbers are in picked.json, so nothing else is installed. Re-running it with the same work dir changes nothing but the version.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const repo = path.resolve(here, '..', '..', '..'); const R = path.join(repo, 'public/voice');
const argv = process.argv.slice(2); const work = argv[0]; const DRY = argv.includes('--dry'); const BUMP = !argv.includes('--no-bump');
if (!work) { process.stderr.write('usage: voice-install.mjs <work> [--dry] [--no-bump]\n'); process.exit(1); }
const picked = JSON.parse(fs.readFileSync(path.join(work, 'picked.json'), 'utf8'));
const lenMs = (f) => Math.round(parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' })) * 1000);
for (const v of ['female', 'male']) {
  const mf = path.join(R, v, 'manifest.json'); const m = JSON.parse(fs.readFileSync(mf, 'utf8')); let added = 0, replaced = 0, same = 0;
  for (const [key, e] of Object.entries(picked[v] || {})) {
    const src = path.join(work, 'picked', v, e.file); if (!fs.existsSync(src)) { process.stderr.write(`missing take ${v} ${key}\n`); continue; }
    const had = m.clips[key]; const ms = lenMs(src);
    if (had && had.file === e.file && fs.existsSync(path.join(R, v, e.file)) && fs.readFileSync(src).equals(fs.readFileSync(path.join(R, v, e.file)))) { same++; continue; }
    if (had) replaced++; else added++;
    if (!DRY) { fs.copyFileSync(src, path.join(R, v, e.file)); m.clips[key] = { file: e.file, ms }; }
  }
  if (!DRY) { m.count = Object.keys(m.clips).length; m.builtAt = new Date().toISOString(); if (BUMP) m.version += 1; fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n'); }
  process.stdout.write(`${v}: ${added} added, ${replaced} replaced, ${same} unchanged${DRY ? ' (dry run)' : ''}; version ${m.version}, ${Object.keys(m.clips).length} clips\n`);
}
