import { expect, test } from "bun:test";
import { gathered, isHeap } from "../src/lib/map/heap.ts";

const at = (kind: string, x: number, y = 0) => ({ kind, x, y });
const gather = (marks: ReturnType<typeof at>[], pixels = 1) =>
  gathered(marks, pixels, {
    reach: 30,
    groupOf: ({ kind }) => (kind === "places" ? undefined : kind),
  });

test("three things at one spot stand side by side", () => {
  const three = [at("finds", 0), at("finds", 4), at("finds", 8)];
  expect(gather(three)).toEqual(three);
});

test("more of a kind become one mark at the spot of one of them, and come apart up close", () => {
  const many = [0, 5, 10, 15, 20].map((x) => at("finds", x));
  const [heap, ...others] = gather(many);
  expect(others).toEqual([]);
  expect(heap && isHeap(heap) && heap.all).toEqual(many);
  expect(heap && isHeap(heap) && many.includes(heap.at)).toBe(true);
  expect(gather(many, 8)).toEqual(many);
});

test("where several kinds crowd, already two of one become a heap", () => {
  const crowd = [at("finds", 0), at("people", 2), at("finds", 4), at("people", 6), at("shops", 8)];
  const found = gather(crowd);
  expect(found.filter(isHeap).map(({ all }) => all.length)).toEqual([2, 2]);
  expect(found).toHaveLength(3);
});

test("a place always stands for itself", () => {
  const marks = [0, 1, 2, 3, 4].map((x) => at("places", x));
  expect(gather(marks)).toEqual(marks);
});

test("a chain along a road does not become one heap", () => {
  const road = Array.from({ length: 40 }, (_, index) => at("finds", index * 12));
  expect(gather(road).length).toBeGreaterThan(5);
});
