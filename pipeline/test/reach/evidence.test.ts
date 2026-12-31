import { describe, expect, test } from "bun:test";
import type {
  AreaShape,
  Barrier,
  Check,
  Crossing,
  EntryArea,
  EntryEffect,
  Position,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import type { GameRules } from "../../src/rules/game.ts";
import { Evidence } from "../../src/reach/evidence.ts";
import { NO_PLAYS } from "../../src/reach/plays.ts";
import type { Reach } from "../../src/reach/reach.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  action,
  AS_IN_DEMO,
  at,
  container,
  door,
  part,
  placed,
  portal,
  ruled,
  sceneSwitch,
  talk,
  village,
  WORLD,
} from "../publish/support.ts";
import { check, floors, item, quest, questObject, snapshotOf } from "../snapshot/support.ts";

// A new character starts at the origin. The path outside leads to the east.

const path = floors("outside", [-10, -10, 100, 10]);
const hut = floors("inside", [-10, -10, 10, 10]);

function evidenceOf(members: Partial<Snapshot>, rules: Partial<GameRules> = {}): Evidence {
  const loaded = indexSnapshot(
    snapshotOf({ ...WORLD, places: [], grounds: [path, hut], ...members }),
  );
  return new Evidence(ruled(loaded, rules), NO_PLAYS);
}

const spot = (members: Partial<Snapshot>, x: number, rules?: Partial<GameRules>): Reach =>
  evidenceOf(members, rules).at(at(x, 0));

function startingAt(startPosition: Position): Partial<Snapshot> {
  const { balance } = snapshotOf(WORLD);
  return {
    balance: { ...balance, characterCreation: { ...balance.characterCreation, startPosition } },
  };
}

/** Across the path, from one side of it to the other. */
function wall(x: number, members: Partial<Barrier> = {}): Barrier {
  return {
    id: "wall",
    hasSavedId: true,
    position: at(x),
    presentAtStart: true,
    width: { x: 2, y: 0, z: 0 },
    height: { x: 0, y: 300, z: 0 },
    depth: { x: 0, y: 0, z: 100 },
    ...members,
  };
}

function effect(kind: EntryEffect["kind"], members: Partial<EntryEffect> = {}): EntryEffect {
  return {
    kind,
    on: "enter",
    when: null,
    after: null,
    targets: [],
    subjects: [],
    text: null,
    node: null,
    gameClass: "SomeEffect",
    ...members,
  };
}

/** Covers the path from 40 to 60. */
function area(effects: readonly EntryEffect[], members: Partial<EntryArea> = {}): EntryArea {
  return {
    id: "gate",
    hasSavedId: true,
    gameClass: "SomeArea",
    position: at(50),
    presentAtStart: true,
    shapes: [
      {
        kind: "box",
        position: at(50),
        radius: null,
        width: { x: 20, y: 0, z: 0 },
        height: { x: 0, y: 10, z: 0 },
        depth: { x: 0, y: 0, z: 40 },
        anyHeight: false,
      },
    ],
    graph: null,
    node: null,
    effects,
    ...members,
  };
}

const inBuild = (profile: string): Check =>
  check({ kind: "program", name: "buildProfile", comparison: "EqualTo", value: profile });

