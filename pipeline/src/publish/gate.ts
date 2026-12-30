import { byClass, type Reach } from "../reach/reach.ts";
import type { Condition, UnconfirmedCondition } from "./document.ts";
import { UNNAMED } from "./unnamed.ts";

/**
 * What a page says about how sure something is, or null when the page must not show it. No page has what is cut off,
 * and the pages of the Demo have nothing unconfirmed either.
 */
export function marksFor(reach: Reach, onlyProven: boolean): readonly Condition[] | null {
  return byClass(reach, {
    reachable: () => [],
    unconfirmed: (gap) => (onlyProven ? null : [mark(gap)]),
    unavailable: () => null,
  });
}

export const mark = (text: string): UnconfirmedCondition => ({
  kind: "unconfirmed",
  text,
  short: "Unconfirmed",
  ...UNNAMED,
});

export function marksIn(conditions: readonly Condition[]): UnconfirmedCondition[] {
  return conditions.filter((condition) => condition.kind === "unconfirmed");
}

/** One reason is enough, so the first mark speaks for all. */
export function together(...conditions: readonly (readonly Condition[])[]): Condition[] {
  const [first] = marksIn(conditions.flat());
  const others = conditions.flat().filter(({ kind }) => kind !== "unconfirmed");
  return first === undefined ? others : [...others, first];
}

/** Why something is unconfirmed, or null when it isn't. */
export function doubtIn(conditions: readonly Condition[]): string | null {
  return marksIn(conditions)[0]?.text ?? null;
}
