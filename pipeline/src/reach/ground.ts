import type {
  AreaShape,
  Crossing,
  GroundPoint,
  Ground as GroundRow,
} from "../../../contract/generated/snapshot.ts";
import type { Away } from "./away.ts";
import { area, type Block, cutAt, isBetween, type Point, surfaceOf, touch } from "./shapes.ts";

// The numbers of the player are those of the released Demo 0.0.10.91, apart from what is marked as an estimate.

/** The mesh keeps this much room above the ground for whoever walks there, in metres. */
export const BODY = 1.8;
/** Where the eye is, a little below the room above it. This height is our estimate. */
const EYE = 1.7;
/** `PlayerLookat.lookAtDistance` goes from the eye to the surface of a thing. */
const LOOK = 2.8;
/** From the surface of a thing to its middle, which is where a row stands. This is our estimate. */
const HALF_THING = 0.3;
const ARM = LOOK + HALF_THING;
/** How far the mesh ends before an edge or a wall that a player can walk up to, in metres. */
const MESH_ENDS = 0.3;
/** A smaller piece of ground is the top of a table or a crate, and nobody lives on one. In square metres. */
const FLOOR = 4;
/** A larger one is no shelf or roof but open country or the bottom of the sea. In square metres. */
const COUNTRY = 400;
/**
 * The limits of a jump, in metres and seconds. They were measured in the Demo with a new character on boxes
 * in the air: 1.9 up, 2.8 across from a stand and 5.2 with a sprint of 5.5 m/s, while the feet rise 1.63. A
 * drop below 10 costs no health, and a deeper one costs (drop - 10) * 2 + 5.
 *
 * These are the limits of the best character, because ground counts as cut off only when nobody gets there.
 * `StatCalculations.CalculateBaseJumpSpeed` and `CalculateBaseSpeed` give the highest Agility and Athletics
 * 9.3 m/s upward, where a new character has 7.2, and a sprint of 7 m/s. The rise and the height are
 * estimates from there. The mesh ends about 0.3 before an edge, and a jump gets 0.5 further than its time in
 * the air explains.
 *
 * None of it proves that a jump works. The mesh ends in the same way at a ledge, a fence and a wall, and it
 * doesn't show a ceiling, so a jump counts as proven only where the export tested it or with a record of a
 * play.
 */
const JUMP = { up: 3.1, rise: 2.7, speed: 7, edges: 1.1 };
/** `LoadScreenUI` sets 9.8 when a world loads, and the player falls with 1.7 times that. */
const GRAVITY = 16.66;
/** The search for ground to land on ends here, which is as far as a jump with a drop of 10 metres carries. */
const FARTHEST = farAt(-10);
/** A drop of this height leaves a new character half of their 150 health. In metres. */
const DROP = 45;
/** Walls and what the mesh keeps clear of them are thinner than this, in metres. */
const THROUGH_WALL = 5;
/** The mesh of an unchanged place lies within this distance of its older one, in metres. */
const REBAKED = 1;
const TILE = 6;
/** Of points on an edge that are closer than this, one speaks for all. In metres. */
const GRAIN = 2;

/** Ground on which anyone gets from every spot to every other one. */
export type Part = number;

/** A way over a gap or an edge that the player's body fits through. */
interface Tested {
  readonly to: Part;
  /** The areas on the way, by their numbers, without those in which it starts and ends. */
  readonly through: readonly number[];
}

/** A gap or an edge that nobody has tested. */
interface Step {
  readonly to: Part;
  /** The number of the wall that stops everyone on the way. Null when none does. */
  readonly wall: number | null;
}

/** The closest ground to a spot. */
export interface Closest extends Away {
  readonly part: Part;
  readonly point: Point;
}