describe("walls", () => {
  // The mesh keeps clear of a wall, so it ends on both sides of it.
  const grounds = [floors("outside", [-10, -10, 48, 10], [52, -10, 100, 10]), hut];

  test("a spot behind a wall is cut off by it", () => {
    const members = { grounds, barriers: [wall(50)] };
    expect(spot(members, 20).kind).toBe("reachable");
    expect(spot(members, 80)).toMatchObject({ kind: "unavailable", cut: { by: "wall" } });
  });

  test("ground of its own is open, and only the Demo leaves it out", () => {
    for (const members of [
      { grounds },
      { grounds, barriers: [wall(50, { presentAtStart: false })] },
    ]) {
      expect(spot(members, 80).kind).toBe("reachable");
      expect(spot(members, 80, AS_IN_DEMO).kind).toBe("unconfirmed");
    }
  });

  test("a gap that a player walks through opens what lies behind the walls", () => {
    const around = floors("outside", [-10, -10, 48, 40], [48, 30, 52, 40], [52, -10, 100, 40]);
    const walls = [wall(50, { depth: { x: 0, y: 0, z: 58 } })];
    expect(
      spot(
        { grounds: [{ ...around, links: [...around.links, 1, 2, 3, 4] }, hut], barriers: walls },
        80,
      ).kind,
    ).toBe("reachable");
  });

  test("a gap between two walls of a row opens nothing when only a jump leads through it", () => {
    const row = [
      wall(50, { id: "south", position: at(50, -30), depth: { x: 0, y: 0, z: 50 } }),
      wall(50, { id: "north", position: at(50, 30), depth: { x: 0, y: 0, z: 50 } }),
    ];
    expect(spot({ grounds, barriers: row }, 80).kind).toBe("unavailable");
    const [south] = row;
    expect(spot({ grounds, barriers: [south!] }, 80).kind).toBe("reachable");
  });

  test("a wall closes only what lies behind it", () => {
    // A ledge high above the path, in front of the wall.
    const high = floors("outside", [-10, -10, 48, 10], [52, -10, 100, 10], [20, 20, 30, 30, 20]);
    const members = { grounds: [high, hut], barriers: [wall(50)] };
    expect(evidenceOf(members).at({ ...at(25, 25), y: 20 }).kind).toBe("reachable");
  });

  test("what stands on nothing behind a wall is closed too", () => {
    expect(spot({ barriers: [wall(105)] }, 130)).toMatchObject({ kind: "unavailable", cut: { by: "wall" } }); // prettier-ignore
  });

  test("a region behind a wall is closed, even when its box reaches over the wall", () => {
    const grounds = [floors("outside", [-10, -10, 100, 10], [300, -10, 320, 10]), hut];
    const volumes = [{ centerX: 200, centerY: 0, centerZ: 0, sizeX: 240, sizeY: 9, sizeZ: 20 }];
    const region = village("Westmark", 0, { placeType: "Region", position: null, volumes });
    const reachBehind = (barrier: Barrier) => {
      const members = { grounds, barriers: [barrier], places: [region] };
      return evidenceOf(members).place(region, at(310), undefined, "outside").kind;
    };
    expect(reachBehind(wall(150, { depth: { x: 0, y: 0, z: 400 } }))).toBe("unavailable");
    expect(reachBehind(wall(150, { depth: { x: 0, y: 0, z: 4 } }))).toBe("reachable");
  });

  test("a jump that nobody tried leads around no wall", () => {
    const around = floors(
      "outside",
      [-10, -10, 48, 10, 20],
      [52, -10, 100, 10],
      [-10, 14, 48, 60],
      [52, 14, 100, 60],
    );
    const short = wall(50, { depth: { x: 0, y: 0, z: 22 } });
    const members = { ...startingAt({ ...at(), y: 20 }), grounds: [around, hut] };
    expect(spot({ ...members, barriers: [short] }, 80).kind).toBe("unavailable");
    expect(spot({ ...members, barriers: [short] }, 80, AS_IN_DEMO).kind).toBe("unconfirmed");
    expect(
      spot({ ...members, barriers: [wall(50, { depth: { x: 0, y: 0, z: 200 } })] }, 80).kind,
    ).toBe("unavailable");
  });

  test("nobody reaches through a wall", () => {
    const barriers = [wall(49, { width: { x: 1, y: 0, z: 0 } })];
    expect(spot({ grounds, barriers }, 50).kind).not.toBe("reachable");
  });
});

describe("things that stand somewhere else than where a player touches them", () => {
  const top: Position = { ...at(20), y: 11 };
  /** From the floor at 14 up to the spot where the beam stands. */
  const leaning = (from: number, members: Partial<AreaShape> = {}): AreaShape => ({
    kind: "box",
    position: { ...at((20 + from) / 2), y: 5.5 },
    radius: null,
    width: { x: 0.3, y: 0, z: 0 },
    height: { x: 20 - from, y: 11, z: 0 },
    depth: { x: 0, y: 0, z: 0.3 },
    anyHeight: false,
    ...members,
  });
  const crate = (shapes: readonly AreaShape[]) => {
    const beam = container("beam", { position: top });
    const touchAreas = shapes.length === 0 ? [] : [{ id: "beam", shapes }];
    return evidenceOf({ containers: [beam], touchAreas }, AS_IN_DEMO).at(beam.position).kind;
  };

  test("a beam that stands at its upper end is touched at its foot", () => {
    expect(crate([])).toBe("unconfirmed");
    expect(crate([leaning(14)])).toBe("reachable");
  });

  test("a thing out of reach stays there, whatever its shape", () => {
    const high = { position: { ...at(20), y: 12 }, height: { x: 0, y: 2, z: 0 } };
    expect(crate([leaning(20, high)])).toBe("unconfirmed");
    const ball = { kind: "sphere" as const, radius: 1, width: null, height: null, depth: null };
    expect(crate([leaning(20, { ...ball, position: { ...at(20), y: 11 } })])).toBe("unconfirmed");
    expect(crate([leaning(20, { ...ball, position: { ...at(20), y: 5 } })])).toBe("reachable");
  });
});

