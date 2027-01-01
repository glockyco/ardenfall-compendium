import { describe, expect, test } from "bun:test";
import type {
  AreaShape,
  Door,
  Person,
  Routine,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import { faction, floors, item, itemRef, quest, questObject } from "../snapshot/support.ts";
import {
  action,
  at,
  container,
  count,
  door,
  lock,
  page,
  part,
  person,
  placed,
  placePage,
  PLAYER,
  portal,
  publish,
  sourcesOf,
  talk,
  texts,
} from "./support.ts";

// A corridor leads from where a new character starts to the east. A door stands across it at 50 metres, and the
// mesh runs through it. The crown lies a metre behind the door, so that an arm reaches it from both sides.

const PICK = item("pick", { gameClass: "LockpickItemData", name: "Pick" });
const KEY = item("key", { name: "Brass Key" });
const CROWN = item("crown", { name: "Crown", value: 100 });
const ANN = { kind: "person" as const, id: "ann" };

const panel: AreaShape = {
  kind: "box",
  position: at(50),
  radius: null,
  width: { x: 0, y: 0, z: 4 },
  height: { x: 0, y: 2.5, z: 0 },
  depth: { x: 0.2, y: 0, z: 0 },
  anyHeight: false,
};

function corridor(own: Partial<Door>, members: Partial<Snapshot> = {}): Partial<Snapshot> {
  const { doors = [], placedItems = [], ...others } = members;
  return {
    grounds: [floors("outside", [-10, -2, 100, 2]), floors("inside", [-10, -10, 10, 10])],
    items: [PICK, KEY, CROWN],
    people: [person("ann", "Ann")],
    portals: [],
    doors: [door("front", { position: at(50, -2), ...own }), ...doors],
    touchAreas: [{ id: "front", shapes: [panel] }],
    placedItems: [
      placed("pick"),
      placed("key"),
      placed("crown", { position: at(51) }),
      ...placedItems,
    ],
    ...others,
  };
}

/** What each source of an item asks for. */
const waysTo = (address: string, members: Partial<Snapshot>) =>
  sourcesOf(publish(members), address).map(({ conditions }) => conditions);

const locked = { lock: lock({ keys: [itemRef("key")] }) };
const byLock = {
  ...{ kind: "locked", of: "door", level: "Hard", isByHours: false, isCrime: false },
  items: [{ name: "Brass Key", address: "brass-key" }],
};
const byCrime = { ...byLock, isCrime: true };
const byEasyLock = { ...byLock, level: "Easy", items: [] };
const byDay = { kind: "locked", of: "door", isByHours: true, text: expect.stringContaining("22:00 to 6:30") }; // prettier-ignore
const theft = { kind: "theft" };
const hours = { lock: lock({ state: null }), lockedDuring: { from: 22, to: 6.5 } };

/** A second way from the start to what lies behind the door. */
const around = (own: Partial<Door> = {}): Partial<Snapshot> => ({
  portals: [portal("hole", at(5), "end"), portal("end", at(90), null)],
  doors: [door("back", { position: at(5), portal: { kind: "portal", id: "hole" }, ...own })],
});

describe("a thing behind a door", () => {
  test("names the lock and links the key, and one before the door asks for nothing", () => {
    const members = corridor(locked);
    expect(waysTo("crown", members)).toMatchObject([[byLock]]);
    expect(waysTo("brass-key", members)).toEqual([[]]);
    const before = { ...members, placedItems: [placed("key"), placed("crown", { position: at(49) })] }; // prettier-ignore
    expect(waysTo("crown", before)).toEqual([[]]);
  });

  test("tells the crime of the door apart from a theft", () => {
    const own = { ...locked, owners: [ANN] };
    expect(waysTo("crown", corridor(own))).toMatchObject([[byCrime]]);
    const owned = corridor(own, { placedItems: [placed("key", { position: at(52), owners: [ANN] })] }); // prettier-ignore
    expect(waysTo("brass-key", owned)).toMatchObject([[], [byCrime, theft]]);
  });

  test("names whose home the door leads to, unless the door has a name of its own or many sleep there", () => {
    const home: AreaShape = { ...panel, kind: "sphere", position: at(52), radius: 5, width: null, height: null, depth: null }; // prettier-ignore
    const bed: Routine = {
      assetName: "sleep",
      gameClass: "ObjectInteractionPackage",
      name: null,
      onAtStart: true,
      during: { from: 0, to: 6 },
      exactHours: true,
      activity: null,
      uses: ["aio_bed"],
      needsObject: false,
      place: { anchor: "home", shape: home, radius: null },
      waypoints: null,
    };
    const sleepers = (...names: string[]) => names.map((name) => ({ ...person(name, name), routines: [bed] })); // prettier-ignore
    const where = (people: Person[], name: string | null = null) =>
      waysTo("crown", { ...corridor({ ...locked, name }, { doors: [door("other", { position: at(-5) })] }), people }) // prettier-ignore
        .flat()
        .map((condition) => "where" in condition && condition.where);
    expect(where(sleepers("Bo"))).toEqual(["Behind the locked door (Hard) of Bo's home"]);
    expect(where(sleepers("Cy", "Bo"))).toEqual(["Behind the locked door (Hard) of Bo and Cy's home"]); // prettier-ignore
    expect(where(sleepers("Ann", "Bo", "Cy"))).toEqual(["Behind a locked door (Hard)"]);
    expect(where(sleepers("Bo"), "Westford Store")).toEqual(["Behind a locked door (Hard)"]);
    expect(where([person("bo", "Bo")])).toEqual(["Behind a locked door (Hard)"]);
  });

  test("of the people whose door it is lies in their home, even when an arm reaches it from outside", () => {
    // The mesh ends farther from it inside than outside.
    const grounds = [
      floors("outside", [-10, -2, 50, 2], [51, -2, 100, 2]),
      floors("inside", [-10, -10, 10, 10]),
    ];
    const inside = { portals: [portal("in", at(5), "end"), portal("end", at(60), null)] };
    const doors = (owners: Door["owners"]) => [
      door("front", { position: at(5), portal: { kind: "portal", id: "in" }, ...locked, owners }),
    ];
    const conditions = (thing: Door["owners"], house: Door["owners"]) => {
      const crown = placed("crown", { position: at(50.4), owners: thing });
      const placedItems = [placed("pick"), placed("key"), crown];
      const members = { ...corridor({}), ...inside, grounds, doors: doors(house), placedItems };
      return waysTo("crown", { ...members, factions: [faction("guard")] });
    };
    const guard = { kind: "faction" as const, id: "guard" };
    expect(conditions([ANN], [ANN])).toMatchObject([[byCrime, theft]]);
    expect(conditions([], [ANN])).toEqual([[]]);
    // A faction also owns what stands around its houses.
    expect(conditions([guard, ANN], [guard, ANN])).toMatchObject([[theft]]);
  });

  test("is only out of reach at night when the clock locks the door", () => {
    const members = corridor(hours);
    // Nobody needs a lockpick by day.
    const placedItems = [placed("crown", { position: at(51) })];
    expect(waysTo("crown", { ...members, placedItems })).toMatchObject([[byDay]]);
  });

  test("a door that stands open asks for nothing, whoever owns it", () => {
    expect(waysTo("crown", corridor({ owners: [ANN] }))).toEqual([[]]);
  });

  test("a chest behind it keeps its own lock", () => {
    const chest = container("chest", {
      position: at(60),
      items: [count(itemRef("crown"))],
      lock: lock({ levelName: "Easy" }),
    });
    const members = { ...corridor(locked), placedItems: [placed("pick"), placed("key")] };
    const own = { kind: "locked", of: "itself", level: "Easy", items: [] };
    expect(waysTo("crown", { ...members, containers: [chest] })).toMatchObject([[own, byLock]]);
    expect(page(publish({ ...members, containers: [chest] }), "crown").easiest?.text).toMatch(
      /locked door \(Hard\)\. The Brass Key .*barrel.* \(Easy\)/,
    );
    const [row] = placePage({ ...members, containers: [chest] }, "westford").containers;
    expect(row?.conditions).toMatchObject([own, byLock]);
  });

  test("of two locked doors in a row names both, and an hour comes after a lock", () => {
    const behind = (front: Partial<Door>) => {
      const members = corridor(front, {
        doors: [door("inner", { position: at(70, -2), lock: lock({ levelName: "Easy" }) })],
        touchAreas: [
          { id: "front", shapes: [panel] },
          { id: "inner", shapes: [{ ...panel, position: at(70) }] },
        ],
      });
      const placedItems = [placed("pick"), placed("key"), placed("crown", { position: at(80) })];
      const published = publish({ ...members, placedItems });
      const [source] = sourcesOf(published, "crown");
      return [
        ...(source === undefined ? [] : texts(source)),
        page(published, "crown").easiest?.text,
      ];
    };
    // The page of the item and its first sentence say the same.
    const both = (text: RegExp) => [expect.stringMatching(text), expect.stringMatching(text)];
    expect(behind(locked)).toEqual(both(/ehind two locked doors \(Hard.* Brass Key.* Easy\)/));
    expect(behind(hours)).toEqual(both(/ehind two doors.* 22:00 to 6:30.* always .*\(Easy\)/));
  });

  test("gear there isn't free", () => {
    const club = item("club", {
      armor: { physicalRating: 3, magicRating: null, addedMana: null, attribute: null },
      value: 1,
    });
    const reasons = (own: Partial<Door>) => {
      const members = corridor(own);
      const placedItems = [placed("pick"), placed("key"), placed("club", { position: at(51) }), placed("club")]; // prettier-ignore
      const everywhere = { ...members, items: [PICK, KEY, club], placedItems };
      const lone = { ...everywhere, placedItems: placedItems.slice(0, 3) };
      return [everywhere, lone].map((all) => placePage(all, "westford").finds.flatMap(({ reasons: own }) => own.map(({ kind }) => kind)).includes("gear")); // prettier-ignore
    };
    expect(reasons({})).toEqual([true, true]);
    expect(reasons(locked)).toEqual([true, false]);
  });
});

describe("of several ways", () => {
  test("one without a closed door counts", () => {
    expect(waysTo("crown", corridor({ ...locked, owners: [ANN] }, around()))).toEqual([[]]);
  });

  test("the one that asks for less counts", () => {
    const own = { ...locked, owners: [ANN] };
    expect(waysTo("crown", corridor(own, around(hours)))).toMatchObject([[byDay]]);
    const unowned = { lock: lock({ levelName: "Easy" }) };
    expect(waysTo("crown", corridor(own, around(unowned)))).toMatchObject([[byEasyLock]]);
  });

  test("a door whose key lies behind it doesn't count before one that a lockpick opens", () => {
    const back = { lock: lock({ canBePicked: false, keys: [itemRef("crown")] }) };
    const members = corridor({ ...locked, owners: [ANN] }, around(back));
    expect(waysTo("crown", members)).toMatchObject([[byCrime]]);
  });
});

describe("an interior behind a closed door", () => {
  const cellar = (own: Partial<Door>, front: Partial<Door> = {}) =>
    corridor(front, {
      portals: [portal("in", at(60), "out"), portal("out", at(0, 0, "hut"), "in")],
      doors: [
        door("hatch", { position: at(60), portal: { kind: "portal", id: "in" }, ...own }),
        door("ladder", { position: at(0, 0, "hut"), portal: { kind: "portal", id: "out" } }),
      ],
      placedItems: [placed("crown", { position: at(3, 0, "hut") })],
      containers: [container("barrel", { position: at(3, 0, "hut") })],
    });

  test("its page says it once at the entrance, and the page of an item says it too", () => {
    const members = { ...cellar(locked), placedItems: [placed("pick"), placed("key"), placed("crown", { position: at(3, 0, "hut") })] }; // prettier-ignore
    expect(waysTo("crown", members)).toMatchObject([[byLock]]);
    const { ways, finds, containers } = placePage(members, "old-hut");
    expect(ways[0]?.in?.conditions).toMatchObject([{ ...byLock, of: "itself" }]);
    expect(finds.map(({ conditions }) => conditions)).toEqual([[]]);
    expect(containers.map(({ conditions }) => conditions)).toEqual([[]]);
  });

  test("a scene of a quest that puts a player there opens no other way", () => {
    const position = at(1, 0, "hut");
    const own = quest("q", {
      startsByItself: true,
      objects: [
        questObject({
          number: 1,
          places: [{ objectId: null, objectName: null, position, who: null }],
        }),
      ],
      graph: talk("rules", [
        {
          actions: [
            action("teleport", { who: PLAYER, questPart: { ...part("q"), questObject: 1 } }),
          ],
        },
      ]).graph,
    });
    const placedItems = [placed("pick"), placed("key"), placed("crown", { position: at(3, 0, "hut") })]; // prettier-ignore
    expect(waysTo("crown", { ...cellar(locked), placedItems, quests: [own] })).toMatchObject([
      [byLock],
    ]);
    // Where nothing else leads, the scene is the way.
    const alone = { ...cellar(locked), doors: [], placedItems, quests: [own] };
    expect(waysTo("crown", alone)).toEqual([[]]);
  });

  test("the way in names the door before it, and the way out doesn't", () => {
    const [way] = placePage(cellar({}, hours), "old-hut").ways;
    expect(way?.in?.conditions).toMatchObject([byDay]);
    expect(way?.out?.conditions).toEqual([]);
  });
});
