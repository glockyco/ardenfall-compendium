import { expect, test } from "bun:test";
import { atPlace, isPlaceName, spotName, START_SPOT } from "../../src/publish/at-place.ts";

test("the spots where a player starts stand in a sentence without a second preposition", () => {
  expect(atPlace(START_SPOT.demo)).toBe("on the beach where you start");
  expect(atPlace(START_SPOT.main)).toBe("near the start of the game");
  expect(isPlaceName(START_SPOT.demo)).toBe(false);
  expect(spotName(START_SPOT.demo)).toBe("on the beach where you start");
  expect(atPlace("Westford")).toBe("in Westford");
  expect(atPlace("Southwest of Westford")).toBe("southwest of Westford");
});

test("a place whose own name holds an of is no spot beside another one", () => {
  expect(atPlace("Fields of Snorf")).toBe("in Fields of Snorf");
});