describe("areas that act on whoever enters", () => {
  const ending = [effect("endsGame"), effect("movesPlayer", { after: "Continue" })];

  test("a spot in an area that ends the game is cut off, and so is what lies behind it", () => {
    const members = { entryAreas: [area(ending)] };
    expect(spot(members, 30).kind).toBe("reachable");
    expect(spot(members, 50)).toMatchObject({ kind: "unavailable", cut: { by: "gate" } });
    expect(spot(members, 80)).toMatchObject({ kind: "unavailable", cut: { by: "gate" } });
  });

  test("a way around the area leads on", () => {
    const wide = [floors("outside", [-10, -10, 100, 60]), hut];
    expect(spot({ grounds: wide, entryAreas: [area(ending)] }, 80).kind).toBe("reachable");
  });

  test("the area does nothing in a build where its condition can't hold", () => {
    const entryAreas = [area([effect("endsGame", { when: inBuild("Trial") })])];
    const { build } = snapshotOf({});
    const trial = { ...build, buildProfile: "Trial" };
    expect(spot({ entryAreas }, 80).kind).toBe("reachable");
    expect(spot({ entryAreas, build: trial }, 80).kind).toBe("unavailable");
  });

  test("the area does nothing when its quest is disabled", () => {
    const entryAreas = [area(ending, { graph: { kind: "quest", id: "q" } })];
    expect(spot({ entryAreas, quests: [quest("q")] }, 80).kind).toBe("unavailable");
    expect(spot({ entryAreas, quests: [quest("q", { disabled: true })] }, 80).kind).toBe(
      "reachable",
    );
  });

  test("an area that always sends the player back cuts, and one that does so at times doesn't", () => {
    const when = check({ kind: "questState", value: "started", questPart: part("q") });
    const cutting = { entryAreas: [area([effect("movesPlayer")])] };
    const doubtful = {
      quests: [quest("q")],
      entryAreas: [area([effect("movesPlayer", { when })])],
    };
    expect(spot(cutting, 80).kind).toBe("unavailable");
    expect(spot(doubtful, 30).kind).toBe("reachable");
    expect(spot(doubtful, 80).kind).toBe("reachable");
    expect(spot(doubtful, 80, AS_IN_DEMO).kind).toBe("unconfirmed");
  });

  test("the ground over or under the area stays open", () => {
    const deep = [floors("outside", [-10, -10, 100, 10, -30]), hut];
    const members = { grounds: deep, entryAreas: [area(ending)] };
    const below = (x: number): Position => ({ ...at(x), y: -30 });
    const start = startingAt(below(0));
    expect(evidenceOf({ ...members, ...start }).at(below(80)).kind).toBe("reachable");
  });
});

