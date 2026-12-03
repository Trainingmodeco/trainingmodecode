#!/usr/bin/env node
// clone-test.mjs: the owner's "match Claude's voice" test (2026-12-03). Clone a coach voice on ElevenLabs from a ~100 s sample made of the
// bank's own whole-sentence takes, then say whole lines as ONE generated take each, so they can be judged by ear against the bank.
//
//   node clone-test.mjs --voice female|male --sample <sample.mp3> --lines <lines.json [{id,text}]> --out <dir> [--model eleven_multilingual_v2]
//        [--voice-id <id>]   reuse a voice already cloned (skips the upload)
//   Writes <out>/<id>-<voice>-<tag>.mp3 (44.1 kHz, set to -16 LUFS like the bank) and <out>/<voice>-clone.json ({voice_id, chars, lines}).
//
// The API key is never in this file: it comes from ELEVENLABS_API_KEY, or in a cloud session from the environment's network secret for
// api.elevenlabs.io, which the proxy adds in place of the placeholder. Cost is by characters, printed per line. Needs the owner's confirmation that they have the right to clone both voices.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import * as readline from 'node:readline';
const argv = process.argv.slice(2); const flag = (n, d = null) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const voice = flag('--voice'); const sample = flag('--sample'); const linesF = flag('--lines'); const out = flag('--out'); const model = flag('--model', 'eleven_multilingual_v2'); const tag = flag('--tag', 'C');
if (!voice || !linesF || !out || (!sample && !flag('--voice-id'))) { process.stderr.write('usage: clone-test.mjs --voice female|male --sample <mp3> --lines <json> --out <dir> [--model m] [--voice-id id] [--tag C]\n'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
// On a laptop the key comes from ELEVENLABS_API_KEY, or the script asks for it with the typing hidden; in a cloud session the proxy
// replaces the placeholder. The key reaches curl on stdin (-H @-), never on its command line, so an error message cannot print it.
const askHidden = (q) => new Promise((res) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = (s) => { if (s.startsWith(q)) process.stdout.write(q); };
  rl.question(q, (a) => { rl.close(); process.stdout.write('\n'); res(a.trim()); });
});
const HOST = 'https://api.elevenlabs.io';
const KEY = process.env.ELEVENLABS_API_KEY || (process.stdin.isTTY ? await askHidden('ElevenLabs key (hidden): ') : 'placeholder');
const curl = (args) => execFileSync('curl', ['-sS', '--fail-with-body', '--max-time', '120', '-H', '@-', ...args], { input: `xi-api-key: ${KEY}\n`, maxBuffer: 1e8 });
let voiceId = flag('--voice-id');
if (!voiceId) {
  const r = JSON.parse(curl(['-X', 'POST', `${HOST}/v1/voices/add`, '--form-string', `name=coach-${voice}-test`, '--form-string', 'description=coach voice test clone', '-F', `files=@${sample}`]).toString());
  voiceId = r.voice_id; if (!voiceId) throw new Error('no voice_id: ' + JSON.stringify(r));
}
const lines = JSON.parse(fs.readFileSync(linesF, 'utf8')); const done = [];
for (const l of lines) {
  const raw = path.join(out, `${l.id}-${voice}-${tag}.raw.mp3`); const dst = path.join(out, `${l.id}-${voice}-${tag}.mp3`);
  const body = JSON.stringify({ text: l.text, model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.85, style: 0.15, use_speaker_boost: true } });
  fs.writeFileSync(raw, curl(['-X', 'POST', `${HOST}/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, '-H', 'Content-Type: application/json', '-d', body]));
  // -16 LUFS like the bank, then 50 ms of lead and 150 ms of tail so a line starts and ends clean
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=7,adelay=50:all=1,apad=pad_dur=0.15', '-c:a', 'libmp3lame', '-b:a', '96k', '-ar', '44100', '-ac', '1', dst]); fs.unlinkSync(raw);
  done.push({ id: l.id, chars: l.text.length, seconds: +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], { encoding: 'utf8' }).trim() });
}
const res = { voice, voice_id: voiceId, model, chars: done.reduce((a, d) => a + d.chars, 0), lines: done };
fs.writeFileSync(path.join(out, `${voice}-clone.json`), JSON.stringify(res, null, 1)); process.stdout.write(JSON.stringify(res) + '\n');
