import { expect, test } from "bun:test";
import { awayGap, awayInShort } from "../../src/reach/away.ts";

test.each([
  [{ aside: 9, up: 23.4 }, "About 25 m above the ground."],
  [{ aside: 0, up: 6.8 }, "About 7 m above the ground."],
  [{ aside: 0, up: -14.2 }, "About 14 m below."],
  [{ aside: 17.6, up: 0.4 }, "About 18 m from the nearest path."],
  [{ aside: 1, up: 2.4 }, "The last few steps to it are unconfirmed."],
  [null, "The way to this part is unconfirmed."],
])("%p reads %p", (away, text) => {
  expect(awayGap(away)).toBe(text);
});

test("only a height or a distance has a short form of its own", () => {
  expect(awayInShort(awayGap({ aside: 0, up: 28 }))).toBe("30 m up");
  expect(awayInShort(awayGap({ aside: 0, up: -9 }))).toBe("9 m down");
  expect(awayInShort(awayGap({ aside: 12, up: 0 }))).toBe("12 m off the path");
  expect(awayInShort(awayGap(null))).toBeNull();
});
