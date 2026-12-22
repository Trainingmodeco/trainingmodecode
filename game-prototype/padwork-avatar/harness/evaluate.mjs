// Camera-tracking harness, stage 2: score labelled reps with the page's own detection code, before and after.
//   node harness/evaluate.mjs landmarks.json [--labels harness/labels.json] [--page dist/index.html] [--json out.json] [--md out.md]
// The code under test is read out of the page itself: the old rules (cameraPunchContact, classifyDefense, classifyCheck ...)
// from the page's main script, and the new TM-TRACK block (or tools/camera_track.js before it is injected).
// For every labelled rep the harness plays the round as the page would: a cue appears LEAD ms before the rep's peak and stays
// up for the page's window at Normal pace (2100 ms; kicks, knees and spins 2625 ms), cut short 300 ms before the next rep.
//   detected = an accepted strike inside the window; latency = its time minus the rep's peak.
//   false positive = a decoy cue for a different strike (another family, or the other side), placed on the same window,
//   that would have been credited. Idle clips (stance, footwork) get a decoy of every cue every 1.5 s.
// Defence reps: the cue's contact is the rep's peak; the page samples 175..20 ms before contact against a guard read at the cue.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const here = path.dirname(new URL(import.meta.url).pathname);
const labelsFile = opt('--labels', path.join(here, 'labels.json')), pageFile = opt('--page', path.join(here, '../dist/index.html'));
const jsonOut = opt('--json'), mdOut = opt('--md'), setP = opt('--set'), [lmFile] = argv;
const LM = JSON.parse(fs.readFileSync(lmFile, 'utf8')), LABELS = JSON.parse(fs.readFileSync(labelsFile, 'utf8'));
const page = fs.readFileSync(pageFile, 'utf8');

/* ---- the page's code ---- */
function grab(src, name) { // a top-level function or const from the page's main script, by name
  let i = src.search(new RegExp('\\nfunction ' + name + '\\(')); if (i >= 0) { i++; let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); }
  const m = src.match(new RegExp('\\n(const ' + name + '=[^\\n]*)')); if (m) return m[1];
  throw new Error('not in page: ' + name);
}
const main = page.slice(page.indexOf("<script>\n'use strict';"), page.indexOf('<script data-tm="disc">'));
const OLD = ['clamp', 'SIDE', 'REQUIRED', 'sub', 'norm', 'mid', 'wrap', 'angle', 'yaw', 'visible', 'inFrame', 'features', 'isStraight', 'STRAIGHT_CENTER_LIMIT',
  'HAND_LANDMARKS', 'contain', 'screenPunch', 'targetDistance', 'cameraPunchContact', 'CORE', 'defensePose', 'classifyDefense', 'kneeReading', 'classifyCheck', 'matchStrike', 'movement', 'delta'];
const oldCtx = vm.createContext({ Math, Number, Object, Array, Infinity, NaN, isFinite });
vm.runInContext(OLD.map(n => grab(main, n)).join('\n') + '\n;this.old={features,screenPunch,cameraPunchContact,defensePose,classifyDefense,kneeReading,classifyCheck,inFrame,matchStrike,REQUIRED};', oldCtx);
const old = oldCtx.old;
const block = page.match(/<script data-tm="track">([\s\S]*?)<\/script>/);
const newSrc = block ? block[1] : fs.readFileSync(path.join(here, '../tools/camera_track.js'), 'utf8');
const newCtx = vm.createContext({ Math, Number, Object, Array, Infinity, NaN, isFinite, console });
vm.runInContext(newSrc + '\n;this.T=TMTrackCore;', newCtx);
const T = newCtx.T;
if (setP) for (const kv of setP.split(',')) { const [k, v] = kv.split('='); T.P[k] = +v; } // tuning sweeps: --set minCutoff=1,beta=.3

