import { expect, test } from "bun:test";
import { inInventory } from "../src/lib/full/shots.ts";

const axe = {
  attribute: "Strength",
  damage: 20,
  heavyAttackDamage: 30,
  magicArmor: null,
  physicalArmor: null,
  scale: { curve: "melee", attribute: "strength", skill: "axes", minimum: 1 },
  shot: null,
  skill: { name: "Axes", minimum: 1, isRequired: false },
} as const;

test("a weapon says what the game's inventory shows, and a thing that is the same for everyone says nothing", () => {
  expect(inInventory([axe])).toMatch(/shows 20 damage and 30 for a heavy attack .* your Strength and your Axes skill/); // prettier-ignore
  expect(inInventory([axe, { ...axe, damage: 25, heavyAttackDamage: null }])).toMatch(/20 to 25 damage/); // prettier-ignore
  expect(inInventory([{ ...axe, damage: null, scale: null, physicalArmor: 5 }])).toBeNull();
});
