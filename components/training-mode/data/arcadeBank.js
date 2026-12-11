// What a classic Arcade block banks when its last task ends (ArcadeSessionPlayer).
// Partial credit for the tasks really done, the way Fit Mode pays elsewhere: the
// block's Fit / Fight session counts only its VALID integrity units (a skipped,
// too-fast, expired or suspicious task pays nothing), the finish bonus comes only
// with every task valid, and a block with none valid banks no row at all. The
// stage clear (stage XP, stars, unlock) is a separate, all-or-nothing verdict
// (isStageFullyValid) and is not decided here. Pure, so it is tested without React.
import { VALIDITY } from '../utils/missionIntegrity';

// Each task of a block opens exactly one integrity unit (the first at mount or
// retry, the rest in handleCompleteTask / handleStartSecondBlock), so the block
// is the last `taskCount` units. A session restored mid-block gets the tasks
// done before the restore back from its autosave, each with its own saved
// verdict (IntegritySession.seedStatuses); an older save without them holds
// fewer units, and the tasks before the restore pay nothing.
// → { valid, total, all }: `all` only when every task of the block is valid.
export function blockCredit(units, taskCount) {
  const total = Math.max(0, Math.floor(Number(taskCount)) || 0);
  const block = total > 0 && Array.isArray(units) ? units.slice(-total) : [];
  const valid = block.filter((u) => u?.validityStatus === VALIDITY.VALID).length;
  return { valid, total, all: total > 0 && valid === total };
}

// The VALIDATION FAILED screen's line for a stage that did not clear, from the
// counts banked over its blocks ({ valid, total }). XP is shown on its own line.
// With XP banked the headline already reads STAGE NOT CLEARED, so the line
// gives only the count; with nothing banked (headline VALIDATION FAILED) it
// says the stage was not cleared and that no XP was awarded.
export function failedStageReason({ valid = 0, total = 0 } = {}) {
  if (valid > 0) return `${valid} of ${total} tasks counted.`;
  return `Stage not cleared: no task counted. No XP awarded.`;
}

// A restore mid-stage (ArcadeSessionPlayer): what its autosave kept of the
// tasks finished before it. `before` is how many tasks the restored position
// has behind it (block 1's length when it resumes in block 2, plus its task
// index). The saved verdicts come back only when there is exactly one per
// task behind it; an older save without them, or one that does not line up,
// gives null and those tasks pay nothing (the conservative rule). The banked
// tally of block 1 comes back only for a restore in block 2.
// → { statuses: string[] | null, banked: { valid, total, xp } | null }
export function restoreFromSave(saved, before, inSecondBlock) {
  const list = saved?.doneStatuses;
  if (!Array.isArray(list) || !(before > 0) || list.length !== before) return { statuses: null, banked: null };
  const b = saved.banked;
  const banked = inSecondBlock && b && [b.valid, b.total, b.xp].every(Number.isFinite)
    ? { valid: b.valid, total: b.total, xp: b.xp } : null;
  return { statuses: list.slice(), banked };
}
