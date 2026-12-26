import type { Balance } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";
import { roundHalfToEven } from "./rounding.ts";
import { type Mixed, mixedAt } from "./scaling.ts";

export interface Buyer {
  readonly speech: number;
  readonly charisma: number;
}

/** With this Charisma `CharacterRelationshipController.GetCharismaModifier` changes no opinion. */
const NEUTRAL_CHARISMA = 5;

const float = Math.fround;

/**
 * A new character who buys: a Charisma that merchants neither like nor dislike, and the Speech that
 * `RPGCalculations.CalcValue` gives with it when Speech is no major skill.
 */
export function newCharacter(balance: Balance): Buyer {
  const base = balanceNumber(balance, "RPGBalanceLegacy.autoSkillBase");
  const perPoint = balanceNumber(balance, "RPGBalanceLegacy.autoSkillMult");
  return {
    charisma: NEUTRAL_CHARISMA,
    speech: Math.max(1, Math.ceil(float(base + perPoint * NEUTRAL_CHARISMA))),
  };
}

/**
 * What a merchant asks, after `InventoryTradeUI.CalculateItemValue`, from someone without a standing or a
 * discount. The value holds the cost of the item's enchantments.
 */
export function buyingPrice(balance: Balance, buyer: Buyer, value: number): number {
  const factor = float(
    balanceNumber(balance, "RPGBalance.merchantSellValueMult") / barter(balance, buyer),
  );
  return roundHalfToEven(float(value * factor));
}

/** The share of the value that a merchant pays for what they deal in, and the one for everything else. */
export function sellingShares(balance: Balance, buyer: Buyer): { own: number; other: number } {
  const own = balanceNumber(balance, "RPGBalance.merchantBuyValueMult") * barter(balance, buyer);
  return { own, other: own * balanceNumber(balance, "RPGBalance.merchantUnsupportedBuyMult") };
}

/** `StatCalculations.CalculateBarterMultiplier` */
const barter = (balance: Balance, { speech, charisma }: Buyer): number =>
  mixedAt(mixedOf(balance, "barter"), speech, charisma);
/** The numbers of a rule that mixes a skill with an attribute, by the start of their names. */
export function mixedOf(balance: Balance, name: string): Omit<Mixed, "skill" | "attribute"> {
  const of = (field: string) => balanceNumber(balance, `RPGBalance.${name}${field}`);
  return {
    add: of("Add"),
    perSkill: of("SkillMult"),
    perAttribute: of("AttrMult"),
    share: of("SkillAttrScale"),
  };
}
