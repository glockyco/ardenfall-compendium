import { expect, test } from "bun:test";
import { hint } from "../../src/map/landmarks.ts";

const SIDE = 60;
const SAND = [200, 170, 110];
const ROOT = [70, 80, 40];

const draw = (isRoot: (x: number) => boolean) => ({
  side: SIDE,
  data: Buffer.from(
    Array.from({ length: SIDE * SIDE }, (_, at) => (isRoot(at % SIDE) ? ROOT : SAND)).flat(),
  ),
});
const plain = draw(() => false);
const marked = draw((x) => x >= 20 && x < 40);

test("a hidden root keeps a line around the ground below it, and the rest stays as it is", () => {
  const data = Buffer.from(plain.data);
  hint(data, plain, marked);
  const darkness = (x: number) => SAND[0]! - data[(30 * SIDE + x) * 3]!;
  expect(darkness(10)).toBe(0);
  // The ground still shows below the root, and the line stands out from both.
  expect(darkness(30)).toBeGreaterThan(0);
  for (const edge of [21, 38]) expect(darkness(edge)).toBeGreaterThan(2 * darkness(30));
});
