// One person or place stands once among the ways to an item, whatever a player can do there.
import { expect, test } from "bun:test";
import { linesOf, type SourceRow } from "../src/lib/full/itemsources.ts";
import { textOf } from "../src/lib/full/links.ts";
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
const texts = (row: SourceRow) => linesOf(row).map(textOf);
const findsOf = ({ finds = [] }: SourceRow) =>
  finds.map(({ what, value, unit = "", takes, isTheft }) => [what, `${value ?? ""} ${unit}`.trim(), textOf(takes), isTheft ? "theft" : ""].filter(Boolean).join(" | ")); // prettier-ignore

test("a gift and a kill are one row with one mark, and the gift leads", () => {
  const [bo, ...others] = together(
    [
      row("1", { what: "Gift", at: [place], lines: [[{ text: "Needs the Vagabond trait." }]] }), // prettier-ignore
      row("2", { at: [place], lines: [[{ text: "Bo wears it. Kill him and take it from his body." }]], also: { lines: [[{ text: "You can also kill him and take it from his body." }]] }, spots: [{ x: 8, y: 0, z: 3 }] }), // prettier-ignore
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
    "You can also kill him and take it from his body.",
  ]);
});

test("a second way in the same place doesn't tell its entrance again", () => {
  const cave = { text: "Old Cellar", href: "/places/old-cellar" };
  const there = { at: [cave], ways: [{ text: "The entrance is in " }, place, { text: "." }] };
  const [bo] = together(
    [row("1", there), row("2", { ...there, lines: [[{ text: "Back after 1 day." }]] })],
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

test("each chest of a place has its own chance and what it takes, and the sentence about all of them stands once", () => {
  const chest = (id: string, takes: string) =>
    row(id, {
      name: "Old Cellar",
      href: "/places/old-cellar",
      kind: "containers",
      what: "Chest",
      value: "under 1%",
      unit: "chance",
      ways: [{ text: "The entrance is in " }, place, { text: "." }],
      lines: [[{ text: takes }]],
      spots: [{ x: Number(id), y: 0, z: 0 }],
    });
  const [cellar, ...others] = together(
    [chest("1", "Available from 20:00 to 4:00."), chest("2", "Lockpick: Easy.")],
    isSomeone,
    (rows) => (rows.length === 2 ? { text: "2% for all." } : null),
  );
  expect(others).toEqual([]);
  expect(cellar!.value).toBeUndefined();
  expect(cellar!.spots).toHaveLength(2);
  expect(findsOf(cellar!)).toEqual([
    "Chest | under 1% chance | Available from 20:00 to 4:00.",
    "Chest | under 1% chance | Lockpick: Easy.",
  ]);
  expect(texts(cellar!)).toEqual(["2% for all. The entrance is in Westford."]);
});

test("finds with one chance leave it to the place", () => {
  const cellar = { name: "Old Cellar", href: "/places/old-cellar", value: "1%", unit: "chance" };
  const rows = ["1", "2"].map((id) => row(id, { ...cellar, what: "Chest", lines: [[{ text: `Lock ${id}.` }]] })); // prettier-ignore
  const joint = { value: "2%", unit: "chance to find one there" };
  const [both] = together(rows, isSomeone, () => joint);
  expect(both).toMatchObject(joint);
  expect(findsOf(both!)).toEqual(["Chest | Lock 1.", "Chest | Lock 2."]);
  // The same for several under one condition, which are a single row before.
  const [barrels] = together([row("1", { ...cellar, what: "Barrel (4)", together: "2% for all." })], isSomeone, () => joint); // prettier-ignore
  expect(barrels).toMatchObject({ what: "Barrel (4)", ...joint });
  expect(texts(barrels!)).toEqual(["Barrel (4)"]);
});

test("what always lies in a place stands beside a chest with a chance", () => {
  const there = { name: "Westford", href: "/places/westford" };
  const [ground] = together(
    [
      row("1", { ...there, many: "3", lines: [[{ text: "Not there until noon." }]] }),
      row("2", { ...there, what: "Barrel (2)", many: "5", isTheft: true }),
      row("3", { ...there, what: "Chest", value: "12%", unit: "chance" }),
    ],
    isSomeone,
    () => null,
  );
  const [loose, barrels, chest, ...others] = findsOf(ground!);
  expect(others).toEqual([]);
  expect(loose).toMatch(/\b3\b.*Not there until noon\./);
  // Something with a condition isn't always there.
  expect(loose).not.toContain("Always");
  expect(barrels).toMatch(/Barrel \(2\).*\b5\b.*Always.*theft/);
  expect(chest).toMatch(/Chest.*12% chance/);
  expect(ground!.isTheft).toBeUndefined();
});

test("where everything is a theft, the row says it once", () => {
  const there = { name: "Westford", href: "/places/westford", isTheft: true };
  const [cellar] = together(
    [row("1", { ...there, what: "Chest" }), row("2", { ...there, what: "Barrel" })],
    isSomeone,
    () => null,
  );
  expect(cellar!.isTheft).toBe(true);
  expect(findsOf(cellar!)).toEqual(["Chest", "Barrel"]);
});

test("a list by places keeps someone apart in each of them", () => {
  const rows = [row("1", { label: "Westford" }), row("2", { label: "Eastford" })];
  expect(together(rows, isSomeone, () => null, true)).toHaveLength(2);
  expect(together(rows, isSomeone, () => null)).toHaveLength(1);
});
