import type { GameRules } from "../../src/rules/game.ts";
import { describe, expect, test } from "bun:test";
import type { Equipment, Snapshot } from "../../../contract/generated/snapshot.ts";
import {
  faction,
  character,
  check,
  entry,
  facts,
  floors,
  group,
  item,
  itemRef,
  list,
  listRef,
  quest,
  questObject,
  shop,
} from "../snapshot/support.ts";
import {
  AS_IN_DEMO,
  action,
  at,
  BALANCE,
  container,
  count,
  equipment,
  lock,
  page,
  part,
  person,
  placed,
  PLAYER,
  publish,
  publishedPlaces,
  recipeFor,
  reply,
  sourcesOf,
  spawner,
  startedQuest,
  talk,
  texts,
  wholeQuest,
  WORLD,
} from "./support.ts";

const gem = item("gem", { name: "Gem" });
const giver = person("g", "Granny", { dialogues: [{ kind: "dialogue", id: "chat" }] });
const sources = (members: Partial<Snapshot>) =>
  sourcesOf(publish({ items: [gem], ...members }), "gem");
/** One draw between the gem and nothing. */
const coinFlip = list("flip", [group([entry({ item: itemRef("gem") }), entry({})])]);

describe("containers", () => {
  test("equal containers of a place are one row with the chance of at least one", () => {
    const [row, ...others] = sources({
      lootLists: [coinFlip],
      containers: ["a", "b"].map((id) => container(id, { lootLists: [count(listRef("flip"))] })),
    });
    expect(others).toEqual([]);
    expect(row).toMatchObject({
      kind: "container",
      from: "Barrel",
      count: 2,
      place: { name: "Westford" },
      amount: { from: 1, to: 1 },
      chance: { kind: "chance", each: { from: 0.5, to: 0.5 }, any: 0.75 },
    });
    expect(row?.spots).toEqual([{ map: "world", x: 0, y: 0, z: 0 }]);
  });

  test("containers that hold another number stand in rows of their own, each with what it can hold", () => {
    const some = (id: string, minCount: number, maxCount: number) =>
      list(id, [group([entry({ item: itemRef("gem"), minCount, maxCount })])]);
    const rows = sources({
      lootLists: [some("few", 90, 180), some("many", 120, 240)],
      containers: ["few", "many", "many"].map((held, at) =>
        container(`${at}`, { lootLists: [count(listRef(held))] }),
      ),
    });
    expect(rows.map((row) => [row.count, row.amount])).toEqual(
      expect.arrayContaining([
        [1, { from: 90, to: 180 }],
        [2, { from: 120, to: 240 }],
      ]),
    );
    expect(rows).toHaveLength(2);
  });

  test("a container rolls a list that it holds twice two times, and nested lists too", () => {
    const outer = list("outer", [group([entry({ list: listRef("flip") })])]);
    const [row] = sources({
      lootLists: [coinFlip, outer],
      containers: [container("a", { lootLists: [count(listRef("outer"), 2)] })],
    });
    expect(row).toMatchObject({
      amount: { from: 1, to: 2 },
      chance: { each: { from: 0.75, to: 0.75 }, any: 0.75 },
    });
  });

  test("the draw counts two looks of one thing together", () => {
    const looks = ["a", "b"].map((id) => item(id, { name: "Cup" }));
    const cups = list("cups", [
      group([...looks.map(({ id }) => entry({ item: itemRef(id) })), entry({})]),
    ]);
    const published = publish({
      items: looks,
      lootLists: [cups],
      containers: [container("a", { lootLists: [count(listRef("cups"))] })],
    });
    expect(sourcesOf(published, "cup")).toMatchObject([{ chance: { any: 0.6667 } }]);
  });

  test("a lock names its key and its level, and an owner makes it theft", () => {
    const items = [gem, item("key_a", { name: "Brass Key" })];
    const locked = (id: string, members: Parameters<typeof lock>[0]) =>
      container(id, { items: [count(itemRef("gem"))], lock: lock(members) });
    const owners = [{ kind: "faction" as const, id: "guard" }];
    const members: Partial<Snapshot> = {
      items,
      placedItems: [placed("key_a")],
      factions: [faction("guard")],
      containers: [
        locked("a", { keys: [itemRef("key_a")] }),
        locked("b", { keys: [itemRef("key_a")], canBePicked: false }),
        locked("c", { state: "Unlocked" }),
        { ...locked("d", { state: "Unlocked" }), owners },
      ],
    };
    const published = publish(members);
    expect(sourcesOf(published, "gem").map(texts)).toEqual([
      [],
      ["Locked (Hard). The Brass Key opens it too."],
      ["Locked. You need the Brass Key."],
      ["Owned by someone, so taking it is stealing."],
    ]);
    expect(
      sourcesOf(published, "gem").map(({ conditions }) => conditions.map(({ short }) => short)),
    ).toEqual([[], ["Locked (Hard)"], ["Locked"], ["Theft"]]);
    const [, first] = sourcesOf(published, "gem");
    expect(first?.conditions[0]?.items).toEqual([{ name: "Brass Key", address: "brass-key" }]);
    expect(page(published, "brass-key").uses.opens).toHaveLength(2);
  });

  test("a body keeps what the character had, except for what the game holds back", () => {
    const hero = character("hero", {
      facts: facts({ name: "Old Hero", items: [count(itemRef("gem"))] }),
    });
    const body = { character: { kind: "character" as const, id: "hero" }, keepsArmor: false };
    const at75 = (keepsOtherItems: boolean) =>
      sources({
        items: [{ ...gem, notLootableChance: 0.25 }],
        characters: [hero],
        placedItems: [placed("gem")],
        containers: [container("a", { name: null, body: { ...body, keepsOtherItems } })],
      }).filter(({ kind }) => kind === "body");
    expect(at75(true)).toMatchObject([{ from: "Body of Old Hero", chance: { any: 0.75 } }]);
    expect(at75(false)).toEqual([]);
  });
});

