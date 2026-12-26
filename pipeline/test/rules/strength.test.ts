import { describe, expect, test } from "bun:test";
import { PRODUCT_NAME, PUBLIC_BUILDS } from "../../src/snapshot/identity.ts";
import {
  fullAlchemy,
  potionShare,
  rulesRefusal,
  type StrengthRules,
  strengthRules,
} from "../../src/rules/strength.ts";
import { balance } from "../snapshot/support.ts";

const [DEMO] = PUBLIC_BUILDS;
if (DEMO === undefined) throw new Error("There is no public build.");

const rulesOf = (productName: string, spell: number[], least = 0.2): StrengthRules =>
  strengthRules(
    { productName },
    balance([
      { name: "RPGBalance.skillLevelCap", values: [50] },
      { name: "RPGBalance.maxDamageThresholdMult", values: [least] },
      { name: "RPGBalance.spellLevelAttrMult", values: spell },
      { name: "RPGBalance.spellLevelSkillMult", values: spell },
      { name: "RPGBalance.spellLevelMinimumSkillMultiplier", values: [0.4] },
      { name: "RPGBalance.simpleDamageNpcVsNpcMult", values: [0.25] },
      { name: "RPGBalanceLegacy.headDamageMultiplier", values: [3] },
    ]),
  );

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
    expect(rules.spellLevel({ attribute: 5, skill: 25 })).toBeCloseTo(2, 9);
    // More than 10 of an attribute changes nothing.
    expect(rules.spellLevel({ attribute: 14, skill: 50 })).toBeCloseTo(3, 9);
    expect(rules.strongest()).toEqual({ attribute: 10, skill: 50 });
  });

  test("a slate can't be cast below its skill", () => {
    expect(rules.slateBelowSkill).toBeNull();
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
    expect(rules.spellLevel({ attribute: 5, skill: 25 })).toBeCloseTo(0.64, 9);
    expect(rules.strongest()).toEqual({ attribute: 10, skill: 50 });
  });

  test("a slate keeps a part of its strength below its skill", () => {
    expect(rules.slateBelowSkill?.()).toBe(0.4);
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
test("a potion does what its text says from the first Alchemy that is enough", () => {
  const potions = (low: number, high: number) =>
    balance([
      { name: "RPGBalance.skillLevelCap", values: [100] },
      { name: "RPGBalance.potionLevelSkillMult", values: [low, high] },
    ]);
  // The export holds the numbers as the game does, a little beside 0.7 and 1.2.
  expect(fullAlchemy(potions(Math.fround(0.7), Math.fround(1.2)))).toBe(60);
  expect(fullAlchemy(potions(0.5, 1.3))).toBe(63);
  expect(potionShare(potions(0.7, 1.2), 3)).toBeCloseTo(0.715, 9);
});
test("only a build whose rules somebody has read gets pages", () => {
  expect(rulesRefusal(DEMO)).toBeNull();
  expect(rulesRefusal({ ...DEMO, gameVersion: "99.0" })).toContain("99.0");
  expect(rulesRefusal({ ...DEMO, productName: "Ardenfall" })).toContain("Ardenfall");
  expect(() => strengthRules({ productName: "Ardenfall" }, balance([]))).toThrow("Ardenfall");
});
