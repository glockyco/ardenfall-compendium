import { expect, test } from "bun:test";
import { enemiesInFull, enemiesLine, withLevels } from "../src/lib/full/danger.ts";

const levels = (all: [number, number], most: [number, number]) => ({
  all: { from: all[0], to: all[1] },
  most: { from: most[0], to: most[1] },
});

/** Without the spaces that keep a range in one line. */
const plain = (text: string | null) => text?.replaceAll("\u00a0", " ");

test("one strong stranger doesn't hide how strong most enemies are, and the page tells of both", () => {
  const camp = { type: "Place" as const, enemies: levels([1, 10], [9, 9]) };
  expect(plain(enemiesLine(camp))).toBe("Most enemies are of level 9");
  expect(plain(withLevels("Place", camp))).toBe("Place, mostly level 9");
  expect(plain(enemiesInFull(camp))).toBe("Enemies of level 1 to 10, mostly 9");
  // Two levels more are not worth a word.
  const cave = { type: "Interior" as const, enemies: levels([1, 3], [1, 1]) };
  expect(plain(withLevels("Dungeon", cave))).toBe("Dungeon, level 1 to 3");
  expect(plain(enemiesInFull(cave))).toBe("Enemies of level 1 to 3");
});

test("no level stands where nobody attacks and at a settlement", () => {
  for (const place of [
    { type: "Place" as const, enemies: null },
    { type: "Settlement" as const, enemies: levels([5, 9], [7, 7]) },
  ]) {
    expect(enemiesLine(place)).toBeNull();
    expect(withLevels("Place", place)).toBe("Place");
  }
});
