import type {
  Attack,
  Balance,
  CarriedItem,
  Character,
  CharacterFacts,
} from "../../../contract/generated/snapshot.ts";
import { checkThreshold, type StatCheck } from "./checks.ts";
import { buyingPrice, newCharacter } from "./prices.ts";

export interface Fighter {
  readonly health: number;
  /** Each hit loses this much. */
  readonly physicalThreshold: number;
  readonly magicThreshold: number;
  /** Of one hit on a player, before armour. Null for an attack without damage of its own. */
  readonly damage: (attack: Attack) => number | null;
  /** The same for `WakingBlow`. Null for who has none. */
  readonly wakingDamage: number | null;
}

/** The rules in which the games differ. Everything else in this folder holds for each of them. */
export interface GameRules {
  /** What one of an item costs a new character. The value is that of the item, and `isItem` tells the ids that stand for it. */
  readonly price: (shopId: string, value: number, isItem: (id: string) => boolean) => number;
  /** What a character carries at a level, unless the row that places it says so itself. */
  readonly carries: (character: Character, level: number) => readonly CarriedItem[];
  /** After how many days a shop has new stock. */
  readonly stockDays: (shopId: string) => number;
  /** The highest skill at which a recipe still gives a product. Null when there is no end. */
  readonly lastSkill: (recipeId: string, itemId: string) => number | null;
  /** What someone has in a fight at a level. */
  readonly fighter: (characterId: string, facts: CharacterFacts, level: number) => Fighter;
  /** The number that a stat has to reach in a conversation. */
  readonly checkThreshold: (check: StatCheck) => number;
}

export function rulesOf(balance: Balance): GameRules {
  return {
    price: (_, value) => buyingPrice(balance, newCharacter(balance), value),
    carries: (character) => character.carries,
    stockDays: () => 1,
    lastSkill: () => null,
    // `CharacterAIUtility.CalculateSimpleDamage`. A level changes neither health nor damage.
    fighter: (_, facts) => {
      const { maxHealth, simpleDamage, physicalThreshold, magicThreshold, wakingBlow } = facts;
      if (maxHealth === null || simpleDamage === null)
        throw new Error("The export has neither health nor damage for a character.");
      const damageOf = (multiplier: number | null) =>
        multiplier === null ? null : simpleDamage * multiplier * facts.damageMultiplier;
      return {
        health: maxHealth,
        physicalThreshold: physicalThreshold ?? 0,
        magicThreshold: magicThreshold ?? 0,
        damage: (attack) => damageOf(attack.damageMultiplier),
        wakingDamage: wakingBlow === null ? null : damageOf(wakingBlow.damageMultiplier),
      };
    },
    checkThreshold: (check) => checkThreshold(balance, check),
  };
}
