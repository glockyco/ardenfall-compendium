import { expect, test } from "bun:test";
import {
  askingPrice,
  buyingPrice,
  dealsIn,
  newCharacter,
  payingOf,
  sellingPrice,
  sellingShare,
} from "../../src/rules/prices.ts";
import { balance, item, itemRef } from "../snapshot/support.ts";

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

test("a merchant asks less from someone with much Charisma, because they like them more", () => {
  const rule = {
    ...{ add: 1, perSkill: 0, perAttribute: 0, share: 0, asks: 3 },
    opinion: { perCharisma: 8, neutral: 5, better: 0.2, worse: 0.7, least: 0.1, most: 1.2 },
  };
  const asked = [5, 10, 0].map((charisma) => askingPrice(rule, { speech: 3, charisma }, 100));
  // Opinions of 0, 40 and -40, which divide the price by 1, 1.02 and 0.93.
  expect(asked).toEqual([300, 294, 323]);
});

test("a merchant pays a share of the value, and less of it for what they don't deal in", () => {
  const rule = payingOf(numbers(0, 1));
  const shares = [true, false].map((isOwn) =>
    sellingShare(rule, { speech: 4, charisma: 5 }, isOwn),
  );
  expect(shares).toEqual([0.1875, 0.09375]);
});

test("what one gets is what the merchants of the Demo paid when it was played", () => {
  const demo = { add: 0.8, perSkill: 0.005, perAttribute: 0.03, share: 0.4, pays: 0.3, paysOther: 0.5 }; // prettier-ignore
  const paid = (isOwn: boolean, ...values: number[]) =>
    values.map((value) => sellingPrice(demo, { speech: 3, charisma: 5 }, value, isOwn));
  expect(paid(true, 500, 200, 100, 50, 30)).toEqual([144, 58, 29, 14, 9]);
  expect(paid(false, 500, 200, 100, 50, 30)).toEqual([72, 29, 14, 7, 4]);
});

test("a merchant deals in an item and in everything that inherits from it", () => {
  const potions = item("potions", {});
  const strong = item("strong", { parent: itemRef("potions") });
  const luck = item("luck", { parent: itemRef("strong") });
  const cup = item("cup", {});
  const rows = new Map([potions, strong, luck, cup].map((row) => [row.id, row]));
  const deals = (...kinds: (string[] | null)[]) =>
    [luck, cup].map((one) =>
      dealsIn({ trades: kinds.map((ids) => ({ only: ids?.map(itemRef) ?? null })) }, one, (id) =>
        rows.get(id),
      ),
    );
  expect(deals(["potions"])).toEqual([true, false]);
  expect(deals(["strong"], ["cup"])).toEqual([true, true]);
  // Without kinds, and with one that names no item, a merchant deals in everything.
  expect(deals()).toEqual([true, true]);
  expect(deals(null)).toEqual([true, true]);
  // The items of the kind are gone from the game, so it covers nothing.
  expect(deals([])).toEqual([false, false]);
  expect(deals([], ["potions"])).toEqual([true, false]);
});

test("half a coin rounds to the even number", () => {
  // Barter is 0.5 + 6 * 0.125 = 1.25, so the factor is 1.6.
  const buyer = { speech: 6, charisma: 5 };
  expect(buyingPrice(numbers(0, 0), buyer, 1)).toBe(2);
  // Barter is 0.5 + 28 * 0.125 = 4, so the factor is 0.5.
  const orator = { speech: 28, charisma: 5 };
  expect([1, 3, 5].map((value) => buyingPrice(numbers(0, 0), orator, value))).toEqual([0, 2, 2]);
});
