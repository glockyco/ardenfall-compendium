import type { Balance, Check } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";
import { opinionFactor } from "./prices.ts";

/** A step of a standing with its first number. The worst one has none. */
interface Step {
  readonly name: StandingName;
  readonly from: number | null;
}
export type StandingName =
  "Despised" | "Hated" | "Disliked" | "Neutral" | "Accepted" | "Loved" | "Honored";

/** The steps of `RelationshipUtility.GetRelationshipRange`, from the worst to the best. */
export const STANDINGS: readonly Step[] = [
  { name: "Despised", from: null },
  { name: "Hated", from: -149 },
  { name: "Disliked", from: -74 },
  { name: "Neutral", from: -24 },
  { name: "Accepted", from: 25 },
  { name: "Loved", from: 75 },
  { name: "Honored", from: 150 },
];
/** Where a new character stands, by its place in `STANDINGS`. */
export const NEUTRAL = STANDINGS.findIndex(({ name }) => name === "Neutral");

/** The best that anyone can think of a player. `CharacterRelationshipState` keeps the number there. */
const BEST = 399;
/** `StatCheck.CalculateFailureReputation`: what a person thinks after a reply whose check fails. */
export const FAILED_CHECK = -25;
/** Whether a change takes even the best reputation to the worst step. Its size then says nothing more. */
export const isRuin = (steps: readonly Pick<Step, "from">[], by: number): boolean =>
  BEST + by < (steps[1]?.from ?? -Infinity);

/** Whether a check of a standing passes at one of the steps. Null when the check doesn't compare one. */
export function passesAt(
  { comparison, value }: Pick<Check, "comparison" | "value">,
  step: number,
): boolean | null {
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
  return opinionFactor(
    { better: number("ModifierPositive"), worse: number("ModifierNegative"), least: number("Min"), most: number("Max") }, // prettier-ignore
    standing,
  );
}
