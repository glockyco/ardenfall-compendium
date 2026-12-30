import type { Balance, Build, Check } from "../../../contract/generated/snapshot.ts";
import { DEMO_PRODUCT_NAME, PRODUCT_NAME } from "../snapshot/identity.ts";
import { balanceNumber } from "./checks.ts";
import { opinionFactor } from "./prices.ts";

/** `RelationshipRange` of the full game from the worst to the best. The Demo has only some of them. */
const NAMES = ["Despised", "Hated", "Disliked", "Neutral", "Accepted", "Loved", "Honored"] as const;
export type StandingName = (typeof NAMES)[number];

/** A step of a standing with its first number. The worst one has none. */
interface Step {
  readonly name: StandingName;
  readonly from: number | null;
}

/** The best that anyone can think of a player. `CharacterRelationshipState` keeps the number there. */
const BEST = 399;
/** `StatCheck.CalculateFailureReputation`: what a person thinks after a reply whose check fails. */
export const FAILED_CHECK = -25;
/** Whether a change takes even the best reputation to the worst step. Its size then says nothing more. */
export const isRuin = (steps: readonly Pick<Step, "from">[], by: number): boolean =>
  BEST + by < (steps[1]?.from ?? -Infinity);

/** The steps of a standing in one game. */
export interface Standings {
  /** From the worst to the best. */
  readonly steps: readonly Step[];
  /** Where a new character stands, by its place in `steps`. */
  readonly neutral: number;
  /**
   * Whether a check of a standing passes at one of the steps. Null when the check doesn't compare one. The
   * export can name a step that the game doesn't have, and nobody ever stands there.
   */
  readonly passesAt: (check: Pick<Check, "comparison" | "value">, step: number) => boolean | null;
}

/** The steps of `RelationshipUtility.GetRelationshipRange` in each game. */
const GAMES: Readonly<Record<string, readonly Step[]>> = {
  [PRODUCT_NAME]: [
    { name: "Despised", from: null },
    { name: "Hated", from: -149 },
    { name: "Disliked", from: -74 },
    { name: "Neutral", from: -24 },
    { name: "Accepted", from: 25 },
    { name: "Loved", from: 75 },
    { name: "Honored", from: 150 },
  ],
  [DEMO_PRODUCT_NAME]: [
    { name: "Despised", from: null },
    { name: "Disliked", from: -149 },
    { name: "Neutral", from: -49 },
    { name: "Accepted", from: 50 },
    { name: "Honored", from: 150 },
  ],
};

export function standingsOf({ productName }: Pick<Build, "productName">): Standings {
  const steps = GAMES[productName];
  if (steps === undefined)
    throw new Error(`Nobody has read the steps of a standing in "${productName}" yet.`);
  return {
    steps,
    neutral: steps.findIndex(({ name }) => name === "Neutral"),
    passesAt: ({ comparison, value }, step) => {
      const asked = NAMES.findIndex((name) => name === value);
      if (asked === -1) return null;
      const has = NAMES.indexOf(steps[step]!.name);
      switch (comparison) {
        case "GreaterOrEqualTo":
          return has >= asked;
        case "GreaterThan":
          return has > asked;
        case "LessOrEqualTo":
          return has <= asked;
        case "LessThan":
          return has < asked;
        default:
          return has === asked;
      }
    },
  };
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
