import { expect, test } from "bun:test";
import { together } from "../src/lib/full/character/starts.ts";
import { stepsOf } from "../src/lib/full/character/steps.ts";

test("a table of growth ends at what a character can reach", () => {
  expect(stepsOf([], [3], 100).at(-1)).toBe(100);
  // A short game ends long before the last point.
  expect(stepsOf([], [3], 38).at(-1)).toBeWithin(38, 50);
});

test("what an item asks for and the reader's own skill have a row, also out of reach", () => {
  const steps = stepsOf([{ minimum: 12 }, { minimum: 75 }], [3, 64], 38);
  for (const step of [3, 12, 64, 75]) expect(steps).toContain(step);
  expect(steps).toEqual([...new Set(steps)].toSorted((a, b) => a - b));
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
