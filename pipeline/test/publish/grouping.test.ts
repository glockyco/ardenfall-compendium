import { describe, expect, test } from "bun:test";
import type { Item, Snapshot } from "../../../contract/generated/snapshot.ts";
import {
  character,
  entry,
  facts,
  group,
  item,
  itemRef,
  list,
  listRef,
  quest,
} from "../snapshot/support.ts";
import {
  AS_IN_DEMO,
  action,
  at,
  container,
  count,
  equipment,
  lock,
  applied,
  effect,
  page,
  placed,
  person,
  PLAYER,
  potion,
  publish,
  recipeFor,
  talk,
  written,
} from "./support.ts";

const addresses = (members: Partial<Snapshot>) =>
  publish(members).documents.map(({ address, addition }) => [address, addition]);
const lying = (...items: readonly Item[]) => items.map(({ id }) => placed(id));

const LUCK = {
  effects: [effect("luck")],
  gameAnswers: written("effect", "luck", "Raises Luck by 1.", "Raises Luck by 10."),
};

describe("versions", () => {
  test("strengths of a potion share a page and go from weak to strong", () => {
    const [great, small] = [
      potion("p2", "Potion of Greater Luck", "Raises Luck by 9.", [applied("luck", 9)]),
      potion("p1", "Potion of Lesser Luck", "Raises Luck by 2.", [applied("luck", 2)]),
    ];
    const published = publish({
      items: [great.row, small.row],
      ...LUCK,
      gameAnswers: [great.tooltip, small.tooltip, ...LUCK.gameAnswers],
      placedItems: lying(great.row, small.row),
    });
    const luck = page(published, "potion-of-luck");
    expect(luck.name).toBe("Potion of Luck");
    expect(luck.versions.map(({ label }) => label)).toEqual(["Lesser", "Greater"]);
    expect(luck.alsoCalled).toEqual(["Potion of Lesser Luck", "Potion of Greater Luck"]);
    // A new character makes half of it.
    expect(luck.versions.map(({ facts }) => facts.effects.map(({ text }) => text))).toEqual([
      ["Raises Luck by 1."],
      ["Raises Luck by 4.5."],
    ]);
  });

  test("the only strength that a player gets has the name of the game, at the address of all of them", () => {
    const [great, small] = [
      potion("p2", "Potion of Greater Luck", "Raises Luck by 9.", [applied("luck", 9)]),
      potion("p1", "Potion of Lesser Luck", "Raises Luck by 2.", [applied("luck", 2)]),
    ];
    const published = publish(
      {
        items: [great.row, small.row],
        ...LUCK,
        gameAnswers: [great.tooltip, small.tooltip, ...LUCK.gameAnswers],
        placedItems: lying(small.row),
      },
      AS_IN_DEMO,
    );
    const { name, alsoCalled, easiest } = page(published, "potion-of-luck");
    expect([name, alsoCalled, easiest?.text]).toEqual(["Potion of Lesser Luck", [], "You can find it in Westford."]); // prettier-ignore
  });

  test("versions that differ in their seconds are told apart by them alone", () => {
    const both = [30, 15].map((seconds) => {
      const made = potion(`p${seconds}`, "Potion of Slowfall", `Fall slowly for ${seconds} seconds.`, [applied("fall", 1, seconds)]); // prettier-ignore
      // What they cost says less than what they do.
      return { ...made, row: { ...made.row, value: seconds / 3 } };
    });
    const published = publish({
      items: both.map(({ row }) => row),
      effects: [effect("fall")],
      gameAnswers: [...both.map(({ tooltip }) => tooltip), ...written("effect", "fall", "Fall slowly for 30 seconds.", "Fall slowly for 30 seconds.")], // prettier-ignore
      placedItems: lying(...both.map(({ row }) => row)),
    });
    const { versions } = page(published, "potion-of-slowfall");
    expect(versions.map(({ label }) => label).toSorted()).toEqual(["15 seconds", "30 seconds"]);
  });

  test("a word that looks like a strength proves nothing without a second strength", () => {
    const only = item("hat", { name: "Large Hat" });
    expect(addresses({ items: [only], placedItems: lying(only) })).toEqual([["large-hat", null]]);
  });

  test("an enchanted sword belongs to the page of the plain one, and a unique sword does not", () => {
    const plain = item("sword_iron", { name: "Iron Sword", equipment: equipment() });
    const glow = [
      {
        enchantment: { ref: { kind: "enchantment" as const, id: "glowing" }, levels: [1] },
        hidden: false,
        changesName: true,
      },
    ];
    const enchanted = { ...plain, equipment: equipment({ enchantments: glow, enchantedCost: 20 }) };
    const items = [
      { ...enchanted, id: "sword_iron_glowing", assetName: "sword_iron_glowing" },
      { ...enchanted, id: "other", assetName: "sword_iron_unique_a", name: "Old Iron Sword" },
      plain,
    ];
    const enchantments = [
      {
        id: "glowing",
        name: "Glowing",
        itemNamePattern: "Glowing {0}",
        icon: null,
        tooltip: { text: null, values: [] },
        slots: [],
        actions: [],
      },
    ];
    const published = publish({ items, placedItems: lying(...items), enchantments });
    const sword = page(published, "iron-sword");
    expect(sword.versions.map(({ name, facts: { value } }) => [name, value])).toEqual([
      ["Iron Sword", 1],
      ["Glowing Iron Sword", 21],
    ]);
    expect(sword.versions.map(({ label }) => label)).toEqual(["Plain", "Glowing Iron Sword"]);
    expect(page(published, "glowing-old-iron-sword").versions).toHaveLength(1);
    // Whoever looks for a sword wants the plain one, as long as a player is as sure to get it.
    const wayTo = (members: Partial<Snapshot>) =>
      page(publish({ items, enchantments, ...members }), "iron-sword").easiest?.version;
    const glowing = placed("sword_iron_glowing");
    const lists = [list("rare", [group([entry({ item: itemRef("sword_iron") }), entry({ weight: 9 })])])]; // prettier-ignore
    const containers = [container("c", { lootLists: [count(listRef("rare"))] })];
    // One in ten chests never hides the other one, which always lies there.
    expect(wayTo({ placedItems: [glowing], lootLists: lists, containers })).toBe(
      "Glowing Iron Sword",
    );
    const far = placed("sword_iron", { position: at(600) });
    expect(wayTo({ placedItems: [glowing, far] })).toBeNull();
    const found = page(publish({ items, enchantments, placedItems: [glowing] }), "iron-sword");
    expect([found.name, found.easiest?.text]).toEqual([
      "Glowing Iron Sword",
      "You can find it in Westford.",
    ]);
    const owners = [{ kind: "person" as const, id: "bo" }];
    const stolen = placed("sword_iron", { owners });
    expect(wayTo({ placedItems: [glowing, stolen], people: [person("bo", "Bo")] })).toBe(
      "Glowing Iron Sword",
    );
  });

  test("two looks of one cup are one version with the sources of both", () => {
    const cups = ["a", "b"].map((id) =>
      item(id, { name: "Cup", description: `A cup with a painted ${id}` }),
    );
    const [version, ...others] = page(
      publish({ items: cups, placedItems: lying(...cups) }),
      "cup",
    ).versions;
    expect(others).toEqual([]);
    expect(version?.sources).toMatchObject([{ kind: "lying", count: 2 }]);
  });

  test("versions with one name are told apart by the first thing that differs", () => {
    const hats = [3, 7].map((value) => item(`hat ${value}`, { name: "Hat", value }));
    const { versions } = page(publish({ items: hats, placedItems: lying(...hats) }), "hat");
    expect(versions.map(({ label }) => label)).toEqual(["Worth 3", "Worth 7"]);
  });
});

