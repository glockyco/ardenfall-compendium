import { describe, expect, test } from "bun:test";
import { stepsOf } from "../src/lib/full/character/steps.ts";

describe("the skills in a table of growth", () => {
  test("a short game shows what its characters reach", () => {
    expect(stepsOf([], [3, 8], 38)).toEqual([3, 5, 8, 10, 15, 20, 30, 40]);
  });
  test("a long one goes to the last point", () => {
    expect(stepsOf([], [3], 100)).toEqual([3, 25, 50, 75, 100]);
  });
  test("what an item asks for has a row, also when it is out of reach", () => {
    expect(stepsOf([{ minimum: 12 }, { minimum: 75 }], [3], 38)).toEqual([3, 5, 10, 12, 15, 20, 30, 40, 75]); // prettier-ignore
  });
  test("the reader's own skill has a row, however high it is", () => {
    expect(stepsOf([], [3, 64], 38)).toContain(64);
  });
});
