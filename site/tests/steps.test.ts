import { describe, expect, test } from "bun:test";
import { together } from "../src/lib/full/character/starts.ts";
import { stepsOf } from "../src/lib/full/character/steps.ts";

describe("the skills in a table of growth", () => {
  test("a short game shows what its characters reach", () => {
    expect(stepsOf([], [3, 8], 38)).toEqual([3, 5, 8, 10, 15, 20, 30, 40]);
  });
  test("a long one goes to the last point", () => {
    expect(stepsOf([], [3], 100)).toEqual([3, 25, 50, 75, 100]);
  });
  test("what an item asks for has a row, also when it is out of reach", () => {
    expect(stepsOf([{ minimum: 12 }, { minimum: 75 }], [3], 38)).toEqual([3, 5, 10, 12, 15, 20, 30, 40, 75]); // prettier-ignore
  });
  test("the reader's own skill has a row, however high it is", () => {
    expect(stepsOf([], [3, 64], 38)).toContain(64);
  });
});

test("what begins at the same points stands in one line, and everything else keeps its own", () => {
  expect(together(["At 6: Mana 152 instead of 145", "At 6: +1 Alchemy"])).toEqual([
    "At 6: Mana 152 instead of 145, +1 Alchemy",
  ]);
  expect(together(["At 6: Prices 3% lower", "At 7: +1 Speech"])).toHaveLength(2);
  expect(together([null, "Stealth makes you harder to see."])).toEqual([
    "Stealth makes you harder to see.",
  ]);
});
