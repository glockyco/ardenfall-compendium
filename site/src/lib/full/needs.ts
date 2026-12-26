import { character } from "#lib/build.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";
import { scaleIn } from "./character/steps.ts";

/**
 * Whether the skill that a slate names changes nothing at all. A low skill only halves the level of its spell
 * (`SlateSpellItem.GetSpellInstanceLevel`), and rounding can make the same of every level. Where a slate can't be cast
 * without the skill, it always matters.
 */
export function isSameForAll(effects: readonly GrownText[]): boolean {
  const grown = effects.filter(({ grows }) => grows !== null);
  return grown.length > 0 && grown.every((effect) => scaleIn(effect) === null && character.curves[effect.grows!.scale.curve]?.tooLow !== null); // prettier-ignore
}
