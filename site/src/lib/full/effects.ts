import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";

/** What an item does, and what sets it off. */
export interface EffectLine {
  when: string | null;
  text: string;
}

/** Whether a short text can leave out what sets an effect off, because everyone knows how to drink a potion. */
export const isPlainWhen = (when: string | null) =>
  when === null || /^(?:On (?:Drink|Consume|Equip)|Primary)$/.test(when);

/** The effects of an item. Those of a recipe are of what it makes, and nobody drinks, eats or throws the recipe. */
export const effectsIn = ({ effects, teaches }: Pick<Facts, "effects" | "teaches">) =>
  teaches ? effects.map((effect) => ({ ...effect, when: null })) : effects;

/** A number or a range with its sign and its percent, such as `+20%` or `26 to 35`. */
const NUMBER = /[+-]?\d+(?:\.\d+)?(?: to \d+(?:\.\d+)?)?%?/g;
/** Both ends of a number. A single one ends where it starts. */
const endsOf = (number: string) => (number.match(/[+-]?\d+(?:\.\d+)?/g) ?? []).map(Number);
/** The same words around other numbers. The game writes "1 second" and "2 seconds" of one thing. */
const shapeOf = (text: string) => text.replace(NUMBER, "#").replace(/\bseconds?\b/g, "seconds");
const ended = (text: string) => (!text || /[.!?]$/.test(text) ? text : `${text}.`);
/** The game writes "1 seconds" of a summon and "Summons 1 Snorfs". */
const singular = (text: string) =>
  text.replace(/(?<![\d.])1 seconds\b/g, "1 second").replace(/(?<=Summons 1 (?:\p{Ll}+ )*\p{L}+[^s\s])s(?= )/gu, ""); // prettier-ignore

/** Two hits of one kind in one sentence. Every other text stays as the game has it. */
const joined = (text: string) =>
  text.replace(
    /^Applies (\S+(?: to \S+)?) (\p{L}+ Damage) on impact\. Applies ((?!0 )\S+(?: to \S+)?) \2 over (\d+(?:\.\d+)? seconds?)\.?$/iu,
    (_, hit: string, kind: string, more: string, time: string) =>
      `${hit} ${kind.replace(/Damage$/i, "damage")} on impact and ${more} more over ${time}.`,
  );
export const said = (text: string) => ended(joined(singular(text)));

/** Numbers without a measure, which tell a player nothing by themselves. Two of them tell which one is stronger. */
const VAGUE = new Set(["Knockback", "Relationship"]);
export const isPictured = ({ label }: Measure) => !VAGUE.has(label);
/** The effects of an item in words, where the game has only such a number for them. */
function pictured(effects: readonly EffectLine[]): EffectLine[] {
  const isWind = effects.some(({ text }) => /\bblow targets away\b/.test(text));
  return effects.flatMap(({ when, text }) => {
    const words = text
      .replace(
        /Applies [\d.]+(?: to [\d.]+)? Knockback(?: on (?:Touch|Hit))?\.?/,
        isWind ? "" : "Pushes the target away.",
      )
      .replace(
        /Raises the relationship of the target by [\d.]+(?: to [\d.]+)?/,
        "Makes the target like you more",
      )
      .trim();
    return words === "" ? [] : [{ when, text: words }];
  });
}

/**
 * The effects of an item with one line for everything that the same thing sets off. An item with one attack doesn't
 * say that it is the first of two.
 */
export function linesOf(given: readonly EffectLine[]): EffectLine[] {
  const effects = pictured(given);
  const hasSecond = effects.some(({ when }) => when === "Secondary");
  const lines: EffectLine[] = [];
  for (const { when: given, text: written } of effects) {
    const [when, text] = [given === "Primary" && !hasSecond ? null : given, said(written)];
    const last = lines.at(-1);
    if (when !== null && last?.when === when)
      lines[lines.length - 1] = { when, text: `${last.text} ${text}` };
    else lines.push({ when, text });
  }
  return lines;
}

/**
 * One text for several strengths of an effect, such as "Deals 6 to 14 Damage on Hit." Texts that differ in their
 * words stay apart, and the first one stands for them.
 */
