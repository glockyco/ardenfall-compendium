import { describe, expect, test } from "bun:test";
import type { EntryArea, Snapshot } from "../../../contract/generated/snapshot.ts";
import { playFingerprint, type PlayRecord } from "../../src/reach/plays.ts";
import { judge, subjectHash } from "../../src/snapshot/findings.ts";
import { indexSnapshot, type LoadedSnapshot } from "../../src/snapshot/load.ts";
import { compareExports } from "../../src/update/compare.ts";
import {
  at,
  container,
  part,
  person,
  placed,
  sceneSwitch,
  talk,
  village,
  WORLD,
} from "../publish/support.ts";
import { check, floors, item, quest, snapshotOf } from "../snapshot/support.ts";

// A meadow around the start and an island in the east.

const meadow = [-50, -50, 100, 50] as const;
const island = [200, -50, 300, 50] as const;
const hut = floors("inside", [-10, -10, 10, 10]);
const world = (members: Partial<Snapshot> = {}): LoadedSnapshot =>
  indexSnapshot(
    snapshotOf({
      ...WORLD,
      grounds: [floors("outside", meadow, island), hut],
      containers: [container("near"), container("far", { position: at(250), name: "Chest" })],
      ...members,
    }),
  );
const compare = (after: LoadedSnapshot, records: readonly PlayRecord[] = [], before = world()) =>
  compareExports(before, after, records);
const messages = (after: LoadedSnapshot, rule: string, before = world()) =>
  compare(after, [], before)
    .filter((finding) => finding.rule.startsWith(rule))
    .map(({ message }) => message);

function area(members: Partial<EntryArea> = {}, radius = 10): EntryArea {
  const position = at(80);
  const size = { width: null, height: null, depth: null, anyHeight: false };
  return {
    id: "edge",
    hasSavedId: true,
    gameClass: "SomeArea",
    position,
    presentAtStart: true,
    shapes: [{ kind: "sphere", position, radius, ...size }],
    graph: null,
    node: null,
    effects: [
      {
        kind: "endsGame",
        on: "enter",
        when: null,
        after: null,
        targets: [],
        subjects: [],
        text: null,
        node: null,
        gameClass: "SomeEffect",
      },
    ],
    ...members,
  };
}

const effect = (id: string, actionClasses: readonly string[]): Snapshot["effects"][number] => ({
  id,
  name: id,
  icon: null,
  hostile: true,
  negative: true,
  minLevel: 0,
  tooltip: { text: null, values: null },
  appliesTo: [],
  actionClasses,
  changes: [],
  statChanges: [],
  touches: [],
});

const thing = (gameClass: string): Snapshot["things"][number] => ({
  id: gameClass,
  hasSavedId: false,
  gameClass,
  objectName: "object",
  name: null,
  position: at(10),
  presentAtStart: true,
  rows: [],
  effects: [],
  leftOut: null,
});

test("an export that didn't change needs no decision", () => {
  expect(compare(world())).toEqual([]);
});

test("a kind that the last export didn't have needs a look, a further one of a known kind doesn't", () => {
  const more = [container("near"), container("far", { position: at(250), name: "Chest" })];
  const known = world({ containers: [...more, container("third")] });
  expect(messages(known, "update newKind")).toEqual([]);
  const odd = world({ containers: [...more, container("third", { gameClass: "Mailbox" })] });
  expect(messages(odd, "update newKind")).toEqual([
    "The class Mailbox is new (Container, once). Does the calculation read it rightly?",
  ]);
});

test("a new effect of magic and a new thing to use need a look at their pages", () => {
  const magic = (...actionClasses: string[]): Partial<Snapshot> => ({
    effects: [effect("wound", actionClasses)],
  });
  const before = world(magic("ModStatEffect"));
  expect(
    messages(world(magic("ModStatEffect", "PetrifyEffect")), "update newKind", before),
  ).toEqual([
    "The class PetrifyEffect is new (Effect, once). Does the page of the effect say what it does?",
  ]);
  expect(messages(world({ things: [thing("Harp")] }), "update newKind")).toEqual([
    "The class Harp is new (Thing, once). Does the site tell of it, or does a player need nothing from it?",
  ]);
});

