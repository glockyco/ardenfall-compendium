import { describe, expect, test } from "bun:test";
import { SPARKS } from "../../src/rules/unexported.ts";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import {
  character,
  check,
  faction,
  facts,
  item,
  itemRef,
  quest,
  shop,
} from "../snapshot/support.ts";
import { START_SPOT } from "../../src/publish/at-place.ts";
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
  placePage,
  portal,
  publish,
  publishedPlaces,
  reply,
  spawner,
  talk,
  part,
  sceneSwitch,
  startedQuest,
  stat,
  village,
  effect,
} from "./support.ts";

const through = (id: string) => ({ portal: { kind: "portal" as const, id } });
const westford = (members: Partial<Snapshot>) => placePage(members, "westford");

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
    expect(hut.access).toMatch(/^2 entrances.*Eastford and Westford/);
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
    expect(hut.access).toMatch(/^1 entrance, .*Westford.* 1 exit/);
    expect(hut.ways.map((way) => [way.out?.door, way.in?.door, way.oneWay])).toEqual([
      ["out", "in", null],
      ["hole", undefined, expect.stringMatching(/can leave .*not .*in/)],
    ]);
    expect(westford(members).ways.map((way) => [way.out?.door, way.in?.door, way.oneWay])).toEqual([
      ["in", "out", null],
      [undefined, "hole", expect.stringMatching(/can get in .*not out/)],
    ]);
  });

  test("two parts of one place share one inner way", () => {
    const members: Partial<Snapshot> = {
      portals: [portal("down", at(1), "up"), portal("up", at(2), "down")],
      doors: ["down", "up"].map((id) => door(id, through(id))),
    };
    expect(westford(members).ways).toHaveLength(1);
  });
});