describe("places", () => {
  test("an interior has the ways into it, and what no door leads to has no page", () => {
    const [row, ...others] = sources({
      placedItems: [
        placed("gem", { position: at(3, 4, "hut") }),
        placed("gem", { position: at(0, 0, "cellar") }),
      ],
    });
    expect(others).toEqual([]);
    expect(row?.place).toEqual({
      name: "Old Hut",
      address: "old-hut",
      region: null,
      entrances: [
        { place: "Westford", address: "westford", spot: { map: "world", x: 10, y: 0, z: 0 } },
      ],
    });
    expect(row?.spots).toEqual([{ map: "interior", x: 3, y: 0, z: 4 }]);
  });

  test("a spot near a village is named by its direction, and what nothing brings in is nowhere", () => {
    const [near, ...hidden] = sources({
      placedItems: [
        placed("gem", { position: at(0, 90) }),
        placed("gem", { presentAtStart: false }),
      ],
    });
    expect(near?.place?.name).toBe("North of Westford");
    expect(hidden).toEqual([]);
  });
});

test("the map gets the places and interiors that a player can reach", () => {
  const [village] = publishedPlaces({}).index.outdoors;
  const members: Partial<Snapshot> = {
    grounds: [floors("outside", [-200, -200, 500, 200]), floors("inside", [-10, -10, 100, 10])],
    places: ["Farmount", "Highmoor"].map((name, index) => ({
      id: name,
      name,
      placeType: "Region",
      shownOnMap: false,
      announcedOnEntry: true,
      icon: null,
      position: null,
      travelPosition: null,
      // The grid of the outdoor map holds one cell of one metre.
      volumes: [
        { centerX: index * 900, centerY: 0, centerZ: 0, sizeX: 300, sizeY: 1, sizeZ: 100 },
        { centerX: index * 900 + 2, centerY: 0, centerZ: 0, sizeX: -100, sizeY: 1, sizeZ: 100 },
      ],
    })),
  };
  const { outdoors, interiors } = publishedPlaces(members, AS_IN_DEMO).index;
  expect(village).toEqual({
    name: "Westford",
    address: "westford",
    isRegion: false,
    region: null,
    centre: { map: "world", x: 0, y: 0, z: 0 },
  });
  expect(outdoors.map(({ name, centre }) => [name, centre.x])).toEqual([["Farmount", 0.5]]);
  expect(interiors).toEqual([
    {
      name: "Old Hut",
      address: "old-hut",
      entrances: [
        {
          place: expect.any(String),
          address: "farmount",
          spot: { map: "world", x: 10, y: 0, z: 0 },
        },
      ],
    },
  ]);
});

