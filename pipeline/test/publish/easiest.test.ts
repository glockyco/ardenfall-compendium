import { Wording } from "../../src/publish/wording.ts";
import { describe, expect, test } from "bun:test";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import type { SourceKind } from "../../src/publish/document.ts";
import { publishItems } from "../../src/publish/items.ts";
import { fitPlays, playFingerprint, type PlayRecord } from "../../src/reach/plays.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  character,
  check,
  entry,
  faction,
  facts,
  group,
  item,
  itemRef,
  list,
  listRef,
  shop,
  snapshotOf,
} from "../snapshot/support.ts";
import {
  action,
  at,
  COIN,
  container,
  count,
  door,
  lock,
  page,
  person,
  placed,
  PLAYER,
  publish,
  recipeFor,
  reply,
  spawner,
  startedQuest,
  talk,
  village,
  WORLD,
} from "./support.ts";

const CUP = itemRef("cup");
const OWNER = [{ kind: "person" as const, id: "bo" }];
const cup = [item("cup", { name: "Tin Cup", value: 10 })];

/** A list that holds the cup once in so many draws. */
const oneIn = (draws: number) =>
  list(`one in ${draws}`, [group([entry({ item: CUP }), entry({ weight: draws - 1 })])]);
const rolls = (draws: number) => [count(listRef(`one in ${draws}`))];

function easiest(members: Partial<Snapshot>) {
  const found = page(publish({ items: cup, ...members }), "tin-cup").easiest;
  if (found === null) throw new Error("There is no way to the cup.");
  return found;
}

const trader = (stock: Parameters<typeof shop>[1]): Partial<Snapshot> => ({
  shops: [shop("s", stock)],
  people: [
    person("bo", "Trader Bo", {
      shop: { kind: "shop", id: "s" },
      dialogues: [{ kind: "dialogue", id: "trade" }],
      canBePickpocketed: false,
    }),
  ],
  dialogues: [talk("trade", [{ actions: [action("openShop")] }])],
});
const sold = trader({ items: [count(CUP)] });

const wolf = (carried: string) => ({
  characters: [
    character("someone"),
    character("wolf", {
      facts: facts({ name: "Grey Wolf" }),
      carries: [{ item: itemRef(carried), count: 1, durability: null }],
    }),
  ],
  spawners: [
    spawner("w", {
      stages: [
        {
          weight: null,
          during: null,
          size: null,
          spawns: [{ character: { kind: "character" as const, id: "wolf" }, rule: null }],
        },
      ],
    }),
  ],
});

