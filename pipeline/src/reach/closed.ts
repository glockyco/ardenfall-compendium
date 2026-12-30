import { FAR } from "./away.ts";
import type { Ground, Part } from "./ground.ts";
import { type Block, blockOver, isBetween, type Point } from "./shapes.ts";
import type { Need } from "./solver.ts";

/** An invisible wall that always stands, or an area that turns everyone back. */
export interface Wall {
  readonly block: Block;
  /** Why nobody gets past it. */
  readonly closes: Need;
}

export interface Land {
  readonly ground: Ground;
  readonly walls: readonly Wall[];
  /** Why nobody gets to a part that lies in an area which turns everyone back. Null for any other. */
  readonly closes: (part: Part) => Need | null;
  /** What it takes to get to a part through the closed door before it. Null for any other. */
  readonly locks: (part: Part) => Need | null;
}

/** What a build does with the ground of one map to which no certain way leads. */
export interface Sorted {
  /** The ground that walls close, with the wall. */
  readonly closed: ReadonlyMap<Part, Need>;
  /** The open ground that no step, jump or drop leads to, such as an island in the air. */
  readonly apart: readonly Part[];
  /** What closes the ground around a spot that has none of its own. Null when nothing does. */
  readonly closing: (spot: Point) => Need | null;
}

/** So far away, any other ground still tells on which side of the walls some ground lies. In metres. */
const AROUND = 500;
/** The ends of two walls that are this close belong to one row. Any others in the game are far apart. In metres. */
const IN_ROW = 20;

/** The invisible walls of one map with the gaps between those of one row. Whoever walks through such a gap still gets past it. */
export function rowsOf(walls: readonly Wall[]): Wall[] {
  const ends = walls.flatMap((wall) => endsOf(wall.block).map((end) => ({ wall, end })));
  const gaps = ends.flatMap(({ wall, end }, at) =>
    ends.slice(at + 1).flatMap((other): Wall[] => {
      const isRow = other.wall !== wall && distance(end.middle, other.end.middle) <= IN_ROW;
      if (!isRow) return [];
      const { low, high } = wall.block;
      const corners = [...end.corners, ...other.end.corners];
      const points = [low, high].flatMap((y) => corners.map((corner) => ({ ...corner, y })));
      return [{ ...wall, block: blockOver(points, false) }];
    }),
  );
  return [...walls, ...gaps];
}

/** Seen from above, in metres. */
const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The two short sides of a wall, seen from above. */
function endsOf({ outline }: Block) {
  return outline
    .map((from, at) => {
      const to = outline[(at + 1) % outline.length] ?? from;
      const middle = { x: (from.x + to.x) / 2, y: from.y, z: (from.z + to.z) / 2 };
      return { corners: [from, to], middle, length: distance(from, to) };
    })
    .sort((a, b) => a.length - b.length)
    .slice(0, 2);
}

/**
 * Tells the ground that the developers have closed from the rest. A row of walls closes an area when the walls,
 * together with the slopes that nobody walks up, lie between it and where a player walks. An opening that a player
 * walks through makes the ground on both sides one, so such an area is never among them. A jump that nobody tried opens
 * nothing here: at the end of a row it would lead over the slope that the developers rely on.
 *
 * It goes on from the certain ground step by step. In each step, a wall counts before a jump to the same ground, and
 * what lies behind a wall takes the ground around it before a jump gets there from elsewhere.
 */
export function sortGround<L extends Land>(
  lands: Iterable<L>,
  isCertain: (land: L, part: Part) => boolean,
  /** The ground behind the doors on some ground that a player walks through to another place. */
  behindDoors: (isOpen: (land: L, part: Part) => boolean) => Iterable<readonly [L, Part]>,
): ReadonlyMap<L, Sorted> {
  const sorting = [...lands].map((land) => new Sorting(land, (part) => isCertain(land, part)));
  const byLand = new Map(sorting.map((one) => [one.land, one]));
  while (sorting.some((one) => one.isOpen)) {
    for (const one of sorting) one.go();
    for (const [land, part] of behindDoors((one, at) => byLand.get(one)?.known.get(at) === null))
      byLand.get(land)?.settle(part, null);
  }
  return new Map(sorting.map((one) => [one.land, one.rest()]));
}

