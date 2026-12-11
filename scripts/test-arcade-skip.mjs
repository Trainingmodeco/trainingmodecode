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
import * as bank from '../components/training-mode/data/arcadeBank.js';
import * as outcome from '../components/training-mode/data/arcadeOutcome.js';
import { addFitModeSession, addFightFocusSession, loadStats } from '../components/training-mode/data/userStats.js';

const { blockCredit, failedStageReason } = bank;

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
ok(failedStageReason({ valid: 2, total: 4 }) === '2 of 4 tasks counted.', 'partial credit reason: just the count (the headline says STAGE NOT CLEARED)');
ok(failedStageReason({ valid: 1, total: 4 }) === '1 of 4 tasks counted.' && !/not cleared/i.test(failedStageReason({ valid: 1, total: 4 })), 'banked: the reason does not repeat the headline');
ok(failedStageReason({ valid: 0, total: 4 }) === 'Stage not cleared: no task counted. No XP awarded.', 'nothing banked: the wording is unchanged');
ok(/no task counted/.test(failedStageReason({ valid: 0, total: 4 })) && /No XP/.test(failedStageReason({ valid: 0, total: 4 })), 'no credit keeps "No XP awarded"');
ok(!/No XP/i.test(failedStageReason({ valid: 1, total: 4 })), 'partial credit never says "No XP"');
ok(/no task counted/.test(failedStageReason()), 'no counts at all reads as no credit');

