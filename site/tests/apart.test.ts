import { describe, expect, test } from "bun:test";
import { parting } from "../src/lib/map/apart.ts";

const room = { size: 30, most: 40, small: 0.7 };
const where = (marks: { x: number; y: number }[], pixels: number) => {
  const { shifts, scale } = parting(room)(marks, pixels);
  const at = marks.map(({ x, y }, index) => ({
    x: x * pixels + shifts[index]![0],
    y: -y * pixels + shifts[index]![1],
  }));
  return { shifts, scale, at };
};

describe("marks that stand close together", () => {
  test("no longer cover each other", () => {
    const camp = [0, 1, 2, 3].map((x) => ({ x, y: x % 2 }));
    const { at, scale } = where(camp, 4);
    for (const [index, a] of at.entries())
      for (const b of at.slice(index + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(30 * scale * 0.9);
  });

  test("never stand far from their spots", () => {
    const heap = Array.from({ length: 60 }, () => ({ x: 5, y: 5 }));
    for (const [right, down] of where(heap, 4).shifts)
      expect(Math.hypot(right, down)).toBeLessThanOrEqual(40.01);
  });

  test("keep their place and size where they have room", () => {
    const apart = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 80 },
    ];
    const { shifts, scale } = where(apart, 1);
    expect(shifts.flat().every((shift) => shift === 0)).toBe(true);
    expect(scale).toBe(1);
  });

  test("come back to their spots when a reader comes closer", () => {
    const pair = [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
    ];
    const far = where(pair, 1);
    const near = where(pair, 20);
    expect(far.shifts[1]![0]).toBeGreaterThan(5);
    expect(near.shifts[1]![0]).toBe(0);
    expect(near.scale).toBeGreaterThan(far.scale);
  });
});

test("parting the marks of a whole world takes a few milliseconds", () => {
  // Fixed places without a pattern.
  const marks = Array.from({ length: 500 }, (_, at) => ({
    x: (at * 7919) % 900,
    y: (at * 104_729) % 1500,
  }));
  const parted = parting(room);
  const start = performance.now();
  for (let zoom = 0; zoom < 20; zoom++) parted(marks, 0.4 + zoom / 50);
  expect((performance.now() - start) / 20).toBeLessThan(60);
});
