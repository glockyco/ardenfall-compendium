import { expect, test } from "bun:test";
import { takeCondition } from "../../src/publish/taking.ts";

const worn = { isPeaceful: true, inPockets: "never", isWorn: true } as const;
const hat = { isPlural: false, isWeapon: false };
const bo = { name: "Bo", gender: "Male" };

test("the text speaks of the one who has it, of several at once, and of what it is", () => {
  const textOf = (
    taking: Parameters<typeof takeCondition>[0],
    owner: Parameters<typeof takeCondition>[1],
    item = hat,
  ) => takeCondition(taking, owner, null, item).text;
  expect(textOf(worn, bo)).toMatch(/^Bo wears it\. Kill him .* it from his body\.$/);
  expect(textOf(worn, null)).toMatch(/^They wear it\. Kill them .* it from their bodies\.$/);
  expect(textOf({ ...worn, inPockets: "sometimes", isWorn: false }, bo)).toMatch(
    /^Kill him .* pickpocket it while he isn't wearing it\.$/,
  );
  // Whoever attacks a player needs no advice to kill them.
  const guard = textOf({ ...worn, isPeaceful: false }, { name: "a Guard", gender: null });
  expect(guard).toMatch(/^A Guard wears it.* their body\.$/);
  expect(guard).not.toContain("Kill");
  expect(textOf(worn, bo, { isPlural: true, isWeapon: false })).toMatch(
    /wears them\. .* take them /,
  );
  expect(textOf(worn, bo, { isPlural: false, isWeapon: true })).toMatch(/^Bo carries it\./);
});

test("only what no thief finds in the pockets of someone peaceful takes a killing", () => {
  const kindOf = (inPockets: "always" | "sometimes" | "never", isPeaceful: boolean) =>
    takeCondition({ isPeaceful, inPockets, isWorn: false }, bo, "Bo", hat).kind;
  expect(kindOf("always", true)).toBe("take");
  expect(kindOf("sometimes", true)).toBe("kill");
  expect(kindOf("never", true)).toBe("kill");
  expect(kindOf("never", false)).toBe("take");
});
