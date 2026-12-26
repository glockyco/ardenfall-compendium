import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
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
    const [red, green] = [100 + x, 100 + y];
    const picture = sharp({ create: { width: 6, height: 6, channels: 3, background: { r: red, g: green, b: 0 } } }); // prettier-ignore
    const bytes = await picture.png().toBuffer();
    await writeFile(join(folder, file), bytes);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const own = { file, sha256, dryFile: file, drySha256: sha256, landmarks: null, trees: null };
    cells.push({ x, y, ground: "authored" as const, ...own });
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
async function place() {
  const folder = await mkdtemp(join(tmpdir(), "even-"));
  roots.push(folder);
  return folder;
}
const ALL = ["-1.-1", "0.-1", "-1.0", "0.0"];

describe("the pictures of a captured map", () => {
  test("lie where the grid puts them", async () => {
    const { pictures, maxZoom } = await capturedPictures(
      await captureOf(ALL),
      BUILD,
      SHAPE,
      await place(),
    );
    expect(pictures[1]).toMatchObject({ minX: 0, maxX: 150, minZ: -150, maxZ: 0 });
    expect(maxZoom).toBe(3);
    const { data } = await sharp(pictures[1]!.file).raw().toBuffer({ resolveWithObject: true });
    expect([...data.subarray(0, 3)]).toEqual([100, 99, 0]);
  });

  test("must cover the shape, apart from cells in which nothing is", async () => {
    const folder = await captureOf(ALL.slice(1));
    await expect(capturedPictures(folder, BUILD, SHAPE, await place())).rejects.toThrow(
      "lacks -1.-1",
    );
    const known = await captureOf(ALL.slice(1), ["-1.-1"]);
    expect((await capturedPictures(known, BUILD, SHAPE, await place())).pictures).toHaveLength(3);
  });

  test("must show the build of the export", async () => {
    const other = { ...BUILD, gameVersion: "other" };
    await expect(
      capturedPictures(await captureOf(ALL), other, SHAPE, await place()),
    ).rejects.toThrow("another");
  });

  test("must be the files that were drawn", async () => {
    const folder = await captureOf(ALL);
    await writeFile(join(folder, "0.0.png"), "changed");
    await expect(capturedPictures(folder, BUILD, SHAPE, await place())).rejects.toThrow("differs");
  });
});
