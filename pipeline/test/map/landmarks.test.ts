import { afterEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { hint } from "../../src/map/landmarks.ts";
import { pixelsOf } from "../../src/map/mask.ts";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

const SIDE = 60;
const SAND = [200, 170, 110];
const ROOT = [70, 80, 40];

test("a hidden root keeps a line around the ground below it, and the rest stays as it is", async () => {
  const folder = await mkdtemp(join(tmpdir(), "landmarks-"));
  roots.push(folder);
  const draw = async (name: string, isRoot: (x: number) => boolean) => {
    const pixels = Array.from({ length: SIDE * SIDE }, (_, at) => (isRoot(at % SIDE) ? ROOT : SAND)); // prettier-ignore
    const raw = { width: SIDE, height: SIDE, channels: 3 } as const;
    await sharp(Buffer.from(pixels.flat()), { raw }).png().toFile(join(folder, name));
    return join(folder, name);
  };
  const plain = await draw("plain.png", () => false);
  const marked = await draw("marked.png", (x) => x >= 20 && x < 40);
  const { data } = await pixelsOf(plain);
  await hint(data, plain, marked);
  const darkness = (x: number) => SAND[0]! - data[(30 * SIDE + x) * 3]!;
  expect(darkness(10)).toBe(0);
  // The ground still shows below the root.
  expect(darkness(30)).toBeWithin(5, 40);
  for (const edge of [21, 38]) expect(darkness(edge)).toBeGreaterThan(70);
});
