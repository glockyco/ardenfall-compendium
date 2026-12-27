import {
  FULL,
  growthBy,
  type GrownText,
  grownTo,
  type Scale,
  shareOf,
  written,
} from "../../../../../pipeline/src/rules/scaling.ts";

/**
 * What a text follows, if that ever changes a number in it. Some are so small that rounding gives the same to everyone,
 * and then neither a slider nor a missing skill is worth a word.
 */
export function scaleIn({ grows }: GrownText): Scale | null {
  const at = (times: number) => grows?.numbers.map((growth) => growth && grownTo(growth, { times, plus: 0 })).join(); // prettier-ignore
  return grows !== null && at(0.25) !== at(1) ? grows.scale : null;
}

/**
 * Even steps up to the highest skill that a character gets to. A short game ends long before the last point, so its
 * tables go on in smaller steps.
 */
const evenTo = (most: number): number[] =>
  most > 50 ? [25, 50, 75, FULL.skill] : [5, 10, 15, 20, 30, 40, 50].filter((step) => step < most + 10); // prettier-ignore

/** The skills of a table: those that change something, and even steps to the highest one within reach. */
export function stepsOf(
  scales: readonly Pick<Scale, "minimum">[],
  others: readonly number[],
  most: number,
): number[] {
  const fixed = [...others, ...scales.flatMap(({ minimum }) => (minimum > 1 ? minimum : []))];
  const gap = most > 50 ? 5 : 1;
  const even = evenTo(most).filter((step) => fixed.every((one) => Math.abs(one - step) > gap));
  return [...new Set([...fixed, ...even])].toSorted((a, b) => a - b);
}
/** The skill at which a potion does what the game's tooltip says, as a step of its table. None when it is out of reach. */
export const fullStep = (full: number | null, most: number): number[] =>
  full === null || full > most ? [] : [full];

/** A number of the tooltip as a character reaches it. An arrow only adds its part to that of the bow. */
export function reached(
  number: number,
  scale: Scale | null,
  shareFor: (scale: Scale) => ReturnType<typeof shareOf>,
  isAdded = false,
): string {
  if (scale === null) return `${number}`;
  const { times, plus } = shareFor(scale);
  return written(grownTo(growthBy([0, number]), { times, plus: isAdded ? 0 : plus }));
}
