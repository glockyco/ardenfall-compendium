import { expect, test } from "bun:test";
import { standingOf } from "../../src/publish/stories.ts";
import { standingsOf } from "../../src/rules/standings.ts";
import { DEMO_PRODUCT_NAME, PRODUCT_NAME } from "../../src/snapshot/identity.ts";

const passingIn = (productName: string) => (comparison: string | null, value: string) =>
  standingOf(standingsOf({ productName }), { comparison, value });

test("a check of a standing says which standings pass", () => {
  const passing = passingIn(PRODUCT_NAME);
  expect(passing("GreaterOrEqualTo", "Disliked")).toBe("Disliked or better");
  expect(passing("GreaterThan", "Disliked")).toBe("Neutral or better");
  expect(passing("LessOrEqualTo", "Hated")).toBe("Hated or worse");
  expect(passing("LessThan", "Neutral")).toBe("Disliked or worse");
  expect(passing("GreaterThan", "Loved")).toBe("Honored");
  expect(passing("EqualTo", "Accepted")).toBe("Accepted");
  // Every standing passes.
  expect(passing("GreaterOrEqualTo", "Despised")).toBeNull();
});

test("a check in the Demo names only the steps that it has", () => {
  const passing = passingIn(DEMO_PRODUCT_NAME);
  expect(passing("LessThan", "Disliked")).toBe("Despised");
  expect(passing("GreaterThan", "Accepted")).toBe("Honored");
  expect(passing("EqualTo", "Loved")).toBeNull();
});
