import { expect, test } from "bun:test";
import { inInventory } from "../src/lib/full/shots.ts";

const axe = {
  addsToBow: false,
  damage: 20,
  heavyAttackDamage: 30,
  magicArmor: null,
  physicalArmor: null,
  scale: { curve: "melee", attribute: "strength", skill: "axes", minimum: 1 },
  shot: null,
} as const;
const nameOf = (stat: string) => `${stat[0]!.toUpperCase()}${stat.slice(1)}`;

test("a weapon says what the game's inventory shows, and a thing that is the same for everyone says nothing", () => {
  expect(inInventory([axe], nameOf)).toMatch(/20 damage and 30 for a heavy attack.* your Strength and your Axes skill/); // prettier-ignore
  expect(inInventory([axe, { ...axe, damage: 25, heavyAttackDamage: null }], nameOf)).toMatch(/20 to 25 damage/); // prettier-ignore
  expect(inInventory([{ ...axe, addsToBow: true, heavyAttackDamage: null }], nameOf)).toMatch(/20 damage\..* adds to your bow/); // prettier-ignore
  expect(inInventory([{ ...axe, damage: null, scale: null, physicalArmor: 5 }], nameOf)).toBeNull();
});
