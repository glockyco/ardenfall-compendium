import type { TextMark } from "../../../contract/generated/snapshot.ts";
import { plainText } from "../snapshot/markup.ts";
import type { EffectText } from "./document.ts";

/** A name or line from the game without stray spaces and underscores. Null when nothing is left. */
export function shownText(text: string | null): string | null {
  const shown = plainText(text ?? "")
    .replaceAll("_", " ")
    .replace(/\s+/g, " ")
    .trim();
  return shown === "" ? null : shown;
}

/** An address part: lower case letters and digits with hyphens between the words. */
export function slug(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function listed(words: readonly string[], last: "and" | "or"): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} ${last} ${words.at(-1)}`;
}

const IN_THE_SKY = "High above ";
/** The name of a spot on an island in the sky or a tower. */
export const highAbove = (name: string) => `${IN_THE_SKY}${name}`;
export const isHighAbove = (name: string) => name.startsWith(IN_THE_SKY);

/** Where something is, by the name of a spot: `in Westford`, `north of Westford` or `near Old Mill`. */
export function atPlace(name: string): string {
  return /^(?:Near|High above|[A-Z][a-z]+ of) /.test(name)
    ? `${name.charAt(0).toLowerCase()}${name.slice(1)}`
    : `in ${name}`;
}

/** `a chest`, `an egg` or `an 8% chance`. */
export function withArticle(words: string): string {
  return `${/^(?:[aeio]|u(?!ni)|8|11\b|18\b)/i.test(words) ? "an" : "a"} ${words}`;
}

export function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

export function counted(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** A number as a player reads it, without the noise of 32 bit floats. */
export function rounded(value: number): number {
  return Number(value.toFixed(2));
}

export function percent(share: number): string {
  return `${rounded(share * 100)}%`;
}

/** The pages of a book as the game shows them, without its styles and the marks around names. */
export function bookPages(text: string, marks: readonly TextMark[]): string[] {
  let shown = text;
  for (const { opening, closing, style } of marks) {
    const [open, close] = [opening, closing].map((set) => set.replace(/[\\\]^-]/g, "\\$&"));
    shown = shown.replace(
      new RegExp(`[${open}]([^${close}]*)[${close}]`, "g"),
      (_, words: string) => `${style.before}${words}${style.after}`,
    );
  }
  return shown
    .split("<page>")
    .map((page) =>
      plainText(page)
        .replace(/[ \t]+/g, " ")
        .replace(/ ?\r?\n ?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
    )
    .filter((page) => page !== "");
}

const STAT_LINE = /^[A-Z][A-Za-z ]*: [-\d./]+$/;

export interface GameTooltip {
  /** What the game writes above the description, such as `Shortbow`. */
  readonly type: string | null;
  readonly effects: readonly EffectText[];
}

/**
 * The parts of the tooltip that the running game filled in. The numbers below them are left out, because
 * the facts of the item hold them.
 */
export function readTooltip(
  lines: readonly string[],
  description: string | null,
  hasType: boolean,
): GameTooltip {
  const rest = [...lines];
  while (STAT_LINE.test(rest.at(-1) ?? "")) rest.pop();
  const type = hasType && !(rest[0] ?? "<").includes("<") ? (rest.shift() ?? null) : null;

  const described = new Set((description ?? "").split(/\r?\n/).map((line) => shownText(line)));
  const effects: EffectText[] = [];
  let when: string | null = null;
  for (const line of rest) {
    if (!line.includes("<") && described.has(shownText(line))) continue;
    // The game names a kind of clothing over the line that says what it does.
    if (/^[^.<]+:$/.test(line)) continue;
    const heading = /^<b>(.*?):?<\/b>\s*(.*)$/.exec(line);
    if (heading !== null) when = heading[1] ?? null;
    const text = effectText(heading === null ? line : (heading[2] ?? ""));
    if (text !== null) effects.push({ when, text, grows: null });
  }
  return { type: shownText(type), effects };
}

/** One line of a tooltip, addressed to the player. Null for a line with a place that the game leaves open. */
export function effectText(line: string): string | null {
  // The game can't fill every line. What is left still says what happens.
  const text = shownText(line)?.replace(/ (?:Level|for|by|over) \{\d*\}(?: Seconds)?/g, "") ?? null;
  if (text === null || /\{\d*\}/.test(text)) return null;
  return (
    text
      .replace(/^([+-]\d+) REP$/, "$1 reputation with everyone while you wear it")
      .replace(/\d+\.\d{3,}/g, (number) => String(rounded(Number(number))))
      .replace(/\bfrom Target to Self\b/g, "from the target to you")
      .replace(/\bCasts ([^.]*?) on Self\b/g, "Casts $1 on you")
      .replace(/ (?:for|of|on|from|to) Self\b(?!')/g, "")
      // It is the sum over that time, which the game itself says in newer versions.
      .replace(/^(Restores [\d.]+ \w+) for ([\d.]+ seconds?)/i, "$1 over $2")
      .replace(/\bSelf is\b/g, "you are")
      .replace(/\bSelf's\b/g, "your")
      .replace(/\bSelf\b/g, "you")
      .replace(/\b(?:everyone|others) (?=Target)/g, "")
      .replace(/\bTargeted Location\b/g, "the place you aim at")
      .replace(/\ball Targets\b/g, "all targets")
      .replace(/\bTarget\b/g, "the target")
      .replace(/^the target/, "The target")
      .replace(/\b1 Seconds\b/g, "1 second")
      .replace(/\bSeconds\b/g, "seconds")
      .replace(/\(s\)/g, "s")
  );
}

/** The game's own words with the quotes of a keyboard and without its styles. Null when nothing is left. */
export function said(text: string): string | null {
  const plain = shownText(text)
    ?.replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/<[a-z_]+ = [^>]*>/g, "")
    // The game fills these in while it runs.
    .replace(/[^.!?]*\[[a-z]+(?:[A-Z_]\w*)\][^.!?]*[.!?]*/g, "")
    // What a player does stands between stars.
    .replace(/\*([^*]*)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return plain === undefined || plain === "" ? null : plain;
}

/** The first row for each key. */
export function unique<T>(rows: readonly T[], key: (row: T) => string): T[] {
  const found = new Map<string, T>();
  for (const row of rows) if (!found.has(key(row))) found.set(key(row), row);
  return [...found.values()];
}
