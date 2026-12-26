import { describe, expect, test } from "bun:test";
import type { Curve } from "../../src/rules/scaling.ts";
import { derivedAt, grownTo, growthBy, shareOf } from "../../src/rules/scaling.ts";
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

  test("a character with Endurance 3 had 150 health at level 1", () => {
    // `maxHealthAdd`, `maxHealthAddPerLvl`, `maxHealthAttrScale` and `maxHealthAttrMult`
    const health = { attributes: ["endurance"], add: 120, perLevel: 25, share: 0.4, each: 4 };
    expect(derivedAt(health, 1, () => 3)).toBeCloseTo(150, 9);
  });

  test.each([
    [10, 2.5],
    [30, 10],
    [60, 40],
  ])("an armor of 20 left of a hit of %d", (hit, left) => {
    expect(damageAfterArmor(hit, 20)).toBeCloseTo(left, 9);
  });
});