describe("equal names", () => {
  test("keys for different locks stay apart and say where the lock is", () => {
    const keys = ["a", "b"].map((id) => item(id, { name: "Key", assetName: `key_${id}` }));
    const chest = (id: string, x: number) =>
      container(`chest ${id}`, {
        position: { ...container("").position, x },
        lock: lock({ keys: [itemRef(id)] }),
      });
    expect(
      addresses({
        items: keys,
        placedItems: lying(...keys),
        containers: [chest("a", 0), chest("b", 80)],
      }),
    ).toEqual([
      ["key-for-westford", "for Westford"],
      ["key-for-east-of-westford", "for East of Westford"],
    ]);
  });

  test("notes with different texts stay apart by how they begin", () => {
    const note = (id: string, text: string) =>
      item(id, {
        name: "Note",
        book: { text, imageSha256: null, gainedStat: null, gainedStatAmount: null },
      });
    const notes = [note("a", "Do not open it."), note("b", "Meet me at dawn.")];
    expect(addresses({ items: notes, placedItems: lying(...notes) })).toEqual([
      ["note-begins-with-do-not-open-it", 'begins with "Do not open it."'],
      ["note-begins-with-meet-me-at-dawn", 'begins with "Meet me at dawn."'],
    ]);
  });

  test("things that nothing tells apart stop the build", () => {
    const twins = ["a", "b"].map((id) =>
      item(id, { name: "Coin", gameClass: id === "a" ? "ItemData" : "OtherItemData" }),
    );
    expect(() => publish({ items: twins })).toThrow("tells these items apart");
  });
});

