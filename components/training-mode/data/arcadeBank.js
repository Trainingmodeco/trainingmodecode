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
// is the last `taskCount` units. A session restored mid-block holds fewer: the
// tasks done before the restore have no unit and are not paid twice.
// → { valid, total, all }: `all` only when every task of the block is valid.
export function blockCredit(units, taskCount) {
  const total = Math.max(0, Math.floor(Number(taskCount)) || 0);
  const block = total > 0 && Array.isArray(units) ? units.slice(-total) : [];
  const valid = block.filter((u) => u?.validityStatus === VALIDITY.VALID).length;
  return { valid, total, all: total > 0 && valid === total };
}

// The VALIDATION FAILED screen's line for a stage that did not clear, from the
// counts banked over its blocks ({ valid, total }). XP is shown on its own line.
export function failedStageReason({ valid = 0, total = 0 } = {}) {
  if (valid > 0) return `Stage not cleared: ${valid} of ${total} tasks counted.`;
  return `Stage not cleared: no task counted. No XP awarded.`;
}
