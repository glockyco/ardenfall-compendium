import { expect, test } from "bun:test";
import { byHome, filtered, type Card, type Filter } from "../src/lib/full/castlist.ts";

const card = (name: string, more: Partial<Card> = {}): Card => ({
  href: `/people/${name}`,
  name,
  places: [],
  ...more,
});
const shelves = [
  {
    id: "fens",
    title: "Fens",
    cards: [
      card("Snorf", { places: ["cart-in-the-fens", "fens"] }),
      card("Blatt", {
        line: 'Starts "The Lost Hat"',
        kinds: { quests: 'Starts "The Lost Hat"', trade: "Sells hats" },
        places: ["mill", "fens"],
      }),
    ],
  },
  { id: "moor", title: "Moor", cards: [card("Wimbler", { places: ["cart-on-the-moor", "moor"] })] },
];
const shown = (filter: Partial<Filter>) =>
  filtered(shelves, { typed: "", place: "", kind: "", ...filter });
const names = (filter: Partial<Filter>) =>
  shown(filter).map(({ id, cards }) => [id, ...cards.map(({ name }) => name)]);

test("a list filters by name, by a region and by one of two places of the same name", () => {
  expect(names({})).toEqual([
    ["fens", "Snorf", "Blatt"],
    ["moor", "Wimbler"],
  ]);
  expect(names({ typed: " snORF" })).toEqual([["fens", "Snorf"]]);
  expect(names({ place: "fens" })).toEqual([["fens", "Snorf", "Blatt"]]);
  expect(names({ place: "cart-on-the-moor" })).toEqual([["moor", "Wimbler"]]);
  expect(names({ typed: "snorf", place: "moor" })).toEqual([]);
});

test("someone among the merchants shows the goods and is found by them", () => {
  expect(names({ typed: "hats" })).toEqual([["fens", "Blatt"]]);
  const [shelf] = shown({ kind: "trade" });
  expect(shelf!.cards.map(({ line }) => line)).toEqual(["Sells hats"]);
});

test("who is alone at a place stands after those whose place has a heading", () => {
  const home = { name: "Mill", href: "/places/mill" };
  const groups = byHome([card("A"), card("B", { home }), card("C", { home })]);
  expect(groups.map((group) => [group.home?.name, ...group.cards.map(({ name }) => name)])).toEqual(
    [
      ["Mill", "B", "C"],
      [undefined, "A"],
    ],
  );
});
