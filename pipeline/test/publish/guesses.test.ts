import { expect, test } from "bun:test";
import { publishGuesses } from "../../src/publish/guesses.ts";

const mill = {
  address: "mill",
  region: { kind: "place" as const, name: "Fenland", address: "fenland" },
  centre: { map: "world" as const, x: 100, y: 5, z: -40 },
};

test("a picture that no longer fits its place stops the publication instead of leading a player astray", () => {
  const near = { address: "a1", place: "mill", x: 130, y: -80 };
  expect(publishGuesses([near], [mill])).toEqual({
    documents: [{ address: "a1", place: "mill", region: "Fenland", isEasy: false, x: 130, y: -80 }],
    problems: [],
  });
  const gone = { ...near, address: "a2", place: "windmill" };
  const moved = { ...near, address: "a3", x: 900 };
  const { documents, problems } = publishGuesses([gone, moved], [mill]);
  expect(documents).toEqual([]);
  expect(problems.map((problem) => /a\d/.exec(problem)![0])).toEqual(["a2", "a3"]);
});
