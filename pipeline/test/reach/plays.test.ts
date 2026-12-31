import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Container, Position, Snapshot } from "../../../contract/generated/snapshot.ts";
import { Evidence } from "../../src/reach/evidence.ts";
import {
  fitPlays,
  playFingerprint,
  type PlayRecord,
  playsOf,
  readPlays,
} from "../../src/reach/plays.ts";
import { DEMO_PRODUCT_NAME, PUBLIC_BUILDS } from "../../src/snapshot/identity.ts";
import { indexSnapshot, type LoadedSnapshot } from "../../src/snapshot/load.ts";
import {
  AS_IN_DEMO,
  ruled,
  at,
  container,
  door,
  lock,
  part,
  placed,
  sceneSwitch,
  WORLD,
} from "../publish/support.ts";
import { check, floors, item, quest, snapshotOf } from "../snapshot/support.ts";

// A chest on an island, to which no ground leads from where a new character starts.

const island = at(500);
const world = (chest: Partial<Container>, members: Partial<Snapshot> = {}): LoadedSnapshot =>
  indexSnapshot(
    snapshotOf({
      ...WORLD,
      places: [],
      grounds: [
        floors("outside", [-10, -10, 20, 10], [490, -10, 510, 10]),
        floors("inside", [-10, -10, 10, 10]),
      ],
      containers: [
        container("chest", { position: island, ...chest }),
        container("beside", { position: at(505) }),
      ],
      ...members,
    }),
  );

function played(
  loaded: LoadedSnapshot,
  shows: PlayRecord["shows"],
  behind: string | null = null,
): PlayRecord {
  const row = loaded.rows.container.get("chest");
  const locked = behind === null ? null : loaded.rows.door.get(behind);
  if (row === undefined || locked === undefined) throw new Error("There is no chest or door.");
  return {
    kind: "container",
    id: "chest",
    shows,
    by: "person",
    behind,
    way: null,
    did: "Swam there.",
    on: "2026-01-01",
    build: { productName: "Ardenfall Alpha", gameVersion: "1.0", gameAssemblySha256: "aa" },
    fingerprint: playFingerprint(loaded, "container", row, locked),
  };
}

const classOf = (loaded: LoadedSnapshot, records: readonly PlayRecord[], id = "chest") =>
  new Evidence(loaded, fitPlays(loaded, records)).of("container", id).kind;

describe("a record that fits", () => {
  test("proves its row and the ground around it", () => {
    const loaded = ruled(world({}), AS_IN_DEMO);
    const record = played(loaded, "ground");
    expect(classOf(loaded, [])).toBe("unavailable");
    expect(classOf(loaded, [record])).toBe("reachable");
    expect(classOf(loaded, [], "beside")).toBe("unavailable");
    expect(classOf(loaded, [record], "beside")).toBe("reachable");
  });

  test("proves that a hidden thing appears only when someone found it there", () => {
    const loaded = world({ presentAtStart: false });
    expect(classOf(loaded, [played(loaded, "ground")])).toBe("unavailable");
    expect(classOf(loaded, [played(loaded, "thing")])).toBe("reachable");
  });
});

describe("a record that names the only way", () => {
  const flight = { text: "Climb the ladder.", items: [] };
  const wayTo = (id: string, records: PlayRecord[]) => {
    const loaded = world({});
    const row = loaded.rows.container.get(id);
    if (row === undefined) throw new Error(`There is no ${id}.`);
    return new Evidence(loaded, fitPlays(loaded, records)).wayThereOf(row.position);
  };

  test("tells it for all the ground that only the record proves", () => {
    const record = { ...played(world({}), "ground"), way: flight };
    expect(wayTo("chest", [record])).toEqual(flight);
    expect(wayTo("beside", [record])).toEqual(flight);
  });

  test("tells nothing where another way leads too", () => {
    const loaded = world({});
    const walked = played(loaded, "ground");
    const climbed = { ...walked, way: flight };
    for (const id of ["chest", "beside"]) {
      expect(wayTo(id, [climbed, walked])).toBeNull();
      expect(wayTo(id, [walked, climbed])).toBeNull();
    }
  });

  test("tells it for a chest high on a wall, although a player walks on the ground below it", () => {
    const high = world({ position: { ...at(5), y: 17 } });
    const row = high.rows.container.get("chest");
    if (row === undefined) throw new Error("There is no chest.");
    const record = { ...played(high, "thing"), way: flight };
    const evidence = new Evidence(high, fitPlays(high, [record]));
    expect(evidence.at({ ...row.position, y: 0 }).kind).toBe("reachable");
    expect(evidence.wayThereOf(row.position)).toEqual(flight);
  });

  test("counts for loose things on the ledge of an opened chest, and not for those farther away", () => {
    const ledge = { ...at(500), y: 17 };
    const loose = { onLedge: at(501), below: at(500), farther: at(503) };
    const high = world(
      { position: ledge },
      {
        grounds: [floors("outside", [-10, -10, 20, 10])],
        items: [item("ring")],
        placedItems: [
          placed("ring", { id: "onLedge", position: { ...loose.onLedge, y: 17.2 } }),
          placed("ring", { id: "below", position: { ...loose.below, y: 15 } }),
          placed("ring", { id: "farther", position: { ...loose.farther, y: 17 } }),
        ],
      },
    );
    const evidenceOf = (shows: PlayRecord["shows"]) =>
      new Evidence(high, fitPlays(high, [{ ...played(high, shows), way: flight }]));
    const [opened, seen] = [evidenceOf("thing"), evidenceOf("ground")];
    const onLedge = high.rows.placedItem.get("onLedge")!.position;
    expect(opened.of("placedItem", "onLedge").kind).toBe("reachable");
    expect(opened.wayThereOf(onLedge)).toEqual(flight);
    expect(opened.of("placedItem", "below").kind).toBe("unavailable");
    expect(opened.of("placedItem", "farther").kind).toBe("unavailable");
    expect(seen.of("placedItem", "onLedge").kind).toBe("unavailable");
  });

  test("tells it for a thing that also lies beside ground to which nobody gets", () => {
    const split = world(
      {},
      {
        grounds: [floors("outside", [-10, -10, 20, 10], [490, -10, 504, 10], [506, -10, 520, 10])],
      },
    );
    const position = split.rows.container.get("beside")?.position;
    if (position === undefined) throw new Error("There is nothing beside the chest.");
    const record = { ...played(split, "ground"), way: flight };
    const evidence = new Evidence(split, fitPlays(split, [record]));
    expect(evidence.at(position).kind).toBe("reachable");
    expect(evidence.wayThereOf(position)).toEqual(flight);
  });

  test("expires with an item that its way takes", () => {
    const record = played(world({}), "ground");
    const { expired } = fitPlays(world({}), [{ ...record, way: { ...flight, items: ["gone"] } }]);
    expect(expired).toHaveLength(1);
  });
});

