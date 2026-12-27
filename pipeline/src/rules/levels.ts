import type { Balance, LevelRule, Position } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";
import { balanceNumber } from "./checks.ts";

/** `LevelValue.GetValue`: a level of its own, or that of the cell with an offset, and at least 1. */
export function levelAt(rows: RowIndex, rule: LevelRule, { cell }: Position): number {
  return Math.max(rule.fromArea ? areaLevel(rows, cell) + rule.offset : fixedLevel(rule), 1);
}

/** The game counts an area without a cell of its own as level 1. */
function areaLevel(rows: RowIndex, cell: Position["cell"]): number {
  if (cell === null) return 1;
  const level = rows.cell.get(cell.id)?.level;
  if (level == null) throw new Error(`The export has no level for the cell ${cell.id}.`);
  return level;
}

function fixedLevel({ fixed }: LevelRule): number {
  if (fixed === null)
    throw new Error("The export has neither a level nor an area to take it from.");
  return fixed;
}

/**
 * How many points of a level one skill takes at most, and one that the player made a major skill. `ModifyStatsUI`
 * asks for these numbers when its window has `enableSkillUpgradeMaxDelta`, and that of a new level has it in both games.
 */
export const risesOf = (balance: Balance): { readonly skill: number; readonly major: number } => ({
  skill: balanceNumber(balance, "RPGBalanceLegacy.levelUpSkillMaxDelta"),
  major: balanceNumber(balance, "RPGBalanceLegacy.levelUpMajorSkillMaxDelta"),
});