describe("people and creatures", () => {
  const imp = (members = {}) =>
    character("imp", {
      facts: facts({ name: "Imp" }),
      carries: [{ item: itemRef("gem"), count: 2, durability: null }],
      ...members,
    });
  const spawn = (rule: { weight: number; minCount: number; maxCount: number | null } | null) => ({
    character: { kind: "character" as const, id: "imp" },
    rule,
  });

  test("what a creature carries is certain, and its spawner says how often it comes back", () => {
    const [row] = sources({
      characters: [imp()],
      spawners: [
        spawner("s", {
          respawnTime: 259_200,
          respawns: [
            {
              weight: 1,
              during: null,
              size: { min: 2, max: 3 },
              spawns: [spawn({ weight: 1, minCount: 1, maxCount: null })],
            },
          ],
        }),
      ],
    });
    expect(row).toMatchObject({
      kind: "creature",
      from: "Imp",
      count: 2,
      amount: { from: 2, to: 2 },
      chance: { kind: "certain" },
    });
    expect(texts(row ?? never())).toEqual([
      "Take it from their bodies.",
      "Comes back 3 days after you kill all of them here, once you've left the area.",
    ]);
  });

  test("a creature that comes back rolls its list each time, and one of a single spot keeps its roll", () => {
    const chances = (gameClass: string, rules: Partial<GameRules> = {}) => {
      const lists = facts({ name: "Imp", lootLists: [count(listRef("flip"))] });
      const members = {
        stages: [{ weight: null, during: null, size: null, spawns: [spawn(null)] }],
      };
      const published = publish(
        {
          items: [gem],
          lootLists: [coinFlip],
          characters: [imp({ facts: lists, carries: [] })],
          spawners: [spawner("s", { gameClass, ...members })],
        },
        rules,
      );
      return sourcesOf(published, "gem").map(({ chance }) => chance);
    };
    expect(chances("NPCRandomSpawner")).toMatchObject([{ any: 0.5 }]);
    expect(chances("LocalNPCSpawner")).toEqual([]);
    // The game of the Demo has no such seed.
    expect(chances("NPCRandomSpawner", { rollsAnew: false })).toEqual([]);
  });

  test("a creature of a later stage comes only after the first ones are dead", () => {
    const stage = (id: string) => ({
      weight: null,
      during: null,
      size: null,
      spawns: [{ character: { kind: "character" as const, id }, rule: null }],
    });
    const [row] = sources({
      characters: [imp(), character("guard")],
      spawners: [spawner("s", { stages: [stage("guard"), stage("imp")] })],
    });
    expect(texts(row ?? never())).toContain(
      "Appears once you have killed the first ones here and left for a while.",
    );
  });

  test("a random encounter draws its lists once, even one that it names twice", () => {
    const [row] = sources({
      lootLists: [coinFlip],
      characters: [imp({ facts: facts({ name: "Imp", lootLists: [count(listRef("flip"), 2)] }) })],
      encounters: [
        {
          id: "e",
          hasSavedId: true,
          position: at(),
          presentAtStart: true,
          level: { fromArea: true, offset: 0, fixed: null },
          nothingWeight: 1,
          nothingDuration: 1,
          scenes: [
            {
              name: null,
              weight: 1,
              duration: 1,
              conditions: [],
              characters: [
                {
                  character: { kind: "character", id: "imp" },
                  drawsItems: true,
                  followsLeader: false,
                  shop: null,
                  dialogues: [],
                  routines: null,
                },
              ],
            },
          ],
        },
      ],
    });
    // The scene comes half of the time, and the one roll gives the gem half of the time.
    expect(row).toMatchObject({ amount: { from: 1, to: 1 }, chance: { any: 0.25 } });
  });

  test("a scene that waits for a quest names it, unless the journal hides the quest", () => {
    const laterOf = (hiddenInJournal: boolean) =>
      sources({
        characters: [imp({ facts: facts({ name: "Imp", items: [count(itemRef("gem"))] }) })],
        quests: [startedQuest("lamp", { name: "Light the Lamp", hiddenInJournal })],
        encounters: [
          {
            id: "e",
            hasSavedId: true,
            position: at(),
            presentAtStart: true,
            level: { fromArea: true, offset: 0, fixed: null },
            nothingWeight: 0,
            nothingDuration: 1,
            scenes: [
              {
                name: null,
                weight: 1,
                duration: 1,
                conditions: [
                  check({
                    kind: "questState",
                    value: "started",
                    questPart: part("lamp"),
                  }),
                ],
                characters: [
                  {
                    character: { kind: "character", id: "imp" },
                    drawsItems: false,
                    followsLeader: false,
                    shop: null,
                    dialogues: [],
                    routines: null,
                  },
                ],
              },
            ],
          },
        ],
      })[0]?.conditions.at(-1);
    expect(laterOf(false)).toMatchObject({
      text: 'Appears once the quest "Light the Lamp" has started.',
      short: "Quest: Light the Lamp",
    });
    expect(laterOf(true)?.short).toBe("Not at the start");
  });
});

