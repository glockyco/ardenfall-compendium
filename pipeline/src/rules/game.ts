import type { Attack, CharacterFacts, Snapshot } from "../../../contract/generated/snapshot.ts";
import { checkExperience, checkThreshold, type PassedCheck, type StatCheck } from "./checks.ts";
import { killBounty, type Victim } from "./crimes.ts";
import { experienceAfter } from "./experience.ts";
import { skillAt } from "./learned.ts";
import { buyingPrice, newCharacter } from "./prices.ts";
import { type StrengthRules, strengthRules } from "./strength.ts";

export interface Fighter {
  readonly health: number;
  /** The ratings that `StrengthRules.damageAfterArmor` takes. */
  readonly physicalArmor: number;
  readonly magicArmor: number;
  /** Of one hit on a player, before armour. Null for an attack without damage of its own. */
  readonly damage: (attack: Attack) => number | null;
  /** The same for `WakingBlow`. Null for who has none. */
  readonly wakingDamage: number | null;
}

/** The rules of the game with the numbers of its balance. */
export interface GameRules {
  /** What an item of a value costs a new character. */
  readonly price: (value: number) => number;
  /** The skill that everyone but the player has at a level. */
  readonly skillAt: (level: number) => number;
  /** The number that a stat has to reach in a conversation. */
  readonly checkThreshold: (check: StatCheck) => number;
  /** The XP that a reply gives when its check is passed for the first time. */
  readonly checkExperience: (check: PassedCheck) => number;
  /** The XP that a player needs at this level for the next one. */
  readonly experienceAfter: (level: number) => number;
  /** The bounty for killing someone in front of a witness. Null when there is none. */
  readonly killBounty: (victim: Victim) => number | null;
  readonly strength: StrengthRules;
}

export function rulesOf({ balance }: Pick<Snapshot, "balance">): GameRules {
  return {
    price: (value) => buyingPrice(balance, newCharacter(balance), value),
    skillAt: (level) => skillAt(balance, level),
    checkThreshold: (check) => checkThreshold(balance, check),
    checkExperience: (check) => checkExperience(balance, check),
    experienceAfter: (level) => experienceAfter(balance, level),
    killBounty: (victim) => killBounty(balance, victim),
    strength: strengthRules(balance),
  };
}

/** What someone has in a fight, by `CharacterAIUtility.CalculateSimpleDamage`. A level changes none of it. */
export function fighterOf(facts: CharacterFacts): Fighter {
  const { maxHealth, simpleDamage, physicalThreshold, magicThreshold, wakingBlow } = facts;
  if (maxHealth === null || simpleDamage === null)
    throw new Error("The export has neither health nor damage for a character.");
  if (physicalThreshold === null || magicThreshold === null)
    throw new Error("The export has no armor for a character.");
  const damageOf = (multiplier: number | null) =>
    multiplier === null ? null : simpleDamage * multiplier * facts.damageMultiplier;
  return {
    health: maxHealth,
    physicalArmor: physicalThreshold,
    magicArmor: magicThreshold,
    damage: (attack) => damageOf(attack.damageMultiplier),
    wakingDamage: wakingBlow === null ? null : damageOf(wakingBlow.damageMultiplier),
  };
}
