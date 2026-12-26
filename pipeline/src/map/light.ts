// The game's light changes a little while it draws one cell after another, so whole cells come out darker than their
// neighbours. The ground runs on across the edge between two cells, and there both have to look alike.

type Colour = readonly [number, number, number];
/** The mean colour of each metre along the four edges of a cell. Null where there is water. */
export interface Edges {
  readonly west: readonly (Colour | null)[];
  readonly east: readonly (Colour | null)[];
  readonly south: readonly (Colour | null)[];
  readonly north: readonly (Colour | null)[];
}
interface Place {
  readonly x: number;
  readonly y: number;
}

/** So many metres inwards count as the edge. */
const DEPTH = 1;
/** Fewer metres of land than this along an edge say nothing about the light. */
const LEAST = 10;
/** The light changes less than this, as a logarithm. A larger step is another ground, such as a cliff. */
const LIGHT = 0.3;
/** How strongly a cell keeps its own light, in metres of edge. Without it, small errors would add up over the map. */
const OWN = 5;
const ROUNDS = 500;

export function edgesOf(pixels: Buffer, wetness: Uint8Array, side: number, metres: number): Edges {
  const step = side / metres;
  const mean = (left: number, top: number): Colour | null => {
    const sum = [0, 0, 0];
    for (let row = top; row < top + step * DEPTH; row++)
      for (let column = left; column < left + step * DEPTH; column++) {
        const at = row * side + column;
        if (wetness[at]! > 0) return null;
        for (let channel = 0; channel < 3; channel++) sum[channel]! += pixels[at * 3 + channel]!;
      }
    const count = (step * DEPTH) ** 2;
    return [sum[0]! / count, sum[1]! / count, sum[2]! / count];
  };
  const last = side - step * DEPTH;
  const along = (of: (at: number) => Colour | null) =>
    Array.from({ length: metres }, (_, at) => of(at * step));
  return {
    west: along((at) => mean(0, at)),
    east: along((at) => mean(last, at)),
    north: along((at) => mean(at, 0)),
    south: along((at) => mean(at, last)),
  };
}

/** The factor for each colour of each cell with which the ground looks alike on both sides of the edges. */
export function levelsOf<P extends Place>(cells: ReadonlyMap<P, Edges>): Map<P, Colour> {
  const at = new Map([...cells.keys()].map((cell) => [`${cell.x}.${cell.y}`, cell]));
  const pairs = [...cells].flatMap(([cell, { east, north }]) => {
    const right = at.get(`${cell.x + 1}.${cell.y}`);
    const above = at.get(`${cell.x}.${cell.y + 1}`);
    return [
      ...(right ? [{ one: cell, other: right, ...stepBetween(east, cells.get(right)!.west) }] : []),
      ...(above
        ? [{ one: cell, other: above, ...stepBetween(north, cells.get(above)!.south) }]
        : []),
    ].filter(({ weight, step }) => weight >= LEAST && step.every((each) => Math.abs(each) < LIGHT));
  });
  const found = new Map([...cells.keys()].map((cell) => [cell, [0, 0, 0]]));
  for (let round = 0; round < ROUNDS; round++)
    for (const [cell, own] of found) {
      const sum = [0, 0, 0];
      let weights = OWN;
      for (const { one, other, step, weight } of pairs) {
        if (one !== cell && other !== cell) continue;
        weights += weight;
        for (let channel = 0; channel < 3; channel++)
          sum[channel]! +=
            weight *
            (one === cell
              ? found.get(other)![channel]! + step[channel]!
              : found.get(one)![channel]! - step[channel]!);
      }
      for (let channel = 0; channel < 3; channel++) own[channel] = sum[channel]! / weights;
    }
  return new Map(
    [...found].map(([cell, [red, green, blue]]) => [
      cell,
      [Math.exp(red!), Math.exp(green!), Math.exp(blue!)],
    ]),
  );
}

/** How much brighter the second side is, as a logarithm for each colour, and over how many metres both show land. */
function stepBetween(one: Edges["west"], other: Edges["west"]): { step: Colour; weight: number } {
  const both = one.flatMap((colour, at) =>
    colour && other[at] ? [[colour, other[at]] as const] : [],
  );
  const median = (channel: 0 | 1 | 2) =>
    both
      .map(([a, b]) => Math.log(Math.max(1, b[channel]) / Math.max(1, a[channel])))
      .toSorted((a, b) => a - b)[both.length >> 1] ?? 0;
  return { step: [median(0), median(1), median(2)], weight: both.length };
}
