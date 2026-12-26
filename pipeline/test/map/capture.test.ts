import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { capturedPictures, MAP_RECORD, type MapCapture } from "../../src/map/capture.ts";
import { PUBLIC_BUILDS } from "../../src/snapshot/identity.ts";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const BUILD = { ...PUBLIC_BUILDS[0]!, compiledAgainstSha256: "same" };
/** Shows the metres from -10 to 10 on both axes. */
const SHAPE = {
  west: -10,
  south: -10,
  width: 20,
  height: 20,
  alpha: new Uint8Array(400).fill(255),
};

async function captureOf(names: readonly string[], empty: readonly string[] = []) {
  const folder = await mkdtemp(join(tmpdir(), "capture-"));
  roots.push(folder);
  const cells = [];
  for (const name of names) {
    const [x = 0, y = 0] = name.split(".").map(Number);
    const file = `${name}.png`;
    await writeFile(join(folder, file), name);
    const sha256 = createHash("sha256").update(name).digest("hex");
    cells.push({ x, y, ground: "authored" as const, file, sha256, dryFile: "", drySha256: "" });
  }
  const capture: MapCapture = {
    build: BUILD,
    map: "overworld",
    cellSize: 150,
    pixelsPerMetre: 12,
    look: {},
    cells,
    empty,
  };
  await writeFile(join(folder, MAP_RECORD), JSON.stringify(capture));
  return folder;
}
const ALL = ["-1.-1", "0.-1", "-1.0", "0.0"];

describe("the pictures of a captured map", () => {
  test("lie where the grid puts them", async () => {
    const { pictures, maxZoom } = await capturedPictures(await captureOf(ALL), BUILD, SHAPE);
    expect(pictures[1]).toMatchObject({ minX: 0, maxX: 150, minZ: -150, maxZ: 0 });
    expect(maxZoom).toBe(3);
  });

  test("must cover the shape, apart from cells in which nothing is", async () => {
    const folder = await captureOf(ALL.slice(1));
    await expect(capturedPictures(folder, BUILD, SHAPE)).rejects.toThrow("lacks -1.-1");
    const known = await captureOf(ALL.slice(1), ["-1.-1"]);
    expect((await capturedPictures(known, BUILD, SHAPE)).pictures).toHaveLength(3);
  });

  test("must show the build of the export", async () => {
    const other = { ...BUILD, gameVersion: "other" };
    await expect(capturedPictures(await captureOf(ALL), other, SHAPE)).rejects.toThrow("another");
  });

  test("must be the files that were drawn", async () => {
    const folder = await captureOf(ALL);
    await writeFile(join(folder, "0.0.png"), "changed");
    await expect(capturedPictures(folder, BUILD, SHAPE)).rejects.toThrow("differs");
  });
});
