import { expect, test } from "bun:test";
import { takeCondition } from "../../src/publish/taking.ts";

const worn = { isPeaceful: true, inPockets: "never", isWorn: true } as const;
const bo = { name: "Bo", gender: "Male" };
const hat = { isPlural: false, isWeapon: false };

test("the text speaks of the one who has it, and of several at once", () => {
  type Given = Parameters<typeof takeCondition>;
  const textOf = (taking: Given[0], owner: Given[1], thing = hat) =>
    takeCondition(taking, owner, thing).text;
  expect(textOf(worn, bo)).toBe("Bo wears it, and you can take it from his body if you kill him.");
  expect(textOf(worn, bo, { isPlural: true, isWeapon: false })).toBe(
    "Bo wears them, and you can take them from his body if you kill him.",
  );
  expect(textOf(worn, bo, { isPlural: false, isWeapon: true })).toMatch(/^Bo carries it, /);
  expect(textOf(worn, null)).toBe(
    "They wear it, and you can take it from their bodies if you kill them.",
  );
  expect(textOf({ ...worn, inPockets: "sometimes", isWorn: false }, bo)).toBe(
    "You can take it from his body if you kill him, or pickpocket it while he doesn't wear it.",
  );
  expect(textOf({ ...worn, isPeaceful: false }, { name: "a Guard", gender: null })).toBe(
    "A Guard wears it, and you can take it from their body.",
  );
});

test("only what no thief finds in the pockets of someone peaceful takes a killing", () => {
  const kindOf = (inPockets: "always" | "sometimes" | "never", isPeaceful: boolean) =>
    takeCondition({ isPeaceful, inPockets, isWorn: false }, bo, hat).kind;
  expect(kindOf("always", true)).toBe("take");
  expect(kindOf("sometimes", true)).toBe("kill");
  expect(kindOf("never", true)).toBe("kill");
  expect(kindOf("never", false)).toBe("take");
});
