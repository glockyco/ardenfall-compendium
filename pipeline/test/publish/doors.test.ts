import { describe, expect, test } from "bun:test";
import type { AreaShape, Door, Snapshot } from "../../../contract/generated/snapshot.ts";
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

const waysTo = (address: string, members: Partial<Snapshot>) =>
  sourcesOf(publish(members, "public"), address).map(texts);

const locked = { lock: lock({ keys: [itemRef("key")] }) };
const byLock =
  "Behind a locked door. You can open the door with the Brass Key or a lockpick (Hard).";
const byCrime = byLock.replace(/\.$/, ", but that is a crime.");
const byDay = "Behind a door that is locked from 22:00 to 6:30.";
const hours = { lock: lock({ state: null }), lockedDuring: { from: 22, to: 6.5 } };

/** A second way from the start to what lies behind the door. */
const around = (own: Partial<Door> = {}): Partial<Snapshot> => ({
  portals: [portal("hole", at(5), "end"), portal("end", at(90), null)],
  doors: [door("back", { position: at(5), portal: { kind: "portal", id: "hole" }, ...own })],
});

describe("a thing behind a door", () => {
  test("names the lock and links the key, and one before the door asks for nothing", () => {
    const members = corridor(locked);
    const [source] = sourcesOf(publish(members, "public"), "crown");
    expect(source?.conditions.map(({ text }) => text)).toEqual([byLock]);
    expect(source?.conditions[0]?.items).toEqual([{ name: "Brass Key", address: "brass-key" }]);
    expect(waysTo("brass-key", members)).toEqual([[]]);
    const before = { ...members, placedItems: [placed("key"), placed("crown", { position: at(49) })] }; // prettier-ignore
    expect(waysTo("crown", before)).toEqual([[]]);
  });

  test("tells the crime of the door apart from a theft", () => {
    const own = { ...locked, owners: [ANN] };
    const free = publish(corridor(own), "public");
    const [source] = sourcesOf(free, "crown");
    expect(source?.conditions.map(({ kind, text, short }) => [kind, text, short])).toEqual([
      ["locked", byCrime, "Behind a locked door (Hard)"],
    ]);
    expect(page(free, "crown").easiest?.text).toEndWith(
      "behind a locked door. You can open the door with the Brass Key or a lockpick (Hard), but that is a crime.",
    );
    const owned = corridor(own, { placedItems: [placed("key", { position: at(52), owners: [ANN] })] }); // prettier-ignore
    expect(waysTo("brass-key", owned)).toEqual([
      [],
      [byCrime, "Owned by someone, so taking it is theft."],
    ]);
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
    const theft = "Owned by someone, so taking it is theft.";
    expect(conditions([ANN], [ANN])).toEqual([[byCrime, theft]]);
    expect(conditions([], [ANN])).toEqual([[]]);
    // A faction also owns what stands around its houses.
    expect(conditions([guard, ANN], [guard, ANN])).toEqual([[theft]]);
  });

  test("is only out of reach at night when the clock locks the door", () => {
    const members = corridor(hours);
    // Nobody needs a lockpick by day.
    const placedItems = [placed("crown", { position: at(51) })];
    expect(waysTo("crown", { ...members, placedItems })).toEqual([[byDay]]);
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
    const own = "Locked. Opens with a lockpick (Easy).";
    expect(waysTo("crown", { ...members, containers: [chest] })).toEqual([[byLock, own]]);
    expect(page(publish({ ...members, containers: [chest] }), "crown").easiest?.text).toEndWith(
      "behind a locked door. You can open the door with the Brass Key or a lockpick (Hard). The barrel opens with a lockpick (Easy).",
    );
    const [row] = placePage({ ...members, containers: [chest] }, "westford").containers;
    expect(row?.conditions.map(({ text }) => text)).toEqual([byLock, own]);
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
      const published = publish({ ...members, placedItems }, "public");
      const [source] = sourcesOf(published, "crown");
      return [source === undefined ? [] : texts(source), page(published, "crown").easiest?.text];
    };
    expect(behind(locked)[0]).toEqual([
      byLock,
      "Behind a second locked door. You can open the second door with a lockpick (Easy).",
    ]);
    const [conditions, sentence] = behind(hours);
    expect(conditions).toEqual([
      byDay,
      "Behind a locked door. You can open the door with a lockpick (Easy).",
    ]);
    expect(sentence).toEndWith(
      "behind a locked door. You can open the door with a lockpick (Easy).",
    );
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
    expect(waysTo("crown", corridor(own, around(hours)))).toEqual([[byDay]]);
    const unowned = { lock: lock({ levelName: "Easy" }) };
    expect(waysTo("crown", corridor(own, around(unowned)))).toEqual([
      ["Behind a locked door. You can open the door with a lockpick (Easy)."],
    ]);
  });

  test("a door whose key lies behind it doesn't count before one that a lockpick opens", () => {
    const back = { lock: lock({ canBePicked: false, keys: [itemRef("crown")] }) };
    const members = corridor({ ...locked, owners: [ANN] }, around(back));
    expect(waysTo("crown", members)).toEqual([[byCrime]]);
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
    expect(waysTo("crown", members)).toEqual([[byLock]]);
    const { ways, finds, containers } = placePage(members, "old-hut");
    expect(ways[0]?.in?.conditions.map(({ text }) => text)).toEqual([
      "Locked. Opens with the Brass Key or a lockpick (Hard).",
    ]);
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
    expect(waysTo("crown", { ...cellar(locked), placedItems, quests: [own] })).toEqual([[byLock]]);
    // Where nothing else leads, the scene is the way.
    const alone = { ...cellar(locked), doors: [], placedItems, quests: [own] };
    expect(waysTo("crown", alone)).toEqual([[]]);
  });

  test("the way in names the door before it, and the way out doesn't", () => {
    const [way] = placePage(cellar({}, hours), "old-hut").ways;
    expect(way?.in?.conditions.map(({ text }) => text)).toEqual([byDay]);
    expect(way?.out?.conditions).toEqual([]);
  });
});
