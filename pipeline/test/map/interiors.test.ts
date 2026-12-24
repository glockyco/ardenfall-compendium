import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import type { Snapshot } from "../../../contract/generated/snapshot.ts";
import { type Drawing, publishInteriors, writeInterior } from "../../src/map/interiors.ts";
import type { Spot } from "../../src/publish/document.ts";
import type { Audience } from "../../src/reach/reach.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { at, container, portal, publishedSite, WORLD } from "../publish/support.ts";
import { floors, snapshotOf } from "../snapshot/support.ts";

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

/** The brightness of a floor at a spot, or null where nothing is drawn. */
async function shadeAt(folder: string, name: string, map: Drawing, x: number, z: number) {
  const file = join(folder, `${name}.webp`);
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const scale = info.width / (map.east - map.west);
  const at = Math.floor((map.north - z) * scale) * info.width + Math.floor((x - map.west) * scale);
  return data[at * 4 + 3]! > 128 ? data[at * 4]! : null;
}

describe("the floors of an interior", () => {
  const hall = flat(0, 0, 40, 20, 10);
  const vault = flat(10, 0, 30, 10, 0);

  test("show what lies below other ground on a floor of its own", async () => {
    const output = await folder();
    const [onHall, inVault, beside] = [spot(20, 10.4, 5), spot(20, 0.4, 5), spot(5, 10.4, 15)];
    const { sure, all } = await writeInterior("den", [vault, hall], [onHall, inVault, beside], output); // prettier-ignore
    const map = sure!;
    const shade = (floor: number, x: number, z: number) =>
      shadeAt(join(output, "den"), `sure-${floor}`, map, x, z);
    expect(all).toBeNull();
    expect(map.floors).toBe(2);
    // What lies beside the vault is on both pictures.
    expect(map.spots).toEqual({ "20,10.4,5": [0, 0], "20,0.4,5": [1, 1] });
    const [above, below] = [await shade(0, 20, 5), await shade(1, 20, 5)];
    expect(above!).toBeGreaterThan(below! + 40);
    expect(await shade(1, 35, 15)).toBe(await shade(0, 35, 15));
    expect(await shade(0, -0.8, 5)).toBeNull();
  });

  test("don't split for a ledge or the end of a stair", async () => {
    const [ledge, stair] = [flat(10, 0, 30, 10, 8.5), flat(0, 0, 3, 3, 0)];
    const map = await writeInterior("den", [hall, ledge, stair], [], await folder());
    expect(map.sure!.floors).toBe(1);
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
  async function mapsFor(audience: Audience, more: Partial<Snapshot> = {}) {
    const loaded = indexSnapshot(snapshotOf({ ...members, ...more }));
    const { places, items } = publishedSite({ ...members, ...more }, audience);
    const output = join(await folder(), "interiors");
    const documents = { places: places.documents, items: items.documents };
    const maps = await publishInteriors(loaded, items.evidence, documents, audience === "public", output); // prettier-ignore
    return { output, maps };
  }

  test("show ground without a known way only where something stands on it", async () => {
    const { output, maps } = await mapsFor("protected");
    const hut = maps.find(({ address }) => address === "old-hut")!;
    expect(hut).toMatchObject({ sure: { west: 9, east: 31 }, all: { west: 9, east: 71 } });
    const shade = (x: number) => shadeAt(join(output, "old-hut"), "all-0", hut.all!, x, 20);
    const shades = await Promise.all(Array.from({ length: 16 }, (_, step) => shade(56 + step / 2)));
    const sure = await shade(20);
    // The stripes are darker than the ground that a player can walk on for certain.
    expect(new Set(shades).size).toBeGreaterThan(1);
    for (const shade of shades) expect(shade!).toBeLessThan(sure!);
  });

  test("leave out the plane that a scene stands on", async () => {
    const plane = floors("inside", [10, 10, 30, 30], [50, 10, 90, 50]);
    const { maps } = await mapsFor("protected", {
      grounds: [...WORLD.grounds!.slice(0, 1), plane],
    });
    const hut = maps.find(({ address }) => address === "old-hut")!;
    expect(hut).toMatchObject({ sure: { west: 9, east: 31 }, all: null });
  });

  test("leave that ground out of the public site", async () => {
    const { maps } = await mapsFor("public");
    const hut = maps.find(({ address }) => address === "old-hut")!;
    expect(hut).toMatchObject({ sure: { west: 9, east: 31 }, all: null });
  });
});
