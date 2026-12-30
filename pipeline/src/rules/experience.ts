import type { Balance } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";

const float = Math.fround;

/** The XP that a player needs at this level for the next one, as `CalculateExperienceRequirement` has it. */
export function experienceAfter(balance: Balance, level: number): number {
  const number = (name: string) => balanceNumber(balance, `RPGBalance.experience${name}`);
  return level <= 1
    ? Math.ceil(number("FirstLevelXP"))
    : Math.ceil(float(number("AddPerLevel") * float(level ** number("LevelExponent"))));
}