class Sorting<L extends Land> {
  /** What closes a part, or null for an open one. */
  readonly known = new Map<Part, Need | null>();
  /** The rocks through which a wall runs. They lie on both sides, so no jump goes on over them. */
  readonly #both: ReadonlySet<Part>;
  /** What the closed doors ask for. */
  readonly #locked = new Set<Need>();
  #next: Part[] = [];

  constructor(
    readonly land: L,
    private readonly isCertain: (part: Part) => boolean,
  ) {
    const { ground, walls, closes, locks } = land;
    for (let part = 0; part < ground.parts; part++) {
      const by = closes(part);
      if (isCertain(part)) this.settle(part, null);
      // Nothing leads on from there.
      else if (by !== null) this.known.set(part, by);
      else {
        // The mesh has no walls, so a jump out of a locked room only looks as if it worked.
        const lock = locks(part);
        if (lock === null) continue;
        this.#locked.add(lock);
        this.settle(part, lock);
      }
    }
    const under = walls.flatMap(({ block }) => [...ground.within(block)]);
    this.#both = new Set(under.filter((part) => !isCertain(part)));
  }

  get isOpen(): boolean {
    return this.#next.length > 0;
  }

  settle(part: Part, by: Need | null): void {
    if (this.known.has(part)) return;
    this.known.set(part, by);
    this.#next.push(part);
  }

  go(): void {
    const { ground, walls } = this.land;
    const last = Map.groupBy(this.#next, (part) => this.known.get(part) === null);
    this.#next = [];
    const [open, shut] = [last.get(true) ?? [], last.get(false) ?? []];
    for (const part of open) for (const to of ground.walksFrom(part)) this.settle(to, null);
    const steps = open.flatMap((part) => this.#stepsFrom(part));
    for (const { to, wall } of steps)
      if (wall !== null) this.settle(to, walls[wall]?.closes ?? null);
    for (const { to, wall } of steps) if (wall === null) this.settle(to, null);
    for (const part of shut) {
      const by = this.known.get(part) ?? null;
      // A cliff at the edge of a closed area can stand above the open land, so whoever walks there also has to get back.
      for (const to of ground.walksFrom(part))
        if (!this.known.has(to) && [...ground.walksFrom(to)].includes(part)) this.settle(to, by);
      for (const { to, wall } of this.#stepsFrom(part))
        if (wall === null && !this.known.has(to) && !this.#isOutside(ground.pointOf(to), by))
          this.settle(to, by);
    }
  }

  /** Adds what no step leads to, such as a rock in a closed area, which is closed with it. */
  rest(): Sorted {
    const { ground } = this.land;
    const closed = new Map<Part, Need>();
    const apart: Part[] = [];
    for (let part = 0; part < ground.parts; part++) {
      const known = this.known.get(part);
      const by = known === undefined ? this.closing(ground.pointOf(part)) : known;
      if (by !== null) closed.set(part, by);
      else if (known === undefined) apart.push(part);
    }
    return { closed, apart, closing: (spot) => this.closing(spot) };
  }

  /** What closes the ground around a spot, or null when that is open. */
  closing(spot: Point): Need | null {
    const { ground, walls } = this.land;
    const closest = ground.awayFrom(
      spot,
      FAR,
      (part, point) => this.known.has(part) && this.#isFree(point, spot),
    );
    if (closest !== null) {
      const by = this.known.get(closest.part) ?? null;
      return this.#isOutside(spot, by) ? null : by;
    }
    if (walls.length === 0) return null;
    const open = ground.awayFrom(spot, AROUND, (part) => this.known.get(part) === null);
    return walls.find(({ block }) => open && isBetween(block, open.point, spot))?.closes ?? null;
  }

  /**
   * Whether a spot beside a closed area lies on the open side of its walls, because a player surely walks close by
   * without a wall in between. Of a locked room, that says nothing.
   */
  #isOutside(spot: Point, by: Need | null): boolean {
    if (by === null || this.#locked.has(by)) return false;
    const { ground } = this.land;
    const isMeant = (part: Part, point: Point) => this.isCertain(part) && this.#isFree(point, spot);
    return ground.awayFrom(spot, FAR, isMeant) !== null;
  }

  #isFree(point: Point, spot: Point): boolean {
    return !this.land.walls.some(({ block }) => isBetween(block, point, spot));
  }

  #stepsFrom(part: Part): ReturnType<Ground["stepsFrom"]> {
    if (this.#both.has(part)) return [];
    const steps = this.land.ground.stepsFrom(part);
    return steps.filter(({ to, wall }) => wall !== null || !this.#both.has(to));
  }
}