describe("ways that the export tested with the player's body", () => {
  const grounds = [floors("outside", [-10, -10, 48, 10], [50, -10, 100, 10]), hut];
  /** From the first floor to the second one, which starts at 50. A floor has two triangles. */
  const crossing = (members: Partial<Crossing> = {}): Crossing => ({
    map: { kind: "map", id: "outside" },
    from: { triangle: 1, x: 48, y: 0, z: 0 },
    to: { triangle: 2, x: 50, y: 0, z: 0 },
    rise: 0,
    distance: 2,
    result: "clear",
    move: "jump",
    by: null,
    ...members,
  });

  test("only a clear one is proof, and only in its direction", () => {
    const kind = (members: Partial<Crossing>) =>
      spot({ grounds, crossings: [crossing(members)] }, 80, AS_IN_DEMO).kind;
    expect(kind({})).toBe("reachable");
    expect(kind({ result: "blocked", by: "a fence" })).toBe("unconfirmed");
    expect(kind({ result: "untested", by: "water" })).toBe("unconfirmed");
    expect(kind({ rise: -46 })).toBe("unconfirmed");
    const { from, to } = crossing();
    expect(kind({ from: to, to: from })).toBe("unconfirmed");
  });

  test("a jump over an area that ends the game doesn't get past it", () => {
    const thin = area([effect("endsGame")], {
      shapes: [
        {
          kind: "box",
          position: at(49),
          radius: null,
          width: { x: 1, y: 0, z: 0 },
          height: { x: 0, y: 10, z: 0 },
          depth: { x: 0, y: 0, z: 40 },
          anyHeight: false,
        },
      ],
    });
    const members = { grounds, crossings: [crossing()], entryAreas: [thin] };
    expect(spot(members, 80).kind).not.toBe("reachable");
  });

  test("a jump into the part of a floor that an area covers ends there", () => {
    const members = { grounds, crossings: [crossing()], entryAreas: [area([effect("endsGame")])] };
    expect(spot(members, 80).kind).toBe("unavailable");
  });

  test("a triangle that the ground doesn't have stops the calculation", () => {
    const { to } = crossing();
    const crossings = [crossing({ to: { ...to, triangle: 4 } })];
    expect(() => evidenceOf({ grounds, crossings })).toThrow("triangle 4");
  });
});

describe("ground of its own", () => {
  test("a spot on it is open, and so is one beside it, but nobody knows about one far from any ground", () => {
    const grounds = [floors("outside", [-10, -10, 40, 10], [80, -10, 100, 10]), hut];
    expect(spot({ grounds }, 90).kind).toBe("reachable");
    expect(spot({ grounds }, 60).kind).toBe("reachable");
    expect(spot({ grounds }, 150).kind).toBe("unconfirmed");
    expect(spot({ grounds }, 90, AS_IN_DEMO).kind).toBe("unconfirmed");
  });

  test("a door on it opens the interior behind it", () => {
    const grounds = [floors("outside", [-10, -10, 40, 10], [80, -10, 100, 10]), hut];
    const evidence = evidenceOf({
      grounds,
      portals: [portal("in", at(90), "out"), portal("out", at(0, 0, "hut"), "in")],
      doors: [door("in", { position: at(90), portal: { kind: "portal", id: "in" } })],
    });
    expect(evidence.at(at(5, 0, "hut")).kind).toBe("reachable");
  });

  test("a floor above the ground isn't within reach from below, but a table is", () => {
    const grounds = [
      floors("outside", [-10, -10, 40, 10], [20, 0, 25, 5, 3], [30, 0, 31, 1, 1]),
      hut,
    ];
    const evidence = evidenceOf({ grounds });
    expect(evidence.hintOf({ ...at(22, 2), y: 3 })).toEqual({ is: "above", metres: 3 });
    expect(evidence.hintOf({ ...at(30.5, 0.5), y: 1 })).toBeNull();
  });

  test("whoever goes through a door gets back, even from a room without ground", () => {
    const evidence = evidenceOf({
      doors: [
        door("front", { position: at(9), portal: { kind: "portal", id: "in" } }),
        door("inner", { position: at(501), portal: { kind: "portal", id: "out" } }),
      ],
      portals: [portal("in", at(10), "out"), portal("out", at(500), "in")],
    });
    const back = evidence.crossings.find(({ portalId }) => portalId === "out");
    expect(evidence.at(at(500)).kind).not.toBe("reachable");
    expect(back?.reach.kind).toBe("reachable");
  });

  test("a door leads on to ground that nothing else reaches", () => {
    const grounds = [floors("outside", [-10, -10, 40, 10], [80, -10, 100, 10]), hut];
    const members = {
      grounds,
      portals: [portal("in", at(10), "out"), portal("out", at(90), "in")],
      doors: [door("in", { portal: { kind: "portal", id: "in" } })],
    };
    expect(spot(members, 95).kind).toBe("reachable");
  });
});