describe("the easiest way", () => {
  // Each pair differs in one step of the rule, and the harder way is better in every later step.
  const pairs: [string, Partial<Snapshot>, SourceKind, place: string][] = [
    [
      "a certain theft before a legal chance",
      {
        people: [person("bo", "Trader Bo")],
        placedItems: [placed("cup", { owners: OWNER })],
        lootLists: [oneIn(2)],
        containers: [container("c", { lootLists: rolls(2) })],
      },
      "lying",
      "Westford",
    ],
    [
      "a good chance in a shop before next to none for free",
      {
        ...trader({ lists: [count(listRef("one in 2"))] }),
        lootLists: [oneIn(2), oneIn(50)],
        containers: [container("c", { lootLists: rolls(50) })],
      },
      "shop",
      "Westford",
    ],
    [
      "a small chance in a shop before less than one in a hundred for free",
      {
        ...trader({ lists: [count(listRef("one in 40"))] }),
        lootLists: [oneIn(40), oneIn(200)],
        containers: [container("c", { lootLists: rolls(200) })],
      },
      "shop",
      "Westford",
    ],
    [
      "a stolen thing on the ground before a free one on an island in the sky",
      {
        people: [person("bo", "Trader Bo")],
        placedItems: [placed("cup", { owners: OWNER })],
        containers: [container("sky", { items: [count(CUP)], position: { ...at(80), y: 60 } })],
      },
      "lying",
      "Westford",
    ],
    [
      "a free thing high above the ground before a recipe that a player has to find",
      {
        items: [
          ...cup,
          item("sheet", { name: "Cup Recipe", teachesRecipe: { kind: "recipe", id: "r" } }),
        ],
        recipes: [recipeFor("r", "Cup Stew", "cup")],
        placedItems: [placed("sheet")],
        containers: [container("sky", { items: [count(CUP)], position: { ...at(80), y: 60 } })],
      },
      "container",
      "East of Westford",
    ],
    [
      "a bought thing before a stolen one",
      { ...sold, placedItems: [placed("cup", { owners: OWNER })] },
      "shop",
      "Westford",
    ],
    [
      "a thing far away before a fight",
      {
        ...wolf("cup"),
        places: [village("Westford"), village("Farwatch", 600)],
        placedItems: [placed("cup", { position: at(600) })],
      },
      "lying",
      "Farwatch",
    ],
    [
      "a bought thing before a locked chest",
      { ...sold, containers: [container("c", { items: [count(CUP)], lock: lock() })] },
      "shop",
      "Westford",
    ],
    [
      "a free thing far away before a bought one",
      {
        ...sold,
        places: [village("Westford"), village("Farwatch", 600)],
        placedItems: [placed("cup", { position: at(600) })],
      },
      "lying",
      "Farwatch",
    ],
    [
      "the nearest of two",
      {
        places: [village("Westford"), village("Farwatch", 600)],
        placedItems: [placed("cup", { position: at(600) }), placed("cup")],
      },
      "lying",
      "Westford",
    ],
  ];
  test.each(pairs)("%s", (_, members, kind, name) => {
    expect(easiest(members)).toMatchObject({ kind, place: { name } });
    // Lists and the search show the first source, and have to send a player to the same one.
    const [version] = page(publish({ items: cup, ...members }), "tin-cup").versions;
    expect(version?.sources[0]?.kind).toBe(kind);
  });

  const carrier = (members: Parameters<typeof person>[2] = {}): Partial<Snapshot> => ({
    people: [
      {
        ...person("bo", "Bo", { canBePickpocketed: false, ...members }),
        carries: [{ item: CUP, count: 1, durability: null }],
      },
    ],
  });

  test("killing someone peaceful comes after every other proven way", () => {
    const ways: Partial<Snapshot>[] = [
      { placedItems: [placed("cup", { owners: OWNER })] },
      { lootLists: [oneIn(200)], containers: [container("c", { lootLists: rolls(200) })] },
      wolf("cup"),
    ];
    for (const members of ways)
      expect(easiest({ ...carrier(), ...members }).kind).not.toBe("person");
    // When nothing else is left, the sentence has to say what it takes.
    expect(easiest(carrier()).text).toMatch(/killing Bo in Westford/);
  });

  test("an enemy counts as before", () => {
    const factions = [
      faction("Player"),
      faction("Robbers", {
        stances: [{ faction: { kind: "faction", id: "Player" }, standing: -600, enemy: true }],
      }),
    ];
    const members = carrier({ factions: [{ kind: "faction", id: "Robbers" }] });
    const lootLists = [oneIn(200)];
    const containers = [container("c", { lootLists: rolls(200) })];
    expect(easiest({ ...members, factions, lootLists, containers }).kind).toBe("person");
  });
});