describe("a ride", () => {
  const edge = (from: number, to: number, port: string | null = null) => ({ from, to, port });
  const strong = check({
    kind: "stat",
    comparison: "GreaterOrEqualTo",
    amount: 8,
    subjects: [{ kind: "stat", id: "stat marksman" }],
  });
  const rideWith = (
    nodes: Parameters<typeof talk>[1],
    edges: Parameters<typeof talk>[2],
    eastford = village("Eastford", 1000),
  ) => {
    const driver = person("ann", "Ann", {
      dialogues: [{ kind: "dialogue", id: "drive" }],
      travelRoutes: [{ place: { kind: "place", id: "Eastford" }, cost: 30 }],
    });
    const members: Partial<Snapshot> = {
      items: [COIN],
      quests: [quest("lost")],
      places: [village("Westford"), eastford],
      people: [driver],
      dialogues: [talk("drive", nodes, edges)],
    };
    return westford(members).rides[0];
  };
  const drives = { actions: [action("openTravel")] };

  test("says each thing of which one persuades the driver", () => {
    const rich = check({ kind: "money", comparison: "GreaterOrEqualTo", amount: 500 });
    const branch = { branches: [{ port: "rich", condition: rich }, { port: "else", condition: null }] }; // prettier-ignore
    const ride = rideWith(
      [branch, { entry: false, replies: [reply("ask", { check: strong })] }, { entry: false, ...drives }], // prettier-ignore
      [edge(1, 3, "rich"), edge(1, 2, "else"), edge(2, 3, "ask")],
    );
    expect(ride?.refusal).toBeNull();
    expect(ride?.conditions).toMatchObject([
      { ask: { words: expect.stringMatching(/500 Pennies .*or Aim 8$/), isEither: true } },
    ]);
  });

  test("says where in a wide place it ends", () => {
    const arrivalAt = (x: number) =>
      rideWith([drives], [], { ...village("Eastford", 1000), travelPosition: at(x) })?.arrival;
    expect(arrivalAt(1000)).toBeNull();
    expect(arrivalAt(1090)?.name).toBe("East of Eastford");
  });

  test("that nobody can get says so", () => {
    const never = check({ kind: "questState", value: "succeeded", questPart: part("lost") });
    const ride = rideWith([{ condition: never, ...drives }], []);
    expect(ride?.refusal).not.toBeNull();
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
    const items = [{ name: "Brass Key", address: "brass-key" }];
    const byNight = { kind: "locked", level: "Hard", isByHours: true, items: [] };
    expect(doors).toMatchObject([
      {
        count: 1,
        conditions: [
          { kind: "locked", level: "Hard", isByHours: false, items, opens: expect.stringContaining("the inside") }, // prettier-ignore
          { kind: "theft", text: expect.stringContaining("crime") },
        ],
      },
      { count: 1, conditions: [{ ...byNight, where: expect.stringContaining("22:00 to 6:30") }] },
      { count: 2, conditions: [] },
    ]);
  });

  test("a key names whose door it opens, but not people whose name many share", () => {
    const owners = ["ann", "a", "b"].map((id) => ({ kind: "person" as const, id }));
    const published = publish({
      items: [item("key_a", { name: "Brass Key" })],
      people: [person("ann", "Ann"), person("a", "Villager"), person("b", "Villager")],
      placedItems: [placed("key_a")],
      doors: [door("a", { lock: lock({ keys: [itemRef("key_a")] }), owners })],
    });
    expect(page(published, "brass-key").uses.opens).toMatchObject([
      { owners: [{ name: "Ann", address: "ann" }], place: { name: "Westford" } },
    ]);
  });

  test("the lock of a passage stands on the side of its door", () => {
    const members: Partial<Snapshot> = {
      portals: [portal("in", at(10), "out"), portal("out", at(0, 0, "hut"), "in")],
      doors: [door("in", { ...through("in"), lock: lock() }), door("out", through("out"))],
      items: [item("pick", { gameClass: "LockpickItemData" })],
      placedItems: [placed("pick")],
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
    expect(empty.nothing).not.toBeNull();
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
      quests: [startedQuest("war", { name: "War" })],
      switches: [
        sceneSwitch("horn", {
          when: check({ kind: "questState", value: "started", questPart: part("war") }),
          turnsOn: [{ kind: "spawner", id: "s" }],
        }),
      ],
    });
    expect(people).toMatchObject([{ name: "Ann", count: 1, most: 1, conditions: [] }]);
    expect(creatures).toMatchObject([
      { name: "Imp", count: 2, most: 3, chance: { kind: "certain" }, level: { from: 1, to: 1 } },
    ]);
    expect(creatures[0]?.conditions[0]).toMatchObject({
      moment: { relation: "until", clause: 'the quest "War" has started' },
    });
  });

  describe("the enemies of a place", () => {
    const of = (...ids: string[]) => ({
      factions: ids.map((id) => ({ kind: "faction" as const, id })),
    });
    const against = (id: string) => ({
      stances: [{ faction: { kind: "faction" as const, id }, standing: -600, enemy: true }],
    });
    const inside = { position: at(5, 0, "hut") };
    const hut = (members: Partial<Snapshot>) =>
      placePage(
        {
          characters: [
            character("someone"),
            character("hero", { facts: facts({ name: "Hero", ...of("Player", "Humans") }) }),
            character("wolf", { facts: facts({ name: "Wolf", ...of("Beasts") }) }),
            character("cow", { facts: facts({ name: "Cow", ...of("Herd") }) }),
          ],
          portals: [portal("in", at(10), "out"), portal("out", at(0, 0, "hut"), "in")],
          doors: [door("in", through("in")), door("out", through("out"))],
          factions: [
            faction("Player"),
            faction("Humans"),
            faction("Herd"),
            faction("Beasts", against("Humans")),
            faction("Robbers", against("Player")),
          ],
          ...members,
        },
        "old-hut",
      );
    const pack = (id: string) => ({
      weight: 1,
      during: null,
      size: null,
      spawns: [{ character: { kind: "character" as const, id }, rule: null }],
    });
    const ann = (members = {}) => ({ people: [{ ...person("p", "Ann", members), ...inside }] });
    const packOf = (id: string, members = {}) => ({
      spawners: [spawner("s", { respawns: [pack(id)], ...inside, ...members })],
    });

    test("are those who attack on sight, and make an interior a dungeon", () => {
      for (const members of [ann(of("Robbers")), packOf("wolf")])
        expect(hut(members)).toMatchObject({
          isDungeon: true,
          enemies: { all: { from: 1, to: 1 }, most: { from: 1, to: 1 } },
        });
      for (const members of [ann(), packOf("cow")])
        expect(hut(members)).toMatchObject({ isDungeon: false, enemies: null });
    });

    test("are not those whom only a quest brings", () => {
      const members = {
        ...packOf("wolf", { presentAtStart: false }),
        quests: [startedQuest("war", { name: "War" })],
        switches: [
          sceneSwitch("horn", {
            when: check({ kind: "questState", value: "started", questPart: part("war") }),
            turnsOn: [{ kind: "spawner" as const, id: "s" }],
          }),
        ],
      };
      const { creatures, enemies } = hut(members);
      expect(creatures).toMatchObject([{ name: "Wolf" }]);
      expect(enemies).toBeNull();
    });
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
    expect(shops).toMatchObject([{ merchant: "Ann", sells: ["Miscellaneous"], conditions: [] }]);
  });
});

