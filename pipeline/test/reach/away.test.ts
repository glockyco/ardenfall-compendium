import { expect, test } from "bun:test";
import { awayGap } from "../../src/reach/away.ts";

test.each([
  [{ aside: 9, up: 23.4 }, "About 25 m above the ground."],
  [{ aside: 0, up: 6.8 }, "About 7 m above the ground."],
  [{ aside: 0, up: -14.2 }, "About 14 m below the nearest path."],
  [{ aside: 17.6, up: 0.4 }, "About 18 m from the nearest path."],
  [{ aside: 1, up: 2.4 }, "It may be just out of reach."],
  [null, "You may not be able to get here."],
])("%p reads %p", (away, text) => {
  expect(awayGap(away).text).toBe(text);
});

test("only a height or a distance has a short form", () => {
  expect(awayGap({ aside: 0, up: 28 }).distance).toBe("30 m up");
  expect(awayGap({ aside: 0, up: -9 }).distance).toBe("9 m down");
  expect(awayGap({ aside: 12, up: 0 }).distance).toBe("12 m off the path");
  expect(awayGap(null).distance).toBeNull();
});
