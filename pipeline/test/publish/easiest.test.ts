import { Wording } from "../../src/publish/wording.ts";
import { describe, expect, test } from "bun:test";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import type { SourceKind } from "../../src/publish/document.ts";
import { publishItems } from "../../src/publish/items.ts";
import { fitPlays, playFingerprint, type PlayRecord } from "../../src/reach/plays.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  character,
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
  container,
  count,
  door,
  lock,
  page,
  person,
  placed,
  publish,
  recipeFor,
  spawner,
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
  const pairs: [string, Partial<Snapshot>, SourceKind, string][] = [
    [
      "a certain theft before a legal chance",
      {
        people: [person("bo", "Trader Bo")],
        placedItems: [placed("cup", { owners: OWNER })],
        lootLists: [oneIn(2)],
        containers: [container("c", { lootLists: rolls(2) })],
      },
      "lying",
      "You can find it in Westford, but taking it is theft.",
    ],
    [
      "a good chance in a shop before next to none for free",
      {
        ...trader({ lists: [count(listRef("one in 2"))] }),
        lootLists: [oneIn(2), oneIn(50)],
        containers: [container("c", { lootLists: rolls(50) })],
      },
      "shop",
      "Trader Bo sells it for 25 Pennies in Westford, with a 50% chance to be in stock.",
    ],
    [
      "a small chance in a shop before less than one in a hundred for free",
      {
        ...trader({ lists: [count(listRef("one in 40"))] }),
        lootLists: [oneIn(40), oneIn(200)],
        containers: [container("c", { lootLists: rolls(200) })],
      },
      "shop",
      "Trader Bo sells it for 25 Pennies in Westford, with a 3% chance to be in stock.",
    ],
    [
      "a stolen thing on the ground before a free one on an island in the sky",
      {
        people: [person("bo", "Trader Bo")],
        placedItems: [placed("cup", { owners: OWNER })],
        containers: [container("sky", { items: [count(CUP)], position: { ...at(80), y: 60 } })],
      },
      "lying",
      "You can find it in Westford, but taking it is theft.",
    ],
    [
      "a bought thing before a stolen one",
      { ...sold, placedItems: [placed("cup", { owners: OWNER })] },
      "shop",
      "Trader Bo sells it for 25 Pennies in Westford.",
    ],
    [
      "a thing far away before a fight",
      {
        ...wolf("cup"),
        places: [village("Westford"), village("Farwatch", 600)],
        placedItems: [placed("cup", { position: at(600) })],
      },
      "lying",
      "You can find it in Farwatch.",
    ],
    [
      "a bought thing before a locked chest",
      { ...sold, containers: [container("c", { items: [count(CUP)], lock: lock() })] },
      "shop",
      "Trader Bo sells it for 25 Pennies in Westford.",
    ],
    [
      "a free thing far away before a bought one",
      {
        ...sold,
        places: [village("Westford"), village("Farwatch", 600)],
        placedItems: [placed("cup", { position: at(600) })],
      },
      "lying",
      "You can find it in Farwatch.",
    ],
    [
      "the nearest of two",
      {
        places: [village("Westford"), village("Farwatch", 600)],
        placedItems: [placed("cup", { position: at(600) }), placed("cup")],
      },
      "lying",
      "You can find it in Westford.",
    ],
  ];
  for (const [name, members, kind, text] of pairs)
    test(name, () => {
      expect(easiest(members)).toMatchObject({ kind, text });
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
    expect(easiest(carrier()).text).toBe("You get it by killing Bo in Westford.");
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
    expect(easiest({ ...members, factions, lootLists, containers })).toMatchObject({
      kind: "person",
      text: "Bo in Westford drops it when killed.",
    });
  });

  test("an unconfirmed way comes last", () => {
    const placedItems = [placed("cup", { position: at(0, 0, "cellar") })];
    expect(easiest({ ...sold, placedItems }).kind).toBe("shop");
  });
});

describe("the first sentence of an item", () => {
  const sentence = (members: Partial<Snapshot>) => easiest(members).text;

  test("says where a chest stands and what opens it", () => {
    const chest = container("c", { name: "Chest", items: [count(CUP)] });
    expect(sentence({ containers: [chest] })).toBe("It is in a chest in Westford.");
    expect(sentence({ containers: [{ ...chest, lock: lock() }] })).toBe(
      "It is in a locked chest in Westford. You need a lockpick (Hard).",
    );
  });

  test("gives the chance of all equal barrels together", () => {
    const containers = ["a", "b"].map((id) => container(id, { lootLists: rolls(5) }));
    expect(sentence({ lootLists: [oneIn(5)], containers })).toBe(
      "There is a 36% chance to find it in the 2 barrels in Westford.",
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
      text: "There is a 36% chance to find it in the barrel and the chest in Westford.",
      chance: { any: 0.36 },
    });
  });

  test("names whom to fight and whom to pickpocket", () => {
    expect(sentence(wolf("cup"))).toBe("The Grey Wolf in Westford drops it when killed.");
    const holder = (id: string, name: string) => ({
      ...person(id, name),
      carries: [{ item: CUP, count: 1, durability: null }],
    });
    expect(sentence({ people: [holder("a", "Ann")] })).toBe(
      "Ann in Westford carries it and can be pickpocketed.",
    );
    // Several people of one name are not one person.
    expect(sentence({ people: [holder("a", "Villager"), holder("b", "Villager")] })).toBe(
      "A Villager in Westford carries it and can be pickpocketed.",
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
    expect(page(published, "tin-cup").easiest?.text).toBe(
      "You can find it in Westford behind a locked door (Hard), but taking it is theft. The Brass Key opens it too.",
    );
  });

  test("speaks of boots as several", () => {
    const { easiest: found } = page(
      publish({ items: [item("b", { name: "Old Boots" })], placedItems: [placed("b")] }),
      "old-boots",
    );
    expect(found?.text).toBe("You can find them in Westford.");
  });

  test("tells that a recipe is known from the start", () => {
    const recipes = [recipeFor("r", "Cup Stew", "cup", { knownAtStart: true })];
    expect(sentence({ recipes })).toMatch(/recipe Cup Stew, which you know from the start\.$/);
  });
});
