import type { Point } from "./camera.ts";
import { pairsWithin, spread } from "./spread.ts";

/** So many marks take too long to part in every frame of a zoom. */
const MANY = 600;

export interface Parting {
  /** How far each mark stands from its spot, in pixels to the right and down. */
  readonly shifts: readonly (readonly [right: number, down: number])[];
  /** The size of the marks compared with a single one. */
  readonly scale: number;
}
interface Room {
  /** The width of a mark, in pixels. */
  readonly size: number;
  /** How far a mark may leave its spot, in pixels. */
  readonly most: number;
  /** The size that marks have where they stand close together. */
  readonly small: number;
}

/**
 * Keeps marks from covering each other. Where many stand close together, they get smaller, and then each leaves its
 * spot as far as it has to. All of it depends on the zoom alone, so nothing moves while a reader drags the map.
 */
export function parting({ size, most, small }: Room) {
  let last: { marks: readonly Point[]; pixels: number; parting: Parting } | undefined;
  return (marks: readonly Point[], pixels: number): Parting => {
    if (last && last.marks === marks && last.pixels === pixels) return last.parting;
    const parting = marks.length > MANY ? none(marks) : partingAt(marks, pixels);
    last = { marks, pixels, parting };
    return parting;
  };

  function partingAt(marks: readonly Point[], pixels: number): Parting {
    const spots = marks.map(({ x, y }) => ({ x: x * pixels, y: -y * pixels }));
    const scale = 1 - (1 - small) * crowdOf(spots);
    const free = spread(spots, size * scale * 0.94);
    const shifts = free.map(({ x, y }, at): [number, number] => {
      const [right, down] = [x - spots[at]!.x, y - spots[at]!.y];
      const share = Math.min(1, most / (Math.hypot(right, down) || 1));
      return [right * share, down * share];
    });
    return { shifts, scale };
  }

  /** From 0 for marks that stand alone to 1 where most have several others within their own width. */
  function crowdOf(spots: readonly Point[]): number {
    if (spots.length === 0) return 0;
    let close = 0;
    for (const [one, other] of pairsWithin(spots, 1.4 * size)) {
      const [a, b] = [spots[one]!, spots[other]!];
      const share = 1.4 - Math.hypot(a.x - b.x, a.y - b.y) / size;
      close += 2 * Math.min(1, Math.max(0, share));
    }
    return Math.min(1, close / spots.length / 2);
  }
}

const none = (marks: readonly Point[]): Parting => ({ shifts: marks.map(() => [0, 0]), scale: 1 });