describe("what people wear", () => {
  const wears = (id: string, slots: readonly string[], usesAllSlots = false) =>
    item(id, { name: id, equipment: equipment({ slots: [...slots], usesAllSlots }) });
  /** How to take each thing that Ann has on her. */
  const ways = (...items: ReturnType<typeof item>[]) => {
    const carries = items.map(({ id }) => ({ item: itemRef(id), count: 1, durability: null }));
    const published = publish({ items, people: [{ ...person("a", "Ann"), carries }] });
    return items.map(({ id }) => texts(sourcesOf(published, id.toLowerCase())[0]!)[0]);
  };
  const POCKET = "You can pickpocket it from them, or take it from their body if you kill them.";
  const WORN = "Ann wears it. Kill them and take it from their body.";
  const MAYBE = "Kill them and take it from their body, or pickpocket it while they aren't wearing it."; // prettier-ignore

  test("can't be pickpocketed", () => {
    expect(ways(item("key", { name: "Key" }), wears("Hat", ["Head"]))).toEqual([POCKET, WORN]);
  });

  test("is one row for a man and a woman of one name in one place", () => {
    const hat = wears("Hat", ["Head"]);
    const carries = [{ item: itemRef("Hat"), count: 1, durability: null }];
    const people = ["Male", "Female"].map((gender) => ({
      ...person(gender, "Villager", { gender }),
      carries,
    }));
    const rows = sourcesOf(publish({ items: [hat], people }), "hat");
    expect(rows.map(({ count }) => count)).toEqual([2]);
    expect(texts(rows[0]!)[0]).toBe("They wear it. Kill them and take it from their bodies.");
  });

  test("is only one of several things for the same place", () => {
    expect(ways(wears("Cap", ["Head"]), wears("Hat", ["Head"]), wears("Boot", ["Feet"]))).toEqual([
      MAYBE,
      MAYBE,
      WORN,
    ]);
    // A hand for each ring.
    const hands = ["Left", "Right"];
    expect(ways(wears("Ring", hands), wears("Band", hands))).toEqual([WORN, WORN]);
    expect(ways(wears("Ring", hands), wears("Glove", hands, true))).toEqual([MAYBE, MAYBE]);
  });

  test("is every hat that one draw can give, because they never have two of them", () => {
    const hats = [wears("Cap", ["Head"]), wears("Hat", ["Head"])];
    const draw = group(hats.map(({ id }) => entry({ item: itemRef(id) })));
    const waysWith = (draws: number) => {
      const lists = [count(listRef("hats"), draws)];
      const ann = { name: "Ann", humanoid: true, canBePickpocketed: true, lootLists: lists };
      const one = { character: { kind: "character" as const, id: "a" }, rule: null };
      const published = publish({
        items: hats,
        lootLists: [list("hats", [draw]), list("more", [draw])],
        characters: [character("a", { facts: facts(draws === 1 ? ann : { ...ann, lootLists: [count(listRef("hats")), count(listRef("more"))] }) })], // prettier-ignore
        spawners: [spawner("s", { gameClass: "NPCRandomSpawner", stages: [{ weight: null, during: null, size: null, spawns: [one] }] })], // prettier-ignore
      });
      return sourcesOf(published, "cap")[0]?.conditions[0];
    };
    expect(waysWith(1)).toMatchObject({ isWorn: true, isInPocketsUnworn: false });
    expect(waysWith(2)).toMatchObject({ isWorn: false, isInPocketsUnworn: true });
  });
});

test("a kill names its bounty only where one counts", () => {
  const hat = item("hat", { name: "Hat", equipment: equipment({ slots: ["Head"] }) });
  const carries = [{ item: itemRef("hat"), count: 1, durability: null }];
  const wayIn = (region: string | null, worn = true) => {
    const cells = (WORLD.cells ?? []).map((cell) => ({
      ...cell,
      crimeRegion: region === null ? null : { kind: "crimeRegion" as const, id: region },
    }));
    const members = {
      items: [worn ? hat : item("hat", { name: "Hat" })],
      people: [{ ...person("a", "Ann"), carries }],
      cells,
    };
    const crimeRegions = [{ id: "west", name: "Westlands", subtext: null, prisons: [] }];
    return texts(sourcesOf(publish({ ...members, crimeRegions }), "hat")[0]!);
  };
  const kill = "Ann wears it. Kill them and take it from their body.";
  expect(wayIn(null)).toEqual([kill]);
  const bounty = "If anyone sees the kill, you get a bounty of 1,200.";
  expect(wayIn("west")).toEqual([kill, bounty]);
  // Whoever can't pickpocket it has to kill for it too.
  expect(wayIn("west", false)[1]).toBe(bounty);
});

const gettable = (documents: readonly { address: string; obtainable: boolean }[]) =>
  documents.flatMap(({ address, obtainable }) => (obtainable ? address : []));

