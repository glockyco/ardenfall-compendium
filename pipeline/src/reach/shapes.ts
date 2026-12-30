import type { AreaShape, Edge3 } from "../../../contract/generated/snapshot.ts";

// Everything here is seen from above, because people walk on slopes and floors and never on walls. A shape
// also keeps how far it reaches down and up.

export interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A solid without a dent: its outline from above, against the clock, and its lowest and highest point. */
export interface Block {
  readonly outline: readonly Point[];
  readonly low: number;
  readonly high: number;
  /** The rectangle around the outline. */
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
}

/** A round shape becomes one with this many corners, which lie outside of it. */
const ROUND = 24;
/** Metres below which two edges touch. The mesh keeps whole millimetres, and a cut adds rounding. */
const TOUCHING = 0.02;

export function boxBlock(
  centre: Point,
  { width, height, depth }: { readonly [Side in "width" | "height" | "depth"]: Edge3 },
  anyHeight = false,
): Block {
  const corners: Point[] = [];
  for (const i of [-0.5, 0.5]) {
    for (const j of [-0.5, 0.5]) {
      for (const k of [-0.5, 0.5]) {
        corners.push({
          x: centre.x + i * width.x + j * height.x + k * depth.x,
          y: centre.y + i * width.y + j * height.y + k * depth.y,
          z: centre.z + i * width.z + j * height.z + k * depth.z,
        });
      }
    }
  }
  return blockOver(corners, anyHeight);
}

/** A box that stands straight on the map and reaches up and down without an end. */
export function uprightBlock(centre: Point, width: number, depth: number): Block {
  const [x, y, z] = [
    { x: width, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: depth },
  ];
  return boxBlock(centre, { width: x, height: y, depth: z }, true);
}

export function shapeBlock(shape: AreaShape): Block {
  const { kind, position, radius, width, height, depth, anyHeight } = shape;
  if (kind === "box" || kind === "mesh") {
    if (width === null || height === null || depth === null)
      throw new Error(`A ${kind} needs its three edges.`);
    return boxBlock(position, { width, height, depth }, anyHeight);
  }
  if (radius === null) throw new Error(`A ${kind} needs a radius.`);
  const half = height ?? { x: 0, y: 0, z: 0 };
  const reach = radius / Math.cos(Math.PI / ROUND);
  const points = [-0.5, 0.5].flatMap((end) =>
    Array.from({ length: ROUND }, (_, at): Point[] => {
      const angle = (2 * Math.PI * at) / ROUND;
      const x = position.x + end * half.x + reach * Math.cos(angle);
      const z = position.z + end * half.z + reach * Math.sin(angle);
      const y = position.y + end * half.y;
      return [
        { x, y: y - radius, z },
        { x, y: y + radius, z },
      ];
    }).flat(),
  );
  return blockOver(points, anyHeight);
}

/** Metres between two points on the outside of a shape, and the most of them along one edge. */
const APART = 0.75;
const MOST = 12;

/** Points on the outside of a shape, close enough together to tell from where someone can touch it. */
export function surfaceOf({ position, radius, width, height, depth }: AreaShape): Point[] {
  const round = 2 * (radius ?? 0);
  const none = { x: 0, y: 0, z: 0 };
  // A round shape counts as the box around it.
  const long = height ?? none;
  const length = Math.hypot(long.x, long.y, long.z);
  const grown = (length + round) / (length || 1);
  const edges =
    radius === null
      ? [width ?? none, long, depth ?? none]
      : length === 0
        ? [
            { ...none, x: round },
            { ...none, y: round },
            { ...none, z: round },
          ]
        : [
            { x: long.x * grown, y: long.y * grown, z: long.z * grown },
            ...across(long).map(({ x, y, z }) => ({ x: x * round, y: y * round, z: z * round })),
          ];
  const [a, b, c] = edges.map((edge) => ({
    edge,
    steps: Math.max(1, Math.min(MOST, Math.ceil(Math.hypot(edge.x, edge.y, edge.z) / APART))),
  }));
  if (a === undefined || b === undefined || c === undefined) return [position];
  const points: Point[] = [];
  for (let i = 0; i <= a.steps; i++)
    for (let j = 0; j <= b.steps; j++)
      for (let k = 0; k <= c.steps; k++) {
        const isInside = i % a.steps !== 0 && j % b.steps !== 0 && k % c.steps !== 0;
        if (isInside) continue;
        const [u, v, w] = [i / a.steps - 0.5, j / b.steps - 0.5, k / c.steps - 0.5];
        points.push({
          x: position.x + u * a.edge.x + v * b.edge.x + w * c.edge.x,
          y: position.y + u * a.edge.y + v * b.edge.y + w * c.edge.y,
          z: position.z + u * a.edge.z + v * b.edge.z + w * c.edge.z,
        });
      }
  return points;
}

