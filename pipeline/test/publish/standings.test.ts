import { expect, test } from "bun:test";
import { standingOf } from "../../src/publish/stories.ts";
import { passesAt } from "../../src/rules/standings.ts";

const passing = (comparison: string, value: string) =>
  standingOf((step) => passesAt({ comparison, value }, step) === true);

test("a check of a standing says which standings pass", () => {
  expect(passing("GreaterOrEqualTo", "Disliked")).toBe("Disliked or better");
  expect(passing("GreaterThan", "Disliked")).toBe("Neutral or better");
  expect(passing("LessOrEqualTo", "Hated")).toBe("Hated or worse");
  expect(passing("LessThan", "Neutral")).toBe("Disliked or worse");
  expect(passing("GreaterThan", "Loved")).toBe("Honored");
  expect(passing("EqualTo", "Accepted")).toBe("Accepted");
  // Every standing passes.
  expect(passing("GreaterOrEqualTo", "Despised")).toBeNull();
});
