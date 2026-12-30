import { describe, expect, test } from "bun:test";
import type { CraftingStation, Snapshot } from "../../../contract/generated/snapshot.ts";
import { brewingOf } from "../../src/publish/basics.ts";
import { experienceAfter } from "../../src/rules/experience.ts";
import { balance, floors, item } from "../snapshot/support.ts";
import { at, equipment, placed, publish, recipeFor } from "./support.ts";

const station = (name: string, x: number, own: Partial<CraftingStation> = {}): CraftingStation => ({
  id: name,
  hasSavedId: false,
  position: at(x),
  presentAtStart: true,
  name,
  craft: "alchemy",
  ...own,
});

describe("where a player brews", () => {
  test("leaves out a bench that isn't there, and marks one without a known way", () => {
    const { stations } = brewingOf(
      publish({
        grounds: [floors("outside", [-10, -10, 10, 10])],
        craftingStations: [
          station("Copper Still", 2),
          station("Buried Still", 5, { position: { ...at(5), y: -9 } }),
          station("Old Still", 3, { presentAtStart: false }),
        ],
      }),
    );
    expect(stations.map(({ name, conditions }) => [name, conditions.length > 0])).toEqual([
      ["Copper Still", false],
      ["Buried Still", true],
    ]);
  });

  test("names what opens a pot anywhere, and only what a new character can make", () => {
    const opens = { ref: { kind: "enchantment", id: "opens" } } as const;
    const members = {
      items: [
        item("pack", { name: "Kettle Pack", equipment: equipment({ builtInEnchantments: [{ enchantment: opens }] as never }) }), // prettier-ignore
        item("tea", { name: "Bog Tea" }),
        item("broth", { name: "Bog Broth" }),
      ],
      enchantments: [
        {
          id: "opens",
          name: "Opens",
          actions: [{ target: "self", effects: [], crafts: ["cooking"] }],
        },
      ],
      placedItems: [placed("pack"), placed("tea"), placed("broth")],
      recipes: [
        recipeFor("one", "Bog Tea Recipe", "tea", { tab: "Drinks", knownAtStart: true }),
        recipeFor("two", "Bog Broth Recipe", "broth"),
      ],
    } as unknown as Partial<Snapshot>;
    const { carried, known } = brewingOf(publish(members));
    expect(carried).toEqual([
      { craft: "cooking", item: { name: "Kettle Pack", address: "kettle-pack" } },
    ]);
    expect(known).toEqual([{ craft: "cooking", item: { name: "Bog Tea", address: "bog-tea" } }]);
  });
});

test("the first level has a price of its own, and the others rise with a power", () => {
  const rule = balance([
    { name: "RPGBalance.experienceFirstLevelXP", values: [70] },
    { name: "RPGBalance.experienceAddPerLevel", values: [40] },
    { name: "RPGBalance.experienceLevelExponent", values: [2] },
  ]);
  expect([1, 2, 3].map((level) => experienceAfter(rule, level))).toEqual([70, 160, 360]);
});