/** The walkable ground of one map, cut at the outlines of some areas. */
export class Ground {
  /** Corners of all pieces in turn: x, y and z. */
  readonly #corners: Float64Array;
  /** Where the corners of a piece start. It has one entry more than there are pieces. */
  readonly #starts: Uint32Array;
  readonly #parts: Int32Array;
  /** The area that each part lies in, or -1. */
  readonly #areas: Int32Array;
  readonly #sizes: Float64Array;
  /** The lowest corner of each piece. */
  readonly #lows: Float64Array;
  /** Parts that touch at the outline of an area. */
  readonly #borders = new Map<Part, Set<Part>>();
  readonly #tested = new Map<Part, Tested[]>();
  readonly #steps = new Map<Part, readonly Step[]>();
  readonly #pieces: Uint32Array;
  readonly #pieceStarts: Uint32Array;
  readonly #tiles: Tiles;
  /** Pieces with an edge at which the ground ends. */
  readonly #rim: Uint8Array;

  constructor(
    row: GroundRow,
    areas: readonly Block[],
    private readonly walls: readonly Block[],
    crossings: readonly Crossing[],
  ) {
    const { vertices, triangles, links } = row;
    const total = triangles.length / 3;
    const corner = (at: number): Point => {
      const vertex = (triangles[at] ?? 0) * 3;
      return {
        x: (vertices[vertex] ?? 0) / 1000,
        y: (vertices[vertex + 1] ?? 0) / 1000,
        z: (vertices[vertex + 2] ?? 0) / 1000,
      };
    };
    const cut = new Map<number, Piece[]>();
    for (const [number, block] of areas.entries()) {
      const [west, east] = [block.west * 1000, block.east * 1000];
      const [south, north] = [block.south * 1000, block.north * 1000];
      for (let triangle = 0; triangle < total; triangle++) {
        const at = triangle * 3;
        const [a, b, c] = [
          (triangles[at] ?? 0) * 3,
          (triangles[at + 1] ?? 0) * 3,
          (triangles[at + 2] ?? 0) * 3,
        ];
        const [ax, bx, cx] = [vertices[a] ?? 0, vertices[b] ?? 0, vertices[c] ?? 0];
        if (Math.max(ax, bx, cx) < west || Math.min(ax, bx, cx) > east) continue;
        const [az, bz, cz] = [vertices[a + 2] ?? 0, vertices[b + 2] ?? 0, vertices[c + 2] ?? 0];
        if (Math.max(az, bz, cz) < south || Math.min(az, bz, cz) > north) continue;
        const known = cut.get(triangle) ?? [
          { points: [corner(at), corner(at + 1), corner(at + 2)], area: -1 },
        ];
        const pieces = known.flatMap((piece) => cutPiece(piece, block, number));
        if (cut.has(triangle) || pieces.some((piece) => piece.area !== -1))
          cut.set(triangle, pieces);
      }
    }

    // The pieces of a cut triangle stand behind all others, and the triangle itself keeps an empty place.
    const added = [...cut].flatMap(([triangle, pieces]) =>
      pieces.map((piece) => ({ ...piece, triangle })),
    );
    const count = total + added.length;
    this.#starts = new Uint32Array(count + 1);
    const corners = (total - cut.size) * 3 + added.reduce((n, { points }) => n + points.length, 0);
    this.#corners = new Float64Array(corners * 3);
    const pieceAreas = new Int32Array(count).fill(-1);
    let end = 0;
    const put = ({ x, y, z }: Point): void => {
      this.#corners[end * 3] = x;
      this.#corners[end * 3 + 1] = y;
      this.#corners[end * 3 + 2] = z;
      end++;
    };
    for (let triangle = 0; triangle < total; triangle++) {
      if (!cut.has(triangle)) for (let at = 0; at < 3; at++) put(corner(triangle * 3 + at));
      this.#starts[triangle + 1] = end;
    }
    const piecesOf = new Map<number, number[]>();
    for (const [at, { points, area: number, triangle }] of added.entries()) {
      const piece = total + at;
      points.forEach(put);
      this.#starts[piece + 1] = end;
      pieceAreas[piece] = number;
      const same = piecesOf.get(triangle);
      if (same === undefined) piecesOf.set(triangle, [piece]);
      else same.push(piece);
    }

    const roots = new Int32Array(count).map((_, piece) => piece);
    const rootOf = (piece: number): number => {
      let root = piece;
      while (roots[root] !== root) {
        roots[root] = roots[roots[root] ?? root] ?? root;
        root = roots[root] ?? root;
      }
      return root;
    };
    const borders: [number, number][] = [];
    const join = (a: number, b: number): void => {
      if (pieceAreas[a] === pieceAreas[b]) roots[rootOf(b)] = rootOf(a);
      else borders.push([a, b]);
    };
    const joinTouching = (some: readonly number[], others: readonly number[]): void => {
      for (const a of some)
        for (const b of others) if (a !== b && touch(this.#points(a), this.#points(b))) join(a, b);
    };
    for (const pieces of piecesOf.values()) joinTouching(pieces, pieces);
    // Of three edges, each has one neighbour, or several across the border of a tile of the mesh.
    const inner = new Uint8Array(count);
    const crossing = new Uint8Array(count);
    for (let at = 0; at < links.length; at += 2) {
      const [a, b] = [links[at] ?? 0, links[at + 1] ?? 0];
      const [cutA, cutB] = [piecesOf.get(a), piecesOf.get(b)];
      if (cutA === undefined && cutB === undefined) {
        join(a, b);
        if (shareAnEdge(triangles, a, b)) {
          inner[a] = (inner[a] ?? 0) + 1;
          inner[b] = (inner[b] ?? 0) + 1;
        } else crossing[a] = crossing[b] = 1;
      } else joinTouching(cutA ?? [a], cutB ?? [b]);
    }
    this.#rim = inner.map((neighbours, piece) => (neighbours + (crossing[piece] ?? 0) < 3 ? 1 : 0));

    const numbers = new Map<number, Part>();
    this.#parts = new Int32Array(count).fill(-1);
    for (let piece = 0; piece < count; piece++) {
      if (this.#starts[piece] === this.#starts[piece + 1]) continue;
      const root = rootOf(piece);
      const part = numbers.get(root) ?? numbers.size;
      numbers.set(root, part);
      this.#parts[piece] = part;
    }
    this.#areas = new Int32Array(numbers.size);
    for (const [root, part] of numbers) this.#areas[part] = pieceAreas[root] ?? -1;
    for (const [a, b] of borders) {
      const [one, other] = [this.#parts[a] ?? 0, this.#parts[b] ?? 0];
      for (const [from, to] of [
        [one, other],
        [other, one],
      ] as const) {
        const known = this.#borders.get(from);
        if (known === undefined) this.#borders.set(from, new Set([to]));
        else known.add(to);
      }
    }

    const partAt = ({ triangle, x, y, z }: GroundPoint): Part => {
      if (triangle < 0 || triangle >= total)
        throw new Error(`A crossing names triangle ${triangle}, and the ground has ${total}.`);
      let [best, closest] = [triangle, Infinity];
      for (const piece of piecesOf.get(triangle) ?? []) {
        const point = this.#nearest(piece, x, z);
        const far = Math.hypot(point.x - x, point.y - y, point.z - z);
        if (far < closest) [best, closest] = [piece, far];
      }
      return this.#parts[best] ?? -1;
    };
    for (const { from, to, rise, result } of crossings) {
      if (result !== "clear" || rise < -DROP) continue;
      const [start, end] = [partAt(from), partAt(to)];
      if (start === end || start === -1 || end === -1) continue;
      const ends = [this.areaOf(start), this.areaOf(end)];
      const through = areas.flatMap((block, number) =>
        !ends.includes(number) && isPassed(block, from, to) ? [number] : [],
      );
      const known = this.#tested.get(start) ?? [];
      if (known.some((way) => way.to === end && way.through.length === 0)) continue;
      this.#tested.set(start, [...known, { to: end, through }]);
    }

    this.#sizes = new Float64Array(numbers.size);
    this.#pieceStarts = new Uint32Array(numbers.size + 1);
    for (let piece = 0; piece < count; piece++) {
      const part = this.#parts[piece] ?? -1;
      if (part === -1) continue;
      this.#sizes[part] = (this.#sizes[part] ?? 0) + this.#size(piece);
      this.#pieceStarts[part + 1] = (this.#pieceStarts[part + 1] ?? 0) + 1;
    }
    for (let part = 0; part < numbers.size; part++) {
      this.#pieceStarts[part + 1] =
        (this.#pieceStarts[part + 1] ?? 0) + (this.#pieceStarts[part] ?? 0);
    }
    this.#pieces = new Uint32Array(this.#pieceStarts[numbers.size] ?? 0);
    const next = this.#pieceStarts.slice();
    for (let piece = 0; piece < count; piece++) {
      const part = this.#parts[piece] ?? -1;
      if (part === -1) continue;
      this.#pieces[next[part] ?? 0] = piece;
      next[part] = (next[part] ?? 0) + 1;
    }
    this.#lows = new Float64Array(count).map((_, piece) =>
      Math.min(...this.#points(piece).map(({ y }) => y)),
    );
    this.#tiles = new Tiles(this.#corners, this.#starts);
  }

  get parts(): number {
    return this.#areas.length;
  }

  /** The area that a part lies in, by its number, or -1. */
  areaOf(part: Part): number {
    return this.#areas[part] ?? -1;
  }

  /** The parts on the other side of the outline of an area. */
  bordersOf(part: Part): Iterable<Part> {
    return this.#borders.get(part) ?? [];
  }

  /** The part with everything that anyone walks to from it, through any area and any door. */
  walkedFrom(part: Part): ReadonlySet<Part> {
    // A set also visits what is added while it is walked.
    const seen = new Set([part]);
    for (const at of seen) for (const to of this.bordersOf(at)) seen.add(to);
    return seen;
  }

  /** The parts to which someone gets from here in one go, through any area and any door. */
  *walksFrom(part: Part): Iterable<Part> {
    yield* this.bordersOf(part);
    for (const { to } of this.testedFrom(part)) yield to;
  }

  /** The ways over a gap or an edge from here that the export found clear. */
  testedFrom(part: Part): Iterable<Tested> {
    return this.#tested.get(part) ?? [];
  }

  /** The parts that a jump, a climb or a drop from here could lead to, whether or not it works. */
  stepsFrom(part: Part): readonly Step[] {
    const known = this.#steps.get(part);
    if (known !== undefined) return known;
    const found = new Map<Part, number | null>();
    // One way without a wall is enough.
    const isWanted = (to: Part) => to !== part && found.get(to) !== null;
    const visit = (to: Part, wall: number | null): void => {
      if (wall === null || !found.has(to)) found.set(to, wall);
    };
    const tried = new Set<number>();
    for (let at = this.#pieceStarts[part] ?? 0; at < (this.#pieceStarts[part + 1] ?? 0); at++) {
      const piece = this.#pieces[at] ?? 0;
      if (this.#rim[piece] === 0) continue;
      for (const from of this.#edgePoints(piece)) {
        const grain =
          (Math.round(from.x / GRAIN) * 40_009 + Math.round(from.z / GRAIN)) * 4_001 +
          Math.round(from.y / GRAIN);
        if (tried.has(grain)) continue;
        tried.add(grain);
        this.#stepAt(from, isWanted, visit);
      }
    }
    const steps = [...found].map(([to, wall]) => ({ to, wall }));
    this.#steps.set(part, steps);
    return steps;
  }

  #stepAt(
    from: Point,
    isWanted: (to: Part) => boolean,
    visit: (to: Part, wall: number | null) => void,
  ): void {
    const near = this.#wallsNear(from, FARTHEST);
    const behind = near.length === 0 ? 0 : THROUGH_WALL;
    const far = FARTHEST + behind;
    this.#tiles.around(from.x, from.z, far, (piece) => {
      const to = this.#parts[piece] ?? -1;
      if ((this.#lows[piece] ?? 0) - from.y > JUMP.up || !isWanted(to)) return;
      const target = this.#nearest(piece, from.x, from.z);
      if (target.y - from.y > JUMP.up) return;
      const distance = Math.sqrt((target.x - from.x) ** 2 + (target.z - from.z) ** 2);
      const carries = farAt(target.y - from.y);
      if (distance > carries + behind) return;
      const wall = near.find((number) => {
        const block = this.walls[number];
        return block !== undefined && isBetween(block, from, target);
      });
      if (wall !== undefined) visit(to, wall);
      else if (distance <= carries) visit(to, null);
    });
  }

  /** The numbers of the walls whose rectangle comes this close to a point. */
  #wallsNear({ x, z }: Point, far: number): number[] {
    const near: number[] = [];
    for (const [number, { west, east, south, north }] of this.walls.entries()) {
      if (x >= west - far && x <= east + far && z >= south - far && z <= north + far)
        near.push(number);
    }
    return near;
  }

  /** The part under a spot, or the closest one that has it within reach. */
  under(spot: Point): Part | null {
    return this.around(spot)[0] ?? null;
  }

  /** The closest ground that is meant, and how far a spot is from it. Null when none lies within a distance. */
  awayFrom(
    { x, y, z }: Point,
    far: number,
    isMeant: (part: Part, point: Point) => boolean,
  ): Closest | null {
    let best: Closest | null = null;
    let closest = Infinity;
    this.#tiles.around(x, z, far, (piece) => {
      const part = this.#parts[piece] ?? -1;
      const point = this.#nearest(piece, x, z);
      const away = { aside: Math.hypot(point.x - x, point.z - z), up: y - point.y, part, point };
      const distance = Math.hypot(away.aside, away.up);
      if (away.aside > far || distance >= closest || !isMeant(part, point)) return;
      [best, closest] = [away, distance];
    });
    return best;
  }

  /** Whether a spot has country above it and no ground below, such as a thing under the bottom of the sea. */
  isBuried({ x, y, z }: Point): boolean {
    let [isBelow, isAbove] = [false, false];
    this.#tiles.around(x, z, 0, (piece) => {
      const point = this.#nearest(piece, x, z);
      if (point.x !== x || point.z !== z) return;
      if (point.y <= y + 1) isBelow = true;
      else if ((this.#sizes[this.#parts[piece] ?? -1] ?? 0) >= COUNTRY) isAbove = true;
    });
    return isAbove && !isBelow;
  }

  /** Some point of a part. */
  pointOf(part: Part): Point {
    return this.#point(this.#starts[this.#pieces[this.#pieceStarts[part] ?? 0] ?? 0] ?? 0);
  }

  /** Which of some parts within an arm's reach comes closest to any of some points, in any direction. */
  closestTo(points: readonly Point[], parts: readonly Part[]): Part | undefined {
    let closest: Part | undefined;
    let least = Infinity;
    for (const { x, y, z } of points) {
      this.#tiles.around(x, z, ARM + EYE, (piece) => {
        const part = this.#parts[piece] ?? -1;
        if (!parts.includes(part)) return;
        const point = this.#nearest(piece, x, z);
        const far = Math.hypot(point.x - x, point.y - y, point.z - z);
        if (far < least) [closest, least] = [part, far];
      });
    }
    return closest;
  }

