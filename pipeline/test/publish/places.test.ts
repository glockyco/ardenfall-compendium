import { describe, expect, test } from "bun:test";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import {
  character,
  check,
  entry,
  facts,
  group,
  item,
  itemRef,
  list,
  listRef,
  quest,
  shop,
} from "../snapshot/support.ts";
import {
  action,
  at,
  container,
  count,
  door,
  lock,
  person,
  placed,
  placePage,
  portal,
  publish,
  publishedPlaces,
  reply,
  spawner,
  talk,
  village,
} from "./support.ts";

const through = (id: string) => ({ portal: { kind: "portal" as const, id } });
const westford = (members: Partial<Snapshot>) => placePage(members, "westford");
const texts = ({ conditions }: { readonly conditions: readonly { readonly text: string }[] }) =>
  conditions.map(({ text }) => text);

describe("ways", () => {
  const twoWays: Partial<Snapshot> = {
    places: [village("Westford"), village("Eastford", 1000)],
    portals: [
      portal("a", at(10), "a back"),
      portal("a back", at(0, 0, "hut"), "a"),
      portal("b", at(1010), "b back"),
      portal("b back", at(5, 0, "hut"), "b"),
    ],
    doors: ["a", "a back", "b", "b back"].map((id) => door(id, through(id))),
  };

  test("an interior names every way in, and each place names its own", () => {
    const hut = placePage(twoWays, "old-hut");
    expect(hut.access).toBe("There are 2 ways in, from Eastford and Westford.");
    expect(hut.ways.map(({ to, here, there, oneWay }) => [to, here.x, there.x, oneWay])).toEqual([
      [{ kind: "place", name: "Eastford", address: "eastford" }, 5, 1010, null],
      [{ kind: "place", name: "Westford", address: "westford" }, 0, 10, null],
    ]);
    expect(westford(twoWays).ways.map(({ to }) => to.name)).toEqual(["Old Hut"]);
    expect(westford(twoWays).access).toBeNull();
  });

  test("a one-way door says so on both sides", () => {
    const members: Partial<Snapshot> = {
      portals: [
        portal("in", at(10), "out"),
        portal("out", at(0, 0, "hut"), "in"),
        portal("hole", at(5, 0, "hut"), "in"),
      ],
      doors: ["in", "out", "hole"].map((id) => door(id, { ...through(id), name: id })),
    };
    const hut = placePage(members, "old-hut");
    expect(hut.access).toBe(
      "There is one way in, from Westford. Another way only leads out, to Westford.",
    );
    expect(hut.ways.map((way) => [way.out?.door, way.in?.door, way.oneWay])).toEqual([
      ["out", "in", null],
      ["hole", undefined, "This way only leads out. You can't come back through it."],
    ]);
    expect(westford(members).ways.map((way) => [way.out?.door, way.in?.door, way.oneWay])).toEqual([
      ["in", "out", null],
      [undefined, "hole", "This way only leads in. You can't leave through it."],
    ]);
  });

  test("an interior behind a portal without a door is out of reach", () => {
    const { documents } = publishedPlaces({ doors: [] });
    expect(documents.map(({ address }) => address)).toEqual(["westford"]);
  });

  test("two parts of one place share one inner way", () => {
    const members: Partial<Snapshot> = {
      portals: [portal("down", at(1), "up"), portal("up", at(2), "down")],
      doors: ["down", "up"].map((id) => door(id, through(id))),
    };
    expect(westford(members).ways).toHaveLength(1);
  });
});

describe("doors", () => {
  test("a locked door links its key and names the crime, the inside and the hours", () => {
    const owners = [{ kind: "person" as const, id: "p" }];
    const members: Partial<Snapshot> = {
      items: [item("key_a", { name: "Brass Key" })],
      people: [person("p", "Ann")],
      placedItems: [placed("key_a")],
      doors: [
        door("a", { lock: lock({ keys: [itemRef("key_a")] }), owners, opensFromInside: true }),
        door("b", { lock: lock({ state: null }), lockedDuring: { from: 22, to: 6.5 } }),
        door("c"),
        door("d"),
      ],
    };
    const { doors } = westford(members);
    expect(doors.map((row) => [row.count, texts(row)])).toEqual([
      [
        1,
        [
          "Locked. Opens with Brass Key or with a lockpick (Hard). From the inside it always opens.",
          "The door has an owner. Picking its lock is a crime.",
        ],
      ],
      [1, ["Locked from 22:00 to 6:30. Opens with a lockpick (Hard)."]],
      [2, []],
    ]);
    expect(doors[0]?.conditions[0]?.items).toEqual([{ name: "Brass Key", address: "brass-key" }]);
  });

  test("the lock of a passage stands on the side of its door", () => {
    const members: Partial<Snapshot> = {
      portals: [portal("in", at(10), "out"), portal("out", at(0, 0, "hut"), "in")],
      doors: [door("in", { ...through("in"), lock: lock() }), door("out", through("out"))],
    };
    const [way] = placePage(members, "old-hut").ways;
    expect(way?.in?.conditions).toHaveLength(1);
    expect(way?.out?.conditions).toEqual([]);
  });
});

