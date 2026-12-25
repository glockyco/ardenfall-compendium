import { describe, expect, test } from "bun:test";
import { PRODUCT_NAME, PUBLIC_BUILDS } from "../../src/snapshot/identity.ts";
import { rulesRefusal, type StrengthRules, strengthRules } from "../../src/rules/strength.ts";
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

  test("attribute and skill add up for a spell, whose text is for nobody's skill", () => {
    expect(rules.spellLevel({ attribute: 5, skill: 25 })).toBeCloseTo(2, 9);
    // More than 10 of an attribute changes nothing.
    expect(rules.spellLevel({ attribute: 14, skill: 50 })).toBeCloseTo(3, 9);
    expect(rules.spellTextIsFor()).toEqual({ attribute: 0, skill: 0 });
  });

  test("a slate can't be cast below its skill", () => {
    expect(rules.slateBelowSkill).toBeNull();
  });
});

describe("the Demo", () => {
  const rules = rulesOf(DEMO.productName, [0.6, 1]);

  test("armor takes its rating off each hit", () => {
    expect(rules.damageAfterArmor(60, 40)).toBeCloseTo(20, 9);
    expect(rules.damageAfterArmor(40, 40)).toBeCloseTo(8, 9);
    expect(rules.damageAfterArmor(10, 0)).toBe(10);
  });

  test("attribute and skill are multiplied for a spell, whose text is for the best character", () => {
    expect(rules.spellLevel({ attribute: 5, skill: 25 })).toBeCloseTo(0.64, 9);
    expect(rules.spellTextIsFor()).toEqual({ attribute: 10, skill: 50 });
  });

  test("a slate keeps a part of its strength below its skill", () => {
    expect(rules.slateBelowSkill?.()).toBe(0.4);
  });
});

test("a balance for which no character casts a spell as written stops the pages", () => {
  expect(() => rulesOf(PRODUCT_NAME, [0.7, 1.5]).spellTextIsFor()).toThrow("as written");
});

test("only a build whose rules somebody has read gets pages", () => {
  expect(rulesRefusal(DEMO)).toBeNull();
  expect(rulesRefusal({ ...DEMO, gameVersion: "99.0" })).toContain("99.0");
  expect(rulesRefusal({ ...DEMO, productName: "Ardenfall" })).toContain("Ardenfall");
  expect(() => strengthRules({ productName: "Ardenfall" }, balance([]))).toThrow("Ardenfall");
});