  /** Whether no ground lies within a distance of a spot, in any direction. */
  isFarFrom({ x, y, z }: Point, far: number): boolean {
    let isFar = true;
    this.#tiles.around(x, z, far, (piece) => {
      const point = this.#nearest(piece, x, z);
      if (Math.hypot(point.x - x, point.y - y, point.z - z) <= far) isFar = false;
    });
    return isFar;
  }

  /** The part that has ground at a point, give or take what baking the same mesh again changes. */
  at(point: Point): Part | null {
    let best: { readonly part: Part; readonly far: number } | null = null;
    this.#tiles.around(point.x, point.z, REBAKED, (piece) => {
      const { x, y, z } = this.#nearest(piece, point.x, point.z);
      const far = Math.hypot(x - point.x, y - point.y, z - point.z);
      if (far <= REBAKED && far < (best?.far ?? Infinity))
        best = { part: this.#parts[piece] ?? -1, far };
    });
    return (best as { readonly part: Part } | null)?.part ?? null;
  }

  /**
   * The parts from which someone reaches a spot, the closest first. What stands on a floor of its own is
   * out of reach from any other floor, because a wall or a ceiling can lie between. What has open country above it and
   * no ground below lies buried, such as a pearl under the bottom of the sea.
   */
  around(spot: Point): Part[] {
    return this.#within(spot, ARM, 0);
  }

  #within(spot: Point, arm: number, closer: number): Part[] {
    const found = new Map<Part, { readonly far: number; readonly y: number }>();
    let floor: { readonly part: Part; readonly y: number } | null = null;
    let isUnder = false;
    this.#tiles.around(spot.x, spot.z, arm + closer, (piece) => {
      const part = this.#parts[piece] ?? -1;
      const { x, y, z } = this.#nearest(piece, spot.x, spot.z);
      const far = Math.hypot(x - spot.x, z - spot.z);
      if (far === 0 && y > spot.y + 1 && y <= spot.y + arm && (this.#sizes[part] ?? 0) >= COUNTRY)
        isUnder = true;
      if (
        far === 0 &&
        y <= spot.y + 0.5 &&
        (this.#sizes[part] ?? 0) >= FLOOR &&
        y > (floor?.y ?? -Infinity)
      )
        floor = { part, y };
      if (Math.hypot(Math.max(0, far - closer), spot.y - y - EYE) > arm) return;
      if (far >= (found.get(part)?.far ?? Infinity)) return;
      if (this.walls.some((wall) => isBetween(wall, { x, y, z }, spot))) return;
      found.set(part, { far, y });
    });
    const own = floor as { readonly part: Part; readonly y: number } | null;
    if (own !== null && spot.y - own.y <= arm + EYE) return [own.part];
    if (own === null && isUnder && closer === 0) return [];
    return [...found].sort(([, a], [, b]) => a.far - b.far).map(([part]) => part);
  }

  /** The parts from which someone touches any side of a thing. */
  aroundShapes(shapes: readonly AreaShape[]): Part[] {
    return [
      ...new Set(
        shapes.flatMap(surfaceOf).flatMap((point) => this.#within(point, LOOK, MESH_ENDS)),
      ),
    ];
  }

  /** Every piece that comes this close to a spot, seen from above, for the map. */
  piecesNear({ x, z }: Point, far: number): (readonly Point[])[] {
    const found = new Set<number>();
    this.#tiles.around(x, z, far, (piece) => {
      const point = this.#nearest(piece, x, z);
      if (Math.hypot(point.x - x, point.z - z) <= far) found.add(piece);
    });
    return [...found].map((piece) => this.#points(piece));
  }

  /** The parts with ground under the outline of a block, whatever its height. */
  within(block: Block): Set<Part> {
    const parts = new Set<Part>();
    this.#tiles.between(block.west, block.east, block.south, block.north, (piece) => {
      const part = this.#parts[piece] ?? -1;
      if (!parts.has(part) && cutAt(this.#points(piece), block).inside !== null) parts.add(part);
    });
    return parts;
  }

  /** Every piece of some parts, for the map. */
  *shapeOf(parts: Iterable<Part>): Iterable<readonly Point[]> {
    for (const part of parts) {
      for (let at = this.#pieceStarts[part] ?? 0; at < (this.#pieceStarts[part + 1] ?? 0); at++)
        yield this.#points(this.#pieces[at] ?? 0);
    }
  }

  #points(piece: number): Point[] {
    const points: Point[] = [];
    for (let at = this.#starts[piece] ?? 0; at < (this.#starts[piece + 1] ?? 0); at++)
      points.push(this.#point(at));
    return points;
  }

  #point(at: number): Point {
    return {
      x: this.#corners[at * 3] ?? 0,
      y: this.#corners[at * 3 + 1] ?? 0,
      z: this.#corners[at * 3 + 2] ?? 0,
    };
  }

  #size(piece: number): number {
    const corners = this.#corners;
    const [start, end] = [this.#starts[piece] ?? 0, this.#starts[piece + 1] ?? 0];
    let sum = 0;
    for (let at = start, last = end - 1; at < end; last = at++) {
      sum +=
        (corners[last * 3] ?? 0) * (corners[at * 3 + 2] ?? 0) -
        (corners[at * 3] ?? 0) * (corners[last * 3 + 2] ?? 0);
    }
    return Math.abs(sum) / 2;
  }

  /** The corners, and more points on a long edge. */
  *#edgePoints(piece: number): Iterable<Point> {
    const points = this.#points(piece);
    for (const [at, a] of points.entries()) {
      const b = points[(at + 1) % points.length] ?? a;
      const parts = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
      for (let step = 0; step < parts; step++) {
        const share = step / parts;
        yield {
          x: a.x + share * (b.x - a.x),
          y: a.y + share * (b.y - a.y),
          z: a.z + share * (b.z - a.z),
        };
      }
    }
  }

  /** The point of a piece that is closest to a spot, seen from above. */
  #nearest(piece: number, x: number, z: number): Point {
    const corners = this.#corners;
    const [start, end] = [this.#starts[piece] ?? 0, this.#starts[piece + 1] ?? 0];
    let [bestX, bestY, bestZ, best] = [0, 0, 0, Infinity];
    let [left, right] = [true, true];
    for (let at = start, last = end - 1; at < end; last = at++) {
      const [ax, ay, az] = [
        corners[last * 3] ?? 0,
        corners[last * 3 + 1] ?? 0,
        corners[last * 3 + 2] ?? 0,
      ];
      const [dx, dy, dz] = [
        (corners[at * 3] ?? 0) - ax,
        (corners[at * 3 + 1] ?? 0) - ay,
        (corners[at * 3 + 2] ?? 0) - az,
      ];
      const turn = dx * (z - az) - dz * (x - ax);
      if (turn < 0) left = false;
      if (turn > 0) right = false;
      const length = dx * dx + dz * dz;
      const share =
        length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length));
      const [px, pz] = [ax + share * dx, az + share * dz];
      const far = (px - x) ** 2 + (pz - z) ** 2;
      if (far < best) [bestX, bestY, bestZ, best] = [px, ay + share * dy, pz, far];
    }
    return left || right
      ? { x, y: this.#heightAt(start, x, z), z }
      : { x: bestX, y: bestY, z: bestZ };
  }

  /** The height of a piece at a spot over it, from its first three corners. */
  #heightAt(start: number, x: number, z: number): number {
    const [a, b, c] = [this.#point(start), this.#point(start + 1), this.#point(start + 2)];
    const whole = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (whole === 0) return a.y;
    const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / whole;
    const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / whole;
    return a.y + u * (b.y - a.y) + v * (c.y - a.y);
  }
}

