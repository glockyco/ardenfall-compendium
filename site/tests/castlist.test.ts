import { expect, test } from "bun:test";
import { filtered, type Filter } from "../src/lib/full/castlist.ts";

test("a list filters by name and place, and leaves out empty shelves", () => {
  const card = (name: string, places: string[]) => ({
    href: `/creatures/${name}`,
    name,
    line: "Level 1",
    places,
  });
  const shelves = [
    { id: "early", title: "Early", cards: [card("Snorf", ["Fens"]), card("Blatt", ["Moor"])] }, // prettier-ignore
    { id: "late", title: "Late", cards: [card("Wimbler", ["Fens"])] },
  ];
  const names = (filter: Partial<Filter>) =>
    filtered(shelves, { typed: "", place: "", ...filter }).map(({ id, cards }) => [
      id,
      ...cards.map(({ name }) => name),
    ]);
  expect(names({})).toEqual([
    ["early", "Snorf", "Blatt"],
    ["late", "Wimbler"],
  ]);
  expect(names({ typed: " snORF" })).toEqual([["early", "Snorf"]]);
  expect(names({ place: "Fens" })).toEqual([
    ["early", "Snorf"],
    ["late", "Wimbler"],
  ]);
  expect(names({ typed: "snorf", place: "Moor" })).toEqual([]);
});
