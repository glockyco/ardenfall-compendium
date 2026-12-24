import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import type { MapPicture } from "../../../contract/generated/snapshot.ts";
import type { Shape } from "../../src/map/playable.ts";
import { type WorldMap, writeWorldMap } from "../../src/map/world.ts";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const RED = [200, 20, 20] as const;
const BLUE = [20, 20, 200] as const;

/** A map of 512 by 256 metres around the origin: a red part in the west and a blue one in the east. */
async function worldOf(isPlayable: (x: number, z: number) => boolean) {
  const root = await mkdtemp(join(tmpdir(), "world-"));
  roots.push(root);
  const images = join(root, "images");
  await mkdir(images);
  const pictures: MapPicture[] = [];
  for (const [name, [r, g, b], minX, maxX, width] of [
    ["red", RED, -256, 100, 356],
    // The game stores its last column squeezed.
    ["blue", BLUE, 100, 256, 64],
  ] as const) {
    const png = sharp({ create: { width, height: 128, channels: 3, background: { r, g, b } } });
    await writeFile(join(images, `${name}.png`), await png.png().toBuffer());
    pictures.push({ imageSha256: name, minX, maxX, minZ: -128, maxZ: 128 });
  }
  const shape = { west: -256, south: -128, width: 512, height: 256 };
  const alpha = Uint8Array.from({ length: 512 * 256 }, (_, at) =>
    isPlayable((at % 512) - 255.5, Math.floor(at / 512) - 127.5) ? 255 : 0,
  );
  return {
    pictures,
    images,
    shape: { ...shape, alpha } satisfies Shape,
    output: join(root, "map"),
  };
}

/** The colour and the visibility that the tiles show at a spot. */
async function pixelAt({ tileSize }: WorldMap, output: string, zoom: number, x: number, z: number) {
  const metres = tileSize / 2 ** zoom;
  const [column, row] = [Math.floor(x / metres), Math.floor(z / metres)];
  const file = join(output, `${zoom}/${column}/${row}.webp`);
  if (!existsSync(file)) return null;
  const { data, info } = await sharp(await readFile(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); // prettier-ignore
  const left = Math.floor((x - column * metres) * 2 ** zoom);
  const top = Math.floor(((row + 1) * metres - z) * 2 ** zoom);
  return [...data.subarray((top * info.width + left) * 4).subarray(0, 4)];
}
const close = (pixel: number[] | null, colour: readonly number[]) =>
  pixel !== null &&
  pixel[3] === 255 &&
  colour.every((value, at) => Math.abs(value - pixel[at]!) < 40);

describe("the tiles of the world map", () => {
  test("show each part where it belongs, at every zoom", async () => {
    const { pictures, images, shape, output } = await worldOf(() => true);
    const map = await writeWorldMap(pictures, images, shape, output);
    for (const zoom of [2, 1, 0]) {
      for (const [x, z] of [
        [-200, 100],
        [90, -100],
      ] as const)
        // prettier-ignore
        expect(close(await pixelAt(map, output, zoom, x, z), RED), `${zoom} ${x} ${z}`).toBe(true);
      expect(close(await pixelAt(map, output, zoom, 112, -9), BLUE), `${zoom}`).toBe(true);
    }
  });

  test("keep nothing of the picture beyond the edge", async () => {
    const isPlayable = (x: number, z: number) => Math.hypot(x + 60, z) < 50;
    const { pictures, images, shape, output } = await worldOf(isPlayable);
    const map = await writeWorldMap(pictures, images, shape, output);
    expect(map).toMatchObject({ west: -110, east: -10, south: -50, north: 50 });
    let checked = 0;
    for (const tile of map.tiles) {
      const [zoom = 0, column = 0, row = 0] = tile.split("/").map(Number);
      const metres = map.tileSize / 2 ** zoom;
      const { data } = await sharp(join(output, `${tile}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); // prettier-ignore
      for (let at = 0; at < data.length / 4; at++) {
        const x = column * metres + ((at % map.tileSize) + 0.5) / 2 ** zoom;
        const z = (row + 1) * metres - (Math.floor(at / map.tileSize) + 0.5) / 2 ** zoom;
        const beyond = (Math.hypot(x + 60, z) - 51) * 2 ** zoom;
        // Making a tile half as large blurs its edge by up to three pixels.
        if (beyond < 4) continue;
        checked++;
        // The compression mixes the colours within blocks of 16 pixels, where nothing of them is visible.
        const isLeft = data[at * 4 + 3] !== 0 || (beyond > 24 && data[at * 4]! > 8);
        if (isLeft) throw new Error(`${tile} shows ${x}, ${z}`);
      }
    }
    expect(checked).toBeGreaterThan(100_000);
  });

  test("leave no tile behind when the area shrinks", async () => {
    const { pictures, images, shape, output } = await worldOf(() => true);
    await writeWorldMap(pictures, images, shape, output);
    const small = await worldOf((x) => x < -200);
    const map = await writeWorldMap(pictures, images, small.shape, output);
    expect(existsSync(join(output, "2/1/0.webp"))).toBe(false);
    expect(map.tiles).not.toContain("2/1/0");
    expect(JSON.parse(await readFile(`${output}.json`, "utf8"))).toEqual(map);
  });

  test("a map without a picture stops the build", async () => {
    const { images, shape, output } = await worldOf(() => true);
    await expect(writeWorldMap([], images, shape, output)).rejects.toThrow("no picture");
  });
});
