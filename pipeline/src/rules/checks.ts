import type { Balance } from "../../../contract/generated/snapshot.ts";
import { roundHalfToEven } from "./rounding.ts";

/** A `custom` check compares with a number of its own. */
export type Difficulty = "low" | "medium" | "high" | "custom";

export interface StatCheck {
  /** The speaker's level, or the level of the cell when the speaker is no person. */
  readonly level: number;
  readonly difficulty: Difficulty;
  readonly isAttribute: boolean;
}

/** A check that someone passes in a conversation. */
export interface PassedCheck {
  /** As in `StatCheck`. */
  readonly level: number;
  /** Null for a check of a trait or a race. */
  readonly stat: {
    readonly difficulty: Difficulty;
    readonly isAttribute: boolean;
  } | null;
}

const ATTRIBUTE_RANGE = { low: [5, 7], medium: [7, 12], high: [9, 14], custom: [9, 14] } as const;
const SKILL_BASE = { low: 30, medium: 60, high: 90, custom: 120 } as const;
const SKILL_MINIMUM = { low: 0, medium: 10, high: 20, custom: 0 } as const;

const float = Math.fround;
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/**
 * The number a stat has to reach, after `StatCheck.CalculateStatCheck`, which also gives a custom check a number that
 * only its XP follows. The steps round to 32 bits as the game's floats do, because the last one
 * rounds up to a multiple of 5.
 */
export function checkThreshold(balance: Balance, check: StatCheck): number {
  const levelCap = balanceNumber(balance, "RPGBalance.levelCap");
  if (check.isAttribute) {
    const [from, to] = ATTRIBUTE_RANGE[check.difficulty];
    const progress = clamp(float((check.level - 1) / (levelCap - 1)), 0, 1);
    return roundHalfToEven(float(from + float((to - from) * progress)));
  }
  const fullLevel = float(levelCap * float(2 / 3));
  const share = clamp(float(check.level / fullLevel), float(0.05), 1);
  const steps = float(float(SKILL_BASE[check.difficulty] * share) / 5);
  return Math.max(Math.ceil(steps) * 5, SKILL_MINIMUM[check.difficulty]);
}

/** The XP for a passed check, as `ChoiceCheck.TryGiveXP` has it. A trait and a race count like an easy check of a skill. */
export function checkExperience(balance: Balance, { level, stat }: PassedCheck): number {
  const { difficulty, isAttribute } = stat ?? { difficulty: "low", isAttribute: false };
  const asked = checkThreshold(balance, { level, difficulty, isAttribute });
  return isAttribute ? asked : roundHalfToEven(asked * 1.5);
}

/** One number of the balance, under the class and field that hold it. */
export function balanceNumber(balance: Pick<Balance, "values">, name: string): number {
  const [value, ...rest] = balance.values.find((entry) => entry.name === name)?.values ?? [];
  if (value === undefined || rest.length > 0) {
    throw new Error(`The balance needs exactly one number for ${name}.`);
  }
  return value;
}

/** A range of the balance: what the lowest and the highest skill or attribute give. */
export function balanceRange(balance: Balance, name: string): readonly [number, number] {
  const [low, high, ...rest] = balance.values.find((entry) => entry.name === name)?.values ?? [];
  if (low === undefined || high === undefined || rest.length > 0)
    throw new Error(`The balance needs exactly two numbers for ${name}.`);
  return [low, high];
}
