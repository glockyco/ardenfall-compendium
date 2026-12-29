import { type Gap, WAY_THERE } from "../reach/away.ts";
import { type Audience, byClass, type Reach } from "../reach/reach.ts";
import type { Condition, UnconfirmedCondition } from "./document.ts";
import { UNNAMED } from "./unnamed.ts";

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

/** The short form of every doubt that isn't a height or a distance. */
export const UNCONFIRMED = "Unconfirmed";

function mark({ text, about, distance }: Gap): UnconfirmedCondition {
  return { kind: "unconfirmed", text, short: distance ?? UNCONFIRMED, about, ...UNNAMED };
}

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

/** Whether a doubt is the height or the distance of a spot. */
export const isDistance = (condition: Condition): boolean =>
  condition.kind === "unconfirmed" && condition.about === "distance";

/** Whether a doubt is only about the last metres to a spot, such as how high it lies. */
export const isAboutSpot = (doubt: Condition): boolean =>
  doubt.kind === "unconfirmed" && doubt.about !== "way";

/** The same for a whole page. How high one of its spots lies says nothing about the thing itself. */
export function doubtAbout(conditions: readonly Condition[]): string | null {
  const [doubt] = marksIn(conditions);
  if (doubt === undefined) return null;
  return isDistance(doubt) ? WAY_THERE : doubt.text;
}