/* ---- helpers ---- */
const KICKY = /KICK|KNEE|TEEP|SPINNING/;
const windowFor = name => KICKY.test(name) ? 2625 : 2100, LEAD = 700;
const clipData = name => LM.clips.find(c => c.clip === name);
const asLm = f => f.lm ? f.lm.map(p => ({ x: p[0], y: p[1], z: p[2], visibility: p[3], presence: 1 })) : null;
const asW = f => f.wl ? f.wl.map(p => ({ x: p[0], y: p[1], z: p[2] })) : null;
const ARM = n => !/KICK|KNEE|TEEP/.test(n);
const DISC_CUES = {
  boxing: ['JAB', 'CROSS', 'HOOK', 'REAR HOOK', 'LEAD UPPERCUT', 'REAR UPPERCUT', 'BODY', 'LEAD OVERHAND', 'REAR OVERHAND', 'LEAD BODY HOOK'],
  kick: ['JAB', 'CROSS', 'HOOK', 'LEAD UPPERCUT', 'REAR UPPERCUT', 'LEAD TEEP', 'REAR TEEP', 'LEAD LOW KICK', 'REAR LOW KICK', 'LEAD BODY KICK', 'REAR BODY KICK', 'LEAD HIGH KICK', 'REAR HIGH KICK', 'LEAD KNEE', 'REAR KNEE', 'LEAD ELBOW', 'REAR ELBOW']
};
/* Which cue a labelled rep answers, given its anatomical side and the clip's lead side. */
function cueSide(name, lead) { const leadish = /^(JAB|HOOK|LEAD|BODY HOOK)/.test(name) && !/REAR/.test(name); return leadish ? lead : lead === 'L' ? 'R' : 'L'; }
const same = (a, b) => { const fa = T.family(a), fb = T.family(b); return fa && fb && fa.kind === fb.kind && fa.types.some(t => fb.types.includes(t)); };

/* ---- run the new tracker over a clip once ---- */
function newEvents(c) {
  const tr = T.create(), asp = c.size[0] / c.size[1], evs = [], frames = [];
  for (const f of c.frames) { const e = tr.push({ t: f.t, lm: f.lm, wl: f.wl, aspect: asp }); evs.push(...e); frames.push({ t: f.t, check: T.checkReading(tr.state) }); }
  return { evs, frames };
}
/* ---- the old punch rule, with the target put where the punching fist is at the rep's peak ('ideal aim'); a decoy asks
   whether the OTHER hand would have been credited on that same target ---- */
function oldPunch(c, rep, side, name, from, to, aimSide = side) {
  const dims = [c.size[0], c.size[1], 390, 700];
  const F = c.frames, peak = F.reduce((b, f) => Math.abs(f.t - rep.t) < Math.abs(b.t - rep.t) ? f : b);
  const hp = f => { const l = asLm(f), w = asW(f); if (!l) return null; const ok = l.map((p, i) => old.inFrame(p, i)); return old.screenPunch(l, side, dims, old.features(w, ok), f.t); };
  /* the target: the fist position in the 120 ms around the peak that is furthest from the guard */
  const hpA = f => { const l = asLm(f), w = asW(f); if (!l) return null; const ok = l.map((p, i) => old.inFrame(p, i)); return old.screenPunch(l, aimSide, dims, old.features(w, ok), f.t); };
  const guardF = F.filter(f => f.t <= from).at(-1) || F[0], g = hpA(guardF);
  let tgt = null, best = -1; for (const f of F) { if (Math.abs(f.t - rep.t) > 150) continue; const h = hpA(f); if (h && g) { const d = Math.hypot(h.x - g.x, h.y - g.y); if (d > best) { best = d; tgt = h; } } }
  if (!tgt) return { untracked: true };
  const r = /JAB|CROSS/.test(name) ? 54 * .94 : 54; const target = { x: tgt.x, y: tgt.y, r };
  let base = null, prev = null;
  for (const f of F) { if (f.t < from || f.t > to) continue; const h = hp(f); if (!h) continue; base ??= h; if (prev && f.t - prev.now <= 135) { const r2 = old.cameraPunchContact(name, base, prev, h, target); if (r2.contact) return { hit: true, t: f.t }; } else base = h; prev = h; }
  return { hit: false };
}
function oldDefense(c, rep, kind, sideSign) {
  const asp = c.size[0] / c.size[1], F = c.frames, cueAt = rep.t - 1200, vp = f => { const l = asLm(f), w = asW(f); if (!l) return null; const ok = l.map((p, i) => old.inFrame(p, i)); return old.defensePose(l, old.features(w, ok), ok, asp); };
  const baseF = F.filter(f => f.t <= cueAt).at(-1) || F[0], base = vp(baseF);
  let s = null; for (const f of F) if (f.t >= rep.t - 175 && f.t <= rep.t - 20) { const p = vp(f); if (p) s = old.classifyDefense(kind, sideSign, p, base); }
  return { base: !!base, result: s };
}
function oldCheck(c, rep, side) {
  const F = c.frames, cueAt = rep.t - 1100, read = f => { const l = asLm(f), w = asW(f); if (!l) return null; const ok = l.map((p, i) => old.inFrame(p, i)); return old.kneeReading(old.features(w, ok)); };
  const baseF = F.filter(f => f.t <= cueAt).at(-1) || F[0], base = read(baseF); let s = null, seen = false;
  for (const f of F) if (f.t >= rep.t - 175 && f.t <= rep.t - 20) { const r = read(f); if (r && base) { seen = true; s = old.classifyCheck(side, r, base); } }
  return { seen, result: s };
}
function newCheck(run, rep, side) {
  const base = run.frames.filter(f => f.t <= rep.t - 1100).at(-1)?.check; let s = null, seen = false;
  for (const f of run.frames) if (f.t >= rep.t - 175 && f.t <= rep.t - 20 && f.check && base) { seen = true; s = T.classifyCheck(side, f.check, base); }
  return { seen, result: s };
}

