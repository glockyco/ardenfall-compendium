import type { Balance, Item, Shop } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";
import { roundHalfToEven } from "./rounding.ts";
import { type Mixed, mixedAt } from "./scaling.ts";

interface Buyer {
  readonly speech: number;
  readonly charisma: number;
}

/** With this Charisma `likedFor` changes no opinion. */
export const NEUTRAL_CHARISMA = 5;
/** What the Charisma of a player adds to every opinion, as `CharacterRelationshipController.GetCharismaModifier`. */
export const likedFor = (balance: Balance, charisma: number): number =>
  Math.round(
    (balanceNumber(balance, "RPGBalanceLegacy.charismaRelationshipModifier") *
      (charisma - NEUTRAL_CHARISMA)) /
      NEUTRAL_CHARISMA,
  );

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

/** How much an opinion weighs in a price, and between which numbers the result stays. */
interface Opinion {
  readonly better: number;
  readonly worse: number;
  readonly least: number;
  readonly most: number;
}
/** `StatCalculations.CalculateTradeReputationMultiplier`, by which a merchant divides what they ask. */
export function opinionFactor({ better, worse, least, most }: Opinion, opinion: number): number {
  const weight = opinion > 0 ? better : worse;
  const factor = opinion === 0 ? 1 : ((opinion + 400) / 400) * weight + (1 - weight);
  return Math.min(Math.max(factor, least), most);
}
/** What a merchant asks and by what it changes, as `character.json` has it. */
interface Asking extends Omit<Mixed, "skill" | "attribute"> {
  readonly asks: number;
  readonly opinion: Opinion & { readonly perCharisma: number; readonly neutral: number };
}
/** The same as `buyingPrice` for anyone, whose Charisma also changes what merchants think of them. */
export function askingPrice(rule: Asking, { speech, charisma }: Buyer, value: number): number {
  const { opinion } = rule;
  const liked = Math.round(opinion.perCharisma * (charisma - opinion.neutral));
  const factor = float(rule.asks / mixedAt(rule, speech, charisma));
  return roundHalfToEven(float(float(value * factor) / opinionFactor(opinion, liked)));
}

/** What a merchant pays, before the value of a thing counts. */
interface Paying extends Omit<Mixed, "skill" | "attribute"> {
  /** For each coin of the value, times the result of the rule. */
  readonly pays: number;
  /** The part of that for things that they don't deal in. */
  readonly paysOther: number;
}
export function payingOf(balance: Balance): Paying {
  return {
    ...mixedOf(balance, "barter"),
    pays: balanceNumber(balance, "RPGBalance.merchantBuyValueMult"),
    paysOther: balanceNumber(balance, "RPGBalance.merchantUnsupportedBuyMult"),
  };
}
/** The share of the value that a merchant pays for what they deal in, or for everything else. */
export function sellingShare(rule: Paying, { speech, charisma }: Buyer, isOwn: boolean): number {
  const own = float(rule.pays * mixedAt(rule, speech, charisma));
  return isOwn ? own : float(own * rule.paysOther);
}
/**
 * What a merchant pays for one thing, after `InventoryTradeUI.CalculateItemValue`. Their opinion of the player changes
 * only what they ask, because the window for selling takes the opinion that the player has of themselves.
 */
export const sellingPrice = (rule: Paying, seller: Buyer, value: number, isOwn: boolean): number =>
  roundHalfToEven(float(value * sellingShare(rule, seller, isOwn)));

/**
 * Whether a merchant pays the full share for an item, after `ItemFilter.PassesItemCheck`: one of the kinds has the item
 * itself or one that it inherits from. A merchant without kinds deals in everything.
 */
export function dealsIn(
  { trades }: Pick<Shop, "trades">,
  item: Item,
  itemAt: (id: string) => Item | undefined,
): boolean {
  if (trades.length === 0) return true;
  const family = new Set<string>();
  for (
    let row: Item | undefined = item;
    row !== undefined;
    row = row.parent === null ? undefined : itemAt(row.parent.id)
  )
    // prettier-ignore
    family.add(row.id);
  return trades.some(({ only }) => only === null || only.some(({ id }) => family.has(id)));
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
