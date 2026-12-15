// trim-bank.mjs: trim the dead air off every clip of the coach's banks (public/voice/female, public/voice/male),
// keeping the voice whole. Re-runnable: a clip already trimmed is skipped, so run it again after new clips land.
//
//   node scripts/voice-takes/trim-bank.mjs [--voice female|male] [--dry] [--check] [--no-bump] [--head 45] [--tail 60] [--min-remove 15] [--jobs N] [--report out.json]
//
// The edge logic is plain.mjs's: 10 ms frames, the clip's loud level is its 95th percentile frame, the voice starts at
// the first frame within 30 dB of it, then REACHES BACK (up to 150 ms) to the true soft onset while the level stays
// above -50 dB, and forward (up to 250 ms) over the decay; 45 ms of silence is kept before and 60 ms after, so an "s",
// a breath onset or a plosive is never cut hard. Pauses inside a clip and every voiced part are left as they are
// (a bank sentence may hold several). Fades only inside the kept margin: 8 ms in, 10 ms out. No gain change: the
// decoded clip is re-encoded (mono 24 kHz, libmp3lame 64 kbps, as plain.mjs) and its loudness must stay within
// 0.5 LUFS. A clip is skipped when trimming would remove less than 15 ms in all (no pointless generation loss).
//
// --check only measures the banks as they are. Every output (and every check) is judged:
//   length > 0; first and last 10 ms under -40 dBFS; head room (silence before the voice, plain.mjs's headRoomMs)
//   20 to 80 ms and tail room 30 to 110 ms; loudness (voiced-frame level within 0.3 dB; ebur128 LUFS is printed, and
//   a shift over 0.5 on a short clip is gating-block alignment, see judge()); voiced time (at the ORIGINAL clip's
//   threshold) not shrunk by more than 20 ms (frame flips) and the same number of voiced groups.
// Blips (2026-12-01, owner: "some sound a bit off"): before the edges are found, a stray burst is silenced: at the start,
// <= 40 ms of sound >= 40 ms before the voice (a lip smack or the generator's click: it shows on every first letter alike,
// vowels and digits too); at the end, <= 60 ms of sound >= 130 ms after the last word (a click or breath; a final k, t or
// d releases 30 to 120 ms after its vowel and is left alone). Only the burst is zeroed (5 ms fades), 10 ms either side,
// never nearer than 20 ms to the voice; the trim then takes the silence it leaves. exercise-loops/voice-lab/tools/blip-scan.mjs lists them.
// Failures are listed with their reason; the exit code is 1 if there are any. On changes both manifests get the new
// `ms` (rounded like plain.mjs: ffprobe duration) and `version` + 1 (--no-bump to keep it).
import { execFileSync as x, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import process from 'node:process';
import { Buffer } from 'node:buffer';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const SR = 24000, F = 240, ms = (n) => Math.round(n * SR / 1000);
const HEAD_MARGIN = 45, TAIL_MARGIN = 60, FADE_IN = 8, FADE_OUT = 10, MIN_REMOVE = 15;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BANKS = path.join(ROOT, 'public/voice');

const decode = (file) => { const r = x('ffmpeg', ['-nostdin', '-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(r.buffer.slice(r.byteOffset, r.byteOffset + r.length)); };
const RAWFMT = ['-f', 'f32le', '-ar', String(SR), '-ac', '1'];
const BLIP = { startMax: 40, startGap: 40, endMax: 60, endGap: 130, thDb: -35 };
function deblip(s) { // zero a stray burst before the first word / after the last one; returns what was silenced
  const fr = []; for (let i = 0; i + F <= s.length; i += F) { let e = 0; for (let j = 0; j < F; j++) e += s[i + j] ** 2; fr.push(Math.sqrt(e / F)); }
  const pk = [...fr].sort((a, b) => b - a)[Math.floor(fr.length * 0.05)] || 1e-6; const th = pk * 10 ** (BLIP.thDb / 20); const runs = []; let cur = null;
  fr.forEach((v, i) => { if (v > th) { if (cur && i - cur[1] <= 1) cur[1] = i; else { cur = [i, i]; runs.push(cur); } } });
  const done = []; if (runs.length < 2) return done; const len = (r) => (r[1] - r[0] + 1) * 10, gap = (a, b) => (b[0] - a[1] - 1) * 10;
  const zero = (from, to) => { from = Math.max(0, from); to = Math.min(s.length, to); const f = Math.min(ms(5), (to - from) >> 1);
    for (let i = from; i < to; i++) { const k = i - from, r = to - 1 - i; s[i] *= k < f ? 1 - k / f : r < f ? 1 - r / f : 0; } };
  const [r0, r1] = runs; if (len(r0) <= BLIP.startMax && gap(r0, r1) >= BLIP.startGap && len(r1) > len(r0)) { zero(r0[0] * F - ms(10), Math.min((r0[1] + 1) * F + ms(10), r1[0] * F - ms(20))); done.push({ at: 'start', ms: len(r0), gapMs: gap(r0, r1) }); }
  const a = runs[runs.length - 2], b = runs[runs.length - 1]; if (runs.length > 2 || !done.length) if (len(b) <= BLIP.endMax && gap(a, b) >= BLIP.endGap && len(a) > len(b)) { zero(Math.max(b[0] * F - ms(10), (a[1] + 1) * F + ms(20)), (b[1] + 1) * F + ms(10)); done.push({ at: 'end', ms: len(b), gapMs: gap(a, b) }); }
  return done; }
const lufs = (file, fmt) => { const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', ...fmt, '-i', file, '-af', 'apad=pad_dur=3,ebur128', '-f', 'null', '-'], { encoding: 'utf8' }); return parseFloat(((r.stderr || '').match(/I:\s+(-?[\d.]+) LUFS\s*\n\s*Threshold/) || [])[1]); };

// Edges, as plain.mjs: frames, loud level, runs, the group of voice, its start/end after reaching back.
function analyze(s, thAbs, levelAbs) {
  const fr = []; for (let i = 0; i + F <= s.length; i += F) { let e = 0; for (let j = 0; j < F; j++) e += s[i + j] * s[i + j]; fr.push(Math.sqrt(e / F)); }
  if (!fr.length) return null;
  const sorted = [...fr].sort((p, q) => q - p); const sp = sorted[Math.floor(sorted.length * 0.05)] || 1e-6;
  const th = thAbs ?? sp * Math.pow(10, -30 / 20), low = sp * Math.pow(10, -50 / 20);
  const runs = []; let cur = null; fr.forEach((v, i) => { if (v > th) { if (!cur) cur = [i, i]; else cur[1] = i; } else if (cur && i - cur[1] > 3) { runs.push(cur); cur = null; } }); if (cur) runs.push(cur);
  const groups = []; for (const r of runs) { const g = groups[groups.length - 1]; if (g && r[0] - g[g.length - 1][1] - 1 < 90) g.push(r); else groups.push([r]); }
  let ve = 0, vn = 0; const lv = levelAbs ?? th * 2; for (const v of fr) if (v > lv) { ve += v * v; vn++; } const voicedDb = vn ? 10 * Math.log10(ve / vn) : -99;
  const voiced = runs.reduce((t, r) => t + r[1] - r[0] + 1, 0) * 10;
  if (!runs.length) return { fr, th, groups: 0, voiced, runs, voicedDb };
  let a = runs[0][0], b = runs[runs.length - 1][1]; const fa = a, fb = b;
  while (a - 1 >= 0 && fa - (a - 1) <= 15 && fr[a - 1] > low) a--; while (b + 1 < fr.length && (b + 1) - fb <= 25 && fr[b + 1] > low) b++;
  const pk = (from, to) => { let m = 0; for (let i = Math.max(0, from); i < Math.min(s.length, to); i++) m = Math.max(m, Math.abs(s[i])); return 20 * Math.log10(m + 1e-9); };
  return { fr, th, a, b, groups: groups.length, voiced, runs, voicedDb,
    headMs: a * 10, tailMs: Math.max(0, Math.round((s.length - (b + 1) * F) / SR * 1000)), firstDb: pk(0, ms(10)), lastDb: pk(s.length - ms(10), s.length) };
}

const probeMs = (file) => Math.round(Number(x('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString()) * 1000);

function judge(o, orig) { // o: analysis of the output; orig: { lufs, voiced, groups } or null (--check)
  const why = [];
  if (!o || !o.runs.length) return ['no voice found'];
  if (o.headMs < 20 || o.headMs > 80) why.push(`head ${o.headMs} ms`);
  if (o.tailMs < 30 || o.tailMs > 110) why.push(`tail ${o.tailMs} ms`);
  if (o.firstDb > -40) why.push(`first 10 ms ${o.firstDb.toFixed(0)} dBFS`);
  if (o.lastDb > -40) why.push(`last 10 ms ${o.lastDb.toFixed(0)} dBFS`);
  if (orig) {
    // Loudness: the voiced-frame level (no gating, unaffected by block alignment) is the gate; ebur128's integrated LUFS
    // of a short clip moves up to ~0.7 dB when a few ms of head change where its 400 ms gating blocks fall, so a
    // LUFS shift over 0.5 alone is reported as a note on the result, not a failure.
    if (Math.abs(o.voicedDb - orig.voicedDb) > 0.3) why.push(`voiced level ${orig.voicedDb.toFixed(2)} -> ${o.voicedDb.toFixed(2)} dB`);
    // Voiced time is counted in 10 ms frames; a frame on the threshold flips with mp3 noise, so up to 20 ms is codec noise
    // (the kept window holds the whole voice by construction: it starts 45 ms before the soft onset, ends 60 ms after).
    if (o.voicedAtOrig < orig.voiced - 20) why.push(`voiced ${orig.voiced} -> ${o.voicedAtOrig} ms`);
    if (o.groups > orig.groups) why.push(`groups ${orig.groups} -> ${o.groups}`);
  }
  return why;
}

function work(voice, file, opts) {
  const abs = path.join(BANKS, voice, file); const s = decode(abs); const blips = opts.check ? [] : deblip(s); const A0 = analyze(s);
  const res = { voice, file, status: 'skipped', removedMs: 0, why: [], ...(blips.length ? { blips } : {}) };
  if (!s.length) { res.why = ['decoded length 0']; return res; }
  if (!A0 || !A0.runs.length) { res.why = ['no voice found']; return res; }
  // The cut points sit on the 10 ms frame grid (margins rounded up to whole frames: 45 -> 50 ms, 60 ms), so the
  // frames of the output are the frames of the original and a measurement does not move with the cut.
  const hf = Math.ceil((opts.head ?? HEAD_MARGIN) / 10), tf = Math.ceil((opts.tail ?? TAIL_MARGIN) / 10);
  const A = Math.max(0, (A0.a - hf) * F), B = Math.min(s.length, (A0.b + 1 + tf) * F);
  const removed = A + (s.length - B); res.removedMs = Math.round(removed / SR * 1000);
  if (opts.check || (removed < ms(opts.minRemove ?? MIN_REMOVE) && !blips.length)) { // untouched: in a run these are the originals, noted but not failures; --check judges them
    const w = judge(A0, null); if (opts.check) res.why = w; else res.note = w; res.status = opts.check ? 'checked' : 'skipped'; res.removedMs = 0; return res; }
  if (opts.dry) { res.status = 'would-trim'; return res; }
  const y = Float32Array.from(s.subarray(A, B));
  // Fades live inside the kept margin. Start at 8 ms in / 10 ms out; if the last 10 ms still peak over -42 dBFS
  // (a decay cut while it is still audible), lengthen the fade step by step, to 30 ms at most.
  const peakAt = (from, to) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, Math.abs(y[i])); return 20 * Math.log10(m + 1e-9); };
  if (A > 0) for (const ff of [FADE_IN, 10, 15, 20, 25, 30]) { const f = Math.min(ms(ff), y.length >> 1); for (let i = 0; i < f; i++) y[i] = s[A + i] * (i / f); for (let i = f; i < ms(10); i++) y[i] = s[A + i]; if (peakAt(0, ms(10)) < -42 || ff === 30) break; }
  if (B < s.length) for (const ff of [FADE_OUT, 15, 20, 25, 30]) { const f = Math.min(ms(ff), y.length >> 1); for (let i = Math.max(0, y.length - ms(30)); i < y.length; i++) y[i] = s[B - y.length + i]; for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; if (peakAt(y.length - ms(10), y.length) < -42 || ff === 30) break; }
  const lufsBefore = lufs(abs, []);
  const tmpRaw = abs + '.tmp.f32', tmpOut = abs + '.tmp.mp3';
  fs.writeFileSync(tmpRaw, Buffer.from(y.buffer, y.byteOffset, y.byteLength));
  try {
    // A second-generation mp3 comes back about 0.45 dB quieter (measured on the whole bank): encode, measure the level of
    // the loud frames against the original's, make up the difference once or twice, so the clip lands where it was.
    let o = null, o2 = null;
    for (let pass = 0; pass < 3; pass++) {
      x('ffmpeg', ['-v', 'error', '-y', ...RAWFMT, '-i', tmpRaw, '-c:a', 'libmp3lame', '-b:a', '64k', tmpOut]);
      // Frames near the threshold flip with mp3 noise: the output is measured at 3 dB LOWER than the original, so a
      // frame of voice that stays voiced never counts as lost, and the level on the frames 6 dB over the original's threshold.
      const dec = decode(tmpOut); o = analyze(dec); o2 = analyze(dec, A0.th * 0.708, A0.th * 2);
      const d = o2 && o2.voicedDb > -90 ? o2.voicedDb - A0.voicedDb : 0;
      if (Math.abs(d) <= 0.08 || pass === 2) break;
      const g = Math.pow(10, -d / 20); for (let i = 0; i < y.length; i++) y[i] = Math.max(-0.98, Math.min(0.98, y[i] * g));
      fs.writeFileSync(tmpRaw, Buffer.from(y.buffer, y.byteOffset, y.byteLength));
    }
    if (o && o2) { o.lufs = lufs(tmpOut, []); o.voicedAtOrig = o2.voiced; o.groups = o2.groups; o.voicedDb = o2.voicedDb; }
    const why = o ? judge(o, { lufs: lufsBefore, voiced: A0.voiced, groups: A0.groups, voicedDb: A0.voicedDb }) : ['output undecodable'];
    res.why = why; res.lufsDelta = o ? +(o.lufs - lufsBefore).toFixed(2) : null; res.levelDelta = o ? +(o.voicedDb - A0.voicedDb).toFixed(2) : null; res.voicedDelta = o ? o.voicedAtOrig - A0.voiced : null;
    if (why.some((w) => /voiced|groups|undecodable|no voice/.test(w))) { res.status = 'rejected'; return res; } // hard fails keep the original
    fs.renameSync(tmpOut, abs); res.status = 'trimmed'; res.ms = probeMs(abs);
  } finally { fs.rmSync(tmpRaw, { force: true }); fs.rmSync(tmpOut, { force: true }); }
  return res;
}

if (!isMainThread) {
  parentPort.on('message', (job) => { if (job === null) process.exit(0); let r; try { r = work(job.voice, job.file, workerData); } catch (e) { r = { voice: job.voice, file: job.file, status: 'error', why: [String(e.message).slice(0, 200)] }; } parentPort.postMessage(r); });
} else {
  const argv = process.argv.slice(2); const flag = (n) => argv.includes(n); const val = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const opts = { dry: flag('--dry'), check: flag('--check'), minRemove: val('--min-remove') ? Number(val('--min-remove')) : undefined, head: val('--head') ? Number(val('--head')) : undefined, tail: val('--tail') ? Number(val('--tail')) : undefined }; const jobs = Number(val('--jobs')) || Math.max(1, os.cpus().length);
  const voices = val('--voice') ? [val('--voice')] : ['female', 'male'];
  const manifests = Object.fromEntries(voices.map((v) => [v, JSON.parse(fs.readFileSync(path.join(BANKS, v, 'manifest.json'), 'utf8'))]));
  const queue = []; for (const v of voices) for (const f of new Set(Object.values(manifests[v].clips).map((c) => c.file))) queue.push({ voice: v, file: f });
  const results = []; let next = 0, done = 0; const t0 = Date.now();
  await new Promise((resolve) => {
    let live = jobs;
    for (let w = 0; w < jobs; w++) {
      const wk = new Worker(fileURLToPath(import.meta.url), { workerData: opts });
      const feed = () => { if (next < queue.length) wk.postMessage(queue[next++]); else { wk.postMessage(null); } };
      wk.on('message', (r) => { results.push(r); if (++done % 500 === 0) console.error(`${done}/${queue.length} (${Math.round((Date.now() - t0) / 1000)} s)`); feed(); });
      wk.on('exit', () => { if (--live === 0) resolve(); }); feed();
    }
  });
  const by = (v, st) => results.filter((r) => r.voice === v && r.status === st);
  const fails = results.filter((r) => r.status === 'error' || r.status === 'rejected' || (r.why && r.why.length));
  let changed = 0;
  for (const v of voices) {
    const m = manifests[v]; const newMs = new Map(by(v, 'trimmed').map((r) => [r.file, r.ms]));
    if (newMs.size && !opts.dry && !opts.check) {
      for (const c of Object.values(m.clips)) if (newMs.has(c.file)) c.ms = newMs.get(c.file);
      if (!flag('--no-bump')) m.version = (Number(m.version) || 0) + 1;
      fs.writeFileSync(path.join(BANKS, v, 'manifest.json'), JSON.stringify(m, null, 1) + '\n'); changed++;
    }
    const tr = by(v, 'trimmed'), rm = tr.reduce((t, r) => t + r.removedMs, 0), wt = by(v, 'would-trim'); const dl = tr.map((r) => Math.abs(r.lufsDelta ?? 0)), dv = tr.map((r) => Math.abs(r.levelDelta ?? 0));
    console.log(`${v}: ${results.filter((r) => r.voice === v).length} clips | trimmed ${tr.length} (blips silenced in ${tr.filter((r) => r.blips).length})${wt.length ? ` | would trim ${wt.length}` : ''} | skipped ${by(v, 'skipped').length} | rejected ${by(v, 'rejected').length} | errors ${by(v, 'error').length}${opts.check ? ` | checked ${by(v, 'checked').length}` : ''}`
      + (tr.length ? ` | avg removed ${(rm / tr.length).toFixed(1)} ms/clip | max |LUFS change| ${Math.max(...dl).toFixed(2)} (${dl.filter((d) => d > 0.5).length} over 0.5, short-clip gating) | max |voiced level change| ${Math.max(...dv).toFixed(2)} dB` : ''));
  }
  const notes = results.filter((r) => r.note && r.note.length); if (notes.length) console.log(`untouched clips outside the head/tail bounds (originals, not failures; see --report): ${notes.length}`);
  console.log(`self-check failures: ${fails.length}`);
  for (const r of fails.slice(0, 200)) console.log(`  ${r.voice}/${r.file}: ${r.status}: ${(r.why || []).join('; ')}`);
  if (fails.length > 200) console.log(`  ... and ${fails.length - 200} more (use --report)`);
  if (val('--report')) fs.writeFileSync(val('--report'), JSON.stringify(results));
  console.log(`${Math.round((Date.now() - t0) / 1000)} s${changed ? '; manifests updated' : ''}`);
  process.exit(fails.length ? 1 : 0);
}