test("a member that the last export didn't have says nothing about what is new in the game", () => {
  const { snapshot, ...rest } = world();
  const { things: _, ...older } = snapshot;
  const before = { ...rest, snapshot: older as Snapshot };
  expect(messages(world({ things: [thing("Harp")] }), "update newKind", before)).toEqual([]);
});

describe("areas that act on whoever enters", () => {
  const before = world({ entryAreas: [area()] });

  test("a new one and one that is gone", () => {
    expect(messages(before, "update entryArea")).toEqual([
      "The area at 80, 0, 0 near Westford that ends the game is new. Does the playable area end or change there?",
    ]);
    expect(messages(world(), "update entryArea", before)).toEqual([
      "The area at 80, 0, 0 near Westford that ends the game is gone. Can a player go on there now?",
    ]);
  });

  test.each<[string, Partial<Snapshot>]>([
    ["its shape", { entryAreas: [area({}, 12)] }],
    [
      "what it does or when",
      {
        entryAreas: [
          area({
            effects: area().effects.map((one) => ({ ...one, when: check({ kind: "never" }) })),
          }),
        ],
      },
    ],
    [
      "when it is there",
      {
        entryAreas: [area()],
        switches: [sceneSwitch("s", { turnsOff: [{ kind: "entryArea", id: "edge" }] })],
      },
    ],
  ])("one that changed %s", (what, members) => {
    const [message, ...others] = messages(world(members), "update entryArea changed", before);
    expect(message).toContain(`changed ${what}.`);
    expect(others).toEqual([]);
  });

  test("one that only harms needs no decision", () => {
    const harming = area({ effects: area().effects.map((one) => ({ ...one, kind: "harms" })) });
    expect(messages(world({ entryAreas: [harming] }), "update entryArea")).toEqual([]);
  });
});

describe("ground and classes", () => {
  test("a bridge opens ground that was there", () => {
    const bridge = world({ grounds: [floors("outside", [-50, -50, 300, 50]), hut] });
    const [ground, ...others] = messages(bridge, "update ground");
    expect(ground).toMatch(/^(19|20)\d{3} square metres of ground opened/);
    expect(ground).toContain("were there before, but nothing led to them");
    expect(others).toEqual([]);
  });

  test("an area whose walls come or go is named, and so is what stands in it", () => {
    const wall = {
      id: "wall",
      hasSavedId: true,
      position: at(150),
      presentAtStart: true,
      width: { x: 2, y: 0, z: 0 },
      height: { x: 0, y: 100, z: 0 },
      depth: { x: 0, y: 0, z: 400 },
    };
    const places = [village("Westford"), village("Eastford", 250)];
    const [open, closed] = [world({ places }), world({ places, barriers: [wall] })];
    const named = (after: LoadedSnapshot, before: LoadedSnapshot) =>
      messages(after, "update class", before).map((message) => message.split(" The first is")[0]);
    const why = "It lies behind an invisible wall.";
    expect(named(closed, open)).toEqual([
      `1 container. Reachable before. Unavailable now: ${why} Chest.`,
      `1 place. Reachable before. Unavailable now: ${why} Eastford.`,
    ]);
    expect(named(open, closed)).toEqual([
      `1 container. Unavailable before: ${why} Reachable now. Chest.`,
      `1 place. Unavailable before: ${why} Reachable now. Eastford.`,
    ]);
  });

  test("a mesh that was baked again a bit differently opens nothing", () => {
    const again = world({ grounds: [floors("outside", [-50.3, -50.2, 100.4, 50], island), hut] });
    expect(compare(again)).toEqual([]);
  });

  test("a class can change in either direction, and things with one cause share a line", () => {
    const turnsOn = ["a", "b"].map((id) => ({ kind: "container" as const, id }));
    const when = check({ kind: "questState", value: "started", questPart: part("q") });
    const members = (disabled: boolean): Partial<Snapshot> => ({
      containers: [
        container("a", { presentAtStart: false }),
        container("b", { presentAtStart: false }),
      ],
      switches: [sceneSwitch("s", { when, turnsOn })],
      quests: [quest("q", { startsByItself: true, disabled })],
    });
    const [off, on] = [world(members(true)), world(members(false))];
    expect(messages(off, "update class container", on)).toEqual([
      "2 containers. Reachable before. Unavailable now: The game never creates the quest that it needs. Barrel (2). The first is at 0, 0, 0 near Westford.",
    ]);
    expect(messages(on, "update class container", off)[0]).toContain("Reachable now.");
  });

  test("a new row needs a decision only when a player gets to it", () => {
    const items = [item("cup", { name: "Cup" }), item("crown", { name: "Crown" })];
    const added = world({
      items,
      placedItems: [placed("cup"), placed("crown", { presentAtStart: false })],
    });
    expect(messages(added, "update class item")).toEqual(["1 item. New and reachable. Cup."]);
  });

  test("a place that is gone counts as well", () => {
    const more = world({ places: [village("Westford"), village("Eastford", 60)] });
    expect(messages(world(), "update class place", more)).toEqual([
      "1 place. Reachable before and gone from the game. Eastford. The first is at 60, 0, 0 near Eastford.",
    ]);
  });
});

