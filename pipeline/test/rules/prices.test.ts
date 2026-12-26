import { expect, test } from "bun:test";
import { buyingPrice, newCharacter, sellingShares } from "../../src/rules/prices.ts";
import { balance } from "../snapshot/support.ts";

const numbers = (perPoint: number, scale: number) =>
  balance([
    { name: "RPGBalanceLegacy.autoSkillBase", values: [1] },
    { name: "RPGBalanceLegacy.autoSkillMult", values: [perPoint] },
    { name: "RPGBalance.merchantSellValueMult", values: [2] },
    { name: "RPGBalance.merchantBuyValueMult", values: [0.25] },
    { name: "RPGBalance.merchantUnsupportedBuyMult", values: [0.5] },
    { name: "RPGBalance.barterAdd", values: [0.5] },
    { name: "RPGBalance.barterSkillMult", values: [0.125] },
    { name: "RPGBalance.barterSkillAttrScale", values: [scale] },
    { name: "RPGBalance.barterAttrMult", values: [0] },
  ]);

test("a new character has the Speech that Charisma 5 gives, rounded up", () => {
  expect(newCharacter(numbers(0.5, 0))).toEqual({ charisma: 5, speech: 4 });
  expect(newCharacter(numbers(-1, 0)).speech).toBe(1);
});

test("Speech lowers the price, and a low Charisma takes a share of that away", () => {
  const buyer = { speech: 4, charisma: 5 };
  // Barter is 0.5 + 4 * 0.125 = 1, and with the full share of Charisma 0.5 + 0.25 = 0.75.
  expect(buyingPrice(numbers(0, 0), buyer, 30)).toBe(60);
  expect(buyingPrice(numbers(0, 1), buyer, 30)).toBe(80);
});

test("a merchant pays a share of the value, and less of it for what they don't deal in", () => {
  expect(sellingShares(numbers(0, 1), { speech: 4, charisma: 5 })).toEqual({
    own: 0.1875,
    other: 0.09375,
  });
});

test("half a coin rounds to the even number", () => {
  // Barter is 0.5 + 6 * 0.125 = 1.25, so the factor is 1.6.
  const buyer = { speech: 6, charisma: 5 };
  expect(buyingPrice(numbers(0, 0), buyer, 1)).toBe(2);
  // Barter is 0.5 + 28 * 0.125 = 4, so the factor is 0.5.
  const orator = { speech: 28, charisma: 5 };
  expect([1, 3, 5].map((value) => buyingPrice(numbers(0, 0), orator, value))).toEqual([0, 2, 2]);
});