describe("shops", () => {
  const ware = (id: string, value: number) => item(id, { name: id, value });
  const wares = [ware("Bread", 1), ware("Cheese", 3)];
  const stock = {
    items: [count(itemRef("Bread"), 5)],
    lists: [count(listRef("maybe cheese"))],
  };
  const trader = person("t", "Trader Bo", {
    shop: { kind: "shop", id: "stall" },
    dialogues: [{ kind: "dialogue", id: "trade" }],
  });
  const members: Partial<Snapshot> = {
    items: wares,
    lootLists: [list("maybe cheese", [group([entry({ item: itemRef("Cheese") }), entry({})])])],
    shops: [shop("stall", stock)],
    people: [trader],
    dialogues: [talk("trade", [{ replies: [reply("a", { actions: [action("openShop")] })] }])],
  };

  test("a price rounds a half to the even number, and drawn stock has a chance", () => {
    const published = publish(members);
    expect(sourcesOf(published, "bread")).toMatchObject([
      { kind: "shop", from: "Trader Bo", price: 2, amount: { from: 5, to: 5 }, count: 1 },
    ]);
    expect(sourcesOf(published, "cheese")).toMatchObject([{ price: 8, chance: { any: 0.5 } }]);
    expect(texts(sourcesOf(published, "bread")[0] ?? never())).toEqual(["Always in stock."]);
    expect(texts(sourcesOf(published, "cheese")[0] ?? never())).toEqual([
      "The stock changes every day.",
    ]);
  });

  test("a shop asks for the enchantment of a sword too", () => {
    const enchantments = [{ enchantment: { ref: { kind: "enchantment" as const, id: "glow" }, levels: [1] }, hidden: false, changesName: null }]; // prettier-ignore
    const priceOf = (enchanted: Partial<Equipment>) =>
      sourcesOf(
        publish({
          ...members,
          items: [item("Bread", { name: "Sword", value: 4, equipment: equipment(enchanted) })],
          lootLists: [],
          shops: [shop("stall", { items: stock.items })],
          enchantments: [{ id: "glow", name: "Glow", itemNamePattern: null, icon: null, tooltip: { text: null, values: [] }, slots: [], actions: [] }], // prettier-ignore
        }),
        "sword",
      )[0]?.price;
    expect([priceOf({}), priceOf({ enchantments, enchantedCost: 20 })]).toEqual([10, 60]);
  });

  test("the goods of a merchant whom a draw brings count the days without the merchant", () => {
    const road = {
      id: "road",
      hasSavedId: true,
      position: at(),
      presentAtStart: true,
      level: { fromArea: true, offset: 0, fixed: null },
      nothingWeight: 3,
      nothingDuration: 1,
      scenes: [
        {
          name: null,
          weight: 1,
          duration: 1,
          conditions: [],
          characters: [
            {
              character: { kind: "character" as const, id: "t" },
              drawsItems: true,
              followsLeader: false,
              shop: { kind: "shop" as const, id: "stall" },
              dialogues: [{ kind: "dialogue" as const, id: "trade" }],
              routines: null,
            },
          ],
        },
      ],
    };
    const published = publish({
      ...members,
      people: [],
      characters: [character("t", { facts: facts({ name: "Trader Bo", humanoid: true }) })],
      encounters: [road],
    });
    expect(sourcesOf(published, "bread")).toMatchObject([{ chance: { any: 0.25 } }]);
    expect(sourcesOf(published, "cheese")).toMatchObject([{ chance: { any: 0.125 } }]);
  });

  test("nothing is always in stock at a shop that opens only after a quest", () => {
    const opens = check({
      kind: "questState",
      questPart: { quest: { kind: "quest", id: "q" }, phase: null, objective: null, event: null, questObject: null, rewardSet: null }, // prettier-ignore
      value: "succeeded",
    });
    const published = publish({
      ...members,
      quests: [wholeQuest("q", { name: "Light the Lamp" })],
      dialogues: [
        talk("trade", [
          { replies: [reply("a", { condition: opens, actions: [action("openShop")] })] },
        ]),
      ],
    });
    const said = texts(sourcesOf(published, "bread")[0] ?? never());
    expect(said.join(" ")).toContain("Light the Lamp");
    expect(said).not.toContain("Always in stock.");
  });

  test("whoever sends a player away after a quest says until when they sell", () => {
    const isOver = check({
      kind: "questState",
      questPart: { quest: { kind: "quest", id: "q" }, phase: null, objective: null, event: null, questObject: null, rewardSet: null }, // prettier-ignore
      value: "succeeded",
    });
    const saysNo = (nodes: Parameters<typeof talk>[1], edges: Parameters<typeof talk>[2]) =>
      texts(
        sourcesOf(
          publish({
            ...members,
            quests: [startedQuest("q", { name: "Light the Lamp" })],
            dialogues: [talk("trade", nodes, edges)],
          }),
          "bread",
        )[0] ?? never(),
      );
    const branch = {
      role: "branch" as const,
      branches: [
        { port: "yes", condition: isOver },
        { port: "no", condition: null },
      ],
    };
    const open = { actions: [action("openShop")] };
    const no = { from: 1, to: 2, port: "no" };
    expect(saysNo([branch, open], [no])).toEqual([
      'Sells to you only until you complete "Light the Lamp".',
    ]);
    // One answer after the quest and another one before it, each with its own way to the shop.
    const [yes, other] = [{ from: 1, to: 3, port: "yes" }, open];
    expect(saysNo([branch, open, other], [no, yes])).toEqual(["Always in stock."]);
    // Both answers lead to the shop.
    expect(saysNo([branch, open], [no, { ...no, port: "yes" }])).toEqual(["Always in stock."]);
  });

  test("a merchant who never offers the shop sells nothing", () => {
    const { documents } = publish({ ...members, dialogues: [talk("trade", [{}])] });
    expect(gettable(documents)).toEqual([]);
  });

  test("stock that waits for a switch counts only when a conversation turns it on", () => {
    const waiting = shop("stall", { ...stock, switchId: "more", enabledAtStart: false });
    const turnOn = action("switchShopStock", {
      name: "more",
      value: "True",
      subjects: [{ kind: "shop", id: "stall" }],
    });
    const actions = [action("openShop"), turnOn];
    const switched = {
      ...members,
      shops: [waiting],
      dialogues: [talk("trade", [{ replies: [reply("a", { actions })] }])],
    };
    const before = publish({ ...members, shops: [waiting] });
    expect(gettable(before.documents)).toEqual([]);
    expect(texts(sourcesOf(publish(switched), "bread")[0] ?? never())).toContain(
      "For sale after a conversation with Trader Bo.",
    );
  });

  test("a display says that a part of the stock can be stolen, up to its largest value", () => {
    const display = container("shelf", {
      name: "Shelf",
      lock: lock({ level: "Easy", levelName: "Easy" }),
      shop: { shop: { kind: "shop", id: "stall" }, itemCount: 1, maxValue: 2 },
    });
    const published = publish({ ...members, containers: [display] });
    expect(texts(sourcesOf(published, "bread")[0] ?? never())[1]).toBe(
      "You can steal a few of the goods from Shelf (locked, Easy). Every new stock changes them, and then it is locked again.",
    );
    expect(texts(sourcesOf(published, "cheese")[0] ?? never())).toHaveLength(1);
  });

  test("certain sources come first, then shops, then the best chance", () => {
    const flip = list("flip", [group([entry({ item: itemRef("Bread") }), entry({})])]);
    const rare = list("rare", [group([entry({ item: itemRef("Bread") }), entry({ weight: 9 })])]);
    const published = publish({
      ...members,
      lootLists: [...(members.lootLists ?? []), flip, rare],
      containers: [
        container("rare", { name: "Crate", lootLists: [count(listRef("rare"))] }),
        container("flip", { lootLists: [count(listRef("flip"))] }),
        container("full", { name: "Sack", items: [count(itemRef("Bread"))] }),
      ],
    });
    expect(sourcesOf(published, "bread").map(({ from }) => from)).toEqual([
      "Sack",
      "Trader Bo",
      "Barrel",
      "Crate",
    ]);
  });
});

