import { describe, expect, test } from "bun:test";
import type { Curve } from "../../src/rules/scaling.ts";
import {
  derivedAt,
  grownTo,
  growthBy,
  lockChance,
  mixedAt,
  shareOf,
} from "../../src/rules/scaling.ts";

// What a scripted character measured in the public build 0.0.10.91 on 25 and 26 December 2026, against the balance of
// that build. These methods of `StatCalculations` are the same in 0.8.3.22, so a change of the formulas here has to give
// the same numbers. The build knew no help of an attribute with a lock.
const float = Math.fround;

describe("measured in the game", () => {
  test("a potion of 150 health gave 107 at Alchemy 3", () => {
    const curve: Curve = {
      attribute: null,
      skill: [float(0.7), float(1.2)],
      together: "plus",
      tooLow: 0.5,
    };
    const share = shareOf(
      curve,
      { attribute: null, skill: "alchemy", minimum: 0 },
      { attribute: 5, skill: 3 },
    );
    expect(Math.floor(grownTo(growthBy([0, 150]), share))).toBe(107);
  });

  // `add`, `perLevel`, `share` and `each` of the balance, with the points and what the game gave at level 1.
  test.each([
    ["Health", 120, 25, 0.4, 4, "whole", { 1: 140, 3: 150, 10: 185 }],
    ["Mana", 90, 40, 0.5, 5, "whole", { 1: 117, 10: 180 }],
    ["Carry weight", 70, 6, float(0.3), float(3.09), "up", { 1: 78, 10: 107 }],
  ] as const)("%s at level 1", (_, add, perLevel, share, each, round, measured) => {
    const rule = { attributes: ["own"], add, perLevel, share, each, round };
    for (const [points, value] of Object.entries(measured))
      expect(derivedAt(rule, 1, () => Number(points))).toBe(value);
  });
  test.each([
    [
      "running",
      { add: 1.9, perSkill: 0.005, perAttribute: 0.01, share: 0.4 },
      [1.92, 1.962, 2.015],
    ],
    ["dodging", { add: 8, perSkill: 0.1, perAttribute: 0.3, share: 0.5 }, [8.465, 9.725, 11.3]],
  ] as const)("the speed of %s at Agility 1, 5 and 10 with Athletics 3", (_, rule, measured) => {
    [1, 5, 10].forEach((agility, at) =>
      expect(mixedAt(rule, 3, agility)).toBeCloseTo(measured[at]!, 2),
    );
  });

  // At Thievery 1, 3, 8, 10, 15, 16, 20, 30 and 31. Ten tries at 16 all opened a Very Easy lock.
  test.each([
    ["Very Easy", [1, 0.3], [15, 0.8], 0, [0.38, 0.38, 0.58, 0.68, 0.88, 1, 1, 1, 1]],
    ["Easy", [10, 0.2], [30, 0.8], 0.05, [0, 0, 0, 0.28, 0.38, 0.38, 0.58, 0.88, 1]],
    ["Medium", [25, 0.2], [55, 0.8], 0, [0, 0, 0, 0, 0, 0, 0, 0.38, 0.38]],
  ] as const)("the chance to pick a lock that is %s", (name, low, high, below, measured) => {
    const level = {
      name,
      from: { skill: low[0], chance: float(low[1]) },
      to: { skill: high[0], chance: float(high[1]) },
      below: float(below),
      helped: 1,
    };
    const locks = { skill: "thievery", attribute: null, most: 10, levels: [level], step: float(0.1), hidden: float(0.08) }; // prettier-ignore
    const chances = [1, 3, 8, 10, 15, 16, 20, 30, 31].map((skill) => lockChance(locks, level, skill, 5)); // prettier-ignore
    chances.forEach(({ shown, real }, at) => {
      expect(real).toBeCloseTo(measured[at]!, 5);
      // The game showed 8 points less each time, except for what always or never opens.
      const isSure = measured[at] === 0 || measured[at] === 1;
      expect(shown).toBeCloseTo(isSure ? measured[at]! : measured[at]! - 0.08, 5);
    });
  });
});