describe("a record loses its force", () => {
  const before = world({});
  const record = played(before, "thing");
  const turnsOn = [{ kind: "container" as const, id: "chest" }];
  const during = check({ kind: "questState", value: "started", questPart: part("q") });
  const waiting = { switches: [sceneSwitch("s", { when: during, turnsOn })] };

  test.each<[string, LoadedSnapshot]>([
    ["when the row moved", world({ position: { ...island, x: 500.5 } })],
    ["when it lies in another cell", world({ position: at(0, 0, "hut") })],
    ["when it got a lock", world({ lock: lock() })],
    ["when it is hidden at the start", world({ presentAtStart: false })],
    ["when something switches it", world({}, { ...waiting, quests: [quest("q")] })],
    ["when the row is gone", world({ id: "other" })],
  ])("%s", (_, after) => {
    const { fitting, expired } = fitPlays(after, [record]);
    expect(fitting).toEqual([]);
    expect(expired).toHaveLength(1);
  });

  test("when the quest that brings the thing is switched off", () => {
    const enabled = world({}, { ...waiting, quests: [quest("q")] });
    const disabled = world({}, { ...waiting, quests: [quest("q", { disabled: true })] });
    const own = played(enabled, "thing");
    expect(fitPlays(enabled, [own]).fitting).toHaveLength(1);
    expect(fitPlays(disabled, [own]).expired).toHaveLength(1);
  });

  test("when the locked door before it changed", () => {
    const behindLock = (level: string) =>
      world({}, { doors: [door("front", { position: at(490), lock: lock({ level }) })] });
    const own = played(behindLock("Hard"), "thing", "front");
    expect(fitPlays(behindLock("Hard"), [own]).fitting).toHaveLength(1);
    expect(fitPlays(behindLock("Easy"), [own]).expired).toHaveLength(1);
    expect(fitPlays(before, [own]).expired).toHaveLength(1);
  });

  test("when it comes from another game, but not with a new version of the same one", () => {
    const { build } = record;
    const other = { ...record, build: { ...build, productName: "Another Game" } };
    expect(fitPlays(before, [other]).expired[0]?.reason).toContain("Another Game");
    const older = { ...record, build: { ...build, gameVersion: "0.9" } };
    expect(fitPlays(before, [older]).fitting).toHaveLength(1);
  });
});

describe("the files", () => {
  const written = async (content: unknown): Promise<string> => {
    const folder = await mkdtemp(join(tmpdir(), "plays-"));
    await Bun.write(join(folder, "2026-01-01.json"), JSON.stringify(content));
    return folder;
  };

  test("a record comes back as it was written, and one without its fingerprint is refused", async () => {
    const position: Position = island;
    const record = played(world({ position }), "ground");
    expect(await readPlays(await written([record]))).toEqual([record]);
    const { fingerprint: _, ...bare } = record;
    await expect(readPlays(await written([bare]))).rejects.toThrow("fingerprint");
  });

  test("a folder without a play of the game is refused, and the message names the right one", async () => {
    const record = played(world({ position: island }), "ground");
    const own = await written([record]);
    expect(await playsOf(record.build.productName, own)).toEqual([record]);
    await expect(playsOf("Another Game", own)).rejects.toThrow("pipeline/plays-full");
    await expect(playsOf(DEMO_PRODUCT_NAME, own)).rejects.toThrow("pipeline/plays");
    await expect(playsOf("Another Game", join(own, "missing"))).rejects.toThrow("missing");
  });

  test("the folder of the Demo holds only records of public builds", async () => {
    const folder = join(import.meta.dir, "../../plays");
    const records = existsSync(folder) ? await readPlays(folder) : [];
    for (const { build } of records) expect(PUBLIC_BUILDS).toContainEqual(build);
  });
});
