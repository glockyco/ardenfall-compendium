import { expect, test } from "bun:test";
import type { CarriedItem } from "../../../contract/generated/snapshot.ts";
import { checkCarried } from "../../src/snapshot/carried.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { door, lock, person, WORLD } from "../publish/support.ts";
import {
  character,
  entry,
  facts,
  group,
  item,
  itemRef,
  list,
  listRef,
  snapshotOf,
} from "./support.ts";

const carried = (id: string, count: number): CarriedItem => ({
  item: itemRef(id),
  count,
  durability: null,
});

/** A goblin that always has a club, and one to two apples from its list. */
const goblin = (...items: CarriedItem[]) =>
  checkCarried(
    indexSnapshot(
      snapshotOf({
        items: [item("club"), item("apple")],
        races: [
          {
            id: "goblin",
            assetName: "goblin",
            parent: null,
            name: "Goblin",
            shortName: null,
            groups: [],
            lifeMode: "alive",
            sight: {
              distance: 20,
              distanceOnceAware: 30,
              angle: 60,
              nearAngle: 90,
              nearDistance: 4,
            },
            staggerSeconds: 2,
          },
        ],
        lootLists: [list("bag", [group([entry({ item: itemRef("apple"), maxCount: 2 })])])],
        characters: [
          character("goblin", {
            facts: facts({
              race: { kind: "race", id: "goblin" },
              items: [{ ref: itemRef("club"), count: 1 }],
              lootLists: [{ ref: listRef("bag"), count: 1 }],
            }),
            carries: items,
          }),
        ],
      }),
    ),
  ).map(({ message }) => message);

test("accepts what the lists can give, also in several rows", () => {
  expect(goblin(carried("club", 1), carried("apple", 1))).toEqual([]);
  expect(
    goblin(carried("club", 1), carried("apple", 1), { ...carried("apple", 1), durability: 0.5 }),
  ).toEqual([]);
});

test("reports too many of an item and one that is missing", () => {
  expect(goblin(carried("apple", 3))).toEqual([
    expect.stringContaining("carries 3 of item apple at level 1, possible are 1 to 2"),
    expect.stringContaining("carries 0 of item club"),
  ]);
});

test("an owner has one more key than the lists give, and nothing else more", () => {
  const owner = (key: number, apple: number): string[] =>
    checkCarried(
      indexSnapshot(
        snapshotOf({
          ...WORLD,
          items: [item("key"), item("apple")],
          doors: [door("gate", { lock: lock({ keys: [itemRef("key")] }) })],

          people: [
            { ...person("p", "Olga"), carries: [carried("key", key), carried("apple", apple)] },
          ],
        }),
      ),
    ).map(({ message }) => message);
  expect(owner(1, 0)).toEqual([]);
  expect(owner(2, 0)).toEqual([expect.stringContaining("2 of item key")]);
  expect(owner(1, 1)).toEqual([expect.stringContaining("1 of item apple")]);
});
