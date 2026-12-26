import { expect, test } from "bun:test";
import { killBounty } from "../../src/rules/crimes.ts";
import { DEMO_PRODUCT_NAME, PRODUCT_NAME } from "../../src/snapshot/identity.ts";
import { balance, facts } from "../snapshot/support.ts";

const numbers = balance([{ name: "RPGBalance.seeKillCrimeMod.bounty", values: [700] }]);
const of = (productName: string, members: Parameters<typeof facts>[0], hasCrimeRegion: boolean) =>
  killBounty({ productName }, numbers, { facts: facts(members), hasCrimeRegion });

test("the full game asks for the victim and the area", () => {
  expect(of(PRODUCT_NAME, { crimeRole: "Lawful" }, true)).toBe(700);
  expect(of(PRODUCT_NAME, { crimeRole: "Lawless" }, true)).toBeNull();
  expect(of(PRODUCT_NAME, { crimeRole: "Lawful" }, false)).toBeNull();
  expect(() => of(PRODUCT_NAME, { crimeRole: null }, true)).toThrow("no crime role");
});

test("the Demo asks for the faction of the victim", () => {
  const member = (id: string) => ({
    crimeRole: null,
    factions: [{ kind: "faction" as const, id }],
  });
  const bisawa = "98dd46bd91e920f40882d9d01f3a4e24.11400000";
  expect(of(DEMO_PRODUCT_NAME, member(bisawa), false)).toBe(700);
  expect(of(DEMO_PRODUCT_NAME, member("tea-club"), false)).toBeNull();
});