export function merged(texts: readonly string[]): string {
  const [first = ""] = texts;
  const same = texts.filter((text) => shapeOf(text) === shapeOf(first));
  const numbers = same.map((text) => text.match(NUMBER) ?? []);
  let at = 0;
  const text = first.replace(NUMBER, (own, offset: number) => {
    const all = numbers.map((row) => row[at]!);
    at++;
    if (new Set(all).size === 1) return own;
    const ends = all.flatMap(endsOf).toSorted((a, b) => a - b);
    const sign = own.startsWith("+") ? "+" : "";
    const unit = own.endsWith("%") ? "%" : "";
    const [least, most] = [`${sign}${ends[0]!}${unit}`, `${sign}${ends.at(-1)!}${unit}`];
    // "up to Level 5 to 15" would say it twice.
    if (/\bup to (?:Level )?$/.test(first.slice(0, offset))) return most;
    return `${least} to ${most}`;
  });
  return said(text.replace(/\b(to \d+(?:\.\d+)?) second\b/g, "$1 seconds"));
}

const PLAIN = /\d[\d,]*(?:\.\d+)?/g;
/** The same for our own phrases, such as `26 Frost damage, 2.9 of it over time`, with the lowest and the highest of each number. Null when their words differ. */
export function overAll(texts: readonly string[]): string | null {
  const [first = ""] = texts;
  if (new Set(texts.map((text) => text.replace(PLAIN, "#"))).size > 1) return null;
  const numbers = texts.map((text) => text.match(PLAIN) ?? []);
  const worth = (number: string) => Number(number.replaceAll(",", ""));
  let at = 0;
  return first.replace(PLAIN, () => {
    const all = numbers.map((row) => row[at]!).toSorted((a, b) => worth(a) - worth(b));
    at++;
    const [least, most] = [all[0]!, all.at(-1)!];
    return least === most ? least : `${least} to ${most}`;
  });
}

/** What the strengths have in common, each text once with the range of its numbers. */
export function shared(castings: readonly (readonly string[])[]): string[] {
  const [first = []] = castings;
  return first.flatMap((text, at) => {
    const texts = castings.flatMap((effects) => effects[at] ?? []);
    const isAlike = texts.length === castings.length && texts.every((other) => shapeOf(other) === shapeOf(text)); // prettier-ignore
    return isAlike ? [merged(texts)] : [];
  });
}

/** One number that grows with the strength of a spell, such as `Agility` with `+1`. */
export interface Measure {
  label: string;
  value: string;
}
/** How many creatures one cast brings. */
export const SUMMONED = "Number summoned";
/** The most that one hit of a creature takes. */
export const PER_HIT = "Damage per hit";
const sentenceCase = (words: string) => words.charAt(0) + words.slice(1).toLowerCase();
const bareOf = (value: string) => value.replace(/^\+/, "");
/** `+1 Agility`, `15% harder to see` or `for 60 s`. */
export function phraseOf({ label, value }: Measure): string {
  if (label === "Duration") return `for ${value}`;
  if (label === PER_HIT) return `hits for ${value}`;
  if (label === SUMMONED) return value === "1" ? "" : `${value} at once`;
  if (label === "Relationship") return `likes you ${bareOf(value)} points more`;
  return `${value} ${/^\p{Lu}\p{Ll}+$/u.test(label) && value.startsWith("+") ? label : label.toLowerCase()}`;
}
/** What a spell does with its numbers: `Makes a target run away for 8 s`, or `Summons a Snorf, 53 health, for 7 s`. */
export function withNumbers(does: string, measures: readonly Measure[]): string {
  const isTime = ({ label }: Measure) => label === "Duration";
  const liking = measures.find(({ label }) => label === "Relationship");
  if (liking && / likes you more\.?$/.test(does))
    return withNumbers(does.replace(/ more\.?$/, ` ${bareOf(liking.value)} points more`), measures.filter((each) => each !== liking)); // prettier-ignore
  const told = [does.replace(/\.$/, ""), ...measures.filter((each) => !isTime(each)).map(phraseOf)].filter(Boolean); // prettier-ignore
  const times = measures.filter(isTime).map(phraseOf);
  return [told.join(", "), ...times].join(told.length > 1 ? ", " : " ");
}
/** What a number means, by the words before and after it. */
function measureOf(before: string, given: string, after: string): Measure | null {
  const number = given.replace(/\d{4,}/g, (digits) => grouped(Number(digits)));
  const digits = number.replace(/^[+-]/, "");
  const points = /(?:the (\p{L}+(?: \p{L}+)*)|every) (?:attribute|skill)(?: of the target)? by $/u.exec(before); // prettier-ignore
  if (points) return { label: points[1] ?? "Every attribute", value: `+${digits}` };
  const more = /(?:^|\. )(Increases|Reduces|Raises) (\p{L}+(?: \p{L}+)*?)(?: on the target)? by $/u.exec(before); // prettier-ignore
  if (more && !/relationship/.test(more[2]!)) return { label: sentenceCase(more[2]!), value: `${more[1] === "Reduces" ? "-" : "+"}${digits}` }; // prettier-ignore
  const health = /(?:^|\. )Restores? $/.exec(before) && /^ (\p{L}+)/u.exec(after);
  if (health) return { label: `${health[1]!} restored`, value: digits };
  if (/up to Level $/.test(before)) return { label: "Up to level", value: digits };
  if (/relationship of the target by $/.test(before))
    return { label: "Relationship", value: `+${digits}` };
  if (/Stamina by $/.test(before)) return { label: "Stamina", value: `-${digits}` };
  if (/footsteps by $/i.test(before)) return { label: "Quieter", value: digits };
  if (/^ less (?:visually )?detectable/.test(after))
    return { label: "Harder to see", value: digits };
  if (/^ seconds?\b/.test(after)) return { label: "Duration", value: `${digits} s` };
  if (/^ ?Summons $/.test(before)) return { label: SUMMONED, value: digits };
  const what = /^ ((?:\p{L}+ )?(?:Damage(?: Protection)?|Resistance|Health|Knockback))\b( on impact| over)?/iu.exec(after); // prettier-ignore
  if (!what) return null;
  const isSpread = / Damage$/i.test(what[1]!) && (what[2] === " over" || /^ \p{L}+ Damage and reduces/u.test(after)); // prettier-ignore
  const label = what[1]!.charAt(0) + what[1]!.slice(1).toLowerCase();
  return { label: isSpread ? `${label} over time` : label, value: number };
}
/** Whether each number of a row has a name of its own, as the columns of a table need. */
const isWhole = (row: (Measure | null)[]): row is Measure[] =>
  row.every((one) => one !== null) && new Set(row.map(({ label }) => label)).size === row.length;

