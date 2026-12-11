#!/usr/bin/env node
// A classic Arcade block banks only the tasks really done (owner's decision, 2026-12-11).
// It used to bank a full n-of-n Fit / Fight session (+30 bonus) and the block marker on its last
// task BEFORE the integrity verdict, so a stage of four SKIPPED tasks paid 90 XP under a screen
// reading "No XP Awarded". Now the block's session counts its VALID units (data/arcadeBank), a
// block with none banks no row, and the stage clear stays all-or-nothing. The main cardio's unit
// follows the cardio player's own verdict (missionIntegrity completeUnit({ verdict })), so a
// cardio ended "too fast" no longer clears a stage and an honest 30-minute one no longer expires.
// The rules run on IntegritySession with a stubbed clock; the wiring is checked in the source.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IntegritySession, MODE_RULES, VALIDITY, isStageFullyValid } from '../components/training-mode/utils/missionIntegrity.js';
import { blockCredit, failedStageReason } from '../components/training-mode/data/arcadeBank.js';
import { addFitModeSession, addFightFocusSession, loadStats } from '../components/training-mode/data/userStats.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components', 'training-mode');
let pass = 0; let fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('FAIL', m); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// A stubbed clock: the integrity session reads Date.now only.
const realNow = Date.now;
let clock = 1_700_000_000_000;
Date.now = () => clock;
const wait = (s) => { clock += Math.round(s * 1000); };

// Runs a block the way ArcadeSessionPlayer does: the first unit opens at mount, each later task
// opens one when the previous closes (and handleStartSecondBlock for a second block), so every
// task opens exactly one unit. A step is { secs, skip?, verdict? }.
function runBlock(steps, session = new IntegritySession('trainingArcade', steps.length, MODE_RULES.trainingArcade)) {
  steps.forEach((st) => {
    session.startUnit('hybrid');
    wait(st.secs);
    if (st.skip) session.skipUnit();
    session.recordAction('complete');
    session.completeUnit(typeof st.verdict === 'boolean' ? { verdict: st.verdict } : undefined);
  });
  return session;
}
const done = (secs = 60) => ({ secs });
const skip = (secs = 20) => ({ secs, skip: true });

// --- blockCredit on real units ---
let s = runBlock([done(), done(), done(), done()]);
let c = blockCredit(s.units, 4);
ok(c.valid === 4 && c.total === 4 && c.all === true, 'all four done: 4 of 4, all');
ok(isStageFullyValid(s), 'all four done: the stage verdict passes');

s = runBlock([skip(), skip(), skip(), skip()]);
c = blockCredit(s.units, 4);
ok(c.valid === 0 && c.all === false, 'all four skipped: 0 valid');
ok(s.units.every((u) => u.validityStatus === VALIDITY.SKIPPED), 'all four skipped: units are SKIPPED');
ok(!isStageFullyValid(s), 'all four skipped: the stage does not clear');

s = runBlock([skip(), skip(), skip(), done()]);
c = blockCredit(s.units, 4);
ok(c.valid === 1 && c.total === 4 && !c.all, '3 skipped + 1 valid: 1 of 4');

s = runBlock([done(), { secs: 5 }, done(), done()]);
c = blockCredit(s.units, 4);
ok(s.units[1].validityStatus === VALIDITY.TOO_FAST && c.valid === 3 && !c.all, 'one task under 12 s: TOO_FAST, 3 of 4');

s = runBlock([done(), done(), done(), { secs: 1300 }]);
c = blockCredit(s.units, 4);
ok(s.units[3].validityStatus === VALIDITY.EXPIRED && c.valid === 3, 'a non-cardio unit past 1200 s still EXPIRES: 3 of 4');

// Two blocks ("both" mode): each block is the last taskCount units only.
s = runBlock([skip(), skip()]);
s.totalUnits = 4;
runBlock([done(), done()], s); // second block opens its own first unit (handleStartSecondBlock)
ok(s.units.length === 4, 'two blocks: one unit per task');
c = blockCredit(s.units, 2);
ok(c.valid === 2 && c.all, 'second block of two: only its own units count');
ok(blockCredit(s.units.slice(0, 2), 2).valid === 0, 'first block of two: its skips count 0');

// A session restored mid-block holds fewer units than tasks: never more than it ran.
s = runBlock([done(), done()]);
c = blockCredit(s.units, 4);
ok(c.valid === 2 && c.total === 4 && !c.all, 'restored mid-block: pays the 2 tasks run on this mount, not all 4');

