import { newCharacter } from "../rules/prices.ts";
import {
  type Growth,
  growthBy,
  type GrownText,
  isDuration,
  type Learned,
  type Scale,
  type Share,
  shareOf,
  textAt,
} from "../rules/scaling.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { capitalized } from "./text.ts";

export const NUMBER = /\d+(?:\.\d+)?/g;

/** What a new character makes of a number. All attributes and all skills of one are alike. */
function startShare({ snapshot: { balance }, rules }: LoadedSnapshot, scale: Scale): Share {
  const { charisma, speech } = newCharacter(balance);
  return shareFor(rules, scale, { attribute: charisma, skill: speech });
}
function shareFor({ strength }: LoadedSnapshot["rules"], scale: Scale, learned: Learned): Share {
  const curve = strength.curve(scale.curve);
  if (curve === null) throw new Error(`This game has no rule for ${scale.curve}.`);
  return shareOf(curve, scale, learned);
}

/** Some tooltips call an attribute by the name that only the files of the game have, such as Intelligence. */
export function withStatNames({ snapshot: { stats } }: LoadedSnapshot, text: string): string {
  const named = stats.reduce((told, { used, gameId, name }) => {
    const called = capitalized(gameId);
    return used && name !== null && name !== called ? told.replace(new RegExp(`\\b${called}\\b`, "g"), name) : told; // prettier-ignore
  }, text);
  // The screen of the character calls the school Conjuring Magic, and no file has the other name.
  return named.replace(/\bConjuration(?= (?:Magic|Spell Power)\b)/g, "Conjuring");
}

/** The text for a new character, with what the browser needs for any other one. */
export function grownText(
  loaded: LoadedSnapshot,
  written: string,
  scale: Scale,
  numbers: readonly (Growth | null)[],
): GrownText {
  const text = withStatNames(loaded, written);
  if (numbers.every((each) => each === null)) return { text, grows: null };
  const grows = { scale, numbers };
  return { text: textAt({ text, grows }, (asked) => startShare(loaded, asked)), grows };
}

/** What the game wrote about one effect or enchantment for its levels 1 and 10. */
export interface Written {
  readonly low: string;
  readonly high: string;
  /** The strengths that can stand behind a number, by the slots of the item. */
  readonly strengths: readonly Strength[];
  /** Whether the character weakens it by the share that strengthens other things. */
  readonly isInverse?: boolean;
}
interface Strength {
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

/** Whether the line of a tooltip is this text with the numbers of its item. */
export const isWritten = (text: string, line: Written): boolean => growthsIn(text, line) !== null;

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