/** Two directions of length 1 that stand at right angles to an edge and to each other. */
function across({ x, y, z }: Edge3): [Edge3, Edge3] {
  const cross = (p: Edge3, q: Edge3): Edge3 => {
    const [i, j, k] = [p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x];
    const far = Math.hypot(i, j, k);
    return { x: i / far, y: j / far, z: k / far };
  };
  const isUpright = Math.abs(y) > Math.hypot(x, z);
  const one = cross({ x, y, z }, isUpright ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 });
  return [one, cross({ x, y, z }, one)];
}

export function blockOver(points: readonly Point[], anyHeight: boolean): Block {
  const heights = points.map(({ y }) => y);
  const [xs, zs] = [points.map(({ x }) => x), points.map(({ z }) => z)];
  return {
    outline: hull(points),
    low: anyHeight ? -Infinity : Math.min(...heights),
    high: anyHeight ? Infinity : Math.max(...heights),
    west: Math.min(...xs),
    east: Math.max(...xs),
    south: Math.min(...zs),
    north: Math.max(...zs),
  };
}

function hull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  const half = (all: readonly Point[]): Point[] => {
    const kept: Point[] = [];
    for (const point of all) {
      for (;;) {
        const [a, b] = [kept.at(-2), kept.at(-1)];
        if (a === undefined || b === undefined || side(a, b, point) > 1e-9) break;
        kept.pop();
      }
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Above 0 when the point lies to the left of the line from `a` to `b`. */
function side(a: Point, b: Point, point: Point): number {
  return (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x);
}

const pairs = (points: readonly Point[]): (readonly [Point, Point])[] =>
  points.map((point, at) => [point, points[(at + 1) % points.length] ?? point]);

export function isUnder({ outline }: Block, point: Point): boolean {
  return pairs(outline).every(([a, b]) => side(a, b, point) >= 0);
}

/** Whether a straight line from one point to the other passes through the block. */
export function isBetween(block: Block, from: Point, to: Point): boolean {
  const { outline, low, high, west, east, south, north } = block;
  if ((from.y < low && to.y < low) || (from.y > high && to.y > high)) return false;
  if ((from.x < west && to.x < west) || (from.x > east && to.x > east)) return false;
  if ((from.z < south && to.z < south) || (from.z > north && to.z > north)) return false;
  let [first, last] = [0, 1];
  let a = outline.at(-1);
  for (const b of outline) {
    if (a === undefined) return false;
    const start = side(a, b, from);
    const change = side(a, b, to) - start;
    if (change === 0) {
      if (start < 0) return false;
    } else if (change > 0) first = Math.max(first, -start / change);
    else last = Math.min(last, -start / change);
    if (first > last) return false;
    a = b;
  }
  return true;
}

/** Cuts a flat piece of ground at the outline of a block. */
export function cutAt(
  piece: readonly Point[],
  { outline }: Block,
): { readonly outside: Point[][]; readonly inside: Point[] | null } {
  const outside: Point[][] = [];
  let inside = [...piece];
  for (const [a, b] of pairs(outline)) {
    const cut = clip(inside, (point) => -side(a, b, point));
    if (cut !== null) outside.push(cut);
    const rest = clip(inside, (point) => side(a, b, point));
    if (rest === null) return { outside: [[...piece]], inside: null };
    inside = rest;
  }
  return { outside, inside };
}

/** The part where the measure is above 0. Null when next to nothing is. */
function clip(piece: readonly Point[], measure: (point: Point) => number): Point[] | null {
  const kept: Point[] = [];
  for (const [a, b] of pairs(piece)) {
    const [atA, atB] = [measure(a), measure(b)];
    if (atA >= 0) kept.push(a);
    if (atA > 0 !== atB > 0 && atA !== 0 && atB !== 0) {
      const share = atA / (atA - atB);
      kept.push({
        x: a.x + share * (b.x - a.x),
        y: a.y + share * (b.y - a.y),
        z: a.z + share * (b.z - a.z),
      });
    }
  }
  return kept.length >= 3 && area(kept) > 1e-6 ? kept : null;
}

/** In square metres, from above. */
export function area(piece: readonly Point[]): number {
  return Math.abs(pairs(piece).reduce((sum, [a, b]) => sum + a.x * b.z - b.x * a.z, 0)) / 2;
}

/** Whether two pieces share more of an edge than a corner. */
export function touch(one: readonly Point[], other: readonly Point[]): boolean {
  return pairs(one).some(([a, b]) => {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < TOUCHING) return false;
    const along = (point: Point) =>
      ((point.x - a.x) * (b.x - a.x) + (point.z - a.z) * (b.z - a.z)) / length;
    return pairs(other).some(([c, d]) => {
      if (Math.max(Math.abs(side(a, b, c)), Math.abs(side(a, b, d))) / length > TOUCHING)
        return false;
      const [from, to] = [Math.min(along(c), along(d)), Math.max(along(c), along(d))];
      return Math.min(to, length) - Math.max(from, 0) > TOUCHING;
    });
  });
}
