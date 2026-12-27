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
      row("2", { lines: [[place], [{ text: "Bo wears it, and you can take it from his body if you kill him." }]], spots: [{ x: 8, y: 0, z: 3 }] }), // prettier-ignore
    ],
    isSomeone,
    () => null,
  );
  expect(others).toEqual([]);
  expect(bo!.id).toBe("1");
  expect(bo!.spots).toHaveLength(1);
  expect(texts(bo!)).toEqual([
    "Gift. Westford",
    "Needs the Vagabond trait.",
    "You can also take it from his body if you kill him.",
  ]);
});

test("a second way in the same place doesn't tell its entrance again", () => {
  const cave = { text: "Old Cellar", href: "/places/old-cellar" };
  const line = [cave, { text: ". " }, { text: "The entrance is in " }, place, { text: "." }];
  const [bo] = together(
    [row("1", { lines: [line] }), row("2", { lines: [line, [{ text: "Back after 1 day." }]] })],
    isSomeone,
    () => null,
  );
  expect(texts(bo!)).toEqual(["Old Cellar. The entrance is in Westford.", "Back after 1 day."]);
});

test("someone in two places keeps both marks", () => {
  const [bo] = together(
    [row("1", {}), row("2", { spots: [{ x: 400, y: 0, z: 0 }] })],
    isSomeone,
    () => null,
  );
  expect(bo!.spots).toHaveLength(2);
});

test("chests of one place are one row that says of each what it takes, and all keep their marks", () => {
  const chest = (id: string, value: string, own: string, takes: string) =>
    row(id, {
      name: "Old Cellar",
      href: "/places/old-cellar",
      kind: "containers",
      value,
      unit: "chance",
      lines: [[{ text: own }, { text: ". " }, { text: "The entrance is in " }, place], ...(takes ? [[{ text: takes }]] : [])], // prettier-ignore
      spots: [{ x: Number(id), y: 0, z: 0 }],
    });
  const [cellar, ...others] = together(
    [chest("1", "3%", "Chest", ""), chest("2", "12%", "Chest", "Lockpick: Easy.")],
    isSomeone,
    (rows) => (rows.length === 2 ? "15%" : null),
  );
  expect(others).toEqual([]);
  expect(`${cellar!.value} ${cellar!.unit}`).toBe("15% chance of at least one");
  expect(cellar!.spots).toHaveLength(2);
  expect(texts(cellar!)).toEqual(["Chest, 3% chance.", "Chest, 12% chance. Lockpick: Easy.", "The entrance is in Westford"]); // prettier-ignore
});

test("a find that a sentence describes keeps its number before the sentence", () => {
  const [ground] = together(
    [
      row("1", { name: "Westford", href: "/places/westford", many: "3", lines: [[{ text: "Not there until noon." }]] }), // prettier-ignore
      row("2", { name: "Westford", href: "/places/westford", many: "2", lines: [], isTheft: true }),
    ],
    isSomeone,
    () => null,
  );
  expect(texts(ground!)).toEqual([
    "You find 3 there. Not there until noon.",
    "You find 2 there. Theft.",
  ]);
});

test("a list by places keeps someone apart in each of them", () => {
  const rows = [row("1", { label: "Westford" }), row("2", { label: "Eastford" })];
  expect(together(rows, isSomeone, () => null, true)).toHaveLength(2);
  expect(together(rows, isSomeone, () => null)).toHaveLength(1);
});