describe("names", () => {
  test("two places with one name have addresses that say where they are", () => {
    const members = {
      places: [
        village("Westford"),
        village("Camp", 200),
        village("Camp", 0, {
          id: "north",
          position: at(0, 300),
          volumes: [{ centerX: 0, centerY: 0, centerZ: 300, sizeX: 9, sizeY: 9, sizeZ: 9 }],
        }),
      ],
      items: [item("gem", { name: "Gem", value: 500 })],
      placedItems: [placed("gem", { position: at(0, 300) })],
    };
    const camps = publishedPlaces(members).documents.filter(({ name }) => name === "Camp");
    expect(camps.map(({ address, addition }) => [address, addition])).toEqual([
      ["camp-east-of-westford", "east of Westford"],
      ["camp-north-of-westford", "north of Westford"],
    ]);
    const [version] = publish(members).documents[0]?.versions ?? [];
    expect(version?.sources[0]?.place).toMatchObject({
      name: "Camp",
      address: "camp-north-of-westford",
    });
  });

  test("what lies around a place stands on its page with the name of the spot", () => {
    const members = { containers: [container("a"), container("b", { position: at(0, 90) })] };
    expect(westford(members).containers.map(({ where }) => where)).toEqual([
      null,
      "North of Westford",
    ]);
  });

  test("a region lists its places and what lies between them", () => {
    const wide = village("Westmark", 0, {
      placeType: "Region",
      shownOnMap: false,
      position: null,
      volumes: [{ centerX: 0, centerY: 0, centerZ: 0, sizeX: 0.5, sizeY: 9, sizeZ: 200_000 }],
    });
    const members = {
      places: [village("Westford"), wide],
      containers: [container("far", { position: at(0, 5000) })],
    };
    const region = placePage(members, "westmark");
    expect(region).toMatchObject({ type: "Region", region: null });
    expect(region.places.map(({ name }) => name)).toEqual(["Westford"]);
    expect(region.containers).toMatchObject([{ name: "Barrel", where: null }]);
    expect(westford(members).region?.address).toBe("westmark");
  });

  test("a place with nothing in it says so", () => {
    const empty = westford({ portals: [], doors: [] });
    expect(empty.nothing).toBe("We found nothing here that is worth a line.");
    expect(westford({}).nothing).toBeNull();
  });
});

describe("who is here", () => {
  test("people and creatures stand apart, with their number and what brings them", () => {
    const imp = { character: { kind: "character" as const, id: "imp" }, rule: null };
    const pack = {
      weight: 1,
      during: null,
      size: { min: 2, max: 3 },
      spawns: [{ ...imp, rule: { weight: 1, minCount: 1, maxCount: null } }],
    };
    const { people, creatures } = westford({
      characters: [character("someone"), character("imp", { facts: facts({ name: "Imp" }) })],
      people: [person("p", "Ann")],
      spawners: [spawner("s", { respawns: [pack], presentAtStart: false })],
    });
    expect(people).toMatchObject([{ name: "Ann", count: 1, most: 1, conditions: [] }]);
    expect(creatures).toMatchObject([
      { name: "Imp", count: 2, most: 3, chance: { kind: "certain" }, level: { from: 1, to: 1 } },
    ]);
    expect(texts(creatures[0] ?? { conditions: [] })[0]).toStartWith("Not there from the start.");
  });

  test("a merchant tells the kinds of the stock", () => {
    const ann = person("p", "Ann", {
      shop: { kind: "shop", id: "stall" },
      dialogues: [{ kind: "dialogue", id: "trade" }],
    });
    const wares = [
      item("a", { name: "Pot" }),
      item("b", { name: "Pan" }),
      item("key_c", { name: "Key" }),
    ];
    const { shops } = westford({
      items: wares.map((row) => (row.name === "Key" ? { ...row, questItem: true } : row)),
      people: [ann],
      shops: [shop("stall", { items: wares.map(({ id }) => count(itemRef(id))) })],
      dialogues: [talk("trade", [{ replies: [reply("a", { actions: [action("openShop")] })] }])],
    });
    expect(shops).toMatchObject([{ merchant: "Ann", sells: ["Odds and ends"], conditions: [] }]);
  });
});

