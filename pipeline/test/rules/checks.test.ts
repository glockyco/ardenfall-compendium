import { expect, test } from "bun:test";
import { checkExperience, checkThreshold, type Difficulty } from "../../src/rules/checks.ts";
import { balance } from "../snapshot/support.ts";

const sample = balance([
  { name: "RPGBalance.levelCap", values: [31] },
  { name: "RPGBalance.range", values: [1, 2] },
]);
const threshold = (level: number, difficulty: Difficulty, isAttribute: boolean) =>
  checkThreshold(sample, { level, difficulty, isAttribute });

test("a skill check grows to two thirds of the level cap in steps of 5", () => {
  // 31 * 2 / 3 is 20.67, so level 10 is 0.484 of the way.
  expect(threshold(10, "low", false)).toBe(15);
  expect(threshold(10, "medium", false)).toBe(30);
  expect(threshold(10, "high", false)).toBe(45);
  expect(threshold(21, "high", false)).toBe(90);
  expect(threshold(60, "high", false)).toBe(90);
});

test("a skill check has a minimum for medium and high", () => {
  expect(threshold(1, "low", false)).toBe(5);
  expect(threshold(1, "medium", false)).toBe(10);
  expect(threshold(1, "high", false)).toBe(20);
});

test("an attribute check runs from the first level to the cap and rounds a half to even", () => {
  expect(threshold(1, "medium", true)).toBe(7);
  expect(threshold(31, "medium", true)).toBe(12);
  expect(threshold(99, "high", true)).toBe(14);
  // Halfway between 7 and 12 is 9.5, and halfway between 9 and 14 is 11.5.
  expect(threshold(16, "medium", true)).toBe(10);
  expect(threshold(16, "high", true)).toBe(12);
  // A tenth of the way is 7.5.
  expect(threshold(4, "medium", true)).toBe(8);
  // Three tenths of the way is 8.5 for medium and 10.5 for high.
  expect(threshold(10, "medium", true)).toBe(8);
  expect(threshold(10, "high", true)).toBe(10);
});

test("a passed check gives one and a half times the number of a skill, and that of an attribute itself", () => {
  const of = (level: number, difficulty: Difficulty, isAttribute: boolean) =>
    checkExperience(sample, { level, stat: { difficulty, isAttribute } });
  // Of 15 and 45, the halves of 22.5 and 67.5 go to the even number.
  expect(of(10, "low", false)).toBe(22);
  expect(of(10, "high", false)).toBe(68);
  expect(of(1, "medium", true)).toBe(7);
  // A check with a number of its own still counts as the fourth difficulty: 120 * 0.484, rounded up to 60.
  expect(of(10, "custom", false)).toBe(90);
  expect(checkExperience(sample, { level: 10, stat: null })).toBe(22);
});

test("a missing level cap stops the calculation", () => {
  expect(() =>
    checkThreshold(balance([]), { level: 1, difficulty: "low", isAttribute: true }),
  ).toThrow("levelCap");
});
