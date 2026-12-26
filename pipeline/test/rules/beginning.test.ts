import { describe, expect, test } from "bun:test";
import { beginningOf } from "../../src/rules/scaling.ts";

const rule = { add: 0, each: 0.5, major: 5 };

describe("the skills of a new character", () => {
  const one = [{ attribute: "agility", share: 1 }];
  test.each([
    [1, 1],
    [5, 3],
    [6, 3],
    [7, 4],
    [10, 5],
  ])("start with half of an attribute of %i, rounded up", (points, skill) => {
    expect(beginningOf(rule, one, () => points)).toBe(skill);
  });

  test("follow two attributes where the game mixes them", () => {
    const mix = [
      { attribute: "endurance", share: 2 / 3 },
      { attribute: "strength", share: 1 / 3 },
    ];
    const points: Record<string, number> = { endurance: 5, strength: 6 };
    expect(beginningOf(rule, mix, (id) => points[id]!)).toBe(3);
  });

  test("are never below 1", () => {
    expect(beginningOf({ ...rule, each: 0 }, one, () => 5)).toBe(1);
  });
});
