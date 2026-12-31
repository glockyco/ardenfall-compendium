import { expect, test } from "bun:test";
import { standingsOf, tradeFactor } from "../../src/rules/standings.ts";
import { DEMO_PRODUCT_NAME } from "../../src/snapshot/identity.ts";
import { balance } from "../snapshot/support.ts";

const numbers = balance([
  { name: "RPGBalance.merchantReputationModifierPositive", values: [0.5] },
  { name: "RPGBalance.merchantReputationModifierNegative", values: [0.8] },
  { name: "RPGBalance.merchantReputationMin", values: [0.4] },
  { name: "RPGBalance.merchantReputationMax", values: [1.25] },
]);

test("a new character pays the plain price, and a standing moves it by its own weight", () => {
  expect(tradeFactor(numbers, 0)).toBe(1);
  expect(tradeFactor(numbers, 100)).toBeCloseTo(1.125);
  expect(tradeFactor(numbers, -100)).toBeCloseTo(0.8);
});

test("a price moves no farther than the game allows", () => {
  expect(tradeFactor(numbers, 390)).toBe(1.25);
  expect(tradeFactor(numbers, -10_000)).toBe(0.4);
});

test("nobody stands at a step that the Demo doesn't have", () => {
  const { steps, passesAt } = standingsOf({ productName: DEMO_PRODUCT_NAME });
  const at = (comparison: string, value: string) =>
    steps.filter((_, step) => passesAt({ comparison, value }, step)).map(({ name }) => name);
  expect(at("EqualTo", "Loved")).toEqual([]);
  expect(at("GreaterThan", "Neutral")).toEqual(["Accepted", "Honored"]);
});

test("a game whose steps nobody has read stops the publication", () => {
  expect(() => standingsOf({ productName: "Some other game" })).toThrow("Some other game");
});