describe("interiors", () => {
  test("every floor behind a door is open, and in the Demo only the one at the door", () => {
    const members = { grounds: [path, floors("inside", [-10, -10, 10, 10], [30, -10, 50, 10])] };
    for (const [rules, other] of [
      [{}, "reachable"],
      [AS_IN_DEMO, "unconfirmed"],
    ] as const) {
      const evidence = evidenceOf(members, rules);
      expect(evidence.at(at(5, 0, "hut")).kind).toBe("reachable");
      expect(evidence.at(at(40, 0, "hut")).kind).toBe(other);
    }
  });

  test("one without a way in stays unconfirmed, and one whose door the build leaves out is cut off", () => {
    expect(evidenceOf({}).at(at(5, 0, "cellar")).kind).toBe("unconfirmed");
    const lost = { ...at(700), cell: { kind: "cell" as const, id: "lost" } };
    const evidence = evidenceOf({
      cells: [...WORLD.cells!, { ...WORLD.cells![0]!, id: "lost", inBuild: false }],
      portals: [...WORLD.portals!, portal("mine", lost, "shaft"), portal("shaft", at(0, 0, "cellar"), "mine")], // prettier-ignore
    });
    expect(evidence.at(at(5, 0, "cellar"))).toMatchObject({ kind: "unavailable", cut: { by: "lost" } }); // prettier-ignore
  });

  test("an interior behind a wall is cut off with its door", () => {
    const grounds = [floors("outside", [-10, -10, 5, 10], [9, -10, 100, 10]), hut];
    const evidence = evidenceOf({ grounds, barriers: [wall(7)] });
    expect(evidence.at(at(5, 0, "hut"))).toMatchObject({
      kind: "unavailable",
      cut: { by: "wall" },
    });
  });
});

describe("what is switched off at the start", () => {
  const chest = { id: "chest", presentAtStart: false, position: at() };
  const turnsOn = [{ kind: "container" as const, id: "chest" }];
  // The reference needs its row.
  const containers = [
    {
      ...chest,
      hasSavedId: true,
      gameClass: "SomeContainer",
      name: null,
      openText: null,
      level: { fromArea: true, offset: 0, fixed: null },
      lock: null,
      lootLists: [],
      items: [],
      body: null,
      shop: null,
      owners: [],
      isOwned: false,
    },
  ];
  const during = check({ kind: "questState", value: "started", questPart: part("q") });
  const chestIn = (members: Partial<Snapshot>) =>
    evidenceOf({ containers, ...members }).of("container", "chest");

  test("without a cause it is unconfirmed", () => {
    expect(chestIn({}).kind).toBe("unconfirmed");
  });

  test("a quest that can happen brings it in, and one that the game never creates doesn't", () => {
    const switches = [sceneSwitch("s", { when: during, turnsOn })];
    expect(chestIn({ switches, quests: [quest("q", { startsByItself: true })] }).kind).toBe(
      "reachable",
    );
    expect(chestIn({ switches, quests: [quest("q", { disabled: true })] })).toMatchObject({
      kind: "unavailable",
      cut: { by: "q" },
    });
  });

  test("a switch without a check counts only when a step sets it", () => {
    const switches = [sceneSwitch("s", { turnsOn })];
    const setting = quest("q", {
      objects: [
        questObject({
          number: 3,
          places: [{ objectId: "s", objectName: null, who: null, position: null }],
        }),
      ],
      graph: talk("rules", [
        { actions: [action("changeScene", { questPart: { ...part("q"), questObject: 3 } })] },
      ]).graph,
    });
    expect(chestIn({ switches }).kind).toBe("unconfirmed");
    expect(chestIn({ switches, quests: [setting] }).kind).toBe("reachable");
  });

  test("a check that nobody can read leaves doubt", () => {
    const when = check({ kind: "script" });
    expect(chestIn({ switches: [sceneSwitch("s", { when, turnsOn })] }).kind).toBe("unconfirmed");
  });

  test("a switch overrules what the row says about the start", () => {
    const present = containers.map((row) => ({ ...row, presentAtStart: true }));
    const never = sceneSwitch("s", { when: check({ kind: "never" }), turnsOn });
    expect(
      evidenceOf({ containers: present, switches: [never] }).of("container", "chest"),
    ).toMatchObject({
      kind: "unavailable",
      cut: { by: "s" },
    });
  });
});

test("a thing below open country is out of reach, and one that sinks into it a little is not", () => {
  const lying = (id: string, y: number) => placed("ring", { id, position: { ...at(20), y } });
  const evidence = evidenceOf({
    items: [item("ring")],
    placedItems: [lying("buried", -1.2), lying("sunk", -0.3)],
  });
  expect(evidence.of("placedItem", "buried").kind).toBe("unconfirmed");
  expect(evidence.of("placedItem", "sunk").kind).toBe("reachable");
});
