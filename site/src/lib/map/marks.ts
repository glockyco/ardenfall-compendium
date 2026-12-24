import type { Point } from "./camera.ts";

/** How far from a mark a press still counts when it hits none, in pixels. */
const NEAR = 24;

/**
 * The mark that a press means: the one that lies on top there, or else the nearest one close by. The last
 * mark lies on top.
 */
export function markAt<M extends Point>(
  marks: readonly M[],
  press: Point,
  at: (spot: Point) => Point,
  radius: number,
): M | undefined {
  let best: M | undefined;
  let least = NEAR;
  for (const mark of marks) {
    const { x, y } = at(mark);
    const away = Math.hypot(x - press.x, y - press.y);
    if (away <= radius) [best, least] = [mark, 0];
    else if (away < least) [best, least] = [mark, away];
  }
  return best;
}