describe("rows without a page", () => {
  const reasons = (members: Partial<Snapshot>) => [...publish(members).leftOut];
  const live = { items: [itemRef("prize")] };

  test("templates, tests and hidden rows", () => {
    expect(
      reasons({
        items: [
          item("base_sword"),
          item("sword_test"),
          item("secret", { hidden: true }),
          item("spare_key", { name: "Spare Key" }),
          item("sheet", {
            book: { text: "", imageSha256: null, gainedStat: null, gainedStatAmount: null },
          }),
          item("token", { questItem: true }),
        ],
      }),
    ).toEqual([
      ["a template", ["base_sword"]],
      ["a test", ["sword_test"]],
      ["hidden in the inventory", ["secret"]],
      ["a key that opens nothing", ["spare_key"]],
      ["a note with nothing on it", ["sheet"]],
      ["a quest item that no quest uses", ["token"]],
    ]);
  });

  test("an item of a disabled quest, unless a player can get it elsewhere", () => {
    const members: Partial<Snapshot> = {
      items: [item("prize")],
      quests: [
        quest("cut", {
          disabled: true,
          rewardSets: [
            {
              number: 1,
              name: null,
              given: "OnSuccess",
              enabledAtStart: true,
              rewards: [
                {
                  gameClass: "SomeReward",
                  amount: null,
                  amountName: null,
                  faction: null,
                  questObject: null,
                  items: live.items.map((ref) => count(ref)),
                },
              ],
            },
          ],
        }),
      ],
    };
    expect(reasons(members)).toEqual([
      ["only in quests that the game has switched off", ["prize"]],
    ]);
    expect(reasons({ ...members, placedItems: [placed("prize")] })).toEqual([]);
  });

  test("a gift of a conversation that nobody holds counts as switched off", () => {
    const give = action("giveItem", { who: PLAYER, subjects: [itemRef("prize")] });
    const members = { items: [item("prize")], dialogues: [talk("silent", [{ actions: [give] }])] };
    expect(reasons(members)).toEqual([
      ["only in quests that the game has switched off", ["prize"]],
    ]);
  });

  test("an item that only a list holds keeps its page and says that nobody can get it", () => {
    const published = publish({
      items: [item("rare", { name: "Rare Thing" })],
      characters: [character("ghost", { facts: facts({ items: [count(itemRef("rare"))] }) })],
    });
    expect(page(published, "rare-thing")).toMatchObject({
      obtainable: false,
      easiest: null,
      versions: [{ sources: [], dealers: [] }],
    });
  });
});

test("a recipe item has the name of its recipe, and two qualities are two pages", () => {
  const recipes = [recipeFor("r1", "Common Soup", "soup"), recipeFor("r2", "Quality Soup", "soup")];
  const sheets = recipes.map(({ id }) =>
    item(`sheet ${id}`, { name: "{0} Recipe", teachesRecipe: { kind: "recipe", id } }),
  );
  expect(
    addresses({
      items: [item("soup", { name: "Soup" }), ...sheets],
      recipes,
      placedItems: lying(...sheets),
    }).map(([address]) => address),
  ).toEqual(["common-soup-recipe", "quality-soup-recipe", "soup"]);
});
