import type { Balance, CharacterFacts } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";

/** Who is killed, and where. */
export interface Victim {
  readonly facts: Pick<CharacterFacts, "crimeRole">;
  /** Whether the area counts crimes, by `Cell.crimeRegion`. */
  readonly hasCrimeRegion: boolean;
}

/**
 * The bounty for killing someone in front of a witness, as in `CrimeWitnessController.OnSeeKill` and
 * `CharacterRelationshipController.TryGetCrimeRegion`. Null when there is none.
 */
export function killBounty(balance: Balance, { facts, hasCrimeRegion }: Victim): number | null {
  if (facts.crimeRole === null) throw new Error("The export has no crime role for a character.");
  return hasCrimeRegion && facts.crimeRole !== "Lawless"
    ? balanceNumber(balance, "RPGBalance.seeKillCrimeMod.bounty")
    : null;
}
