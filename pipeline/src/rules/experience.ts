import type { Balance } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "./checks.ts";

/** The XP that a player needs at this level for the next one, as `CalculateExperienceRequirement` has it. */
export function experienceAfter(balance: Balance, level: number): number {
  const number = (name: string) =>
    balanceNumber(balance, `RPGBalance.experienceRequirement${name}`);
  return Math.ceil(number("Add") + number("Mult") * level ** number("Exp"));
}
