import type { AwayCondition, Condition } from "./document.ts";
import { UNNAMED } from "./unnamed.ts";

// Where to look for what lies above, below or beside the paths. Things of one place share a row although each lies
// at a height of its own, so a row gives the range.

export function awayCondition(is: AwayCondition["is"], from: number, to = from): AwayCondition {
  const metres = from === to ? `${from} m` : `${from} to ${to} m`;
  const short = `about ${metres} ${is} the paths there`;
  return {
    kind: "away",
    text: `Look ${is === "above" ? "up" : "down"}, ${short}.`,
    short,
    ...UNNAMED,
    is,
    from,
    to,
  };
}

const isAway = (one: unknown): one is AwayCondition =>
  typeof one === "object" && one !== null && "kind" in one && one.kind === "away";

/** Tells rows apart by everything but how high or how far they lie. */
export const sharedKey = (value: unknown): string =>
  JSON.stringify(value, (_, part: unknown) =>
    Array.isArray(part) ? part.filter((one) => !isAway(one)) : part,
  );

/** The conditions of things that share a row. How high they lie stands there only when it is known of all of them. */
export function sharedConditions(all: readonly (readonly Condition[])[]): Condition[] {
  const [first = []] = all;
  const hints = all.flatMap((conditions) => conditions.find(isAway) ?? []);
  const [hint] = hints;
  const isShared = hints.length === all.length && hints.every(({ is }) => is === hint?.is);
  const [from, to] = [Math.min(...hints.map((one) => one.from)), Math.max(...hints.map((one) => one.to))]; // prettier-ignore
  return first.flatMap((one): Condition[] =>
    !isAway(one) ? [one] : isShared ? [awayCondition(one.is, from, to)] : [],
  );
}