describe("conversations and quests", () => {
  const give = action("giveItem", { who: PLAYER, subjects: [itemRef("gem")], amount: 3 });
  const speech = {
    id: "speech",
    gameId: "speech",
    used: true,
    isAttribute: false,
    name: "Speech",
    shortName: null,
    description: null,
    longDescription: null,
    icon: null,
    affects: [],
    affectsSkills: [],
  };
  const chat = (nodes: Parameters<typeof talk>[1], edges: Parameters<typeof talk>[2]) =>
    sources({
      people: [giver],
      dialogues: [talk("chat", nodes, edges)],
      items: [gem, item("toy", { name: "Toy" })],
      stats: [speech],
      traits: ["cook", "smith"].map((id) => ({
        id,
        name: id,
        description: null,
        longDescription: null,
        icon: null,
        requirement: null,
      })),
      balance: {
        ...BALANCE,
        characterCreation: {
          ...BALANCE.characterCreation,
          traitChoices: [{ kind: "trait", id: "cook" }],
        },
      },
    });
  const persuade = check({
    kind: "stat",
    comparison: "GreaterOrEqualTo",
    subjects: [{ kind: "stat", id: "speech" }],
    amount: 40,
  });
  const has = (trait: string) => check({ kind: "trait", subjects: [{ kind: "trait", id: trait }] });

  test("a gift asks for what every way to it asks for", () => {
    const [row] = chat(
      [
        { replies: [reply("a", { check: persuade }), reply("b", { condition: has("cook") })] },
        { actions: [give] },
      ],
      [
        { from: 1, to: 2, port: "a" },
        { from: 1, to: 2, port: "b" },
      ],
    );
    expect(row).toMatchObject({ kind: "gift", from: "Granny", amount: { from: 3, to: 3 } });
    expect(texts(row ?? never())).toEqual(["Needs Speech 40 or the cook trait."]);
  });

  test("a free way beside the check asks for nothing", () => {
    const [row] = chat(
      [{ replies: [reply("a", { check: persuade }), reply("b")] }, { actions: [give] }],
      [
        { from: 1, to: 2, port: "a" },
        { from: 1, to: 2, port: "b" },
      ],
    );
    expect(texts(row ?? never())).toEqual([]);
  });

  test("a reply for a trait that no character can have gives nothing", () => {
    const rows = chat(
      [{ replies: [reply("a", { condition: has("smith") })] }, { actions: [give] }],
      [{ from: 1, to: 2, port: "a" }],
    );
    expect(rows).toEqual([]);
  });

  test("a price in items is named, and handing the same thing back is no gift", () => {
    const take = (id: string) => action("takeItem", { who: PLAYER, subjects: [itemRef(id)] });
    const swap = (id: string) =>
      chat([{ actions: [take(id)] }, { actions: [give] }], [{ from: 1, to: 2, port: null }]);
    expect(texts(swap("toy")[0] ?? never())).toEqual(["You hand over Toy."]);
    expect(swap("gem")).toEqual([]);
  });

  test("a disabled quest gives nothing, and a live one names itself", () => {
    const errand = (disabled: boolean) =>
      sources({
        people: [{ ...giver, facts: facts({ name: "Granny" }) }],
        quests: [
          wholeQuest("errand", {
            name: "The Errand",
            disabled,
            objects: [
              questObject({
                people: [{ kind: "person", id: "g" }],
                dialogues: [{ kind: "dialogue", id: "chat" }],
              }),
            ],
          }),
        ],
        dialogues: [
          talk("chat", [{ actions: [give] }], [], { quest: { kind: "quest", id: "errand" } }),
        ],
        placedItems: [placed("gem")],
      }).filter(({ kind }) => kind === "gift");
    expect(errand(true)).toEqual([]);
    expect(errand(false).map(texts)).toEqual([['Only during the quest "The Errand".']]);
  });
});

