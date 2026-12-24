import type { Point } from "./camera.ts";
import type { Box } from "./labels.ts";

/** Where an arrow stands that points at a spot out of sight, and the angle by which it is turned. */
export interface Edge extends Point {
  turn: number;
}

/** The place of the arrow at the edge of the free part of a map. Nothing, when the spot is in sight. */
export function edgeToward({ x, y }: Point, { left, right, top, bottom }: Box): Edge | undefined {
  if (x > left && x < right && y > top && y < bottom) return undefined;
  const at = {
    x: Math.min(Math.max(x, left + 32), right - 32),
    y: Math.min(Math.max(y, top + 32), bottom - 32),
  };
  return { ...at, turn: Math.atan2(y - at.y, x - at.x) };
}