interface Piece {
  readonly points: readonly Point[];
  readonly area: number;
}

/** The first area that covers a piece keeps it. */
function cutPiece(piece: Piece, block: Block, number: number): Piece[] {
  const heights = piece.points.map(({ y }) => y);
  const isAside = Math.max(...heights) + BODY < block.low || Math.min(...heights) > block.high;
  if (piece.area !== -1 || isAside) return [piece];
  const { outside, inside } = cutAt(piece.points, block);
  return [
    ...outside.map((points) => ({ points, area: -1 })),
    ...(inside === null || area(inside) === 0 ? [] : [{ points: inside, area: number }]),
  ];
}

function shareAnEdge(triangles: readonly number[], a: number, b: number): boolean {
  let shared = 0;
  for (let i = a * 3; i < a * 3 + 3; i++)
    for (let j = b * 3; j < b * 3 + 3; j++) if (triangles[i] === triangles[j]) shared++;
  return shared >= 2;
}

/** Whether someone who jumps from one point to the other gets into a block, with their head or their feet. */
function isPassed(block: Block, from: Point, to: Point): boolean {
  return isBetween({ ...block, low: block.low - BODY - JUMP.rise }, from, to);
}

/** How far a jump carries that ends this much higher, or lower with a negative number. */
function farAt(up: number): number {
  const { rise, speed, edges } = JUMP;
  const falls = Math.min(Math.max(rise - up, 0), rise + 10);
  return edges + speed * (Math.sqrt((2 * rise) / GRAVITY) + Math.sqrt((2 * falls) / GRAVITY));
}

