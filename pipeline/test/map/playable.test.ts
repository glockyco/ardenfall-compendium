import { describe, expect, test } from "bun:test";
import { shapeOf } from "../../src/map/playable.ts";
import { boxBlock } from "../../src/reach/shapes.ts";

const MAP = { west: -200, south: -200, width: 400, height: 400 };
const floor = (west: number, south: number, east: number, north: number) => [
  { x: west, y: 0, z: south },
  { x: east, y: 0, z: south },
  { x: east, y: 0, z: north },
  { x: west, y: 0, z: north },
];
const box = (x: number, z: number, width: number, depth: number) =>
  boxBlock(
    { x, y: 0, z },
    {
      width: { x: width, y: 0, z: 0 },
      height: { x: 0, y: 10, z: 0 },
      depth: { x: 0, y: 0, z: depth },
    },
  );

function visible(
  ground: ReturnType<typeof floor>[],
  walls: ReturnType<typeof box>[] = [],
  ends: ReturnType<typeof box>[] = [],
) {
  const { alpha } = shapeOf(MAP, ground, walls, ends);
  return (x: number, z: number) => alpha[(z + 200) * 400 + x + 200];
}

const field = floor(-50, -50, 50, 50);

describe("the playable area on the map", () => {
  test("goes on for a margin and fades out in it", () => {
    const at = visible([field]);
    // From a spot well inside to one far outside.
    const seen = Array.from({ length: 80 }, (_, step) => at(40 + step, 0)!);
    expect(seen.slice(0, 10)).toEqual(Array(10).fill(255));
    expect(seen).toEqual(seen.toSorted((a, b) => b - a));
    expect(seen.some((alpha) => alpha > 0 && alpha < 255)).toBe(true);
    expect(seen.at(-1)).toBe(0);
  });

  test("a wall holds the margin back, and the ground beside it shows up to the wall", () => {
    const at = visible([field], [box(52, 0, 2, 300)]);
    expect(at(35, 0)).toBe(255);
    expect(at(62, 0)).toBe(0);
    expect(at(-62, 0)).toBeGreaterThan(0);
  });

  test("a slanted wall has no gap", () => {
    const wall = boxBlock(
      { x: 60, y: 0, z: 0 },
      {
        width: { x: 1, y: 0, z: 1 },
        height: { x: 0, y: 10, z: 0 },
        depth: { x: -200, y: 0, z: 200 },
      },
    );
    expect(visible([field], [wall])(72, 0)).toBe(0);
  });

  test("a hole in the ground is part of the area", () => {
    const ring = [floor(-90, -90, 90, -70), floor(-90, 70, 90, 90)];
    const sides = [floor(-90, -70, -70, 70), floor(70, -70, 90, 70)];
    expect(visible([...ring, ...sides])(0, 0)).toBe(255);
  });

  test("an area that ends the game stays out, in the margin and in a hole", () => {
    const end = box(62, 0, 10, 40);
    expect(visible([field])(60, 0)).toBeGreaterThan(0);
    expect(visible([field], [], [end])(60, 0)).toBe(0);
    const ring = [floor(-90, -90, 90, -40), floor(-90, 40, 90, 90)];
    const sides = [floor(-90, -40, -40, 40), floor(40, -40, 90, 40)];
    expect(visible([...ring, ...sides], [], [box(0, 0, 40, 40)])(0, 0)).toBe(0);
  });
});
