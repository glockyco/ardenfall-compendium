// How a row of an item page tells its chance, its price and its days.
import { expect, test } from "@playwright/test";
import { type Source, stockOf, thereOf, valueOf, worth } from "../src/lib/full/sources.ts";

const condition = (kind: Source["conditions"][number]["kind"], short: string) => ({ kind, text: `${short}.`, short, items: [], factions: [] }); // prettier-ignore
const source = (members: Partial<Source>): Source => ({
  kind: "container",
  from: "Chest",
  page: null,
  place: null,
  spots: [],
  count: 1,
  amount: { from: 1, to: 1 },
  chance: { kind: "certain" },
  price: null,
  conditions: [],
  recipe: null,
  ...members,
});
const share = (any: number, each = any) => ({ kind: "chance" as const, each: { from: each, to: each }, any }); // prettier-ignore
const daily = condition("appears", "14% each day");
const usual = condition("stock", "New stock daily");

const cases: [what: string, members: Partial<Source>, value: string, unit: string, note: string | null][] = [
  ["one chest", { chance: share(0.5) }, "50%", "chance", null],
  ["one chest with several", { chance: share(0.5), amount: { from: 1, to: 2 } }, "50%", "chance of 1 to 2", null],
  ["many chests", { chance: share(0.5, 0.04), count: 19 }, "50%", "chance in all 19", "4% in each"],
  ["goods of a shop", { kind: "shop", price: 1559, chance: share(0.8), conditions: [usual] }, "1,559", "Diyuul", "In stock on 80% of days"],
  ["goods of someone on the road", { kind: "shop", price: 20, chance: share(0.8), conditions: [usual, daily] }, "20", "Diyuul", "There on 14% of days, and in stock on 80% of those"],
  ["what someone on the road always has", { kind: "shop", price: 20, conditions: [usual, daily] }, "20", "Diyuul", "There on 14% of days"],
]; // prettier-ignore
for (const [what, members, value, unit, note] of cases)
  test(`a row tells the chance of ${what}`, () => {
    const row = source(members);
    expect(valueOf(row)).toEqual({ value, unit });
    expect(worth(row).note).toBe(note);
  });

test("only what no condition tells gets a sentence of its own about how often it is there", () => {
  expect(thereOf([source({ chance: share(0.1) })])).toContain("10%");
  expect(thereOf([source({ chance: share(0.5) }), source({ chance: share(0.5) })])).toContain(
    "75%",
  );
  expect(thereOf([source({ chance: share(0.1) }), source({})])).toBeNull();
  expect(thereOf([source({ chance: share(0.14), conditions: [daily] })])).toBeNull();
});

test("nothing is in stock on a share of days that its merchant isn't there", () => {
  expect(stockOf(source({ chance: share(0.8), conditions: [daily] }))).not.toContain("days");
});