/* ---- score ---- */
const rows = {}, add = (k, field, n = 1) => { rows[k] ??= { clips: new Set(), reps: 0, oldHit: 0, oldUntracked: 0, newHit: 0, oldLat: [], newLat: [], decoys: 0, oldFP: 0, newFP: 0, oldDecoys: 0, confusion: {}, oldApplies: false }; rows[k][field] += n; return rows[k]; };
const sidesOf = s => s === 'any' ? ['L', 'R'] : [s];
function acc(name, side, e) {
  if (name === 'ANY KICK') return e.kind === 'leg' && (side === 'any' || e.side === side) && /^kick|^teep/.test(e.type);
  return sidesOf(side).some(s => T.accepts(name, s, e));
}
const DEFENSE = /^(SLIP|DUCK|BLOCK|COVER|CHECK)/;
const detail = [];
for (const [clip, L] of Object.entries(LABELS)) {
  if (clip.startsWith('_')) continue;
  const c = clipData(clip); if (!c) { console.error('no landmarks for', clip); continue; }
  const run = newEvents(c), disc = L.disc || 'boxing', tag = (L.source || '').startsWith('stylised') ? ' · stylised' : '', unc = L.unconfirmed ? ' · unconfirmed' : '';
  const reps = L.reps.map(r => ({ t: r[0], name: r[1], side: r[2] })).sort((a, b) => a.t - b.t);
  reps.forEach((rep, i) => {
    const key = rep.name + tag + unc, row = add(key, 'reps'); row.clips.add(clip);
    const nextT = reps[i + 1]?.t ?? Infinity, from = rep.t - LEAD, to = Math.min(from + windowFor(rep.name), nextT - 300);
    if (DEFENSE.test(rep.name)) {
      const kind = rep.name.split(' ')[0].toLowerCase();
      if (kind === 'check') {
        row.oldApplies = true;
        const o = sidesOf(rep.side).map(s => oldCheck(c, rep, s)), n = sidesOf(rep.side).map(s => newCheck(run, rep, s));
        if (o.some(x => x.result === 'check')) { row.oldHit++; row.newHit++; } if (!o.some(x => x.seen)) row.oldUntracked++; // the page keeps its own check rule; n = the image-landmark alternative (detail only)
        if (rep.side !== 'any') { row.decoys++; row.oldDecoys++; const os = rep.side === 'L' ? 'R' : 'L'; if (oldCheck(c, rep, os).result === 'check') { row.oldFP++; row.newFP++; } }
        detail.push({ clip, t: rep.t, name: rep.name, old: o.map(x => x.result).join('/'), imageCheckAlternative: n.map(x => x.result).join('/') });
      } else {
        row.oldApplies = true;
        const sideSign = /LEFT/.test(rep.name) ? -1 : 1, o = oldDefense(c, rep, kind, sideSign), good = { slip: ['outside'], duck: ['duck'], block: ['block'], cover: ['cover'] }[kind] || [];
        if (good.includes(o.result)) { row.oldHit++; row.newHit++; } if (!o.base) row.oldUntracked++;
        for (const [dk, ds] of [['duck', -1], ['block', -1], ['cover', -sideSign], ['slip', -sideSign]]) { if (dk === kind) continue; row.decoys++; row.oldDecoys++; const d = oldDefense(c, rep, dk, ds).result; if (d && d !== 'inside' && d !== 'late') { row.oldFP++; row.newFP++; } }
        detail.push({ clip, t: rep.t, name: rep.name, old: o.result });
      }
      return;
    }
    const kindWanted = ARM(rep.name) ? 'arm' : 'leg';
    const hitE = run.evs.find(e => e.t >= from && e.t <= to && acc(rep.name, rep.side, e));
    const any = run.evs.filter(e => e.t >= from && e.t <= to && (rep.side === 'any' || e.side === rep.side) && e.kind === kindWanted);
    for (const e of any) row.confusion[e.type] = (row.confusion[e.type] || 0) + 1;
    if (hitE) { row.newHit++; row.newLat.push(hitE.t - rep.t); }
    let o = { hit: false };
    const oldRule = disc === 'boxing' && /^(JAB|CROSS|HOOK|REAR HOOK|LEAD UPPERCUT|REAR UPPERCUT|BODY)$/.test(rep.name); // cues the old camera round had
    if (oldRule) { row.oldApplies = true; for (const s of sidesOf(rep.side)) { o = oldPunch(c, rep, s, rep.name, from, to); if (o.hit) break; } if (o.hit) { row.oldHit++; row.oldLat.push(o.t - rep.t); } if (o.untracked) row.oldUntracked++; }
    const fam = rep.name === 'ANY KICK' ? null : T.family(rep.name);
    for (const d of DISC_CUES[disc === 'boxing' ? 'boxing' : 'kick']) for (const ds of ['L', 'R']) {
      const fd = T.family(d), sameFam = rep.name === 'ANY KICK' ? fd.kind === 'leg' && fd.types.some(t => /^kick|^teep/.test(t)) : fam && fd.kind === fam.kind && fd.types.some(t => fam.types.includes(t));
      if (sameFam && (rep.side === 'any' || ds === rep.side)) continue;
      row.decoys++;
      if (run.evs.some(e => e.t >= from && e.t <= to && T.accepts(d, ds, e))) row.newFP++;
      if (oldRule && /^(JAB|CROSS|HOOK|REAR HOOK|LEAD UPPERCUT|REAR UPPERCUT|BODY)$/.test(d) && rep.side !== 'any' && ds !== rep.side && !sameFam) { row.oldDecoys++; if (oldPunch(c, rep, ds, d, from, to, rep.side).hit) row.oldFP++; }
    }
    detail.push({ clip, t: rep.t, name: rep.name, side: rep.side, new: hitE ? hitE.type + '@' + (hitE.t - rep.t) : 'miss', types: any.map(e => e.side + ':' + e.type + '@' + (e.t - rep.t)).join(','), old: oldRule ? (o.hit ? 'hit' : o.untracked ? 'untracked' : 'miss') : 'n/a' });
  });
  if (L.kind === 'idle') {
    const row = add('(idle: stance and bounce)', 'reps', 0); row.clips.add(clip);
    const end = Math.min(L.to ?? Infinity, c.frames.at(-1).t) - 1500, ex = L.exclude || [];
    for (let t = 1000; t < end; t += 1500) {
      if (ex.some(([a, b]) => t + 2625 > a && t < b)) continue;
      for (const d of DISC_CUES.kick.concat(DISC_CUES.boxing)) for (const ds of ['L', 'R']) { row.decoys++; if (run.evs.some(e => e.t >= t && e.t <= t + windowFor(d) && T.accepts(d, ds, e))) row.newFP++; }
    }
  }
}
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '—', med = a => { if (!a.length) return '—'; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] + ' ms'; };
const table = Object.entries(rows).map(([k, r]) => ({ strike: k, clips: r.clips.size, reps: r.reps, before: !r.reps ? '—' : r.oldApplies ? `${r.oldHit} (${pct(r.oldHit, r.reps)})` : 'no camera', beforeUntracked: r.oldUntracked,
  beforeFP: r.oldApplies && r.oldDecoys ? `${r.oldFP} / ${r.oldDecoys}` : '—', after: r.reps ? `${r.newHit} (${pct(r.newHit, r.reps)})` : '—', afterMissed: r.reps - r.newHit, afterFP: `${r.newFP} / ${r.decoys} (${pct(r.newFP, r.decoys)})`,
  latencyBefore: med(r.oldLat), latencyAfter: med(r.newLat), shapesSeen: Object.entries(r.confusion).map(([t, n]) => t + ':' + n).join(' ') }));
