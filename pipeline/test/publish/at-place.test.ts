import { expect, test } from "bun:test";
import { atPlace, START_SPOT } from "../../src/publish/at-place.ts";

test("the spot where a player starts stands in a sentence without a second preposition", () => {
  expect(atPlace(START_SPOT)).toBe("near the start of the game");
  expect(atPlace("Westford")).toBe("in Westford");
  expect(atPlace("Southwest of Westford")).toBe("southwest of Westford");
});

test("a place whose own name holds an of is no spot beside another one", () => {
  expect(atPlace("Fields of Snorf")).toBe("in Fields of Snorf");
});

test("a place keeps its article when its name says which of several it is", () => {
  expect(atPlace("Old Caravan northeast of Westford")).toBe("at the Old Caravan northeast of Westford"); // prettier-ignore
});
