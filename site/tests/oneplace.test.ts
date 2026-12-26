// One person or place stands once among the ways to an item, whatever a player can do there.
import { expect, test } from "bun:test";
import type { SourceRow } from "../src/lib/full/itemsources.ts";
import { together } from "../src/lib/full/oneplace.ts";

const place = { text: "Westford", href: "/places/westford" };
const row = (id: string, more: Partial<SourceRow>): SourceRow => ({
  id,
  name: "Bo",
  href: "/people/bo",
  lines: [],
  kind: "people",
  spots: [{ x: 0, y: 0, z: 0 }],
  ...more,
});
const isSomeone = ({ href }: SourceRow) => !href!.startsWith("/places/");
const texts = ({ lines }: SourceRow) => lines.map((line) => line.map(({ text }) => text).join(""));

test("a gift and a kill are one row with one mark, and the gift leads", () => {
  const [bo, ...others] = together(
    [
      row("1", { lines: [[{ text: "Gift" }, { text: ". " }, place], [{ text: "Needs the Vagabond trait." }]] }), // prettier-ignore
      row("2", { lines: [[place], [{ text: "Worn, so you only get it by killing them." }]], spots: [{ x: 8, y: 0, z: 3 }] }), // prettier-ignore
    ],
    isSomeone,
  );
  expect(others).toEqual([]);
  expect(bo!.id).toBe("1");
  expect(bo!.spots).toHaveLength(1);
  expect(texts(bo!)).toEqual([
    "Gift. Westford",
    "Needs the Vagabond trait.",
    "You also get it by killing them.",
  ]);
});

test("someone in two places keeps both marks", () => {
  const [bo] = together([row("1", {}), row("2", { spots: [{ x: 400, y: 0, z: 0 }] })], isSomeone);
  expect(bo!.spots).toHaveLength(2);
});

test("the best chance of a place stands in the same words, however its rows put theirs", () => {
  const best = (...values: string[]) =>
    together(
      values.map((value, at) => row(`${at}`, { name: "Old Cellar", href: "/places/old-cellar", kind: "containers", value, unit: "chance" })), // prettier-ignore
      isSomeone,
      true,
    )[0]!.value;
  expect(best("40%", "over 99%")).toBe("up to 99%");
  expect(best("up to 45%", "20%")).toBe("up to 45%");
  expect(best("under 1%", "3%")).toBe("up to 3%");
  expect(best("under 1%", "under 1%")).toBe("under 1%");
});

test("chests of one place are one row that says of each what it takes, and all keep their marks", () => {
  const chest = (id: string, value: string, own: string, takes: string) =>
    row(id, {
      name: "Old Cellar",
      href: "/places/old-cellar",
      kind: "containers",
      value,
      unit: "chance",
      lines: [[{ text: own }, { text: ". " }, { text: "Entrance: " }, place], ...(takes ? [[{ text: takes }]] : [])], // prettier-ignore
      spots: [{ x: Number(id), y: 0, z: 0 }],
    });
  const [cellar, ...others] = together(
    [chest("1", "3%", "Chest", ""), chest("2", "12%", "Chest", "Lockpick: Easy.")],
    isSomeone,
  );
  expect(others).toEqual([]);
  expect(`${cellar!.value} ${cellar!.unit}`).toBe("up to 12% chance");
  expect(cellar!.spots).toHaveLength(2);
  expect(texts(cellar!)).toEqual(["Chest, 3% chance.", "Chest, 12% chance. Lockpick: Easy.", "Entrance: Westford"]); // prettier-ignore
});

test("a find that a sentence describes keeps its number before the sentence", () => {
  const [ground] = together(
    [
      row("1", { name: "Westford", href: "/places/westford", many: "3", lines: [[{ text: "Not there until noon." }]] }), // prettier-ignore
      row("2", { name: "Westford", href: "/places/westford", many: "2", lines: [], isTheft: true }),
    ],
    isSomeone,
  );
  expect(texts(ground!)).toEqual(["3 of them. Not there until noon.", "2 of them. Theft."]);
});

test("a list by places keeps someone apart in each of them", () => {
  const rows = [row("1", { label: "Westford" }), row("2", { label: "Eastford" })];
  expect(together(rows, isSomeone, true)).toHaveLength(2);
  expect(together(rows, isSomeone)).toHaveLength(1);
});
