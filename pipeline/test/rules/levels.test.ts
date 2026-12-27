import { expect, test } from "bun:test";
import { levelAt } from "../../src/rules/levels.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { at, WORLD } from "../publish/support.ts";
import { snapshotOf } from "../snapshot/support.ts";

const [field, ...others] = WORLD.cells!;
const rowsWith = (level: number | null) =>
  indexSnapshot(snapshotOf({ ...WORLD, cells: [{ ...field!, level: level as number }, ...others] }))
    .rows;
const byArea = { fromArea: true, offset: 2, fixed: null };

test("a level follows the area, and an area without a cell counts as the first", () => {
  expect(levelAt(rowsWith(4), byArea, at())).toBe(6);
  expect(levelAt(rowsWith(4), byArea, { ...at(), cell: null })).toBe(3);
  expect(levelAt(rowsWith(4), { ...byArea, offset: -9 }, at())).toBe(1);
});

test("a level that the export doesn't know stops the run", () => {
  expect(() => levelAt(rowsWith(null), byArea, at())).toThrow("no level for the cell field");
  expect(() => levelAt(rowsWith(4), { fromArea: false, offset: 0, fixed: null }, at())).toThrow(
    "neither a level nor an area",
  );
});