describe("what an item is for in stories", () => {
  const letter = item("letter", { name: "Letter" });
  const notices = check({ kind: "item", subjects: [itemRef("letter")] });
  const usesIn = (nodes: Parameters<typeof talk>[1], speakers = "person") =>
    page(
      publish({
        items: [letter],
        placedItems: [placed("letter")],
        people: speakers === "person" ? [giver] : [],
        dialogues: [
          talk("chat", nodes, [], {
            speakers:
              speakers === "person"
                ? []
                : [
                    {
                      objectId: "o",
                      objectName: "Old Altar",
                      position: at(),
                      presentAtStart: true,
                    },
                  ],
          }),
        ],
      }),
      "letter",
    ).uses.quests.map(({ text }) => text);
  const take = action("takeItem", { who: PLAYER, subjects: [itemRef("letter")], amount: -2 });

  test("handing it over, using it at an object and having it noticed are said apart", () => {
    expect(usesIn([{ actions: [take] }])).toEqual(["You can give 2 of them to Granny."]);
    expect(usesIn([{ actions: [take] }], "object")).toEqual([
      "You can use 2 of them at the old altar in Westford.",
    ]);
    expect(usesIn([{ replies: [reply("a", { condition: notices })] }])).toEqual([
      "If you have it with you, you can say something else to Granny.",
    ]);
  });
});

describe("a quest item that no step takes", () => {
  const mixture = (questItem: boolean) => ({
    items: [item("mix", { name: "Mixture", questItem })],
    quests: [quest("q", { name: "Light the Lamp", startsByItself: true, graph: ending.graph })],
    people: [person("granny", "Granny", { dialogues: [{ kind: "dialogue", id: "d" }] })],
    dialogues: [talk("d", [{ actions: [give] }], [], { quest: { kind: "quest", id: "q" } })],
  });
  const give = action("giveItem", { who: PLAYER, subjects: [itemRef("mix")] });
  const ending = talk("end", [
    { actions: [action("setQuestState", { value: "succeeded", questPart: part("q") })] },
  ]);

  test("names the only quest that gives it, when the game calls it a quest item", () => {
    const uses = (questItem: boolean) => page(publish(mixture(questItem)), "mixture").uses.quests;
    expect(uses(true)).toEqual([{ quest: "Light the Lamp", text: "Quest item.", people: [] }]);
    expect(uses(false)).toEqual([]);
  });
});

test("a new character has what the definition of any race carries", () => {
  const items = [item("shirt", { name: "Shirt" }), item("coin", { name: "Coin" })];
  const carries = [{ item: itemRef("shirt"), count: 1, durability: null }];
  const race = (id: string) => ({
    id,
    name: id,
    description: null,
    character: { kind: "character" as const, id: "own" },
    races: [],
    skillModifiers: [],
  });
  const published = publish({
    items,
    characters: [character("own", { carries })],
    playableRaces: [race("one"), race("two")],
  });
  expect(sourcesOf(published, "shirt")).toMatchObject([{ kind: "start", conditions: [] }]);
});

