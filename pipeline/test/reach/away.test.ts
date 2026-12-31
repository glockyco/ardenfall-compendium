import { expect, test } from "bun:test";
import { hintFrom } from "../../src/reach/away.ts";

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
