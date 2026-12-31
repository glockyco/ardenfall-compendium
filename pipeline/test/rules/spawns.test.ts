import { expect, test } from "bun:test";
import type { SpawnGroup } from "../../../contract/generated/snapshot.ts";
import { charactersOf, presence } from "../../src/rules/spawns.ts";

const spawn = (id: string, weight: number, minCount: number, maxCount: number | null) => ({
  character: { kind: "character" as const, id },
  rule: { weight, minCount, maxCount },
});
const present = (size: SpawnGroup["size"], ...spawns: SpawnGroup["spawns"]) =>
  Object.fromEntries(presence({ weight: 1, during: null, size, spawns }));

test("a group without a size brings everyone", () => {
  const imp = { character: { kind: "character" as const, id: "imp" }, rule: null };
  expect(present(null, imp, imp)).toEqual({ imp: { chance: 1, least: 2, most: 2 } });
});

test("entries below their minimum fill the first places in their order", () => {
  expect(present({ min: 1, max: 1 }, spawn("imp", 1, 1, null), spawn("bat", 9, 1, null))).toEqual({
    imp: { chance: 1, least: 1, most: 1 },
  });
  expect(present({ min: 1, max: 2 }, spawn("imp", 1, 1, 1), spawn("bat", 9, 1, 1))).toEqual({
    imp: { chance: 1, least: 1, most: 1 },
    bat: { chance: 0.5, least: 1, most: 1 },
  });
});

test("a draw compares a whole number below the sum with the running weights", () => {
  // The numbers are 0, 1, 2 and 3. The first entry takes 0 and 1, the second one the rest.
  expect(present({ min: 1, max: 1 }, spawn("imp", 1, 0, null), spawn("bat", 3, 0, null))).toEqual({
    imp: { chance: 0.5, least: 1, most: 1 },
    bat: { chance: 0.5, least: 1, most: 1 },
  });
});

test("entries with room below their maximum don't count for the sum, so the first one wins", () => {
  expect(present({ min: 1, max: 1 }, spawn("imp", 1, 0, 2), spawn("bat", 9, 0, 2))).toEqual({
    imp: { chance: 1, least: 1, most: 1 },
  });
});

test("nobody takes a place when every entry is used up", () => {
  expect(present({ min: 3, max: 3 }, spawn("imp", 1, 1, 1))).toEqual({
    imp: { chance: 1, least: 1, most: 1 },
  });
});

test("a group of a random size tells the fewest and the most", () => {
  expect(present({ min: 2, max: 3 }, spawn("imp", 1, 1, null))).toEqual({
    imp: { chance: 1, least: 2, most: 3 },
  });
});

test("groups of one draw share the chance, and stages that follow each other don't add theirs", () => {
  const group = (id: string, weight: number) => ({ weight, during: null, size: null, spawns: [{ character: { kind: "character" as const, id }, rule: null }] }); // prettier-ignore
  const [imp, bat] = [group("imp", 1), group("bat", 1)];
  const chancesOf = (stages: SpawnGroup[], respawns: SpawnGroup[]) => {
    const { first, later } = charactersOf({ stages, respawns });
    return [first, later].map((all) => Object.fromEntries([...all].map(([id, one]) => [id, one.chance]))); // prettier-ignore
  };
  expect(chancesOf([], [imp, imp, bat, bat])).toEqual([{ imp: 0.5, bat: 0.5 }, {}]);
  expect(chancesOf([bat, imp, imp], [])).toEqual([{ bat: 1 }, { imp: 1 }]);
  expect(chancesOf([bat, imp], [imp, bat])).toEqual([{ bat: 1 }, { imp: 1, bat: 0.5 }]);
});
