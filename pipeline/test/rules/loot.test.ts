import { describe, expect, test } from "bun:test";
import type { LootEntry, LootGroup, LootList } from "../../../contract/generated/snapshot.ts";
import { entryWeight, LootOdds } from "../../src/rules/loot.ts";
import { chanceBound, totalBound } from "../../src/snapshot/answers.ts";
import { entry, group, itemRef, list, listRef } from "../snapshot/support.ts";

const rules = (...lists: LootList[]) => new LootOdds(new Map(lists.map((row) => [row.id, row])));
const roll = (...groups: LootGroup[]) => rules(list("l", groups)).roll("l", 1);
const a = (members: Partial<LootEntry> = {}) => entry({ item: itemRef("a"), ...members });
const b = (members: Partial<LootEntry> = {}) => entry({ item: itemRef("b"), ...members });
const nothing = (members: Partial<LootEntry> = {}) => entry(members);

describe("hand-computed chances", () => {
  test("weights share one draw", () => {
    const loot = roll(group([a({ weight: 3 }), b()]));
    expect(loot.get("a")?.chance).toBeCloseTo(3 / 4, 12);
    expect(loot.get("b")?.chance).toBeCloseTo(1 / 4, 12);
  });

  test("several draws put an entry back", () => {
    const loot = roll(group([a(), b()], { minDraws: 3, maxDraws: 3 }));
    expect(loot.get("a")?.chance).toBeCloseTo(7 / 8, 12);
    expect(loot.get("a")?.expected).toBeCloseTo(3 / 2, 12);
    expect(loot.get("a")?.variance).toBeCloseTo(3 / 4, 12);
    expect(loot.get("a")).toMatchObject({ min: 0, max: 3 });
  });

  test("a random number of draws averages over the numbers", () => {
    const loot = roll(group([a(), nothing()], { minDraws: 0, maxDraws: 2 }));
    // No draw, one draw and two draws miss with 1, 1/2 and 1/4.
    expect(loot.get("a")?.chance).toBeCloseTo(1 - 7 / 12, 12);
    expect(loot.get("a")?.expected).toBeCloseTo(1 / 2, 12);
  });

  test("the least is what a roll holds that has any, and not zero or one", () => {
    const two = a({ minCount: 2, maxCount: 4 });
    expect(roll(group([two, nothing()])).get("a")).toMatchObject({ min: 0, least: 2, max: 4 });
    // One draw is enough, but what always comes counts too.
    const twice = group([two, nothing()], { minDraws: 2, maxDraws: 2 });
    expect(roll(twice).get("a")).toMatchObject({ min: 0, least: 2, max: 8 });
    expect(roll(twice, group([a()])).get("a")).toMatchObject({ min: 1, least: 1, max: 9 });
    expect(roll(group([two], { minDraws: 0, maxDraws: 3 })).get("a")?.least).toBe(2);
  });

  test("a group that takes all ignores weights and draws", () => {
    const loot = roll(group([a({ weight: 0 }), b()], { takesAll: true, minDraws: 0, maxDraws: 0 }));
    expect(loot.get("a")).toMatchObject({ chance: 1, expected: 1, min: 1, max: 1 });
  });

  test("the count of a nested list is drawn once for everything in it", () => {
    const inner = list("inner", [group([a(), nothing()]), group([a(), nothing()])]);
    const outer = list("outer", [group([entry({ list: listRef("inner"), maxCount: 2 })])]);
    const odds = rules(inner, outer).roll("outer", 1).get("a");
    // The inner list holds 0, 1 or 2 with 1/4, 1/2 and 1/4. The factor is 1 or 2.
    expect(odds?.chance).toBeCloseTo(3 / 4, 12);
    expect(odds?.expected).toBeCloseTo(3 / 2, 12);
    expect(odds?.variance).toBeCloseTo((5 / 2) * (3 / 2) - 9 / 4, 12);
    expect(odds).toMatchObject({ min: 0, max: 4 });
  });

  test("a count that can be zero lowers the chance", () => {
    expect(roll(group([a({ minCount: 0, maxCount: 3 })])).get("a")?.chance).toBeCloseTo(3 / 4, 12);
  });

  test("groups in an entry win over its list and item, and all of them are rolled", () => {
    const nested = entry({ item: itemRef("c"), groups: [group([a()]), group([b(), nothing()])] });
    const loot = roll(group([nested]));
    expect([...loot.keys()]).toEqual(["a", "b"]);
    expect(loot.get("b")?.chance).toBeCloseTo(1 / 2, 12);
  });

  test("an entry with weight zero never comes and a group without weights yields nothing", () => {
    expect(roll(group([a({ weight: 0 }), b()])).has("a")).toBe(false);
    expect(roll(group([a({ weight: 0 })])).size).toBe(0);
    expect(roll(group([])).size).toBe(0);
  });

  test("a negative weight takes its share from the last entries", () => {
    const loot = roll(group([nothing({ weight: -1 }), a({ weight: 2 }), b({ weight: 2 })]));
    expect(loot.get("a")?.chance).toBeCloseTo(2 / 3, 12);
    expect(loot.get("b")?.chance).toBeCloseTo(1 / 3, 12);
  });

  test("shop stock adds independent rolls and fixed items", () => {
    const lists = rules(list("l", [group([a(), nothing()])]));
    const loot = lists.rollAll([{ id: "l", count: 2 }], [{ id: "a", count: 5 }], 1);
    expect(loot.get("a")).toMatchObject({ chance: 1, expected: 6, min: 5, max: 7 });
  });

  test("a list that contains itself and a range the game cannot draw stop the calculation", () => {
    const self = list("l", [group([entry({ list: listRef("l") })])]);
    expect(() => rules(self).roll("l", 1)).toThrow("contains itself");
    expect(() => roll(group([a({ minCount: 5, maxCount: 2 })]))).toThrow("5 to 2");
  });
});

