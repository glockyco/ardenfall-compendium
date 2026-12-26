import { describe, expect, test } from "bun:test";
import { PRODUCT_NAME, PUBLIC_BUILDS } from "../../src/snapshot/identity.ts";
import { type CurveName, shareOf, skillForFull } from "../../src/rules/scaling.ts";
import { rulesRefusal, type StrengthRules, strengthRules } from "../../src/rules/strength.ts";
import { balance } from "../snapshot/support.ts";

const [DEMO] = PUBLIC_BUILDS;
if (DEMO === undefined) throw new Error("There is no public build.");

const rulesOf = (productName: string, spell: number[], least = 0.2): StrengthRules =>
  strengthRules(
    { productName },
    balance([
      { name: "RPGBalance.maxDamageThresholdMult", values: [least] },
      { name: "RPGBalance.spellLevelAttrMult", values: spell },
      { name: "RPGBalance.spellLevelSkillMult", values: spell },
      { name: "RPGBalance.spellLevelMinimumSkillMultiplier", values: [0.4] },
      { name: "RPGBalance.simpleDamageNpcVsNpcMult", values: [0.25] },
      { name: "RPGBalanceLegacy.headDamageMultiplier", values: [3] },
    ]),
  );

const share = (
  rules: StrengthRules,
  name: CurveName,
  attribute: number,
  skill: number,
  minimum = 0,
) =>
  shareOf(rules.curve(name)!, { attribute: "wits", skill: "craft", minimum }, { attribute, skill });

describe("the full game", () => {
  const rules = rulesOf(PRODUCT_NAME, [0.5, 1.5]);

  test("armor takes a smaller part of a stronger hit", () => {
    expect(rules.damageAfterArmor(60, 40)).toBeCloseTo(36, 9);
    expect(rules.damageAfterArmor(40, 40)).toBeCloseTo(20, 9);
    // 10 of 100 would be left, but a fifth always gets through.
    expect(rules.damageAfterArmor(10, 90)).toBeCloseTo(2, 9);
    expect(rules.damageAfterArmor(10, 0)).toBe(10);
  });

  test("attribute and skill add up for a spell", () => {
    expect(share(rules, "spell", 5, 50).times).toBeCloseTo(2, 9);
    // More than 10 of an attribute changes nothing.
    expect(share(rules, "spell", 14, 100).times).toBeCloseTo(3, 9);
  });

  test("a slate can't be cast below its skill, so its numbers begin there, and a stave gets weaker", () => {
    expect(rules.curve("slate")?.tooLow).toBeNull();
    expect(share(rules, "slate", 5, 10, 50).times).toBeCloseTo(2, 9);
    expect(share(rules, "spell", 5, 50, 60).times).toBeCloseTo(0.8, 9);
  });

  test("the shot of a creature does no more to a head", () => {
    expect(rules.headshotOnPlayer).toBeNull();
  });

  test("a summoned creature keeps its health and does less to others than to a player", () => {
    expect(rules.summonedHealth).toBe(1);
    expect(rules.summonedDamage(false)).toBe(0.25);
    expect(rules.summonedDamage(true)).toBe(0.25);
  });
});

describe("the Demo", () => {
  const rules = rulesOf(DEMO.productName, [0.6, 1]);

  test("armor takes its rating off each hit", () => {
    expect(rules.damageAfterArmor(60, 40)).toBeCloseTo(20, 9);
    expect(rules.damageAfterArmor(40, 40)).toBeCloseTo(8, 9);
    expect(rules.damageAfterArmor(10, 0)).toBe(10);
  });

  test("attribute and skill are multiplied for a spell", () => {
    expect(share(rules, "spell", 5, 50).times).toBeCloseTo(0.64, 9);
  });

  test("a slate keeps a part of its strength below its skill", () => {
    expect(share(rules, "slate", 5, 50, 50).times).toBeCloseTo(0.64, 9);
    expect(share(rules, "slate", 5, 50, 51).times).toBeCloseTo(0.256, 9);
  });

  test("nothing has magic armor", () => {
    expect(rules.curve("magicArmor")).toBeNull();
  });

  test("the shot of a creature does more to a head", () => {
    expect(rules.headshotOnPlayer?.()).toBe(3);
  });

  test("a summoned creature has half its health, and nobody knows what its shots do", () => {
    expect(rules.summonedHealth).toBe(0.5);
    expect(rules.summonedDamage(false)).toBe(1);
    expect(rules.summonedDamage(true)).toBeNull();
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
  expect(rulesRefusal(DEMO)).toBeNull();
  expect(rulesRefusal({ ...DEMO, gameVersion: "99.0" })).toContain("99.0");
  expect(rulesRefusal({ ...DEMO, productName: "Ardenfall" })).toContain("Ardenfall");
  expect(() => strengthRules({ productName: "Ardenfall" }, balance([]))).toThrow("Ardenfall");
});
