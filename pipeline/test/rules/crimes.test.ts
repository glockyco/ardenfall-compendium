import { expect, test } from "bun:test";
import { killBounty } from "../../src/rules/crimes.ts";
import { balance, facts } from "../snapshot/support.ts";

test("a kill brings a bounty for the victim and the area that the game counts", () => {
  const numbers = balance([{ name: "RPGBalance.seeKillCrimeMod.bounty", values: [700] }]);
  const of = (crimeRole: string | null, hasCrimeRegion: boolean) =>
    killBounty(numbers, { facts: facts({ crimeRole }), hasCrimeRegion });
  expect(of("Lawful", true)).toBe(700);
  expect(of("Lawless", true)).toBeNull();
  expect(of("Lawful", false)).toBeNull();
  expect(() => of(null, true)).toThrow("no crime role");
});
