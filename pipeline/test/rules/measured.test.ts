import { describe, expect, test } from "bun:test";
import type { Curve } from "../../src/rules/scaling.ts";
import {
  derivedAt,
  grownTo,
  growthBy,
  lockChance,
  mixedAt,
  pocketChance,
  shareOf,
} from "../../src/rules/scaling.ts";
import { strengthRules } from "../../src/rules/strength.ts";
import { PUBLIC_BUILDS } from "../../src/snapshot/identity.ts";
import { balance } from "../snapshot/support.ts";

// What a scripted character measured in the Demo 0.0.10.91 on 25 and 26 December 2026, against the balance of that
// build. A change of the formulas has to give the same numbers.
const [DEMO] = PUBLIC_BUILDS;
if (DEMO === undefined) throw new Error("There is no public build.");
const float = Math.fround;
const { curve, damageAfterArmor } = strengthRules(
  DEMO,
  balance([
    { name: "RPGBalance.potionLevelSkillMult", values: [float(0.7), float(1.2)] },
    { name: "RPGBalance.potionLevelMinimumSkillMultiplier", values: [0.5] },
    { name: "RPGBalance.spellLevelAttrMult", values: [0.5, 1] },
    { name: "RPGBalance.spellLevelSkillMult", values: [0.5, 1] },
    { name: "RPGBalance.spellLevelMinimumSkillMultiplier", values: [0.5] },
    { name: "RPGBalance.maxDamageThresholdMult", values: [0.25] },
  ]),
);
const of = (name: "potion" | "slate"): Curve => curve(name)!;
const NEW = { attribute: 5, skill: 3 };

describe("measured in the Demo", () => {
  test("a potion of 150 health gave 107 at Alchemy 3", () => {
    const health = growthBy([0, 150]);
    const share = shareOf(of("potion"), { attribute: null, skill: "alchemy", minimum: 0 }, NEW);
    expect(Math.floor(grownTo(health, share))).toBe(107);
  });

  test.each([5, 15, 40, 75])(
    "a slate that asks for %d was cast at half its level one point below",
    (minimum) => {
      const scale = { attribute: "intelligence", skill: "elemental_magic", minimum };
      const at = (skill: number) => shareOf(of("slate"), scale, { attribute: 5, skill }).times;
      const lessSkill = (0.5 + (0.5 * (minimum - 1)) / 100) / (0.5 + (0.5 * minimum) / 100);
      expect(at(minimum - 1) / at(minimum)).toBeCloseTo(0.5 * lessSkill, 9);
    },
  );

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
  test("Stamina at level 1 with Strength 5 and Agility 1, 5 and 10", () => {
    const rule = { attributes: ["agility", "strength"], add: 100, perLevel: 5, share: 0.5, each: 2, round: "whole" } as const; // prettier-ignore
    const at = (agility: number) => derivedAt(rule, 1, (id) => (id === "agility" ? agility : 5));
    expect([1, 5, 10].map(at)).toEqual([109, 114, 118]);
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

  test("the chance to pickpocket Iago's Key from him at Thievery 5 and Agility 4", () => {
    const pockets = {
      skill: "thievery",
      attribute: "agility",
      helps: false,
      add: -0.04,
      target: [0.5, 1],
      weight: [0.05, 0.01],
      value: [1, 0.1],
      bySkill: [-0.1, 0.8],
      byAttribute: [-0.1, 0.3],
    } as const;
    const chance = pocketChance(pockets, { level: 5, weight: 0.1, value: 0 }, 5, 4);
    expect(Math.round(chance * 100)).toBe(92);
  });

  test.each([
    [10, 2.5],
    [30, 10],
    [60, 40],
  ])("an armor of 20 left of a hit of %d", (hit, left) => {
    expect(damageAfterArmor(hit, 20)).toBeCloseTo(left, 9);
  });
});