test("the range that holds the level decides, with both ends", () => {
  const ranged = a({
    weight: 99,
    weightsByLevel: [
      { from: 1, to: 10, weight: 1 },
      { from: 11, to: 20, weight: 2 },
      { from: 30, to: 40, weight: 3 },
    ],
  });
  const weights = [0, 1, 10, 11, 20, 25, 30, 40, 41].map((level) => entryWeight(ranged, level));
  expect(weights).toEqual([0, 1, 1, 2, 2, 0, 3, 3, 0]);
  expect(entryWeight(a({ weight: 7 }), 500)).toBe(7);
  expect(entryWeight(a({ weight: 7, weightsByLevel: [] }), 1)).toBe(0);
});

test("ranges that overlap stop the calculation, because the export resolves them", () => {
  const overlapping = a({
    weightsByLevel: [
      { from: 1, to: 10, weight: 1 },
      { from: 10, to: 20, weight: 2 },
    ],
  });
  expect(() => roll(group([overlapping]))).not.toThrow();
  expect(() => entryWeight(overlapping, 10)).toThrow("level 10");
});

test("agrees with a simulation of the game's drawing code", () => {
  const inner = list("inner", [
    group([a({ weight: 2, maxCount: 3 }), b(), nothing()], { minDraws: 1, maxDraws: 3 }),
    group([b({ minCount: 0, maxCount: 1 })], { takesAll: true }),
  ]);
  const nested = entry({
    groups: [group([a(), nothing({ weight: 4 })]), group([b({ weight: 0 }), a({ weight: 1 })])],
    maxCount: 2,
  });
  const leveled = b({
    weightsByLevel: [
      { from: 1, to: 5, weight: 6 },
      { from: 5, to: 9, weight: 0 },
    ],
  });
  const outer = list("outer", [
    group([entry({ list: listRef("inner"), minCount: 0, maxCount: 2 }), nested, leveled], {
      minDraws: 0,
      maxDraws: 2,
    }),
    group([nested, entry({ list: listRef("inner") })], { takesAll: true }),
  ]);
  const lists = new Map([inner, outer].map((row) => [row.id, row]));
  const odds = new LootOdds(lists).roll("outer", 3);

  const rolls = 200_000;
  const seen = new Map<string, { appearances: number; total: number; most: number }>();
  const random = randomFrom(20_260_101);
  for (let count = 0; count < rolls; count++) {
    const sums = new Map<string, number>();
    for (const drawn of simulateList(lists, "outer", 3, random)) {
      sums.set(drawn.item, (sums.get(drawn.item) ?? 0) + drawn.count);
    }
    for (const [name, sum] of sums) {
      const entrySeen = seen.get(name) ?? { appearances: 0, total: 0, most: 0 };
      if (sum > 0) entrySeen.appearances++;
      entrySeen.total += sum;
      entrySeen.most = Math.max(entrySeen.most, sum);
      seen.set(name, entrySeen);
    }
  }

  expect([...seen.keys()].sort()).toEqual([...odds.keys()].sort());
  for (const [name, computed] of odds) {
    const { appearances, total, most } = seen.get(name) ?? { appearances: 0, total: 0, most: 0 };
    expect(chanceBound(appearances, rolls, computed.chance)).toBeGreaterThan(1e-6);
    expect(totalBound(total - rolls * computed.expected, rolls, computed)).toBeGreaterThan(1e-6);
    expect(most).toBeLessThanOrEqual(computed.max);
    // The bounds have to be tight enough to notice an error of two percent.
    expect(chanceBound(appearances, rolls, computed.chance * 0.98)).toBeLessThan(1e-6);
  }
});