describe("play records", () => {
  const record = (loaded: LoadedSnapshot, id: string): PlayRecord => {
    const row = loaded.rows.container.get(id);
    if (row === undefined) throw new Error(`There is no ${id}.`);
    const { productName, gameVersion, gameAssemblySha256 } = loaded.snapshot.build;
    const build = { productName, gameVersion, gameAssemblySha256 };
    const fingerprint = playFingerprint(loaded, "container", row, null);
    return { kind: "container", id, shows: "thing", by: "person", behind: null, way: null, did: "Swam there.", on: "2026-01-01", build, fingerprint }; // prettier-ignore
  };

  test("one that no longer fits, and with it the class that it gave", () => {
    const hidden = { presentAtStart: false, name: "Chest" };
    const chestAt = (x: number) =>
      world({ containers: [container("near"), container("far", { position: at(x), ...hidden })] });
    const before = chestAt(250);
    const findings = compare(chestAt(260), [record(before, "far")], before);
    const expired = findings.find(({ rule }) => rule === "update play expired");
    expect(expired?.message).toContain("Its place, its lock or its conditions changed.");
    const [chest] = findings.filter(({ rule }) => rule.startsWith("update class container"));
    expect(chest?.message).toContain("Reachable before. Unavailable now:");
  });

  test("one that contradicts what the calculation rules out", () => {
    const closed = world({ entryAreas: [area({ position: at(250) })] });
    const shape = area().shapes.map((one) => ({ ...one, position: at(250) }));
    const inside = world({ entryAreas: [area({ position: at(250), shapes: shape })] });
    expect(compare(closed, [record(closed, "far")], closed)).toEqual([]);
    const [finding] = compare(inside, [record(inside, "far")], inside);
    expect(finding?.rule).toBe("update play contradicted");
  });
});

test("a decision covers its line until the line changes", () => {
  const findings = compare(world({ entryAreas: [area()] }));
  const decisions = findings.map((finding) => ({
    rule: finding.rule,
    subjects: [subjectHash(finding)],
    reason: "Looked at it.",
  }));
  expect(judge(findings, decisions).unexplained).toEqual([]);
  const wider = judge(compare(world({ entryAreas: [area({}, 12)] })), decisions);
  expect(wider.unexplained.map(({ rule }) => rule)).toContain("update entryArea new");
  expect(wider.stale.length).toBeGreaterThan(0);
});

test("a quote that a page newly opens with needs a look, one that stays doesn't", () => {
  const saying = (line: string) => {
    const words = talk("words", [{ role: "speech", lines: [line] }]);
    return world({
      people: [person("ann", "Ann", { dialogues: [{ kind: "dialogue", id: "words" }] })],
      dialogues: [words],
    });
  };
  const lamps = saying("I keep the lamps of Westford burning, as my father did before me.");
  const boats = saying("I mend the boats of Westford by the river, as my mother did before me.");
  expect(messages(lamps, "update quote", lamps)).toEqual([]);
  expect(messages(boats, "update quote", lamps)).toEqual([
    'The page of Ann now opens with "I mend the boats of Westford by the river, as my mother did before me." Does that tell a player who they are?',
  ]);
});