const md = ['| strike | clips | reps | before: detected | before: false pos. / decoys | after: detected | after: missed | after: false pos. / decoys | latency before | latency after | shapes seen (after) |',
  '|---|---|---|---|---|---|---|---|---|---|---|', ...table.map(r => `| ${r.strike} | ${r.clips} | ${r.reps} | ${r.before} | ${r.beforeFP} | ${r.after} | ${r.afterMissed} | ${r.afterFP} | ${r.latencyBefore} | ${r.latencyAfter} | ${r.shapesSeen} |`)].join('\n');
console.log(md);
const tot = Object.values(rows).reduce((a, r) => ({ reps: a.reps + r.reps, newHit: a.newHit + r.newHit, oldHit: a.oldHit + r.oldHit, newFP: a.newFP + r.newFP, decoys: a.decoys + r.decoys }), { reps: 0, newHit: 0, oldHit: 0, newFP: 0, decoys: 0 });
console.log(`\nTOTAL reps ${tot.reps}: before ${tot.oldHit} (${pct(tot.oldHit, tot.reps)}), after ${tot.newHit} (${pct(tot.newHit, tot.reps)}); after false positives ${tot.newFP}/${tot.decoys} (${pct(tot.newFP, tot.decoys)})`);
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ model: LM.tier, machine: LM.machine, table, total: tot, detail }, null, 1));
if (mdOut) fs.writeFileSync(mdOut, md + '\n');
