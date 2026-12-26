import { expect, test } from "bun:test";
import { firstScene, floorAt, liftedFor, nextFloor } from "../src/lib/full/scenes.ts";

const at = (inside?: string) => ({ x: 0, y: 0, z: 0, ...(inside ? { inside } : {}) });

test("a page starts with the world unless everything lies in one cave", () => {
  expect(firstScene([at("cave"), at("cave")])).toBe("cave");
  expect(firstScene([at("cave"), at()])).toBeUndefined();
  expect(firstScene([at("cave"), at("mine")])).toBeUndefined();
  expect(firstScene([])).toBeUndefined();
});

test("a mark opens the level that shows it and leaves the one that already does", () => {
  const floors = [0, 3];
  expect(liftedFor([3, 4], 0, floors)).toBe(3);
  expect(liftedFor([0, 3], 3, floors)).toBe(3);
  expect(liftedFor(undefined, 3, floors)).toBe(3);
  // Something under a bridge has no level of its own, so only what covers it goes.
  expect(liftedFor([1, 1], 0, [0])).toBe(1);
  expect(floorAt(4, floors)).toBe(1);
});

test("a press on the ground goes down, and from the lowest level back up", () => {
  expect(nextFloor(0, [0, 2, 5])).toBe(2);
  expect(nextFloor(2, [0, 2, 5])).toBe(5);
  expect(nextFloor(5, [0, 2, 5])).toBe(0);
});
