import type { Balance, Build, CharacterFacts } from "../../../contract/generated/snapshot.ts";
import { DEMO_PRODUCT_NAME, PRODUCT_NAME } from "../snapshot/identity.ts";
import { balanceNumber } from "./checks.ts";

/** Who is killed, and where. */
export interface Victim {
  readonly facts: Pick<CharacterFacts, "crimeRole" | "factions">;
  /** Whether the area counts crimes, by `Cell.crimeRegion`. */
  readonly hasCrimeRegion: boolean;
}

/** The factions of the Demo with `Faction.enableBounty`, which the export doesn't have. */
const BOUNTY_FACTIONS: ReadonlySet<string> = new Set([
  "5e83ff3360cf09745bcbd279e2814b42.11400000", // Akaga
  "98dd46bd91e920f40882d9d01f3a4e24.11400000", // Bisawa
  "28a5d8d537a6cd74c9d57f7e6ab8bcd5.11400000", // Garkai
  "b6325732face8e848b509ae6928601ff.11400000", // Ishgana Wind Wizards
  "6dcda2dc43c330144aa35684b25a8e70.11400000", // Norakoji
]);

/** Whether a witness who belongs there puts a bounty on the player for a kill. */
const GAMES: Readonly<Record<string, (victim: Victim) => boolean>> = {
  // `CrimeWitnessController.OnSeeKill` and `CharacterRelationshipController.TryGetCrimeRegion`
  [PRODUCT_NAME]: ({ facts, hasCrimeRegion }) => {
    if (facts.crimeRole === null) throw new Error("The export has no crime role for a character.");
    return hasCrimeRegion && facts.crimeRole !== "Lawless";
  },
  // `CharacterBackgroundAIState` counts a kill for the allies of the victim, and `FactionInstance.AddPlayerBounty`
  // for their faction.
  [DEMO_PRODUCT_NAME]: ({ facts }) => facts.factions.some(({ id }) => BOUNTY_FACTIONS.has(id)),
};

/** The bounty for killing someone in front of a witness. Null when there is none. */
export function killBounty(
  { productName }: Pick<Build, "productName">,
  balance: Balance,
  victim: Victim,
): number | null {
  const counts = GAMES[productName];
  if (counts === undefined) throw new Error(`Nobody has read the crimes of "${productName}" yet.`);
  return counts(victim) ? balanceNumber(balance, "RPGBalance.seeKillCrimeMod.bounty") : null;
}