/**
 * The numbers in which the strengths of a spell differ, for each strength in the same order. Null when their words
 * differ too, or when a number has no short name.
 */
export function measuresOf(castings: readonly (readonly string[])[]): Measure[][] | null {
  const texts = castings.map((effects) => effects.join(" "));
  if (new Set(texts.map(shapeOf)).size !== 1) return null;
  const numbers = texts.map((text) => [...text.matchAll(NUMBER)]);
  const differing = numbers[0]!.flatMap((_, at) =>
    new Set(numbers.map((row) => row[at]![0])).size > 1 ? [at] : [],
  );
  const rows = texts.map((text, of) =>
    differing.map((at) => {
      const { 0: number, index } = numbers[of]![at]!;
      return measureOf(text.slice(0, index), number, text.slice(index + number.length));
    }),
  );
  return rows.every(isWhole) ? rows : null;
}

/**
 * The numbers of a spell for the table of its versions, the same ones for each. The seconds over which damage goes on
 * stand in the sentence of the spell unless they differ. Null when the versions do different things or when a number
 * that a reader has to know has no short name. `marks` are the same texts from `marked`.
 */
export function numbersOf(
  castings: readonly (readonly string[])[],
  marks: readonly (readonly string[])[],
): Measure[][] | null {
  const moving = [...marks[0]!.join(" ").matchAll(NUMBER)].map(([number]) => / to /.test(number));
  const texts = castings.map((effects) => effects.join(" "));
  if (new Set(texts.map(shapeOf)).size !== 1) return null;
  const found = texts.map((text) =>
    [...text.matchAll(NUMBER)].map(({ 0: number, index }) => ({
      number,
      isLength: /\bover $/.test(text.slice(0, index)),
      measure: measureOf(text.slice(0, index), number, text.slice(index + number.length)),
    })),
  );
  const shown = found[0]!.flatMap(({ isLength, measure }, at) => {
    const isMoving = moving[at] || new Set(found.map((row) => row[at]!.number)).size > 1;
    return isMoving || (measure && !isLength) ? [at] : [];
  });
  const rows = found.map((row) => shown.map((at) => row[at]!.measure));
  return rows.every(isWhole) ? rows : null;
}
/** The text with every number that follows the character as a range, so that a sentence can leave it out. */
export function marked({ text, grows }: GrownText): string {
  let at = 0;
  return text.replace(/\d+(?:\.\d+)?/g, (number) =>
    grows?.numbers[at++] ? `${number} to ${number}` : number,
  );
}

/** What a spell does in one short line, without a first text that only repeats its name. */
export function shortly([first = "", second]: readonly string[]): string {
  const text = /^(?:Casts \p{Lu}|Creates an? )/u.test(first) && second ? second : first;
  return said(text.split(/(?<=\.)\s+/)[0] ?? "");
}
