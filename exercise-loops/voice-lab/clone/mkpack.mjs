#!/usr/bin/env node
// mkpack.mjs: build the ~100 s voice sample ElevenLabs clones from, out of the bank's own whole-sentence takes.
//   node exercise-loops/voice-lab/clone/mkpack.mjs            (from the repo root; writes clone/<voice>-sample.mp3)
// Uses <voice>-pack.json (the clips picked on 2026-12-03) so the sample is the same one the test was planned with; each clip is
// followed by 0.35 s of silence. Paths are relative to the repo root, so it runs the same on Windows, macOS or Linux (needs ffmpeg).
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..', '..');
for (const v of ['female', 'male']) {
  const pick = JSON.parse(fs.readFileSync(path.join(here, `${v}-pack.json`), 'utf8'));
  const inputs = []; const parts = [];
  pick.forEach((p, i) => { inputs.push('-i', path.join(repo, 'public', 'voice', v, p.file)); parts.push(`[${i}:a]aresample=24000,aformat=channel_layouts=mono,apad=pad_dur=0.35[a${i}]`); });
  const chain = parts.join(';') + ';' + pick.map((_, i) => `[a${i}]`).join('') + `concat=n=${pick.length}:v=0:a=1[out]`;
  const out = path.join(here, `${v}-sample.mp3`);
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...inputs, '-filter_complex', chain, '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '128k', out]);
  console.log(v, pick.length, 'clips ->', out);
}
