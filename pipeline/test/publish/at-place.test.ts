import { expect, test } from "bun:test";
import { atPlace, START_SPOT } from "../../src/publish/at-place.ts";

test("the spots where a player starts stand in a sentence without a second preposition", () => {
  for (const spot of Object.values(START_SPOT))
    expect(atPlace(spot)).toBe(spot.charAt(0).toLowerCase() + spot.slice(1));
  expect(atPlace("Westford")).toBe("in Westford");
  expect(atPlace("Southwest of Westford")).toBe("southwest of Westford");
});

test("a place whose own name holds an of is no spot beside another one", () => {
  expect(atPlace("Fields of Snorf")).toBe("in Fields of Snorf");
});

test("a place keeps its article when its name says which of several it is", () => {
  expect(atPlace("Old Caravan northeast of Westford")).toBe("at the Old Caravan northeast of Westford"); // prettier-ignore
});
