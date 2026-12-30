import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import { type Drawing, publishInteriors, type Shapes, writeInterior } from "../../src/map/interiors.ts"; // prettier-ignore
import type { Polygon } from "../../src/map/outline.ts";
import type { Spot } from "../../src/publish/document.ts";
import type { GameRules } from "../../src/rules/game.ts";
import {
  AS_IN_DEMO,
  at,
  container,
  door,
  lock,
  portal,
  publishedSite,
  WORLD,
} from "../publish/support.ts";
import { floors, item } from "../snapshot/support.ts";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});
async function folder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "interiors-"));
  roots.push(root);
  return root;
}

const flat = (west: number, south: number, east: number, north: number, y: number) => ({
  points: [
    { x: west, y, z: south },
    { x: east, y, z: south },
    { x: east, y, z: north },
    { x: west, y, z: north },
  ],
  isSure: true,
});
const spot = (x: number, y: number, z: number): Spot => ({ map: "interior", x, y, z });

const isIn = (polygon: Polygon, x: number, z: number): boolean => {
  let isInside = false;
  for (const line of polygon)
    for (let at = 0; at < line.length; at += 2) {
      const [ax, az] = [line[at]!, line[at + 1]!];
      const [bx, bz] = [line[(at + 2) % line.length]!, line[(at + 3) % line.length]!];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) isInside = !isInside;
    }
  return isInside;
};
/** What a map shows at a spot without its highest layers. Null where no ground is drawn. */
async function shownAt(
  folder: string,
  name: string,
  map: Drawing,
  lifted: number,
  x: number,
  z: number,
) {
  // prettier-ignore
  const { layers } = (await Bun.file(join(folder, `${name}.json`)).json()) as Shapes;
  const [across, up] = [(x - map.west) * 100, (z - map.south) * 100];
  const isOn = (polygon: Polygon) => isIn(polygon, across, up);
  const layer = layers.slice(lifted).find(({ ground }) => ground.some(isOn));
  if (layer === undefined) return null;
  const from = layer.steps.findLast(({ polygons }) => polygons.some(isOn))!.from;
  return { from, isUnsure: layer.unsure.some(isOn) };
}

describe("the floors of an interior", () => {
  const hall = flat(0, 0, 40, 20, 10);

  test("are for ground that lies out of sight below other ground", async () => {
    const vault = flat(10, 0, 30, 10, 0);
    const output = await folder();
    const [onHall, inVault, beside] = [spot(20, 10.4, 5), spot(20, 0.4, 5), spot(5, 10.4, 15)];
    const { sure, all } = await writeInterior("den", [vault, hall], [onHall, inVault, beside], output); // prettier-ignore
    const map = sure!;
    const shown = (lifted: number, x: number, z: number) =>
      shownAt(join(output, "den"), "sure", map, lifted, x, z);
    expect(all).toBeNull();
    expect(map.floors).toEqual([0, 1]);
    // What lies beside the vault shows on both floors.
    expect(map.spots).toEqual({ "20,10.4,5": [0, 0], "20,0.4,5": [1, 1] });
    expect((await shown(0, 20, 5))!.from).toBeGreaterThan(5);
    expect((await shown(1, 20, 5))!.from).toBe(0);
    expect(await shown(1, 38, 18)).toEqual(await shown(0, 38, 18));
    expect(await shown(0, -0.8, 5)).toBeNull();
    // A ring around the vault says where the floors differ.
    const { stacks } = (await Bun.file(join(output, "den", "sure.json")).json()) as Shapes;
    expect(stacks).toHaveLength(1);
    const { x, z, radius } = stacks[0]!;
    expect(Math.hypot(x - 20, z - 5)).toBeLessThan(2);
    expect(radius).toBeWithin(5, 13);
  });

  test("aren't for a passage that comes out on both sides, but its spots say what covers them", async () => {
    const [bridge, passage] = [flat(18, -20, 22, 20, 10), flat(0, -2, 40, 2, 0)];
    const under = spot(20, 0.4, 0);
    const map = await writeInterior("den", [bridge, passage], [under, spot(5, 0.4, 0)], await folder()); // prettier-ignore
    expect(map.sure!.floors).toEqual([0]);
    expect(map.sure!.spots).toEqual({ "20,0.4,0": [1, 1] });
  });

  test("aren't for a ledge without room below it or the end of a stair", async () => {
    const [ledge, stair] = [flat(10, 0, 30, 10, 8.5), flat(0, 0, 3, 3, 0)];
    const map = await writeInterior("den", [hall, ledge, stair], [], await folder());
    expect(map.sure!.floors).toEqual([0]);
  });
});

