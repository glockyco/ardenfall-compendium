import type {
  Attack,
  CarriedItem,
  Character,
  CharacterFacts,
  Shop,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import { checkThreshold, type StatCheck } from "./checks.ts";
import { killBounty, type Victim } from "./crimes.ts";
import { buyingPrice, newCharacter } from "./prices.ts";
import { type Standings, standingsOf } from "./standings.ts";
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

/** The rules in which the games differ. Everything else in this folder holds for each of them. */
export interface GameRules {
  /** What one of an item costs a new character. The value is that of the item, and `isItem` tells the ids that stand for it. */
  readonly price: (shopId: string, value: number, isItem: (id: string) => boolean) => number;
  /** Whether a merchant pays less for things that they don't deal in. */
  readonly isChoosy: (shop: Shop) => boolean;
  /** What a character carries at a level, unless the row that places it says so itself. */
  readonly carries: (character: Character, level: number) => readonly CarriedItem[];
  /** After how many days a shop has new stock. */
  readonly stockDays: (shopId: string) => number;
  /** What someone has in a fight at a level. */
  readonly fighter: (characterId: string, facts: CharacterFacts, level: number) => Fighter;
  /** The number that a stat has to reach in a conversation. */
  readonly checkThreshold: (check: StatCheck) => number;
  /** The bounty for killing someone in front of a witness. Null when there is none. */
  readonly killBounty: (victim: Victim) => number | null;
  readonly strength: StrengthRules;
  /** The Mana that the tooltip of an item shows and that a player needs. Null when the cast costs as much. */
  readonly manaInTooltip: (itemId: string) => number | null;
  readonly standings: Standings;
}

export function rulesOf({ build, balance }: Pick<Snapshot, "build" | "balance">): GameRules {
  return {
    price: (_, value) => buyingPrice(balance, newCharacter(balance), value),
    isChoosy: ({ trades }) => trades.length > 0,
    carries: (character) => character.carries,
    stockDays: () => 1,
    // `CharacterAIUtility.CalculateSimpleDamage`. A level changes neither health nor damage.
    fighter: (_, facts) => {
      const { maxHealth, simpleDamage, physicalThreshold, magicThreshold, wakingBlow } = facts;
      if (maxHealth === null || simpleDamage === null)
        throw new Error("The export has neither health nor damage for a character.");
      const damageOf = (multiplier: number | null) =>
        multiplier === null ? null : simpleDamage * multiplier * facts.damageMultiplier;
      return {
        health: maxHealth,
        physicalArmor: physicalThreshold ?? 0,
        magicArmor: magicThreshold ?? 0,
        damage: (attack) => damageOf(attack.damageMultiplier),
        wakingDamage: wakingBlow === null ? null : damageOf(wakingBlow.damageMultiplier),
      };
    },
    checkThreshold: (check) => checkThreshold(balance, check),
    killBounty: (victim) => killBounty(build, balance, victim),
    strength: strengthRules(build, balance),
    manaInTooltip: () => null,
    standings: standingsOf(build),
  };
}
