import type { LevelRule, Position } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";

/** `LevelValue.GetValue`: a level of its own, or that of the cell with an offset, and at least 1. */
export function levelAt(rows: RowIndex, rule: LevelRule, { cell }: Position): number {
  const area = cell === null ? 1 : (rows.cell.get(cell.id)?.level ?? 1);
  return Math.max(rule.fromArea ? area + rule.offset : (rule.fixed ?? 1), 1);
}
