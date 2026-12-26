import type { Balance, LevelRule, Position } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";
import { balanceNumber } from "./checks.ts";

/** `LevelValue.GetValue`: a level of its own, or that of the cell with an offset, and at least 1. */
export function levelAt(rows: RowIndex, rule: LevelRule, { cell }: Position): number {
  const area = cell === null ? 1 : (rows.cell.get(cell.id)?.level ?? 1);
  return Math.max(rule.fromArea ? area + rule.offset : (rule.fixed ?? 1), 1);
}

/**
 * How many points of a level one skill takes at most, and one that the player made a major skill. `ModifyStatsUI`
 * asks for these numbers when its window has `enableSkillUpgradeMaxDelta`, and that of a new level has it in both games.
 */
export const risesOf = (balance: Balance): { readonly skill: number; readonly major: number } => ({
  skill: balanceNumber(balance, "RPGBalanceLegacy.levelUpSkillMaxDelta"),
  major: balanceNumber(balance, "RPGBalanceLegacy.levelUpMajorSkillMaxDelta"),
});
