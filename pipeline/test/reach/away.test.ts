import { expect, test } from "bun:test";
import { doubtFrom, hintFrom } from "../../src/reach/away.ts";

test.each([
  [
    { aside: 9, up: 23.4 },
    { is: "above", metres: 25 },
  ],
  [
    { aside: 0, up: 6.8 },
    { is: "above", metres: 7 },
  ],
  [
    { aside: 0, up: -14.2 },
    { is: "below", metres: 14 },
  ],
  [
    { aside: 17.6, up: 0.4 },
    { is: "beside", metres: 18 },
  ],
  [{ aside: 1, up: 2.4 }, null],
  [{ aside: 31, up: 9 }, null],
  [null, null],
] as const)("%p gives the hint %p", (away, hint) => {
  expect(hintFrom(away)).toEqual(hint);
});

test("the Demo names a height, a step that is too far and a spot that is far from every path", () => {
  expect(doubtFrom({ aside: 0, up: 28 })).toBe("About 30 m above the ground.");
  expect(doubtFrom({ aside: 1, up: 2.4 })).toBe("It may be just out of reach.");
  expect(doubtFrom(null)).toBe("You may not be able to get here.");
});
