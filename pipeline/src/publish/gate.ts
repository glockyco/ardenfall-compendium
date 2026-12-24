import { type Audience, byClass, type Reach } from "../reach/reach.ts";
import type { Condition } from "./document.ts";

/**
 * What a page says about how sure something is, or null when the page must not show it. The public site has
 * only what is proven, the protected one marks the rest, and neither has what is cut off.
 */
export function marksFor(reach: Reach, audience: Audience): readonly Condition[] | null {
  return byClass(reach, {
    reachable: () => [],
    unconfirmed: (gap) => (audience === "public" ? null : [mark(gap)]),
    unavailable: () => null,
  });
}

function mark(text: string): Condition {
  return { kind: "unconfirmed", text, short: "Unconfirmed", items: [], factions: [] };
}

export function marksIn(conditions: readonly Condition[]): Condition[] {
  return conditions.filter(({ kind }) => kind === "unconfirmed");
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
