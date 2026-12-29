import { expect, test } from "bun:test";
import type { Condition, Place, Source } from "../../src/publish/document.ts";
import { missingFinds } from "../../src/publish/items.ts";
import { UNNAMED } from "../../src/publish/unnamed.ts";

const place: Place = { name: "Old Well", address: "old-well", region: null, entrances: [] };
const doubt: Condition = {
  kind: "unconfirmed",
  text: "It lies under water.",
  short: "Under water",
  about: "way",
  ...UNNAMED,
};
const source = (kind: Source["kind"]): Source => ({
  kind,
  from: null,
  page: null,
  place,
  spots: [],
  count: 1,
  amount: { from: 1, to: 1 },
  chance: { kind: "certain" },
  price: null,
  conditions: [doubt],
  recipe: null,
});

test("a named thing without a page is reported with its place and its doubt, once for equal spots", () => {
  const lantern = { name: "Tin Lantern", sources: [source("container"), source("lying")] };
  expect(missingFinds([lantern])).toEqual([
    { name: "Tin Lantern", where: "Old Well", reason: "It lies under water." },
  ]);
});

test("what only someone sells, and what the game gives no name, isn't reported", () => {
  expect(
    missingFinds([
      { name: "Tin Cup", sources: [source("shop")] },
      { name: null, sources: [source("container")] },
    ]),
  ).toEqual([]);
});
