import { describe, expect, test } from "bun:test";
import { PRODUCT_NAME } from "../../src/snapshot/identity.ts";
import { type CurveName, shareOf, skillForFull } from "../../src/rules/scaling.ts";
import { rulesRefusal, strengthRules } from "../../src/rules/strength.ts";
import { balance } from "../snapshot/support.ts";

const rules = strengthRules(
  balance([
    { name: "RPGBalance.maxDamageThresholdMult", values: [0.2] },
    { name: "RPGBalance.spellLevelAttrMult", values: [0.5, 1.5] },
    { name: "RPGBalance.spellLevelSkillMult", values: [0.5, 1.5] },
    { name: "RPGBalance.spellLevelMinimumSkillMultiplier", values: [0.4] },
    { name: "RPGBalance.simpleDamageNpcVsNpcMult", values: [0.25] },
  ]),
);

const share = (name: CurveName, attribute: number, skill: number, minimum = 0) =>
  shareOf(rules.curve(name), { attribute: "wits", skill: "craft", minimum }, { attribute, skill });

describe("strength", () => {
  test("armor takes a smaller part of a stronger hit", () => {
    expect(rules.damageAfterArmor(60, 40)).toBeCloseTo(36, 9);
    expect(rules.damageAfterArmor(40, 40)).toBeCloseTo(20, 9);
    // 10 of 100 would be left, but a fifth always gets through.
    expect(rules.damageAfterArmor(10, 90)).toBeCloseTo(2, 9);
    expect(rules.damageAfterArmor(10, 0)).toBe(10);
  });

  test("attribute and skill add up for a spell", () => {
    expect(share("spell", 5, 50).times).toBeCloseTo(2, 9);
    // More than 10 of an attribute changes nothing.
    expect(share("spell", 14, 100).times).toBeCloseTo(3, 9);
  });

  test("a slate can't be cast below its skill, so its numbers begin there, and a stave gets weaker", () => {
    expect(rules.curve("slate").tooLow).toBeNull();
    expect(share("slate", 5, 10, 50).times).toBeCloseTo(2, 9);
    expect(share("spell", 5, 50, 60).times).toBeCloseTo(0.8, 9);
  });

  test("a summoned creature does less to others than to a player", () => {
    expect(rules.summonedDamage()).toBe(0.25);
  });
});

test("a potion does what its text says from the first skill that is enough", () => {
  const potion = (low: number, high: number) =>
    ({ attribute: null, skill: [low, high], together: "times", tooLow: 0.5 }) as const;
  // The export holds the numbers as the game does, a little beside 0.7 and 1.2.
  expect(skillForFull(potion(Math.fround(0.7), Math.fround(1.2)), 5)).toBe(60);
  expect(skillForFull(potion(0.5, 1.3), 5)).toBe(63);
  expect(skillForFull(potion(0.2, 0.9), 5)).toBeNull();
});
test("only a build whose rules somebody has read gets pages", () => {
  const build = { productName: PRODUCT_NAME, gameVersion: "99.0", gameAssemblySha256: "aa" };
  expect(rulesRefusal(build)).toContain("99.0");
});
