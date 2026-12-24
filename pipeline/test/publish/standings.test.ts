import { expect, test } from "bun:test";
import { standingOf } from "../../src/publish/stories.ts";

test("a check of a standing says which standings pass", () => {
  const passing = (comparison: string | null, value: string) => standingOf({ comparison, value });
  expect(passing("GreaterOrEqualTo", "Disliked")).toBe("Disliked or better");
  expect(passing("GreaterThan", "Disliked")).toBe("Neutral or better");
  expect(passing("LessOrEqualTo", "Hated")).toBe("Hated or worse");
  expect(passing("LessThan", "Neutral")).toBe("Disliked or worse");
  expect(passing("GreaterThan", "Loved")).toBe("Honored");
  expect(passing("EqualTo", "Accepted")).toBe("Accepted");
  // Every standing passes.
  expect(passing("GreaterOrEqualTo", "Despised")).toBeNull();
});
