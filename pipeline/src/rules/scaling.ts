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
  /** The projectiles that share it, in the same form. The game rounds them to a number from 1. Null for a whole. */
  readonly among: readonly number[] | null;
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
  among: null,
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
  { by, among, least, most, round, isInverse }: Growth,
  { times, plus }: Share,
): number {
  const share = isInverse ? 1 / times : times;
  const at = (powers: readonly number[]) => powers.reduce((sum, each, power) => sum + each * share ** power, 0); // prettier-ignore
  const exact = at(by) / (among === null ? 1 : Math.max(1, Math.round(at(among)))) + plus;
  const value = Math.min(Math.max(exact, least ?? -Infinity), most ?? Infinity);
  return round === "up" ? Math.ceil(value - REST) : round === "whole" ? Math.round(value) : value;
}

/** A number as a page writes it. A time is whole, and an amount below 10 keeps a tenth. */
export const written = (value: number, isTime = false): string =>
  String(isTime || value >= 9.95 ? Math.round(value) : Math.round(value * 10) / 10);

/** Whether what stands behind a number makes it a time, and not an amount such as `2 seconds of lifetime`. */
export const isDuration = (after: string): boolean => /^ seconds?\b(?! of\b)/i.test(after);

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
      const isTime = isDuration(whole.slice(at + number.length));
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
  /** The game rounds what a character can carry up, and the others to the nearest number. */
  readonly round: "up" | "whole";
}
/** `CalculateMaxPlayerHealth`, `CalculateMaxMana`, `CalculateMaxStamina` and `CalculateMaxCarryWeight`. */
export function derivedAt(
  { attributes, add, perLevel, share, each, round }: Derived,
  level: number,
  pointsOf: (attribute: string) => number,
): number {
  const points = Math.floor(
    attributes.reduce((sum, id) => sum + pointsOf(id), 0) / attributes.length,
  );
  const own = level * perLevel;
  const value = add + own + own * share * (points / FULL.attribute - 1) + each * points;
  return round === "up" ? Math.ceil(value - REST) : Math.round(value);
}

/** How the skills of a new character follow from the attributes. */
export interface Beginning {
  readonly add: number;
  /** For each point of the attribute, or of the mix of two. */
  readonly each: number;
  /** What a major skill has on top. */
  readonly major: number;
}
/** `RPGCalculations.CalcValue`: the least that a skill has at the start is 1. */
export function beginningOf(
  { add, each }: Beginning,
  from: readonly { readonly attribute: string; readonly share: number }[],
  pointsOf: (attribute: string) => number,
): number {
  const mix = from.reduce((sum, { attribute, share }) => sum + pointsOf(attribute) * share, 0);
  return Math.max(1, Math.ceil(add + each * mix - REST));
}

/** How hard one kind of lock is to pick. */
export interface LockLevel {
  /** Such as `Very Easy`. */
  readonly name: string;
  /** The skill and the chance where it begins to rise, and where it ends. Above the last one the lock always opens. */
  readonly from: { readonly skill: number; readonly chance: number };
  readonly to: { readonly skill: number; readonly chance: number };
  /** The chance with less skill than `from`. */
  readonly below: number;
  /** What the highest attribute multiplies the chance with. */
  readonly helped: number;
}
export interface Locks {
  readonly skill: string;
  /** Null when no attribute helps. */
  readonly attribute: string | null;
  readonly most: number;
  readonly levels: readonly LockLevel[];
  /** The game rounds a chance down to a multiple of it. */
  readonly step: number;
  /** What it adds without saying so. The lock shows the chance without it. */
  readonly hidden: number;
}
/** `CalculateLockpickChance`: what the lock shows, and with what chance it opens. */
export function lockChance(
  { most, step, hidden }: Locks,
  { from, to, below, helped }: LockLevel,
  skill: number,
  attribute: number,
): { readonly shown: number; readonly real: number } {
  const rises = () => from.chance + ((to.chance - from.chance) * (skill - from.skill)) / (to.skill - from.skill); // prettier-ignore
  const raw = skill < from.skill ? below : skill > to.skill ? 1 : rises();
  const chance = raw * (1 + (helped - 1) * Math.min(Math.max(attribute / most, 0), 1));
  // The game divides floats, and the rest of a double would lose a whole step at 80%.
  const shown = Math.floor(Math.fround(chance / step)) * step;
  return { shown: Math.min(shown, 1), real: shown > 0 ? Math.min(shown + hidden, 1) : 0 };
}

/** How likely a player takes something from someone without being noticed. */
export interface Pockets {
  readonly skill: string;
  readonly attribute: string;
  /** Whether the attribute makes it easier. In one of the games it makes it harder. */
  readonly helps: boolean;
  readonly add: number;
  /** The first number stands alone, and the second one is for each point, Diyuul or unit of weight. */
  readonly target: Range;
  readonly weight: Range;
  readonly value: Range;
  readonly bySkill: Range;
  readonly byAttribute: Range;
}
/** `GetPickpocketChance`, from 0 to 1, for one thing. */
export function pocketChance(
  { helps, add, target, weight, value, bySkill, byAttribute }: Pockets,
  item: { readonly level: number; readonly weight: number; readonly value: number },
  skill: number,
  attribute: number,
): number {
  const at = ([own, each]: Range, points: number) => own + each * points;
  const risk = (add + at(target, item.level)) * at(weight, item.weight) * at(value, item.value);
  const own = at(byAttribute, attribute);
  const skilled = helps ? at(bySkill, skill) * own : at(bySkill, skill) / own;
  return Math.min(Math.max(1 - risk / skilled, 0), 1);
}

/** What a skill and an attribute give together, such as better prices or a higher jump. */
export interface Mixed {
  readonly skill: string;
  readonly attribute: string;
  readonly add: number;
  readonly perSkill: number;
  readonly perAttribute: number;
  /** The part of what the skill brings that depends on the attribute. */
  readonly share: number;
}
/** `CalculateBarterMultiplier`, `CalculateBaseSpeed`, `CalculateBaseJumpSpeed` and `CalculateDodgeSpeed`. */
export function mixedAt(
  { add, perSkill, perAttribute, share }: Omit<Mixed, "skill" | "attribute">,
  skill: number,
  attribute: number,
): number {
  // A price is rounded in the end, so the steps are those of the game's floats.
  const float = Math.fround;
  const own = float(perSkill * skill);
  const scaled = float(own * float(attribute / FULL.attribute));
  const mix = Math.min(Math.max(share, 0), 1);
  const fromSkill = float(own + float(float(scaled - own) * mix));
  return float(float(add + fromSkill) + float(perAttribute * attribute));
}