describe("quests", () => {
  const ann = person("p", "Ann", { dialogues: [{ kind: "dialogue", id: "chat" }] });
  const part = {
    quest: { kind: "quest" as const, id: "lamp" },
    phase: null,
    objective: null,
    questObject: null,
    rewardSet: null,
    event: null,
  };
  const starting = action("setQuestState", { value: "started", questPart: part });
  const questsWith = (members: Partial<Snapshot>) =>
    westford({ people: [ann], ...members }).quests.map(({ quest: name, from }) => [name, from]);

  test("a quest starts where someone starts it in a conversation", () => {
    const quests = [quest("lamp", { name: "Light the Lamp" })];
    const dialogues = [talk("chat", [{ actions: [starting] }])];
    expect(questsWith({ quests, dialogues })).toEqual([["Light the Lamp", "Ann"]]);
    expect(questsWith({ quests: [quest("lamp", { disabled: true })], dialogues })).toEqual([]);
  });

  test("a quest that starts itself on an event starts with whoever triggers it", () => {
    const rules = talk(
      "rules",
      [
        { trigger: check({ kind: "questEvent", questPart: { ...part, event: 4 } }) },
        { actions: [starting] },
        { entry: true, trigger: check({ kind: "questEvent", questPart: { ...part, event: 5 } }) },
      ],
      [{ from: 1, to: 2, port: null }],
    ).graph;
    const quests = [quest("lamp", { name: "Light the Lamp", graph: rules })];
    const triggers = (event: number) =>
      questsWith({
        quests,
        dialogues: [
          talk("chat", [
            { actions: [action("triggerQuestEvent", { questPart: { ...part, event } })] },
          ]),
        ],
      });
    expect(triggers(4)).toEqual([["Light the Lamp", "Ann"]]);
    expect(triggers(5)).toEqual([]);
  });
});

describe("what is worth the way", () => {
  const finds = (members: Partial<Snapshot>) =>
    westford(members).finds.map(({ item: { name }, reasons }) => [
      name,
      reasons.map(({ short }) => short),
    ]);
  const elsewhere = { places: [village("Westford"), village("Eastford", 1000)] };

  test("a dear thing, a thing found once and a book that teaches, but no trifle", () => {
    const book = {
      text: "Hush.",
      imageSha256: null,
      gainedStat: { kind: "stat" as const, id: "s" },
      gainedStatAmount: 5,
    };
    const stat = {
      id: "s",
      gameId: "s",
      used: true,
      isAttribute: false,
      name: "Stealth",
      shortName: null,
      description: null,
      longDescription: null,
      icon: null,
      affects: [],
      affectsSkills: [],
    };
    const items = [
      item("crown", { name: "Crown", value: 100 }),
      item("vase", { name: "Vase", value: 25 }),
      item("cup", { name: "Cup", value: 24 }),
      item("hush", { name: "Hush", book }),
    ];
    const both = ["crown", "hush"].map((id) => placed(id, { position: at(1000) }));
    const members = {
      ...elsewhere,
      items,
      stats: [stat],
      placedItems: [...items.map(({ id }) => placed(id)), ...both],
    };
    expect(finds(members)).toEqual([
      ["Hush", ["Stealth +5"]],
      ["Vase", ["Only here"]],
      ["Crown", ["Valuable"]],
    ]);
  });

  test("an item has one line for a place, with its best source", () => {
    const [find, ...others] = westford({
      items: [item("crown", { name: "Crown", value: 100 })],
      placedItems: [placed("crown")],
      containers: [container("a", { items: [count(itemRef("crown"))], lock: lock() })],
    }).finds;
    expect(others).toEqual([]);
    expect(find).toMatchObject({ kind: "lying", more: 1 });
  });

  test("a recipe stands where the chance for it is best, and a dear thing needs certainty", () => {
    const odds = (id: string, weight: number) =>
      list(id, [
        group([
          entry({ item: itemRef("sheet") }),
          entry({ item: itemRef("crown") }),
          entry({ weight }),
        ]),
      ]);
    const members: Partial<Snapshot> = {
      ...elsewhere,
      items: [
        item("tea", { name: "Tea" }),
        item("crown", { name: "Crown", value: 100 }),
        item("sheet", { name: "{0} Recipe", teachesRecipe: { kind: "recipe", id: "r" } }),
      ],
      recipes: [
        {
          id: "r",
          assetName: "r",
          name: "Tea",
          description: null,
          tab: "Food",
          minimumSkill: null,
          products: [{ item: itemRef("tea"), minimumSkill: null }],
          ingredients: [],
          knownAtStart: false,
        },
      ],
      lootLists: [odds("good", 2), odds("poor", 8)],
      containers: [
        container("a", { lootLists: [count(listRef("good"))] }),
        container("b", { lootLists: [count(listRef("poor"))], position: at(1000) }),
      ],
    };
    expect(finds(members)).toEqual([["Tea Recipe", ["Best chance"]]]);
    expect(placePage(members, "eastford").finds).toEqual([]);
    const [find] = westford(members).finds;
    expect(find).toMatchObject({ chance: { any: 0.25 }, from: "Barrel" });
  });
});

test("every row is on a page or has a reason", () => {
  const { coverage } = publishedPlaces({
    containers: [container("a"), container("b", { position: at(0, 0, "cellar") })],
    people: [person("p", "Ann")],
    shops: [shop("closed", {})],
    quests: [quest("q", { name: "Light the Lamp" }), quest("off", { disabled: true })],
  });
  for (const { total, shown, leftOut } of coverage.values()) {
    expect(shown + [...leftOut.values()].flat().length).toBe(total);
  }
  expect([...(coverage.get("containers")?.leftOut ?? [])]).toEqual([
    ["where a player can't come", ["b"]],
  ]);
  expect(coverage.get("shops")?.shown).toBe(0);
  expect([...(coverage.get("quests")?.leftOut.values() ?? [])]).toEqual([["q"], ["off"]]);
});