/** Finds the pieces around a spot. */
class Tiles {
  readonly #west: number;
  readonly #south: number;
  readonly #width: number;
  readonly #height: number;
  readonly #starts: Uint32Array;
  readonly #pieces: Uint32Array;

  constructor(corners: Float64Array, pieceStarts: Uint32Array) {
    let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let at = 0; at < corners.length; at += 3) {
      const [x, z] = [corners[at] ?? 0, corners[at + 2] ?? 0];
      if (x < west) west = x;
      if (x > east) east = x;
      if (z < south) south = z;
      if (z > north) north = z;
    }
    [this.#west, this.#south] = [west, south];
    const isEmpty = corners.length === 0;
    this.#width = isEmpty ? 0 : Math.floor((east - west) / TILE) + 1;
    this.#height = isEmpty ? 0 : Math.floor((north - south) / TILE) + 1;
    this.#starts = new Uint32Array(this.#width * this.#height + 1);
    const each = (visit: (tile: number, piece: number) => void): void => {
      for (let piece = 0; piece < pieceStarts.length - 1; piece++) {
        const [start, end] = [pieceStarts[piece] ?? 0, pieceStarts[piece + 1] ?? 0];
        if (start === end) continue;
        let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
        for (let at = start; at < end; at++) {
          const [x, z] = [corners[at * 3] ?? 0, corners[at * 3 + 2] ?? 0];
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (z < z0) z0 = z;
          if (z > z1) z1 = z;
        }
        this.#each(x0, x1, z0, z1, (tile) => visit(tile, piece));
      }
    };
    each((tile) => (this.#starts[tile + 1] = (this.#starts[tile + 1] ?? 0) + 1));
    for (let tile = 1; tile < this.#starts.length; tile++)
      this.#starts[tile] = (this.#starts[tile] ?? 0) + (this.#starts[tile - 1] ?? 0);
    const next = this.#starts.slice();
    this.#pieces = new Uint32Array(this.#starts.at(-1) ?? 0);
    each((tile, piece) => {
      this.#pieces[next[tile] ?? 0] = piece;
      next[tile] = (next[tile] ?? 0) + 1;
    });
  }

  /** Visits some pieces more than once. */
  around(x: number, z: number, far: number, visit: (piece: number) => void): void {
    this.between(x - far, x + far, z - far, z + far, visit);
  }

  between(
    west: number,
    east: number,
    south: number,
    north: number,
    visit: (piece: number) => void,
  ): void {
    this.#each(west, east, south, north, (tile) => {
      for (let at = this.#starts[tile] ?? 0; at < (this.#starts[tile + 1] ?? 0); at++)
        visit(this.#pieces[at] ?? 0);
    });
  }

  #each(
    west: number,
    east: number,
    south: number,
    north: number,
    visit: (tile: number) => void,
  ): void {
    const column = (x: number) => Math.floor((x - this.#west) / TILE);
    const row = (z: number) => Math.floor((z - this.#south) / TILE);
    const [firstColumn, lastColumn] = [
      Math.max(0, column(west)),
      Math.min(this.#width - 1, column(east)),
    ];
    const [firstRow, lastRow] = [Math.max(0, row(south)), Math.min(this.#height - 1, row(north))];
    for (let y = firstRow; y <= lastRow; y++)
      for (let x = firstColumn; x <= lastColumn; x++) visit(y * this.#width + x);
  }
}
