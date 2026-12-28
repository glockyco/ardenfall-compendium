import { expect, test } from "bun:test";
import { linesOf } from "../src/lib/lines.ts";

/** How many stand in each line. */
function sizes(count: number, most: number): number[] {
  const { across, shorter } = linesOf(count, most);
  const all: number[] = [];
  for (let at = 0; at < count;) {
    const size = shorter.has(at) ? across - 1 : across;
    all.push(size);
    at += size;
  }
  return all;
}

test("things stand in as few lines as fit, and no line is more than one shorter than another", () => {
  expect(sizes(13, 12)).toEqual([7, 6]);
  expect(sizes(13, 4)).toEqual([4, 3, 3, 3]);
  expect(sizes(12, 12)).toEqual([12]);
  expect(sizes(5, 4)).toEqual([3, 2]);
  for (let count = 1; count < 40; count++)
    for (let most = 1; most < 14; most++) {
      const all = sizes(count, most);
      expect(all.reduce((sum, size) => sum + size, 0)).toBe(count);
      expect(all.length).toBe(Math.ceil(count / most));
      expect(Math.max(...all)).toBeLessThanOrEqual(most);
      expect(Math.max(...all) - Math.min(...all)).toBeLessThan(2);
    }
});
