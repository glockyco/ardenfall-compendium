import type { Point } from "./camera.ts";
import { pairsWithin } from "./spread.ts";

/** So many marks at one spot still stand side by side. */
const SIDE_BY_SIDE = 3;

/** Several marks of one kind that stand for each other. */
export interface Heap<M> {
  /** The one whose spot the heap keeps, so that it stands where something is. */
  readonly at: M;
  readonly all: readonly M[];
}
interface Rules<M> {
  /** How close two marks have to stand to cover each other, in pixels. */
  readonly reach: number;
  /** What may stand for each other. Undefined for a mark that always stands for itself. */
  readonly groupOf: (mark: M) => string | undefined;
}

/**
 * Gathers marks that would cover each other. More than three of a kind at one spot become a heap, and where several
 * kinds crowd around it, already two. All of it depends on the zoom alone, so nothing changes while a reader drags
 * the map. The order stays.
 */
export function gathered<M extends Point>(
  marks: readonly M[],
  pixels: number,
  { reach, groupOf }: Rules<M>,
): (M | Heap<M>)[] {
  const spots = marks.map(({ x, y }) => ({ x: x * pixels, y: y * pixels }));
  const pairs = pairsWithin(spots, reach).filter(
    ([a, b]) => Math.hypot(spots[a]!.x - spots[b]!.x, spots[a]!.y - spots[b]!.y) < reach,
  );
  if (pairs.length === 0) return [...marks];
  const near = marks.map((): number[] => []);
  for (const [a, b] of pairs) {
    near[a]!.push(b);
    near[b]!.push(a);
  }
  const groups = marks.map(groupOf);
  /** The mark whose heap each is in. */
  const heapOf = new Map<number, number>();
  const gather = (some: readonly number[], least: number) => {
    const own = (at: number) => near[at]!.filter((other) => groups[other] === groups[at] && !heapOf.has(other)); // prettier-ignore
    const sizes = new Map(some.map((at) => [at, own(at).length]));
    for (const at of some.toSorted((a, b) => sizes.get(b)! - sizes.get(a)!)) {
      if (heapOf.has(at) || groups[at] === undefined) continue;
      const all = own(at);
      if (all.length + 1 < least) continue;
      for (const member of [at, ...all]) heapOf.set(member, at);
    }
  };
  const every = marks.map((_, at) => at);
  gather(every, SIDE_BY_SIDE + 1);
  /** How much still stands around a mark. A heap counts as one. */
  const around = (at: number) => new Set(near[at]!.map((other) => heapOf.get(other) ?? other)).size;
  gather(
    every.filter((at) => !heapOf.has(at) && around(at) > SIDE_BY_SIDE),
    2,
  );
  const members = Map.groupBy(heapOf.keys(), (at) => heapOf.get(at)!);
  /** The last mark lies on top, and so does the heap that holds it. */
  const last = new Map([...members].map(([at, all]) => [Math.max(...all), at]));
  return every.flatMap((at): (M | Heap<M>)[] => {
    if (!heapOf.has(at)) return [marks[at]!];
    const heap = last.get(at);
    return heap === undefined
      ? []
      : [{ at: marks[heap]!, all: members.get(heap)!.toSorted((a, b) => a - b).map((each) => marks[each]!) }]; // prettier-ignore
  });
}
export const isHeap = <M extends object>(mark: M | Heap<M>): mark is Heap<M> => "all" in mark;

/** The scale at which marks gather, in few steps, because a zoom draws many frames. */
export const gatheringScale = (pixels: number) => 2 ** (Math.floor(Math.log2(pixels) * 4) / 4);
