/**
 * What a character makes of the numbers of items and spells. The pipeline and the pages in the browser calculate with
 * this file. It names no number of a game: `strength.ts` reads those from the balance, and `character.json` takes them
 * to the browser.
 */
export type Range = readonly [low: number, high: number];

/** How a game turns an attribute and a skill into a share of a number. */
export interface Curve {
  /** The share over an attribute from 0 to 10. Null when no attribute counts. */
  readonly attribute: Range | null;
  /** The share over a skill from 0 to 100. */
  readonly skill: Range;
  /** `bow` multiplies with the share of the attribute and adds that of the skill as points. */
  readonly together: "times" | "plus" | "bow";
  /** What is left when the skill is too low for the item. Null when it can't be used then. */
  readonly tooLow: number | null;
}
export type CurveName =
  | "melee"
  | "bow"
  | "thrown"
  | "armor"
  | "magicArmor"
  | "potion"
  | "slate"
  | "spell"
  | "enchantment";

export interface Learned {
  readonly attribute: number;
  readonly skill: number;
}
/** What a number is multiplied with, and what comes on top. */
export interface Share {
  readonly times: number;
  readonly plus: number;
}

/** Which curve and which stats of the character a number follows. The stats go by their ids in the game's code. */
export interface Scale {
  readonly curve: CurveName;
  readonly attribute: string | null;
  readonly skill: string | null;
  /** The skill that the item asks for. */
  readonly minimum: number;
}
/** A number that follows the character: `by[0] + by[1] * times + by[2] * times ** 2 + plus`. */
export interface Growth {
  readonly by: readonly number[];
  /** For what gets weaker with the skill, such as the harm of a drink. */
  readonly isInverse: boolean;
  /** The game never goes below it. */
  readonly least: number | null;
  /** Nor above it. */
  readonly most: number | null;
  /** `up` for points of attributes and skills, `whole` for what the game rounds itself. */
  readonly round: "up" | "whole" | null;
}
export const growthBy = (by: readonly number[], own: Partial<Growth> = {}): Growth => ({
  by,
  isInverse: false,
  least: null,
  most: null,
  round: null,
  ...own,
});

/** `Mathf.Lerp` of `StatCalculations` stops at these, also where a character can have more. */
export const FULL: Learned = { attribute: 10, skill: 100 };
const between = ([low, high]: Range, share: number) =>
  low + (high - low) * Math.min(Math.max(share, 0), 1);

export const isTooLow = ({ minimum }: Pick<Scale, "minimum">, { skill }: Learned) =>
  skill < minimum;

export function shareOf(
  curve: Curve,
  scale: Pick<Scale, "attribute" | "skill" | "minimum">,
  asked: Learned,
): Share {
  // Who can't use an item yet reads what it does with the lowest skill that is enough.
  const canNot = curve.tooLow === null && isTooLow(scale, asked);
  const learned = canNot ? { ...asked, skill: scale.minimum } : asked;
  const left = isTooLow(scale, learned) ? (curve.tooLow ?? 1) : 1;
  // `EquipItem.CalculateBaseEnchantmentLevel` leaves an enchantment alone when its item lacks one of the two.
  if (scale.skill === null || (curve.attribute !== null && scale.attribute === null))
    return { times: left, plus: 0 };
  const skill = between(curve.skill, learned.skill / FULL.skill);
  const attribute =
    curve.attribute === null ? null : between(curve.attribute, learned.attribute / FULL.attribute);
  if (attribute !== null && curve.together === "bow")
    return { times: attribute * left, plus: skill * left };
  const share =
    (attribute === null
      ? skill
      : curve.together === "plus"
        ? attribute + skill
        : attribute * skill) * left;
  return { times: share, plus: 0 };
}

/** The first skill with which an item does what the game's tooltip says. Null when no skill is enough. */
export function skillForFull(curve: Curve, attribute: number): number | null {
  const at = (skill: number) =>
    shareOf(curve, { attribute: "", skill: "", minimum: 0 }, { attribute, skill }).times;
  for (let skill = 1; skill <= 100; skill++) if (at(skill) >= 1 - 1e-4) return skill;
  return null;
}

/** A hidden rest of a float must not raise a point of an attribute. */
const REST = 1e-4;

export function grownTo(
  { by, least, most, round, isInverse }: Growth,
  { times, plus }: Share,
): number {
  const share = isInverse ? 1 / times : times;
  const exact = by.reduce((sum, each, power) => sum + each * share ** power, plus);
  const value = Math.min(Math.max(exact, least ?? -Infinity), most ?? Infinity);
  return round === "up" ? Math.ceil(value - REST) : round === "whole" ? Math.round(value) : value;
}

/** A number as a page writes it. A time is whole, and an amount below 10 keeps a tenth. */
export const written = (value: number, isTime = false): string =>
  String(isTime || value >= 9.95 ? Math.round(value) : Math.round(value * 10) / 10);

/** A text of the game whose numbers follow the character. It stands there with those of a new one. */
export interface GrownText {
  readonly text: string;
  /** For each number of the text in its order. Null for one that is the same for everyone. */
  readonly grows: { readonly scale: Scale; readonly numbers: readonly (Growth | null)[] } | null;
}

const NUMBER = /\d+(?:\.\d+)?/g;

/** Writes the numbers of a text again, for the share that the character has. */
export function textAt({ text, grows }: GrownText, shareFor: (scale: Scale) => Share): string {
  if (grows === null) return text;
  const share = shareFor(grows.scale);
  let index = 0;
  return text
    .replace(NUMBER, (number, at: number, whole: string) => {
      const growth = grows.numbers[index++];
      if (growth == null) return number;
      const isTime = /^ seconds?\b/i.test(whole.slice(at + number.length));
      return written(grownTo(growth, share), isTime);
    })
    .replace(/(?<![\d.])1 seconds\b/g, "1 second")
    .replace(/(?<![\d.])((?!1 )\d+(?:\.\d+)?) second\b/g, "$1 seconds");
}

/** A value that follows from attributes and the level, such as the health. */
export interface Derived {
  /** The attributes whose average counts, rounded down. */
  readonly attributes: readonly string[];
  readonly add: number;
  readonly perLevel: number;
  /** The part of what a level brings that depends on the attribute. */
  readonly share: number;
  /** For each point of the attribute. */
  readonly each: number;
}
/** `CalculateMaxPlayerHealth`, `CalculateMaxMana`, `CalculateMaxStamina` and `CalculateMaxCarryWeight`. */
export function derivedAt(
  { attributes, add, perLevel, share, each }: Derived,
  level: number,
  pointsOf: (attribute: string) => number,
): number {
  const points = Math.floor(
    attributes.reduce((sum, id) => sum + pointsOf(id), 0) / attributes.length,
  );
  const own = level * perLevel;
  return add + own + own * share * (points / FULL.attribute - 1) + each * points;
}
