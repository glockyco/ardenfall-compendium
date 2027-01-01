import { expect, test } from "bun:test";
import { levelAt, levelsOf } from "../../src/rules/levels.ts";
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

test("one strong cave doesn't stretch the levels of most enemies in a region", () => {
  const some = (level: number, count: number) => ({ level, count });
  expect(levelsOf([some(12, 1), some(3, 10), some(4, 12), some(1, 3)])).toEqual({
    all: { from: 1, to: 12 },
    most: { from: 3, to: 4 },
  });
  // Two groups of one size are both told.
  expect(levelsOf([some(3, 5), some(5, 5)]).most).toEqual({ from: 3, to: 5 });
});