describe("the first sentence of an item", () => {
  const sentence = (members: Partial<Snapshot>) => easiest(members).text;

  test("says where a chest stands and what opens it", () => {
    const chest = container("c", { name: "Chest", items: [count(CUP)] });
    expect(sentence({ containers: [chest] })).toMatch(/in a chest in Westford\.$/);
    expect(sentence({ containers: [{ ...chest, lock: lock() }] })).toMatch(
      /in a locked chest in Westford\..* lockpick \(Hard\)/,
    );
  });

  test("names the merchant, the price and how likely a new stock has it", () => {
    expect(sentence(sold)).toMatch(/^Trader Bo .*25 Pennies in Westford\.$/);
    const drawn = { ...trader({ lists: [count(listRef("one in 2"))] }), lootLists: [oneIn(2)] };
    expect(sentence(drawn)).toMatch(/25 Pennies in Westford.* 50% chance/);
  });

  test("warns of what is stealing", () => {
    const owned = [placed("cup", { owners: OWNER })];
    expect(sentence({ people: [person("bo", "Bo")], placedItems: owned })).toContain("stealing");
    expect(sentence({ placedItems: [placed("cup")] })).not.toContain("stealing");
  });

  test("gives the chance of all equal barrels together", () => {
    const containers = ["a", "b"].map((id) => container(id, { lootLists: rolls(5) }));
    expect(sentence({ lootLists: [oneIn(5)], containers })).toMatch(
      /36% chance .*2 barrels in Westford/,
    );
  });

  test("counts everything that a player searches in the place, but nothing that belongs to someone", () => {
    const containers = [
      container("a", { lootLists: rolls(5) }),
      container("b", { name: "Chest", lootLists: rolls(5), lock: lock({ keys: [itemRef("key")] }) }), // prettier-ignore
      container("c", { name: "Crate", lootLists: rolls(5), owners: OWNER }),
    ];
    const members = {
      items: [...cup, item("key", { name: "Brass Key" })],
      placedItems: [placed("key")],
      lootLists: [oneIn(5)],
      people: [person("bo", "Trader Bo")],
      containers,
    };
    // The lock holds only for the chest.
    expect(easiest(members)).toMatchObject({
      text: expect.stringMatching(/36% chance .*the barrel and the chest in Westford\. .*\bone\b.* locked \(Hard\)/i), // prettier-ignore
      chance: { any: 0.36 },
    });
  });

  test("names the quest that something needs beside a trait or a price", () => {
    const give = action("giveItem", { who: PLAYER, subjects: [CUP] });
    const pays = action("changeMoney", { who: PLAYER, amount: -900 });
    const rich = check({ kind: "money", comparison: "GreaterOrEqualTo", amount: 900 });
    const during = (...paid: ReturnType<typeof action>[]) =>
      sentence({
        items: [...cup, COIN],
        people: [person("ann", "Ann", { dialogues: [{ kind: "dialogue", id: "chat" }] })],
        quests: [startedQuest("lamp", { name: "The Lamp" })],
        dialogues: [
          talk(
            "chat",
            [{ replies: [reply("buy", { condition: rich })] }, { actions: [give, ...paid] }],
            [{ from: 1, to: 2, port: "buy" }],
            { quest: { kind: "quest", id: "lamp" } },
          ),
        ],
      });
    expect(during()).toMatch(/900 Pennies.*"The Lamp"/);
    // Money that is gone afterwards is a price.
    expect(during(pays)).toMatch(/for 900 Pennies.*"The Lamp"/);
  });

  test("names whom to fight and whom to pickpocket", () => {
    expect(sentence(wolf("cup"))).toMatch(/^The Grey Wolf in Westford .*killed/);
    const holder = (id: string, name: string) => ({
      ...person(id, name),
      carries: [{ item: CUP, count: 1, durability: null }],
    });
    expect(sentence({ people: [holder("a", "Ann")] })).toMatch(/pickpocket .* Ann in Westford/);
    // Several people of one name are not one person.
    expect(sentence({ people: [holder("a", "Villager"), holder("b", "Villager")] })).toMatch(
      /pickpocket .* a Villager in Westford/,
    );
  });

  test("names the locked door that a play met on the way", () => {
    const thing = placed("cup", { owners: OWNER });
    const loaded = indexSnapshot(
      snapshotOf({
        ...WORLD,
        items: [...cup, item("key", { name: "Brass Key" })],
        people: [person("bo", "Trader Bo")],
        placedItems: [thing, placed("key")],
        doors: [...(WORLD.doors ?? []), door("front", { lock: lock({ keys: [itemRef("key")] }) })],
      }),
    );
    const front = loaded.rows.door.get("front");
    if (front === undefined) throw new Error("There is no door.");
    const { productName, gameVersion, gameAssemblySha256 } = loaded.snapshot.build;
    const record: PlayRecord = {
      kind: "placedItem",
      id: thing.id,
      shows: "thing",
      by: "person",
      behind: "front",
      way: null,
      did: "Opened the house.",
      on: "2026-01-01",
      build: { productName, gameVersion, gameAssemblySha256 },
      fingerprint: playFingerprint(loaded, "placedItem", thing, front),
    };
    const published = publishItems(loaded, fitPlays(loaded, [record]), new Wording(new Map()));
    expect(page(published, "tin-cup").easiest?.text).toMatch(
      /in Westford behind a locked door \(Hard\).* The Brass Key/,
    );
  });

  test("speaks of boots as several", () => {
    const { easiest: found } = page(
      publish({ items: [item("b", { name: "Old Boots" })], placedItems: [placed("b")] }),
      "old-boots",
    );
    expect(found?.text).toMatch(/\bthem\b/);
  });

  test("tells that a recipe is known from the start", () => {
    const recipes = [recipeFor("r", "Cup Stew", "cup", { knownAtStart: true })];
    expect(sentence({ recipes })).toMatch(/Cup Stew.* from the start/);
  });
});
