import { expect, test } from "bun:test";
import { edgesOf, levelsOf } from "../../src/map/light.ts";

const SIDE = 40;
const ground = (light: number) =>
  Buffer.from(
    Array.from({ length: SIDE * SIDE }, () => [100, 80, 60].map((own) => own * light)).flat(),
  );
const edges = (light: number, water = 0) =>
  edgesOf(ground(light), new Uint8Array(SIDE * SIDE).fill(water), SIDE, SIDE);

test("a cell that came out darker than all around it gets their light", () => {
  const cells = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => ({ x, y })));
  const isDark = ({ x, y }: { x: number; y: number }) => x === 1 && y === 1;
  const levels = levelsOf(new Map(cells.map((cell) => [cell, edges(isDark(cell) ? 0.8 : 1)])));
  const lit = cells.map((cell) => levels.get(cell)![0] * (isDark(cell) ? 0.8 : 1));
  expect(Math.max(...lit) - Math.min(...lit)).toBeLessThan(0.02);
  // The others keep the light that the game gave them.
  for (const cell of cells) if (!isDark(cell)) expect(levels.get(cell)![0]).toBeCloseTo(1, 1);
});

test("the sea floor says nothing about the light", () => {
  const cells = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ];
  const levels = levelsOf(new Map(cells.map((cell) => [cell, edges(cell.x === 0 ? 1 : 0.5, 255)])));
  for (const cell of cells) expect(levels.get(cell)).toEqual([1, 1, 1]);
});

test("another ground beyond the edge keeps its colour", () => {
  const cells = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ];
  const levels = levelsOf(new Map(cells.map((cell) => [cell, edges(cell.x === 0 ? 1 : 0.4)])));
  for (const cell of cells) expect(levels.get(cell)).toEqual([1, 1, 1]);
});