interface Drawn {
  item: string;
  count: number;
}

/** `ItemListAsset.GetCountedItems` for a request without a seed. */
function simulateList(
  lists: ReadonlyMap<string, LootList>,
  id: string,
  level: number,
  random: () => number,
): Drawn[] {
  const next = (from: number, to: number) => from + Math.floor(random() * (to - from));

  // `ItemGroup.GetItems`
  const getItems = (from: LootGroup): Drawn[] => {
    const drawn: Drawn[] = [];
    if (from.takesAll) {
      for (const each of from.entries) drawn.push(...getCountedItems(each));
      return drawn;
    }
    let sum = 0;
    for (const each of from.entries) sum += entryWeight(each, level);
    const picks = next(from.minDraws, from.maxDraws + 1);
    for (let pick = 0; pick < picks; pick++) {
      const target = random() * sum;
      let reached = 0;
      for (const each of from.entries) {
        const weight = entryWeight(each, level);
        if (weight <= 0) continue;
        reached += weight;
        if (reached >= target) {
          drawn.push(...getCountedItems(each));
          break;
        }
      }
    }
    return drawn;
  };

  // `WeightedItemData.GetCountedItems`
  const getCountedItems = (from: LootEntry): Drawn[] => {
    let drawn: Drawn[] = [];
    if (from.groups.length > 0) drawn = from.groups.flatMap(getItems);
    else if (from.list !== null) drawn = simulateList(lists, from.list.id, level, random);
    else if (from.item !== null) drawn = [{ item: from.item.id, count: 1 }];
    const count = next(from.minCount, from.maxCount + 1);
    for (const each of drawn) each.count *= count;
    return drawn;
  };

  return (lists.get(id)?.groups ?? []).flatMap(getItems);
}

/** The mulberry32 generator, so that the test gives the same result every time. */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

describe("what a player can tell apart and take", () => {
  const lists = new Map([["l", list("l", [group([a(), b(), nothing()])])]]);

  test("items that count as one share the chance of one draw", () => {
    const loot = new LootOdds(lists, { countsAs: () => "either" }).roll("l", 1);
    expect([...loot.keys()]).toEqual(["either"]);
    expect(loot.get("either")?.chance).toBeCloseTo(2 / 3, 12);
  });

  test("an item that the game holds back is rolled and not always offered", () => {
    const offered = (id: string) => (id === "a" ? 1 / 4 : 1);
    const loot = new LootOdds(lists, { offered }).roll("l", 1);
    expect(loot.get("a")?.chance).toBeCloseTo(1 / 12, 12);
    expect(loot.get("b")?.chance).toBeCloseTo(1 / 3, 12);
    const three = new LootOdds(lists, { offered }).rollAll([], [{ id: "a", count: 3 }], 1);
    expect(three.get("a")?.chance).toBeCloseTo(1 - (3 / 4) ** 3, 12);
  });
});