ok(blockCredit(undefined, 4).valid === 0 && blockCredit([], 0).all === false, 'no units / no tasks: nothing, never "all"');

// --- What a block banks, on a throwaway storage (15 per Fit task, +30 only for all) ---
{
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, writable: true,
    value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  });
  // The player's rule: bank addFitModeSession(valid, total) only when valid > 0.
  const bank = (credit, block = 'fit') => (credit.valid > 0
    ? (block === 'fit' ? addFitModeSession(credit.valid, credit.total, undefined, { arcade: true })
      : addFightFocusSession(credit.valid, credit.total, { arcade: true }))
    : 0);
  ok(bank(blockCredit(runBlock([skip(), skip(), skip(), skip()]).units, 4)) === 0, '0 valid banks 0 XP');
  ok(loadStats().sessions.length === 0 && loadStats().xp === 0, '0 valid banks no row at all');
  const one = bank(blockCredit(runBlock([skip(), skip(), skip(), done()]).units, 4));
  ok(one === 15, `1 of 4 banks 15 XP, no bonus (got ${one})`);
  const row = loadStats().sessions[0];
  ok(row && row.completedCount === 1 && row.totalCount === 4 && row.arcade === true, '1 of 4: the row says 1 of 4, arcade');
  const full = bank(blockCredit(runBlock([done(), done(), done(), done()]).units, 4));
  ok(full === 90, `all valid banks the full session as before: 90 (got ${full})`);
  const fight = bank(blockCredit(runBlock([done(), skip()]).units, 2), 'fight');
  ok(fight === 20, `fight block 1 of 2 banks 20, no bonus (got ${fight})`);
  delete globalThis.localStorage;
}

// --- The main cardio's verdict ---
s = runBlock([done(), done(), done(), { secs: 20, verdict: false }]);
ok(s.units[3].validityStatus === VALIDITY.TOO_FAST, 'cardio valid:false is TOO_FAST even at 20 s (in the 12-1200 s window)');
ok(!isStageFullyValid(s), 'cardio ended too fast: the stage does not clear (it used to)');
s = runBlock([done(), done(), done(), { secs: 600, verdict: false }]);
ok(s.units[3].validityStatus === VALIDITY.TOO_FAST, 'cardio valid:false at 10 min is still not valid');
s = runBlock([done(), done(), done(), { secs: 31 * 60, verdict: true }]);
ok(s.units[3].validityStatus === VALIDITY.VALID, 'cardio valid:true past 1200 s stays VALID (it used to EXPIRE)');
ok(isStageFullyValid(s), 'honest 31-minute cardio: the stage clears');
s = runBlock([done(), done(), done(), { secs: 50 * 60, verdict: true }]);
ok(s.units[3].validityStatus === VALIDITY.VALID, 'cardio valid:true at 50 min (stage 6 target) is VALID');
s = runBlock([done(), done(), done(), { secs: 20, skip: true, verdict: true }]);
ok(s.units[3].validityStatus === VALIDITY.SKIPPED, 'SKIP CARDIO stays SKIPPED (completeUnit after a skip changes nothing)');
{
  const sx = new IntegritySession('trainingArcade', 1, MODE_RULES.trainingArcade);
  sx.startUnit('hybrid');
  wait(0.1); sx.recordAction('complete'); sx.recordAction('complete'); sx.recordAction('complete'); sx.recordAction('complete');
  wait(25 * 60);
  sx.completeUnit({ verdict: true });
  ok(sx.units[0].validityStatus === VALIDITY.SUSPICIOUS, 'a SUSPICIOUS unit stays suspicious whatever the verdict');
}
// Without a verdict every unit is judged exactly as before.
for (const [secs, want] of [[5, VALIDITY.TOO_FAST], [12, VALIDITY.VALID], [600, VALIDITY.VALID], [1200, VALIDITY.VALID], [1201, VALIDITY.EXPIRED]]) {
  const sx = runBlock([{ secs }]);
  ok(sx.units[0].validityStatus === want, `no verdict, ${secs} s: ${want}`);
}
for (const mode of ['quickMission', 'fightFocus', 'combatConditioning']) {
  const sx = new IntegritySession(mode, 1, MODE_RULES[mode]);
  sx.startUnit(); wait(2); sx.completeUnit();
  ok(sx.units[0].validityStatus === VALIDITY.TOO_FAST, `${mode}: unchanged (2 s is TOO_FAST)`);
}

