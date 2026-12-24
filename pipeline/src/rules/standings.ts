import type { Balance, Check } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";

/** The steps of `RelationshipUtility.GetRelationshipRange` from the worst to the best, with the first number of each. */
export const STANDINGS = [
  { name: "Despised", from: null },
  { name: "Hated", from: -149 },
  { name: "Disliked", from: -74 },
  { name: "Neutral", from: -24 },
  { name: "Accepted", from: 25 },
  { name: "Loved", from: 75 },
  { name: "Honored", from: 150 },
] as const;
/** Where a new character stands. */
export const NEUTRAL = 3;

/** Whether a check of a standing passes at one of the steps. Null when the check doesn't compare one. */
export function passesAt({ comparison, value }: Check, step: number): boolean | null {
  const asked = STANDINGS.findIndex(({ name }) => name === value);
  if (asked === -1) return null;
  switch (comparison) {
    case "GreaterOrEqualTo":
      return step >= asked;
    case "GreaterThan":
      return step > asked;
    case "LessOrEqualTo":
      return step <= asked;
    case "LessThan":
      return step < asked;
    default:
      return step === asked;
  }
}

/**
 * By how much a merchant who thinks so of a player multiplies what they pay and divides what they ask, as in
 * `StatCalculations.CalculateTradeReputationMultiplier`.
 */
export function tradeFactor(balance: Balance, standing: number): number {
  const number = (name: string) => balanceNumber(balance, `RPGBalance.merchantReputation${name}`);
  const weight = standing > 0 ? number("ModifierPositive") : number("ModifierNegative");
  const factor = standing === 0 ? 1 : ((standing + 400) / 400) * weight + (1 - weight);
  return Math.min(Math.max(factor, number("Min")), number("Max"));
}
