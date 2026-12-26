import type {
  CharacterDocument,
  Facts,
  SpellDocument,
} from "../../../../../pipeline/src/publish/document.ts";
import {
  FULL,
  growthBy,
  type GrownText,
  grownTo,
  type Learned,
  type Scale,
  shareOf,
  skillForFull,
  textAt,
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

/** The skills of a table: those that change something, and even steps to the end. */
export function stepsOf(scales: readonly Scale[], others: readonly number[]): number[] {
  const fixed = [...others, ...scales.flatMap(({ minimum }) => (minimum > 1 ? minimum : []))];
  const even = [25, 50, 75, FULL.skill].filter((step) => fixed.every((one) => Math.abs(one - step) > 5)); // prettier-ignore
  return [...new Set([...fixed, ...even])].toSorted((a, b) => a - b);
}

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

/**
 * Everything that the finished page of an item or a spell can say of numbers that grow: what they follow, for a new
 * character and at each step of the table. `compare.ts` knows no other number, so one that a page works out wrongly stops the build.
 */
export function* grownTexts(
  character: CharacterDocument,
  document: { readonly facts: readonly Facts[] } | Pick<SpellDocument, "castings">,
): Generator<string> {
  const startOf = (isAttribute: boolean) => character.stats.find((stat) => stat.isAttribute === isAttribute)!.start; // prettier-ignore
  const start: Learned = { attribute: startOf(true), skill: startOf(false) };
  yield `${start.attribute}`;
  const things: { effects: readonly GrownText[]; facts: Facts | null }[] =
    "castings" in document
      ? document.castings.map(({ effects }) => ({ effects, facts: null }))
      : document.facts.map((facts) => ({ effects: facts.effects, facts }));
  const scales = things.flatMap(({ effects, facts }) => [
    ...effects.flatMap(({ grows }) => grows?.scale ?? []),
    ...[facts?.scale, facts?.magicScale].flatMap((scale) => scale ?? []),
  ]);
  // The line of the character names what the numbers follow. A name can differ from its id.
  for (const { id, name } of character.stats)
    if (scales.some(({ attribute, skill }) => id === attribute || id === skill)) yield name;
  // What is left of it when the skill is too low, such as "or 40% damage".
  for (const { curve } of scales) {
    const left = character.curves[curve]?.tooLow;
    if (left != null) yield `${Math.round(left * 100)}`;
  }
  const { potion } = character.curves;
  const full = potion && scales.some(({ curve }) => curve === "potion") ? skillForFull(potion, FULL.attribute) : null; // prettier-ignore
  for (const skill of stepsOf(scales, [start.skill, ...(full === null ? [] : [full])])) {
    yield `${skill}`;
    const shareFor = (scale: Scale) => {
      const curve = character.curves[scale.curve];
      if (!curve) throw new Error(`the documents have no rule for ${scale.curve}`);
      return shareOf(curve, scale, { ...start, skill });
    };
    for (const { effects, facts } of things) {
      for (const effect of effects) yield textAt(effect, shareFor);
      if (!facts) continue;
      const { damage, heavyAttackDamage, physicalArmor, magicArmor, scale, magicScale } = facts;
      for (const number of [damage, heavyAttackDamage, physicalArmor])
        if (number !== null) yield reached(number, scale, shareFor, facts.addsToBow);
      if (magicArmor !== null) yield reached(magicArmor, magicScale, shareFor);
    }
  }
}