describe("quests", () => {
  const ann = person("p", "Ann", { dialogues: [{ kind: "dialogue", id: "chat" }] });
  const lamp = part("lamp");
  const starting = action("setQuestState", { value: "started", questPart: lamp });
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
        { trigger: check({ kind: "questEvent", questPart: { ...lamp, event: 4 } }) },
        { actions: [starting] },
        { entry: true, trigger: check({ kind: "questEvent", questPart: { ...lamp, event: 5 } }) },
      ],
      [{ from: 1, to: 2, port: null }],
    ).graph;
    const quests = [quest("lamp", { name: "Light the Lamp", graph: rules })];
    const triggers = (event: number) =>
      questsWith({
        quests,
        dialogues: [
          talk("chat", [
            { actions: [action("triggerQuestEvent", { questPart: { ...lamp, event } })] },
          ]),
        ],
      });
    expect(triggers(4)).toEqual([["Light the Lamp", "Ann"]]);
    expect(triggers(5)).toEqual([]);
  });
});

describe("what is worth the way", () => {
  const elsewhere = { places: [village("Westford"), village("Eastford", 1000)] };

  test("a thing found nowhere else and a book that teaches, but no trifle and nothing for its price", () => {
    const book = {
      text: "Hush.",
      imageSha256: null,
      gainedStat: { kind: "stat" as const, id: "stat stealth" },
      gainedStatAmount: 5,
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
      stats: [stat("stealth", "Stealth")],
      placedItems: [...items.map(({ id }) => placed(id)), ...both],
    };
    expect(westford(members).finds).toMatchObject([
      { item: { name: "Hush" }, reasons: [{ kind: "raises", short: "Stealth +5" }] },
      { item: { name: "Vase" }, reasons: [{ kind: "only" }] },
    ]);
  });

  test("gear counts at any price where it lies free, and not where taking it is theft", () => {
    const club = item("club", {
      name: "Club",
      value: 5,
      armor: { physicalRating: 3, magicRating: null, addedMana: null, attribute: null },
    });
    const kinds = (members: Partial<Snapshot>) =>
      westford({ ...elsewhere, items: [club], ...members }).finds.flatMap(({ reasons }) => reasons.map(({ kind }) => kind)); // prettier-ignore
    const factions = [faction("guard")];
    expect(kinds({ placedItems: [placed("club")] })).toEqual(["gear"]);
    expect(kinds({ factions, placedItems: [placed("club", { owners: [{ kind: "faction", id: "guard" }] })] })).toEqual([]); // prettier-ignore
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
});

test("every row is on a page or has a reason", () => {
  const members: Partial<Snapshot> = {
    containers: [container("a"), container("b", { position: at(0, 0, "cellar") })],
    people: [person("p", "Ann")],
    shops: [shop("closed", {})],
    quests: [quest("q", { name: "Light the Lamp" }), quest("off", { disabled: true })],
  };
  const { coverage } = publishedPlaces(members);
  for (const { total, shown, leftOut } of coverage.values()) {
    expect(shown + [...leftOut.values()].flat().length).toBe(total);
  }
  expect([...(coverage.get("containers")?.leftOut.values() ?? [])]).toEqual([["b"]]);
  expect(coverage.get("shops")?.shown).toBe(0);
  expect([...(coverage.get("quests")?.leftOut.values() ?? [])]).toEqual([["q"], ["off"]]);
});

describe("things that come and go with the hours", () => {
  const chestWith = (when: Partial<Snapshot["switches"][number]>, negated = false) => {
    const daily = check({ kind: "time", negated, during: { from: 6, to: 18.5 } });
    const members = {
      containers: [container("chest", { name: "Sunny Chest" })],
      switches: [sceneSwitch("s", { when: daily, ...when })],
    };
    return westford(members).containers.flatMap(({ conditions }) => conditions);
  };
  const chest = [{ kind: "container" as const, id: "chest" }];

  test("a page names the hours and doesn't call it later", () => {
    const by = (hours: string) => [{ kind: "appears", hours }];
    expect(chestWith({ turnsOn: chest })).toMatchObject(by("6:00 to 18:30"));
    expect(chestWith({ turnsOn: chest }, true)).toMatchObject(by("18:30 to 6:00"));
    expect(chestWith({ turnsOff: chest })).toMatchObject(by("18:30 to 6:00"));
  });
});

test("where several people have their homes is a village, even when the game doesn't say what kind of place it is", () => {
  const villager = (id: string, x: number) => ({
    ...person(id, id),
    routines: [
      {
        assetName: "sleep",
        gameClass: "ObjectInteractionPackage",
        name: null,
        onAtStart: true,
        during: null,
        exactHours: true,
        activity: null,
        uses: ["aio_bed"],
        needsObject: false,
        place: {
          anchor: "home" as const,
          shape: {
            kind: "sphere" as const,
            position: at(x),
            radius: 5,
            width: null,
            height: null,
            depth: null,
            anyHeight: false,
          },
          radius: null,
        },
        waypoints: null,
      },
    ],
  });
  const names = ["Ann", "Bo", "Cleo", "Dan", "Eve"];
  const typeWith = (x: number, placeType: string | null = null) =>
    westford({
      places: [village("Westford", 0, { placeType })],
      people: names.map((name, index) => villager(name, index === 0 ? x : 10)),
    })?.type;
  expect(typeWith(0)).toBe("Settlement");
  // Only four of them live there.
  expect(typeWith(400)).toBeNull();
  expect(typeWith(0, "Hidden")).toBe("Place");
});

test("a spot at the door of an interior has its name unless it is by a village, and the door itself never", () => {
  // Westford ends at 50, and a chest stands 10 metres from the door to the hut.
  const seen = (doorAt: number, placeType: string) => {
    const { containers, ways } = placePage(
      {
        places: [village("Westford", 0, { placeType })],
        portals: [portal("in", at(doorAt), "out"), portal("out", at(0, 0, "hut"), "in")],
        doors: [door("gate", { portal: { kind: "portal", id: "in" } })],
        containers: [container("chest", { name: "Chest", position: at(doorAt + 10) })],
      },
      "westford",
    );
    return [containers[0]?.where, ways[0]?.where];
  };
  expect(seen(90, "City")).toEqual(["East of Westford", "East of Westford"]);
  expect(seen(250, "City")).toEqual(["Near Old Hut", "East of Westford"]);
  // A tower that nobody lives in says less than the door beside the spot.
  expect(seen(90, "POI")).toEqual(["Near Old Hut", "East of Westford"]);
});

test("what a player finds first says so, and what is on an island in the sky names the island", () => {
  // A new character starts at 0, and Westford ends at 50. The two rocks of the island lie from 75 to 135.
  const rock = (x: number) => ({ position: { ...at(x), y: 55 }, size: { x: 20, y: 20, z: 20 } });
  const { containers } = placePage(
    {
      floatingIslands: [
        // It hangs below the island, and its own middle lies northeast.
        { position: { ...at(79), y: 25, z: 90 }, size: { x: 4, y: 4, z: 184 } },
        rock(85),
        rock(108),
        { ...rock(60), position: at(125) },
      ],
      containers: [
        container("first", { name: "Crate", position: at(60) }),
        container("later", { name: "Barrel", position: at(80) }),
        container("sky", { name: "Chest", position: { ...at(80), y: 60 } }),
        // As high, but on a hill or a tower.
        container("tower", { name: "Urn", position: { ...at(140), y: 60 } }),
      ],
    },
    "westford",
  );
  expect(containers.map(({ name, where }) => [name, where])).toEqual([
    ["Barrel", "East of Westford"],
    ["Chest", "Floating island east of Westford"],
    ["Crate", START_SPOT],
    ["Urn", "East of Westford"],
  ]);
});

test("sparks say what they do, and no page names those that nobody has seen work", () => {
  const sparks = (id: string, x: number, effect: string) => ({
    id,
    hasSavedId: false,
    gameClass: "DamageTrigger",
    position: at(x),
    presentAtStart: true,
    shapes: [],
    graph: null,
    node: null,
    effects: [
      {
        kind: "appliesEffect" as const,
        on: "enter" as const,
        when: null,
        after: null,
        targets: [],
        subjects: [{ kind: "effect" as const, id: effect }],
        text: null,
        node: null,
        gameClass: "DamageTrigger",
      },
    ],
  });
  const [known] = Object.keys(SPARKS) as [string];
  const { sparks: shown } = placePage(
    {
      effects: [effect(known), effect("another")],
      entryAreas: [sparks("red", 1, known), sparks("unseen", 3, "another")],
    },
    "westford",
  );
  expect(shown.map(({ text, spots }) => [text, spots.map(({ x }) => x)])).toEqual([
    [expect.stringContaining(SPARKS[known]!.does), [1]],
  ]);
});

test("vines say what breaks them, and those that aren't there have no row", () => {
  const vines = (id: string, x: number, own: Partial<Snapshot["vines"][number]> = {}) => ({
    id,
    hasSavedId: true,
    position: at(x),
    presentAtStart: true,
    weakTo: null,
    harmedBy: null,
    health: 20,
    experience: 15,
    ...own,
  });
  const { vines: shown } = placePage(
    {
      vines: [
        vines("plain", 1),
        vines("same", 3),
        vines("icy", 5, { weakTo: "element_frost", harmedBy: "Frost", experience: 0 }),
        vines("gone", 7, { presentAtStart: false }),
      ],
    },
    "westford",
  );
  expect(shown.map(({ name, text, spots }) => [name, text, spots.map(({ x }) => x)])).toEqual([
    ["Vines", expect.stringContaining("15 XP"), [1, 3]],
    ["Vines weak to Frost", expect.not.stringContaining("XP"), [5]],
  ]);
});
