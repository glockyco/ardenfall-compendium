// Ground that someone keeps to or sees, from above.
import type { Reach } from "../../../../pipeline/src/publish/document.ts";

export type Ring = readonly (readonly [x: number, y: number])[];

/** Whether a spot lies on this ground. An outline goes around it in one direction. */
export function isOn(
  { x, z, radius, corners }: Reach,
  spot: { readonly x: number; readonly z: number },
): boolean {
  if (radius !== null) return Math.hypot(spot.x - x, spot.z - z) <= radius;
  const sides = corners.map((from, at) => {
    const to = corners[(at + 1) % corners.length]!;
    return Math.sign((to.x - from.x) * (spot.z - from.z) - (to.z - from.z) * (spot.x - from.x));
  });
  return sides.every((side) => side >= 0) || sides.every((side) => side <= 0);
}

const STEPS = 48;
/** The edge of the ground, from its first point back to it. */
export function ringOf({ x, z, radius, corners }: Reach): Ring {
  if (radius === null) return [...corners, corners[0]!].map((corner) => [corner.x, corner.z]);
  return Array.from({ length: STEPS + 1 }, (_, at) => {
    const angle = (at / STEPS) * 2 * Math.PI;
    return [x + radius * Math.cos(angle), z + radius * Math.sin(angle)] as const;
  });
}