// --- The screen copy ---
ok(failedStageReason({ valid: 2, total: 4 }) === 'Stage not cleared: 2 of 4 tasks counted.', 'partial credit reason');
ok(/no task counted/.test(failedStageReason({ valid: 0, total: 4 })) && /No XP/.test(failedStageReason({ valid: 0, total: 4 })), 'no credit keeps "No XP awarded"');
ok(!/No XP/i.test(failedStageReason({ valid: 1, total: 4 })), 'partial credit never says "No XP"');
ok(/no task counted/.test(failedStageReason()), 'no counts at all reads as no credit');

// --- The wiring ---
const player = read('ArcadeSessionPlayer.jsx');
ok(/import \{ blockCredit, failedStageReason \} from '\.\/data\/arcadeBank'/.test(player), 'the player uses data/arcadeBank');
ok(!/No XP/i.test(player), 'the player no longer hard-codes "No XP Awarded"');
const handle = player.slice(player.indexOf('function handleCompleteTask()'), player.indexOf('function handleNextSet()'));
ok(handle.length > 100, 'handleCompleteTask found');
const count = (re) => (player.match(re) || []).length;
ok(count(/addFitModeSession\(/g) === 1 && count(/addFightFocusSession\(/g) === 1 && count(/markBlockComplete\(/g) === 1,
  'one call each of addFitModeSession / addFightFocusSession / markBlockComplete in the player');
ok(/const credit = blockCredit\(integrityRef\.current\?\.units, tasks\.length\);/.test(handle), 'the block\'s credit comes from blockCredit');
ok(/if \(credit\.all\) markBlockComplete\(series\.id, stage\.id, currentBlock\);/.test(handle), 'the block marker only when every task is valid');
ok(/if \(credit\.valid > 0\) \{[\s\S]*?addFitModeSession\(credit\.valid, credit\.total, undefined, \{ arcade: true \}\)[\s\S]*?addFightFocusSession\(credit\.valid, credit\.total, \{ arcade: true \}\)[\s\S]*?\}/.test(handle),
  'a block banks its valid tasks only, and nothing when none is valid');
ok(!/addFitModeSession\(tasks\.length, tasks\.length/.test(player) && !/addFightFocusSession\(tasks\.length, tasks\.length/.test(player), 'no full n-of-n bank left');
ok(handle.indexOf('blockCredit(') < handle.indexOf('isStageFullyValid('), 'credit is counted before the stage verdict, from the same units');
const invalidBranch = handle.slice(handle.indexOf('} else {', handle.indexOf('if (stageValid)')));
ok(!/completeStage\(/.test(invalidBranch), 'the not-cleared branch never calls completeStage');
ok(/reason: failedStageReason\(bankedRef\.current\)/.test(invalidBranch) && /xpEarned: bankedRef\.current\.xp/.test(invalidBranch) && /invalid: true/.test(invalidBranch),
  'the not-cleared screen gets the counted tasks and the XP really banked');
ok(/const cardioVerdict = isMainCardio && typeof cardioResult\?\.valid === 'boolean' \? cardioResult\.valid : undefined;/.test(handle)
  && /integrityRef\.current\?\.completeUnit\(\{ verdict: cardioVerdict \}\)/.test(handle), 'the main cardio\'s unit follows the cardio player\'s verdict');
ok(/bankedRef\.current = \{ valid: 0, total: 0, xp: 0 \};/.test(player.slice(player.indexOf('handleRetryStage'))), 'a retry starts its banked tally at zero');
ok(/<button onClick=\{\(\) => \{ integrityRef\.current\?\.skipUnit\(\); handleCompleteTask\(\); \}\}[\s\S]{0,400}<SkipForward size=\{12\}\/> Skip/.test(player),
  'the generic Skip button marks its task skipped (else it would be paid as done)');
const overlay = read('ArcadeStageClearOverlay.jsx');
const vfs = overlay.slice(overlay.indexOf('function ValidationFailedScreen'), overlay.indexOf('// ─── ROUTER'));
ok(/result\?\.xpEarned > 0 && \([\s\S]*?\+\{result\.xpEarned\} XP FOR THE TASKS DONE/.test(vfs), 'the not-cleared screen shows the XP banked when there is some');
ok(!/NO XP AWARDED/.test(vfs), 'the not-cleared screen has no fixed NO XP line');

Date.now = realNow;
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