// --- The wiring ---
const player = read('ArcadeSessionPlayer.jsx');
ok(/import \{ blockCredit, failedStageReason[^}]*\} from '\.\/data\/arcadeBank'/.test(player), 'the player uses data/arcadeBank');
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
ok(/(result\?\.xpEarned > 0|banked) && \([\s\S]*?\+\{result\.xpEarned\} XP FOR THE TASKS DONE/.test(vfs), 'the not-cleared screen shows the XP banked when there is some');
ok(!/NO XP AWARDED/.test(vfs), 'the not-cleared screen has no fixed NO XP line');

// ===== Commit 2: restore keeps credit, an ended stage is not restorable, once-only bank, copy =====

// --- 1. A restore mid-stage seeds the saved verdicts (IntegritySession.seedStatuses) ---
const restoreFromSave = bank.restoreFromSave || (() => ({ statuses: null, banked: null }));
const hasSeed = typeof IntegritySession.prototype.seedStatuses === 'function';
ok(hasSeed && typeof IntegritySession.prototype.finishedStatuses === 'function', 'IntegritySession has seedStatuses / finishedStatuses');
// What the player does on a restore: a new session, the saved verdicts seeded
// (when the save lines up), then the current task's own unit.
function restored(save, before, total, inSecondBlock = false) {
  const sx = new IntegritySession('trainingArcade', total, MODE_RULES.trainingArcade);
  const back = restoreFromSave(save, before, inSecondBlock);
  let banked = { valid: 0, total: 0, xp: 0 };
  if (hasSeed && back.statuses && sx.seedStatuses(back.statuses) === back.statuses.length && back.banked) banked = back.banked;
  return { sx, banked };
}
const finished = (sx) => (hasSeed ? sx.finishedStatuses() : []);
{
  // An honest 4-task run split by a restore after task 1.
  const a = runBlock([done()], new IntegritySession('trainingArcade', 4, MODE_RULES.trainingArcade));
  const save = { currentBlock: 'fit', taskIdx: 1, timer: 0, currentSet: 1, doneStatuses: finished(a), banked: { valid: 0, total: 0, xp: 0 } };
  ok(JSON.stringify(JSON.parse(JSON.stringify(save)).doneStatuses) === JSON.stringify([VALIDITY.VALID]), 'the save keeps one plain verdict per finished task');
  const { sx } = restored(JSON.parse(JSON.stringify(save)), 1, 4);
  runBlock([done(), done(), done()], sx);
  const cr = blockCredit(sx.units, 4);
  ok(cr.valid === 4 && cr.all, `honest run split by a restore: 4 of 4, block marker (got ${cr.valid})`);
  ok(isStageFullyValid(sx), 'honest run split by a restore: the stage can clear (units.length reaches totalUnits)');
}
{
  // A task skipped, then the app killed: the skip comes back as a skip.
  const a = runBlock([done(), skip()], new IntegritySession('trainingArcade', 4, MODE_RULES.trainingArcade));
  const { sx } = restored({ doneStatuses: finished(a) }, 2, 4);
  ok(sx.units.length === 2 && sx.units[1]?.validityStatus === VALIDITY.SKIPPED, 'a saved SKIPPED stays SKIPPED after a restore');
  runBlock([done(), done()], sx);
  const cr = blockCredit(sx.units, 4);
  ok(cr.valid === 3 && !cr.all && !isStageFullyValid(sx), 'skip + kill + restore: 3 of 4, no marker, no clear (a skip never turns VALID)');
}
for (const st of [VALIDITY.TOO_FAST, VALIDITY.EXPIRED, VALIDITY.SUSPICIOUS]) {
  const { sx } = restored({ doneStatuses: [VALIDITY.VALID, st] }, 2, 4);
  ok(sx.units[1]?.validityStatus === st && sx.validCount() === 1, `a saved ${st} stays ${st}`);
}
{
  // An old save (no doneStatuses): today's conservative rule.
  const { sx } = restored({ currentBlock: 'fit', taskIdx: 1, timer: 0, currentSet: 1 }, 1, 4);
  ok(sx.units.length === 0, 'an old save without the field seeds nothing');
  runBlock([done(), done(), done()], sx);
  ok(blockCredit(sx.units, 4).valid === 3 && !isStageFullyValid(sx), 'old save: the 3 tasks after the restore pay, the stage does not clear');
}
ok(restoreFromSave({ doneStatuses: [VALIDITY.VALID] }, 2, false).statuses === null, 'a save that does not line up (1 verdict, 2 tasks behind) restores nothing');
ok(restoreFromSave({ doneStatuses: [] }, 0, false).statuses === null, 'a restore at the first task restores nothing');
ok(restoreFromSave(null, 2, false).statuses === null && restoreFromSave(undefined, 2, false).banked === null, 'no save: nothing');
if (hasSeed) {
  const sx = new IntegritySession('trainingArcade', 4, MODE_RULES.trainingArcade);
  ok(sx.seedStatuses([VALIDITY.VALID, VALIDITY.INCOMPLETE]) === 0 && sx.units.length === 0, 'seedStatuses never takes an INCOMPLETE');
  ok(sx.seedStatuses([VALIDITY.VALID, 'done']) === 0 && sx.units.length === 0, 'seedStatuses never takes an unknown value');
  ok(sx.seedStatuses([1, 2, 3, 4, 5].map(() => VALIDITY.VALID)) === 0, 'seedStatuses never seeds more than the stage has');
  ok(sx.seedStatuses('valid') === 0 && sx.seedStatuses(undefined) === 0, 'seedStatuses ignores a non-list');
  ok(sx.seedStatuses([VALIDITY.SKIPPED, VALIDITY.VALID]) === 2 && sx.units.every((u) => u.completedAt) && sx.finishedStatuses().join() === 'skipped,valid',
    'seedStatuses restores exactly the saved verdicts, finished, in order');
} else { ok(false, 'seedStatuses missing (5 checks)'); }
{
  // "both" mode: a restore in block 2 keeps block 1's verdicts and its banked tally.
  const a = runBlock([done(), skip(), done(), done()], new IntegritySession('trainingArcade', 7, MODE_RULES.trainingArcade));
  const save = { currentBlock: 'fight', taskIdx: 1, doneStatuses: [...finished(a), VALIDITY.VALID], banked: { valid: 3, total: 4, xp: 45 } };
  const { sx, banked } = restored(save, 4 + 1, 7, true);
  runBlock([done(), done()], sx);
  ok(blockCredit(sx.units, 3).all && banked.xp === 45 && banked.valid === 3, 'both mode: a restore in block 2 keeps block 1\'s tally (+45) and pays block 2 in full');
  ok(!isStageFullyValid(sx), 'both mode: block 1\'s saved skip still keeps the stage from clearing');
  ok(restoreFromSave(save, 5, false).banked === null, 'a restore in block 1 never restores a banked tally');
}

// Wiring: the player saves the verdicts and seeds them back once.
const p2 = read('ArcadeSessionPlayer.jsx');
const h2 = p2.slice(p2.indexOf('function handleCompleteTask()'), p2.indexOf('function handleNextSet()'));
const retry2 = p2.slice(p2.indexOf('const handleRetryStage'), p2.indexOf('const tasks = useMemo'));
ok(/onStateChange\(\{[\s\S]{0,300}doneStatuses,[\s\S]{0,80}banked: bankedRef\.current/.test(p2), 'the autosave carries the finished verdicts and the banked tally');
ok(/setDoneStatuses\(integrityRef\.current\?\.finishedStatuses\(\) \|\| \[\]\);/.test(h2), 'each finished task updates the saved verdicts');
ok(/const restoreRef = useRef\(initialResumeData \|\| null\);/.test(p2) && /const saved = restoreRef\.current;\s*restoreRef\.current = null;/.test(p2)
  && /seedStatuses\(back\.statuses\)/.test(p2), 'a restore seeds the saved verdicts once (a retry starts clean)');
ok(/new IntegritySession\('trainingArcade', stageTaskCount,/.test(p2), 'the integrity session counts every task of the stage');
ok(/setDoneStatuses\(\[\]\);/.test(retry2), 'a retry clears the saved verdicts');

// --- 2. A banked stage is not restorable ---
const finalBranch = h2.slice(h2.indexOf('if (secondBlock && currentBlock === firstBlock)'));
ok(/\} else \{\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*onRunEnded\?\.\(true\);/.test(finalBranch) && finalBranch.indexOf('onRunEnded?.(true)') < finalBranch.indexOf('isStageFullyValid('),
  'the stage\'s last bank tells the app the run ended, before either result screen');
ok(/onRunEnded\?\.\(false\);/.test(retry2), 'RETRY STAGE makes the run live (restorable) again');
ok(/const handleBenchmarkComplete = useCallback\(\(result\) => \{\s*onRunEnded\?\.\(true\);/.test(p2), 'the benchmark result ends the run too');
const router = read('ScreenRouter.jsx');
ok(/<ArcadeSessionPlayer [^\n]*onRunEnded=\{actions\.arcadeRunEnded\}/.test(router), 'the router hands the player arcadeRunEnded');
const app = read('App.jsx');
ok(/arcadeRunEnded: \(ended\) => \{\s*if \(ended\) endSessionFor\('arcade_session'\);\s*else if \(endedScreenRef\.current === 'arcade_session'\) endedScreenRef\.current = null;/.test(app),
  'arcadeRunEnded ends the session through endSessionFor (drops the stash, stops the saver) and a retry undoes it');
const snapFn = app.slice(app.indexOf('const buildSessionSnapshot'), app.indexOf('const buildSessionSnapshot') + 700);
ok(/if \(endedScreenRef\.current && endedScreenRef\.current === screen\) return null;/.test(snapFn), 'an ended session gives no snapshot (no stash, no resume banner from Home)');
ok(/goArcadeComplete: \(\) => \{ endSessionFor\(screen\);/.test(app), 'Return to Arcade still ends the session');

// --- 3. Once-only bank ---
ok(/function handleCompleteTask\(\) \{\s*\/\/[^\n]*\n\s*if \(blockBankedRef\.current\) return;/.test(p2), 'handleCompleteTask returns at once after its block banked');
const fb = h2.slice(h2.indexOf('if (taskIdx + 1 >= tasks.length)'));
ok(fb.indexOf('blockBankedRef.current = true;') > 0 && fb.indexOf('blockBankedRef.current = true;') < fb.indexOf('blockCredit('), 'the guard is set before the block banks');
ok(/\} else \{\s*blockBankedRef\.current = false;\s*integrityRef\.current\?\.startUnit\('hybrid'\);/.test(h2), 'the next task clears the guard');
const second2 = p2.slice(p2.indexOf('function handleStartSecondBlock()'), p2.indexOf('function handleSaveForLater()'));
ok(/blockBankedRef\.current = false;/.test(second2) && /blockBankedRef\.current = false;/.test(retry2), 'block 2 and a retry clear the guard');

// --- 4. The partial-credit screen's copy ---
const ov2 = read('ArcadeStageClearOverlay.jsx');
const vf2 = ov2.slice(ov2.indexOf('function ValidationFailedScreen'), ov2.indexOf('// ─── ROUTER'));
ok(/const banked = result\?\.xpEarned > 0;/.test(vf2) && /\{banked \? 'STAGE NOT CLEARED' : 'VALIDATION FAILED'\}/.test(vf2), 'XP banked: STAGE NOT CLEARED; nothing banked: VALIDATION FAILED');
const reasonStyle = (vf2.match(/<div style=\{\{([^}]*)\}\}>\s*\{result\?\.reason/) || [])[1] || '';
const fs2 = Number((reasonStyle.match(/fontSize: (\d+)/) || [])[1]);
ok(fs2 >= 14 && fs2 <= 16 && !/color: C\.muted/.test(reasonStyle), `the reason line reads at arm's length (${fs2} px, not muted grey)`);

// --- 5. The stage clock across a restore ---
{
  const { stageElapsedMs, stageClockResume, savedStageElapsedMs, stageElapsedSeconds, stageClockStart, STAGE_CLOCK_RETRY, STAGE_CLOCK_MAX_MS } = outcome;
  ok(typeof stageClockResume === 'function' && typeof stageElapsedMs === 'function' && typeof savedStageElapsedMs === 'function', 'arcadeOutcome has stageClockResume, stageElapsedMs and savedStageElapsedMs');
  const now = 1_800_000_000_000;
  const MIN = 60_000;
  if (typeof stageClockResume === 'function' && typeof stageElapsedMs === 'function' && typeof savedStageElapsedMs === 'function') {
    ok(stageElapsedMs(now - 30 * MIN, now) === 30 * MIN, 'elapsed: 30 minutes since the start');
    ok(stageElapsedMs(null, now) === null, 'elapsed: no clock gives null');
    ok(stageClockResume(30 * MIN, now) === now - 30 * MIN, 'restore with 30 min elapsed: the start is 30 min earlier');
    // R16: cadence 1 valid, 30 minutes, kill, restore, the rest + a 31 min cardio (about 34 min after the restore).
    const start = stageClockResume(30 * MIN, now);
    const clear = now + 34 * MIN + 16_000;
    ok(stageElapsedSeconds(start, clear) === (64 * 60 + 16), `R16: the time counts the 30 minutes before the kill (${stageElapsedSeconds(start, clear)} s)`);
    ok(stageClockStart(start, now + 1) === start, 'the briefing (or anything else calling stageClockStart) keeps the restored start');
    ok(stageClockResume(undefined, now) === now, 'old save without the field: the clock starts at the restore');
    ok(stageClockResume(null, now) === now, 'a save made before the briefing (null): starts at the restore');
    ok(stageClockResume(NaN, now) === now, 'NaN: 0');
    ok(stageClockResume(-5000, now) === now, 'negative: 0');
    ok(stageClockResume(13 * 60 * MIN, now) === now, 'over 12 hours: 0');
    ok(stageClockResume(Infinity, now) === now, 'Infinity: 0');
    ok(stageClockResume('1800000', now) === now, 'a string: 0');
    ok(stageClockResume(STAGE_CLOCK_MAX_MS, now) === now - STAGE_CLOCK_MAX_MS, 'exactly 12 hours is kept');
    // The save carries the clock's START and App stamps savedAt, so the elapsed time is current at the stash
    // however long the player went without a report (R16: 30 minutes inside one cadence task).
    const rec = JSON.parse(JSON.stringify({ clockStartedAt: now - 30 * MIN, savedAt: now, doneStatuses: ['valid'] }));
    ok(savedStageElapsedMs(rec) === 30 * MIN, 'a stash made 30 minutes after the start records 30 minutes, with no report in between');
    ok(stageClockResume(savedStageElapsedMs(rec), now + 999 * MIN) === now + 999 * MIN - 30 * MIN, 'the dead time between the stash and the restore is not counted');
    ok(savedStageElapsedMs({ clockStartedAt: now - 5 * MIN, elapsedMs: 80_000 }) === 80_000, 'a save without savedAt falls back to elapsedMs');
    ok(savedStageElapsedMs({ elapsedMs: 80_000 }) === 80_000, 'an older save that carried only elapsedMs is still read');
    ok(savedStageElapsedMs({ clockStartedAt: null, savedAt: now }) === null && savedStageElapsedMs(null) === null && savedStageElapsedMs(undefined) === null && savedStageElapsedMs({}) === null, 'no clock, no save or an empty save: null (the clock starts at the restore)');
    ok(savedStageElapsedMs({ clockStartedAt: now, savedAt: now - 1000 }) === null, 'a stash older than the clock start is ignored');
    ok(stageClockResume(savedStageElapsedMs({ clockStartedAt: 'x', savedAt: now }), now) === now && stageClockResume(savedStageElapsedMs({ clockStartedAt: NaN, savedAt: now }), now) === now, 'bad values: the clock starts at the restore');
    ok(STAGE_CLOCK_RETRY === null && stageElapsedSeconds(STAGE_CLOCK_RETRY, now) === null, 'retry still leaves no clock');
  }
  const p5 = read('ArcadeSessionPlayer.jsx');
  ok(/import \{[^}]*stageClockResume[^}]*savedStageElapsedMs[^}]*\} from '\.\/data\/arcadeOutcome'/.test(p5), 'the player imports the clock helpers');
  ok(/const sessionStartedAtRef = useRef\(initialResumeData\s*\?\s*stageClockResume\(savedStageElapsedMs\(initialResumeData\), Date\.now\(\)\)\s*:\s*initialPaused \? Date\.now\(\) : null\);/.test(p5),
    'a restore resumes the clock from its saved elapsed; a fresh stage has none until the briefing');
  const report = p5.slice(p5.indexOf('onStateChange({'), p5.indexOf('onStateChange({') + 700);
  ok(/clockStartedAt: typeof sessionStartedAtRef\.current === 'number' \? sessionStartedAtRef\.current : null/.test(report), 'the autosave payload carries the stage clock\'s start');
  const appSrc = fs.readFileSync(path.join(ROOT, 'App.jsx'), 'utf8');
  ok(/\{ \.\.\.activeSessionStateRef\.current, savedAt: Date\.now\(\) \}/.test(appSrc), 'App stamps every stash with the time it was made, so the elapsed stage time is current at the stash');
  const deps = (p5.slice(p5.indexOf('onStateChange({')).match(/\}, \[([^\]]*)\]\);/) || [])[1] || '';
  ok(/timer/.test(deps) && !/elapsed|Date/.test(deps), 'the report runs on the player\'s own changes (the clock is taken from the stash time, not from a report)');
  ok(/sessionPhase/.test(deps), 'the report is made again when the briefing ends and the clock starts (a kill inside the first task keeps its clock)');
  const retry5 = p5.slice(p5.indexOf('const handleRetryStage'), p5.indexOf('const tasks = useMemo'));
  ok(/sessionStartedAtRef\.current = STAGE_CLOCK_RETRY;/.test(retry5), 'retry still clears the clock');
}

Date.now = realNow;
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