describe("the maps of the interiors", () => {
  const GRID = { ...WORLD.maps![0]!, cellSize: 600 };
  const members: Partial<Snapshot> = {
    ...WORLD,
    maps: [
      { ...GRID, id: "outside", doorName: "Outside" },
      { ...GRID, id: "inside", doorName: null },
    ],
    portals: [portal("in", at(10), "out"), portal("out", at(15, 15, "hut"), "in")],
    // Two rooms with a wide gap between them, and a third one in which nothing stands.
    grounds: [
      ...WORLD.grounds!.slice(0, 1),
      floors("inside", [10, 10, 30, 30], [50, 10, 70, 30], [90, 10, 110, 30]),
    ],
    containers: [
      container("near", { position: at(20, 20, "hut") }),
      container("far", { position: at(60, 20, "hut") }),
    ],
  };
  async function mapsFor(more: Partial<Snapshot> = {}, rules: Partial<GameRules> = {}) {
    const { places, items } = publishedSite({ ...members, ...more }, rules);
    const { loaded } = items.context;
    const output = join(await folder(), "interiors");
    const documents = { places: places.documents, items: items.documents };
    const maps = await publishInteriors(loaded, items.evidence, documents, output);
    return { output, maps };
  }

  test("show ground without a known way only where something stands on it", async () => {
    const { maps } = await mapsFor();
    const hut = maps.find(({ address }) => address === "old-hut")!;
    expect(hut).toMatchObject({ sure: { west: 9, east: 71 }, all: null });
  });

  test("show ground in stripes behind a door whose key nobody knows a source for", async () => {
    const { output, maps } = await mapsFor({
      items: [item("rusty-key")],
      doors: [
        ...WORLD.doors!,
        door("vault", {
          position: at(40, 20, "hut"),
          portal: { kind: "portal", id: "vault-in" },
          lock: lock({ canBePicked: false, keys: [{ kind: "item", id: "rusty-key" }] }),
        }),
      ],
      portals: [
        ...members.portals!,
        portal("vault-in", at(25, 25, "hut"), "vault-out"),
        portal("vault-out", at(55, 20, "hut"), null),
      ],
    });
    const hut = maps.find(({ address }) => address === "old-hut")!;
    const shown = (x: number) => shownAt(join(output, "old-hut"), "all", hut.all!, 0, x, 20);
    expect(await shown(20)).toMatchObject({ isUnsure: false });
    expect(await shown(60)).toMatchObject({ isUnsure: true });
  });

  test("leave out the plane that a scene stands on", async () => {
    const plane = floors("inside", [10, 10, 30, 30], [50, 10, 90, 50]);
    const { maps } = await mapsFor({
      grounds: [...WORLD.grounds!.slice(0, 1), plane],
    });
    const hut = maps.find(({ address }) => address === "old-hut")!;
    expect(hut).toMatchObject({ sure: { west: 9, east: 31 }, all: null });
  });

  test("leave that ground out of the pages of the Demo", async () => {
    const { maps } = await mapsFor({}, AS_IN_DEMO);
    const hut = maps.find(({ address }) => address === "old-hut")!;
    expect(hut).toMatchObject({ sure: { west: 9, east: 31 }, all: null });
  });
});
