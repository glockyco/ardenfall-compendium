import { describe, expect, test } from "bun:test";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import { type Baseline, compareSnapshots } from "../../src/snapshot/compare.ts";
import type { Member } from "../../src/snapshot/load.ts";
import {
  balance,
  entry,
  group,
  item,
  itemRef,
  list,
  listRef,
  recipe,
  shop,
  snapshotOf,
} from "./support.ts";

const baselineOf = (snapshot: Snapshot): Baseline =>
  new Map(Object.entries(snapshot) as [Member, unknown][]);
const rules = (current: Snapshot, before: Snapshot | null) =>
  compareSnapshots(current, before === null ? null : baselineOf(before)).map(({ rule }) => rule);

const items = [1, 2, 3, 4, 5].map((number) => item(`i${number}`, { value: number }));

describe("against the previous snapshot", () => {
  test("finds nothing between equal snapshots", () => {
    const snapshot = snapshotOf({ items });
    expect(rules(snapshot, snapshot)).toEqual([]);
  });

  test("reports a zeroed member once", () => {
    const zeroed = items.map((row) => ({ ...row, value: 0 }));
    const findings = compareSnapshots(
      snapshotOf({ items: zeroed }),
      baselineOf(snapshotOf({ items })),
    );
    expect(findings.map(({ rule }) => rule)).toEqual(["compare oneValue items value"]);
  });

  test("reports a member that lost most of its filled rows, but not one that lost half", () => {
    const described = (count: number) =>
      snapshotOf({
        items: items.map((row, position) => ({
          ...row,
          description: position < count ? `Text ${position}` : null,
        })),
      });
    expect(rules(described(1), described(4))).toEqual(["compare emptied items description"]);
    expect(rules(described(2), described(4))).toEqual([]);
  });

  test("reports an emptied nested list without its members", () => {
    const stocked = (count: number) => [
      shop("s1", { items: [{ ref: itemRef("i1"), count: 1 }] }),
      shop("s2", { items: [{ ref: itemRef("i2"), count }] }),
    ];
    const before = snapshotOf({ items, shops: stocked(2) });
    const emptied = stocked(2).map((row) => ({ ...row, stock: [] }));
    expect(rules(snapshotOf({ items, shops: emptied }), before)).toEqual([
      "compare oneValue shops stock",
      "compare lostRelation sold",
    ]);
  });

  test("reports a zeroed value and a lost name of the balance", () => {
    const before = snapshotOf({
      balance: balance([
        { name: "RPGBalance.levelCap", values: [30] },
        { name: "RPGBalance.saleRate", values: [2] },
      ]),
    });
    const { characterCreation } = before.balance;
    const after = snapshotOf({
      balance: {
        ...before.balance,
        values: before.balance.values.map((value) => ({ ...value, name: "RPGBalance.levelCap" })),
        characterCreation: { ...characterCreation, attributeBase: 0 },
      },
    });
    expect(rules(after, before)).toEqual([
      "compare vanishedName balance.values",
      "compare oneValue balance.values name",
      "compare emptied balance.characterCreation attributeBase",
    ]);
  });

  test("reports lost rows and names", () => {
    const findings = rules(snapshotOf({ items: items.slice(1) }), snapshotOf({ items }));
    expect(findings).toEqual(["compare fewerRows items", "compare vanishedName items"]);
  });

  test("reports a relation that vanished inside loot lists", () => {
    const shops = [shop("s", { lists: [{ ref: listRef("l"), count: 1 }] })];
    const listOf = (count: number) =>
      list("l", [group(items.slice(0, count).map((row) => entry({ item: itemRef(row.id) })))]);
    const before = snapshotOf({ items, shops, lootLists: [listOf(5)] });
    const after = snapshotOf({ items, shops, lootLists: [listOf(1)] });
    expect(rules(after, before)).toContain("compare lostRelation sold");
  });

  test("treats a kind and a member that the baseline lacks as new", () => {
    const recipes = [recipe("r1", null), recipe("r2", null)];
    const older = new Map(baselineOf(snapshotOf({ items })));
    older.delete("recipes");
    older.set(
      "items",
      items.map(({ weight: _weight, ...row }) => row),
    );
    const found = compareSnapshots(snapshotOf({ items, recipes }), older).map(({ rule }) => rule);
    expect(found).toContain("compare singleValue recipes name");
    expect(found).toContain("compare singleValue items weight");
    expect(found).not.toContain("compare singleValue items stackable");
  });
});

describe("without a previous snapshot", () => {
  test("reports members with one value and relations without a link", () => {
    const found = rules(snapshotOf({ items }), null);
    expect(found).toContain("compare singleValue items weight");
    expect(found).not.toContain("compare singleValue items value");
    expect(found).toContain("compare noRelation sold");
  });

  test("does not take lists that are all filled for one value", () => {
    const shops = [
      shop("s1", { items: [{ ref: itemRef("i1"), count: 1 }] }),
      shop("s2", { items: [{ ref: itemRef("i2"), count: 2 }] }),
    ];
    const found = rules(snapshotOf({ items, shops }), null);
    expect(
      found.filter((rule) => rule.startsWith("compare singleValue shops stock[].items")),
    ).toEqual([]);
    expect(found).toContain("compare singleValue shops stock[].lists");
    expect(found).not.toContain("compare noRelation sold");
  });
});
