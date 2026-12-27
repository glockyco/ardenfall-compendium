import { factsOf, type Guide } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/** So much of a line of the export still fits into a message. */
const LONGEST = 200;

/** Compares everything that a text rests on with the export. */
export function checkFacts(
  file: string,
  guide: Guide,
  sources: GuideSources,
  problems: string[],
  byHand: string[],
): void {
  for (const { line, where, value } of factsOf(guide)) {
    const at = `${file}, line ${line}`;
    if (where === null) {
      byHand.push(`${at}: ${value}`);
      continue;
    }
    try {
      const lines = sources.at(where, guide.name).map(plain);
      if (!lines.some((one) => holds(one, plain(value))))
        problems.push(`${at}: expected ${value}, ${where} says ${closest(lines, plain(value))}`);
    } catch (error) {
      problems.push(`${at}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

/** Without what the game only uses to lay a text out. */
export const plain = (text: string): string =>
  text
    .replace(/<[^>]*>/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

/** Whole words and numbers only, so that `Aim 3` isn't found in `Aim 30`. */
export function holds(line: string, value: string): boolean {
  const before = /^\w/.test(value) ? "(?<!\\w|\\d[.,])" : "";
  const after = /\w$/.test(value) ? "(?!\\w|[.,]\\d)" : "";
  return new RegExp(`${before}${literal(value)}${after}`).test(line);
}

/** What stands there instead: the same words with other numbers, or else the line that shares the most words. */
function closest(lines: readonly string[], value: string): string {
  if (lines.length === 0) return "nothing";
  const numbers = new RegExp(literal(value).replace(/\d+/g, "\\d+"));
  const same = /\d/.test(value) ? lines.flatMap((line) => numbers.exec(line)?.[0] ?? []) : [];
  if (same.length > 0) return same.join(" or ");
  const wanted = new Set(value.toLowerCase().match(/\w+/g));
  const shared = (line: string) =>
    new Set(
      line
        .toLowerCase()
        .match(/\w+/g)
        ?.filter((word) => wanted.has(word)),
    ).size;
  const [best = ""] = lines.toSorted((a, b) => shared(b) - shared(a));
  return best.length > LONGEST ? `${best.slice(0, LONGEST)}...` : best;
}

const literal = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