describe("recipes", () => {
  const soup = item("soup", { name: "Soup" });
  const leek = item("leek", { name: "Leek" });
  const sheet = item("sheet", {
    name: "{0} Recipe",
    teachesRecipe: { kind: "recipe", id: "r" },
  });
  const members = (ingredient: string): Partial<Snapshot> => ({
    items: [soup, leek, sheet],
    recipes: [
      recipeFor("r", "Leek Soup", "soup", {
        ingredients: [{ item: itemRef(ingredient), tag: null, count: 2 }],
      }),
    ],
  });

  test("a recipe is a source once a player can learn it, and its ingredient says so", () => {
    expect(sourcesOf(publish(members("leek")), "soup")).toEqual([]);
    const published = publish({
      ...members("leek"),
      placedItems: [placed("sheet"), placed("leek")],
    });
    const [row] = sourcesOf(published, "soup");
    expect(row).toMatchObject({ kind: "recipe", from: "Leek Soup", place: null, spots: [] });
    expect(texts(row ?? never())).toEqual(["You learn it from the Leek Soup Recipe."]);
    expect(page(published, "leek").uses.ingredientOf).toEqual([
      { recipe: { name: "Leek Soup", address: "leek-soup-recipe" }, count: 2, as: null },
    ]);
  });

  test("a recipe that asks for its own product is no source of it", () => {
    const published = publish({ ...members("soup"), placedItems: [placed("sheet")] });
    expect(sourcesOf(published, "soup")).toEqual([]);
  });
});

function never(): never {
  throw new Error("There is no such source.");
}

describe("what each audience gets", () => {
  const members: Partial<Snapshot> = {
    grounds: [
      floors("outside", [-200, -200, 60, 200], [90, -200, 300, 200], [-200, 204, 60, 400]),
      floors("inside", [-10, -10, 100, 10]),
    ],
    barriers: [
      {
        id: "wall",
        hasSavedId: true,
        position: at(0, 202),
        presentAtStart: true,
        width: { x: 600, y: 0, z: 0 },
        height: { x: 0, y: 100, z: 0 },
        depth: { x: 0, y: 0, z: 2 },
      },
    ],
    items: [
      item("gem", { name: "Gem" }),
      item("pearl", { name: "Pearl" }),
      item("relic", { name: "Relic" }),
      item("rumour", { name: "Rumour" }),
    ],
    placedItems: [
      placed("gem"),
      placed("pearl", { position: at(150) }),
      placed("gem", { position: at(150) }),
      placed("relic", { position: at(0, 230) }),
    ],
  };
  const names = (rules: Partial<GameRules>) =>
    publish(members, rules).documents.map(({ name, obtainable }) => [name, obtainable]);

  test("the pages of the Demo hold only what is proven", () => {
    expect(names(AS_IN_DEMO)).toEqual([["Gem", true]]);
    expect(page(publish(members, AS_IN_DEMO), "gem").versions[0]?.sources).toHaveLength(1);
  });

  test("a player gets to all open ground, and what is cut off counts as what nobody can get", () => {
    expect(names({})).toEqual([
      ["Gem", true],
      ["Pearl", true],
      ["Relic", false],
      ["Rumour", false],
    ]);
  });

  test("a page leaves out the versions that nobody can get and counts them", () => {
    const grades = ["Lesser", "Greater", "Supreme"].map(
      (grade) =>
      item(grade, { name: `Potion of ${grade} Luck`, value: grade.length, potion: { drinkable: true, effects: [] } as never }), // prettier-ignore
    );
    const luck = page(publish({ items: grades, placedItems: [placed("Greater")] }), "potion-of-luck"); // prettier-ignore
    expect(luck).toMatchObject({ obtainable: true, onlyInFiles: 2, versions: [{ label: null }] });
  });
});

test("a pile and a stack of money lie on the page of the coin, with what they give", () => {
  const money = (id: string, name: string, value: number) =>
    item(id, { name, value, gameClass: "CurrencyItemData" });
  const chest = container("chest", {
    position: at(30),
    items: [
      { ref: itemRef("stack"), count: 2 },
      { ref: itemRef("coin"), count: 3 },
    ],
  });
  const published = publish({
    items: [money("stack", "Pennies Stack", 5), money("coin", "Pennies", 1)],
    placedItems: [placed("stack", { count: 1 }), placed("coin", { count: 1 })],
    containers: [chest],
  });
  expect(published.documents.map(({ address }) => address)).toEqual(["pennies"]);
  expect(published.documents[0]).toMatchObject({ name: "Pennies", alsoCalled: ["Pennies Stack"] });
  const amounts = sourcesOf(published, "pennies").map(({ kind, amount }) => [kind, amount.to]);
  expect(amounts.sort()).toEqual([
    ["container", 13],
    ["lying", 1],
    ["lying", 5],
  ]);
  expect(published.documents[0]!.versions[0]!.dealers).toEqual([]);
});
