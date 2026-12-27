import { newCharacter } from "../rules/prices.ts";
import {
  type Growth,
  growthBy,
  type GrownText,
  grownTo,
  isDuration,
  isTooLow,
  type Learned,
  type Scale,
  type Share,
  shareOf,
  textAt,
} from "../rules/scaling.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

export const NUMBER = /\d+(?:\.\d+)?/g;

/** What a new character makes of a number. All attributes and all skills of one are alike. */
export function startShare({ snapshot: { balance }, rules }: LoadedSnapshot, scale: Scale): Share {
  const { charisma, speech } = newCharacter(balance);
  return shareFor(rules, scale, { attribute: charisma, skill: speech });
}
export function shareFor(
  { strength }: LoadedSnapshot["rules"],
  scale: Scale,
  learned: Learned,
): Share {
  const curve = strength.curve(scale.curve);
  if (curve === null) throw new Error(`This game has no rule for ${scale.curve}.`);
  return shareOf(curve, scale, learned);
}

/** The text for a new character, with what the browser needs for any other one. */
export function grownText(
  loaded: LoadedSnapshot,
  text: string,
  scale: Scale,
  numbers: readonly (Growth | null)[],
): GrownText {
  if (numbers.every((each) => each === null)) return { text, grows: null };
  const grows = { scale, numbers };
  return { text: textAt({ text, grows }, (asked) => startShare(loaded, asked)), grows };
}

/** Whether the character can change a number of a text at all, from the weakest to the strongest one. */
export function isGrowing(loaded: LoadedSnapshot, { grows }: GrownText): boolean {
  if (grows === null) return false;
  const { scale, numbers } = grows;
  const ends = [
    { attribute: 1, skill: 1 },
    { attribute: 10, skill: 100 },
  ].map((learned) => shareFor(loaded.rules, scale, learned));
  return numbers.some(
    (growth) => growth !== null && new Set(ends.map((share) => grownTo(growth, share))).size > 1,
  );
}
/** Whether the item asks for a skill that a new character lacks. */
export const isBeyondStart = ({ snapshot }: LoadedSnapshot, scale: Scale) =>
  isTooLow(scale, { attribute: 0, skill: newCharacter(snapshot.balance).speech });

/** What the game wrote about one effect or enchantment for its levels 1 and 10. */
export interface Written {
  readonly low: string;
  readonly high: string;
  /** The strengths that can stand behind a number, by the slots of the item. */
  readonly strengths: readonly Strength[];
  /** Whether the character weakens it by the share that strengthens other things. */
  readonly isInverse?: boolean;
}
export interface Strength {
  readonly level: number;
  /** Whether it follows the character. */
  readonly isScaled: boolean;
  /** Whether it is a number of seconds. */
  readonly isTime: boolean;
}
/** The same words around other numbers. */
const shapeOf = (text: string) =>
  text
    .replace(NUMBER, "#")
    // The game wrote the texts of effects for the player, and a thrown potion has them for a target.
    .replace(/ (?:on|of|to|for) the target\b(?!')/g, "")
    .replace(/\b(?:the target's|your)\b/gi, "@'s")
    .replace(/\b(?:the target|you)\b/gi, "@")
    .replace(/\bseconds?\b/g, "seconds")
    .replace(/\.$/, "");
const numbersIn = (text: string) => (text.match(NUMBER) ?? []).map(Number);
export const sentencesOf = (text: string) => text.split(/(?<=\.)\s+(?=[\p{Lu}+-])/u);
/** The points of an attribute or a skill, which `ModStatEffect` rounds up. */
export const isPoints = (before: string) =>
  /\b(?:attribute|skill)\b(?: of [^.]*?)? by $/.test(before);
export const rounded4 = (value: number) => Number(value.toFixed(4));

/** How far the rounding of two texts can move the step between them. */
const HALF = 0.12;

/** The formulas for a text of one effect. Null when the text belongs to something else. */
function growthsIn(text: string, line: Written): (Growth | null)[] | null {
  if (shapeOf(text) !== shapeOf(line.low)) return null;
  const [low, high] = [numbersIn(line.low), numbersIn(line.high)];
  if (low.length !== high.length) return null;
  const found: (Growth | null)[] = [];
  for (const [index, { 0: number, index: at }] of [...text.matchAll(NUMBER)].entries()) {
    const [first, last] = [low[index]!, high[index]!];
    const each = (last - first) / 9;
    const [before, after] = [text.slice(0, at), text.slice(at + number.length)];
    const isTime = isDuration(after);
    if (each === 0) {
      // The game wrote both texts for 30 seconds, and the item has its own time.
      if (first !== Number(number) && !isTime) return null;
      found.push(null);
      continue;
    }
    const step = 0.5 * 10 ** -(number.split(".")[1]?.length ?? 0) + 1e-3;
    const possible = line.strengths.filter((one) => one.isTime === isTime);
    const exact = possible.find(
      ({ level }) => Math.abs(first + each * (level - 1) - Number(number)) <= step,
    );
    // The game rounds a half, such as the stamina that a shock takes. Such a number has no part of its own.
    const strength =
      exact ?? possible.find(({ level }) => Math.abs(Number(number) / level - each) <= HALF);
    if (strength === undefined) return null;
    found.push(
      strength.isScaled
        ? growthBy(
            (exact ? [first - each, each * strength.level] : [0, Number(number)]).map(rounded4),
            {
              // Nothing takes more than all of something.
              ...(/\bReduces [^.]*? by $/.test(before) && after.startsWith("%")
                ? { most: 100 }
                : {}),
              isInverse: line.isInverse ?? false,
              round: isPoints(before) ? "up" : null,
            },
          )
        : null,
    );
  }
  return found;
}

/**
 * How the numbers of a line of the tooltip follow the character. The line can hold the texts of several effects.
 * `onUnknown` hears of a sentence with a number that none of them explains.
 */
export function growthsOf(
  text: string,
  lines: readonly Written[],
  onUnknown: (sentence: string) => void,
): (Growth | null)[] {
  for (const line of lines) {
    const whole = growthsIn(text, line);
    if (whole !== null) return whole;
  }
  return sentencesOf(text).flatMap((sentence) => {
    const numbers = numbersIn(sentence);
    if (numbers.length === 0) return [];
    for (const line of lines) {
      const [low, high] = [sentencesOf(line.low), sentencesOf(line.high)];
      for (const [at, own] of low.entries()) {
        const found = growthsIn(sentence, { ...line, low: own, high: high[at] ?? "" });
        if (found !== null) return found;
      }
    }
    onUnknown(sentence);
    return numbers.map(() => null);
  });
}
