import type { AreaShape, Cell, Door, Position, Ref } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { type Away, doubtFrom, FAR, type Hint, hintFrom, WAY_IN, WAY_THERE } from "./away.ts";
import { BODY, Ground, type Part } from "./ground.ts";
import { type Cut, type Reach, reachable, unavailable, unconfirmed } from "./reach.ts";
import { type Land, rowsOf, type Sorted, sortGround, type Wall } from "./closed.ts";
import { all, cut, isIn, type Need, NOTHING, type Reading } from "./solver.ts";
import type { WayThere } from "./plays.ts";
import { type Block, isBetween, isUnder, type Point, uprightBlock } from "./shapes.ts";

/** A way that something other than walking opens: a door, a ride or a step of a quest. */
export interface Passage {
  /** Null for one that brings a player from wherever they are. */
  readonly from: Position | null;
  readonly to: Position;
  readonly need: Need;
  /** What a page says when a player neither walks, jumps nor swims there. */
  readonly way?: WayThere | null;
  /** The door on it that can be closed. Null when anyone may go through at any time. */
  readonly door: Door | null;
  /** Whether a step of a quest or a conversation moves a player, which can be the way back from a scene. */
  readonly isMove: boolean;
}

/** An area of a map that acts on whoever walks in, or a door that stands there. */
export interface Zone {
  readonly block: Block;
  /** What it takes to walk in, and to walk out again. */
  readonly enter: Need;
  readonly leave: Need;
  /** What a spot inside of it is cut off by, whatever ground it stands on. */
  readonly inside: Cut | null;
  /** The door that stands there. Null for an area. */
  readonly door: Door | null;
}

interface AreaOptions {
  readonly passages: readonly Passage[];
  /** By the map. */
  readonly zones: ReadonlyMap<string, readonly Zone[]>;
  /** By the map. */
  readonly walls: ReadonlyMap<string, readonly Wall[]>;
  /** Whether a player gets to all ground that nothing named closes. The Demo knows only proven ground. */
  readonly isOpen: boolean;
}

interface Level extends Land {
  readonly mapId: string;
  /** What the closed doors before some ground ask for. */
  readonly lockedBy: Map<Part, Need>;
  readonly zones: readonly Zone[];
  readonly ways: Map<Part, Reading>;
  /** The ground on which a player can stand once something holds. */
  readonly stops: Map<Part, Need[]>;
  /** What is cut off, by what the first thing on its way would take. */
  readonly cuts: Map<Part, Need>;
  /** The ground that something closes. Empty until the open reading. */
  readonly closed: Map<Part, Need>;
  /** What closes the ground around a spot without any. Null until the open reading. */
  closing: Sorted["closing"] | null;
  /** The open ground that no step leads to. */
  readonly apart: Set<Part>;
}

/** Whether something holds in the reading that is being followed. */
type Holds = (need: Need) => boolean;
type Standing = readonly [Level, Part];

interface Stretch {
  readonly pieces: readonly (readonly Point[])[];
  /** Whether a player gets there. */
  readonly isSure: boolean;
}

/** What the closed doors on the way to some ground ask for. */
interface Toll {
  readonly doors: readonly Door[];
  readonly effort: number;
}
const FREE: Toll = { doors: [], effort: 0 };
/** Whoever is moved may have come there before by the ordinary way, so that one counts where there is one. */
const MOVED: Toll = { doors: [], effort: 1_000_000_000 };

/**
 * Waiting for the hours of a door is easier than its lock, and any number of locks that nobody owns are easier
 * than a crime. A door that only a key opens comes last, because its key can lie behind another door on the way.
 */
function effortOf({ lock, lockedDuring, owners }: Door): number {
  if (lockedDuring !== null) return 1;
  if (!lock.canBePicked) return 1_000_000;
  return owners.length === 0 ? 100 : 10_000;
}

const isHome = (owners: readonly Ref[]): boolean =>
  owners.length > 0 && owners.every(({ kind }) => kind === "person");

const idsOf = (owners: readonly Ref[]): string =>
  owners
    .map(({ id }) => id)
    .sort()
    .join();

function past(toll: Toll, door: Door | null | undefined): Toll {
  if (door == null || toll.doors.includes(door)) return toll;
  return { doors: [...toll.doors, door], effort: toll.effort + effortOf(door) };
}

/** Some ground on a map, such as that around a place. */
export class Region {
  constructor(
    readonly mapId: string,
    readonly blocks: readonly Block[],
  ) {}
}

/** A spot with everything about it that stays the same while the area grows. */
interface Spot {
  readonly fixed: Reach | null;
  readonly level: Level | undefined;
  readonly parts: readonly Part[];
  /** Null outdoors. */
  readonly interior: Cell | null;
}

/**
 * The part of a build in which a player can walk. It starts on the ground of a new character.
 *
 * The proven reading follows only the walkable ground, the jumps and drops that the export found clear, and
 * the ways whose needs hold. The open one adds all ground that no wall, no area and no locked door closes
 * (`closed.ts`). The possible one passes every check that nobody can read, and in the Demo it adds the jumps
 * and drops. `mark` then goes on through walls, through areas that end the game and through closed doors.
 * What only it finds is cut off by the first of them on its way.
 */
/** This far from any ground, a thing belongs to nothing that a player could get to. In metres. */
const NOWHERE = 30;
/** So far around a point of an area, `ObjectInteractionPackage.GoToRandomPointInLocation` looks for ground. In metres. */
const SAMPLED = 5;

export class PlayableArea {
  readonly #levels = new Map<string, Level>();
  /** The interiors that a door or something else leads into. */
  readonly #entered = new Map<string, Reading>();
  readonly #enteredCuts = new Map<string, Need>();
  readonly #waiting: Set<Passage>;
  readonly #spots = new WeakMap<Position | Region, Spot>();
  readonly #beside = new WeakMap<Position, Need | string | null>();
  /** Where someone can touch what stands at a position. */
  readonly #touched: ReadonlyMap<Position, readonly AreaShape[]>;
  /** Who owns what stands at a position. */
  readonly #owners: ReadonlyMap<Position, string>;
  #reading: Reading | null = null;
  #waysThere: Map<Level, Map<Part, WayThere>> | null = null;
  #tolls: Map<Level, Map<Part, Toll>> | null = null;
  #routes: Map<Level, Map<Part, readonly string[]>> | null = null;
  private readonly passages: readonly Passage[];
  /** The reading in which a player gets somewhere. */
  readonly sure: Reading;

  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly cutOf: (need: Need) => Cut | null,
    { passages, zones, walls, isOpen }: AreaOptions,
  ) {
    this.passages = passages;
    this.sure = isOpen ? "open" : "proven";
    this.#touched = touchedAt(loaded);
    const { placedItems, containers } = loaded.snapshot;
    this.#owners = new Map(
      [...placedItems, ...containers].flatMap(({ position, owners }) =>
        isHome(owners) ? [[position, idsOf(owners)] as const] : [],
      ),
    );
    this.#waiting = new Set(passages);
    for (const row of loaded.snapshot.grounds) {
      const own = zones.get(row.map.id) ?? [];
      const here = walls.get(row.map.id) ?? [];
      const turning = own.flatMap(({ inside, block, enter }) => (inside === null ? [] : [{ block, closes: enter }])); // prettier-ignore
      const standing = isOpen ? [...rowsOf(here), ...turning] : here;
      const ground = new Ground(
        row,
        own.map(({ block }) => block),
        standing.map(({ block }) => block),
        loaded.snapshot.crossings.filter(({ map }) => map.id === row.map.id),
      );
      const lockedBy = new Map<Part, Need>();
      this.#levels.set(row.map.id, {
        mapId: row.map.id,
        lockedBy,
        ground,
        zones: own,
        walls: standing,
        closes: (part) => {
          const zone = own[ground.areaOf(part)];
          return zone === undefined || zone.inside === null ? null : zone.enter;
        },
        locks: (part) => lockedBy.get(part) ?? null,
        ways: new Map(),
        stops: new Map(),
        cuts: new Map(),
        closed: new Map(),
        closing: null,
        apart: new Set(),
      });
    }
  }

  /** Tells the closed ground from the open one, once all certain ground is known. */
  #sort(holds: Holds): void {
    const levels = [...this.#levels.values()];
    for (const { ground, zones, ways, lockedBy } of levels)
      for (const [part, way] of ways) {
        const zone = zones[ground.areaOf(part)];
        if (way !== "proven" || zone?.door == null || holds(zone.leave)) continue;
        for (const to of ground.bordersOf(part)) if (!ways.has(to)) lockedBy.set(to, zone.leave);
      }
    const doors = this.passages.flatMap(({ from, to, isMove }) =>
      from === null || isMove || this.#isLeftOut(from) ? [] : [{ from: this.#spot(from), to }],
    );
    const sorted = sortGround(
      levels,
      ({ ways }, part) => ways.get(part) === "proven",
      (isOpen) =>
        doors.flatMap(({ from: { level, parts }, to }) =>
          level !== undefined && parts.some((part) => isOpen(level, part)) ? this.#arrive(to) : [],
        ),
    );
    for (const [level, { closed, apart, closing }] of sorted) {
      level.closing = closing;
      for (const [part, by] of closed) level.closed.set(part, by);
      for (const part of apart) level.apart.add(part);
    }
  }

  /** Goes as far as a reading allows. True when it found something new. */
  grow(reading: Reading, holds: Holds): boolean {
    const open: Standing[] = [];
    let isNew = false;
    const reach = (level: Level, part: Part): void => {
      if (level.ways.has(part)) return;
      level.ways.set(part, reading);
      isNew = true;
      open.push([level, part]);
    };
    if (this.#reading === null) for (const [level, part] of this.#start(holds)) reach(level, part);
    if (this.#reading !== reading && reading !== "proven") {
      if (reading === "open") {
        this.#sort(holds);
        for (const level of this.#levels.values())
          if (!this.#isInterior(level.mapId)) for (const part of level.apart) reach(level, part);
      }
      // What an earlier reading found can lead on with a jump.
      for (const level of this.#levels.values())
        for (const part of level.ways.keys()) open.push([level, part]);
    }
    this.#reading = reading;
    for (;;) {
      for (const level of this.#levels.values()) {
        for (const [part, needs] of level.stops) {
          if (level.ways.has(part)) level.stops.delete(part);
          else if (needs.some(holds)) reach(level, part);
        }
      }
      for (const passage of this.#waiting) {
        const { from, to, need } = passage;
        const isThere =
          from === null || this.reaches(from, reading) || this.#isInside(from, reading);
        if (!isThere || !holds(need) || this.#missing(passage) !== null) continue;
        this.#waiting.delete(passage);
        const { interior } = this.#spot(to);
        if (interior !== null && !this.#entered.has(interior.id)) {
          this.#entered.set(interior.id, reading);
          isNew = true;
        }
        for (const [level, part] of this.#arrive(to)) reach(level, part);
      }
      if (open.length === 0) return isNew;
      // It also walks over what is added on the way.
      for (const [level, part] of open) {
        this.#leave(level, part, reading, (to, need) => {
          if (need === null || holds(need)) reach(level, to);
          else {
            const known = level.stops.get(to) ?? [];
            // One wall is enough, and one area too.
            const isNew = !known.some((one) => one === need || one.kind === need.kind);
            if (isNew || (need.kind !== "cut" && !known.includes(need)))
              level.stops.set(to, [...known, need]);
          }
        });
      }
      open.length = 0;
    }
  }

  /** The interiors on the proven way to some ground that passes the fewest doors, by their ids. */
  wayTo(mapId: string, blocks: readonly Block[], holds: Holds): readonly string[] | null {
    this.#routes ??= this.#findRoutes(holds);
    const level = this.#levels.get(mapId);
    const found = blocks
      .flatMap((block) => [...(level?.ground.within(block) ?? [])])
      .flatMap((part) => (level === undefined ? [] : [this.#routes?.get(level)?.get(part)]))
      .filter((route) => route !== undefined);
    return found.sort((a, b) => a.length - b.length)[0] ?? null;
  }

  /** What a page says about the only way to a spot. Null where a player gets without a record that names one. */
  wayThereOf(position: Position, holds: Holds): WayThere | null {
    this.#waysThere ??= this.#findWaysThere(holds);
    const { level, parts } = this.#spot(position);
    // Ground beside it to which nobody gets says nothing about the way.
    const proven = parts.filter((part) => level?.ways.get(part) === "proven");
    const ways = proven.map((part) => (level && this.#waysThere?.get(level)?.get(part)) ?? null);
    return ways.includes(null) ? null : (ways[0] ?? null);
  }

  /** The proven ground that takes one of the named ways. All ground without one is found first. */
  #findWaysThere(holds: Holds): Map<Level, Map<Part, WayThere>> {
    const found = new Map<Level, Map<Part, WayThere | null>>();
    const open: Standing[] = [];
    const visit = (level: Level, part: Part, way: WayThere | null): void => {
      const known = found.get(level) ?? new Map<Part, WayThere | null>();
      if (known.has(part) || level.ways.get(part) !== "proven") return;
      found.set(level, known.set(part, way));
      open.push([level, part]);
    };
    const spread = (passages: Iterable<Passage>): void => {
      const waiting = new Set(passages);
      for (let isNew = true; isNew;) {
        // It also walks over what is added on the way.
        for (const [level, part] of open) {
          const way = found.get(level)?.get(part) ?? null;
          this.#leave(level, part, "proven", (to, need) => {
            if (need === null || holds(need)) visit(level, to, way);
          });
        }
        open.length = 0;
        for (const { from, to, need, way = null } of waiting) {
          if (!holds(need)) continue;
          let before = way;
          if (from !== null) {
            const { level, parts } = this.#spot(from);
            const known = level && found.get(level);
            const part = parts.find((one) => known?.has(one));
            if (part === undefined) continue;
            before ??= known?.get(part) ?? null;
          }
          for (const [level, part] of this.#arrive(to)) visit(level, part, before);
        }
        isNew = open.length > 0;
      }
    };
    for (const [level, part] of this.#start(holds)) visit(level, part, null);
    spread(this.passages.filter(({ way }) => !way));
    spread(this.passages);
    return new Map(
      [...found].map(([level, ways]) => [
        level,
        new Map([...ways].flatMap(([part, way]) => (way === null ? [] : [[part, way] as const]))),
      ]),
    );
  }

  /**
   * The doors that can be closed on the easiest proven way to a spot, the first one first. The mesh has no walls,
   * so an arm reaches through them, and something else has to say on which side of a door a thing is. The game
   * gives a home and all in it to the same people, so a thing of the owners of the door is behind it. A faction
   * also owns what stands around its houses. For that and for what nobody owns, the closest ground decides.
   */
  doorsBefore(position: Position, holds: Holds): readonly Door[] {
    this.#tolls ??= this.#findTolls(holds);
    return this.#tollAt(position, this.#tolls)?.doors ?? [];
  }

  #tollAt(position: Position, tolls: ReadonlyMap<Level, ReadonlyMap<Part, Toll>>): Toll | null {
    const { level, parts } = this.#spot(position);
    const known = level && tolls.get(level);
    if (level === undefined || known === undefined) return null;
    const { ground, zones } = level;
    // Nobody stands in the door itself.
    const standing = parts.filter(
      (part) => known.has(part) && zones[ground.areaOf(part)]?.door == null,
    );
    const owners = this.#owners.get(position);
    const home = standing.filter((part) =>
      known.get(part)?.doors.some((door) => idsOf(door.owners) === owners),
    );
    const sides = home.length > 0 ? home : standing;
    const middles = this.#touched.get(position)?.map((shape) => shape.position) ?? [position];
    const closest = sides.length > 1 ? ground.closestTo(middles, sides) : sides[0];
    return closest === undefined ? null : (known.get(closest) ?? null);
  }

  /** What all ground that a player gets to asks for at the least. A cheaper way that comes up later replaces the first one. */
  #findTolls(holds: Holds): Map<Level, Map<Part, Toll>> {
    const tolls = new Map<Level, Map<Part, Toll>>();
    const open: [Level, Part, Toll][] = [];
    const visit = (level: Level, part: Part, toll: Toll): void => {
      if (!isIn(level.ways.get(part), this.sure)) return;
      const known = tolls.get(level) ?? new Map<Part, Toll>();
      if (toll.effort >= (known.get(part)?.effort ?? Infinity)) return;
      tolls.set(level, known.set(part, toll));
      open.push([level, part, toll]);
    };
    for (const [level, part] of this.#start(holds)) visit(level, part, FREE);
    const usable = this.passages.filter(({ need }) => holds(need));
    const left = new Map<Level, Set<Part>>();
    // Nobody has tried a jump over a gap, so any way through doors that a player can open comes before it.
    const jump = (): void => {
      for (const [level, known] of tolls) {
        const done = left.get(level) ?? new Set();
        left.set(level, done);
        for (const [part, toll] of [...known]) {
          if (done.has(part)) continue;
          done.add(part);
          const isNew = (to: Part) => !known.has(to);
          this.#step(level, part, isNew, (to, need) => {
            if (need === null || holds(need)) visit(level, to, toll);
          });
        }
      }
    };
    do {
      // It also walks over what is added on the way.
      for (const [level, part, toll] of open) {
        if (tolls.get(level)?.get(part) !== toll) continue;
        const { ground, zones } = level;
        const beyond = past(toll, zones[ground.areaOf(part)]?.door);
        this.#leave(level, part, "proven", (to, need, through) => {
          if (need === null || holds(need))
            visit(
              level,
              to,
              through.reduce((all, number) => past(all, zones[number]?.door), beyond),
            );
        });
      }
      open.length = 0;
      for (const { from, to, door, isMove } of usable) {
        const toll = isMove ? MOVED : from === null ? FREE : this.#tollAt(from, tolls);
        if (toll === null) continue;
        for (const [level, part] of this.#arrive(to)) visit(level, part, past(toll, door));
      }
      if (open.length === 0 && this.sure === "open") jump();
    } while (open.length > 0);
    return tolls;
  }

  #findRoutes(holds: Holds): Map<Level, Map<Part, readonly string[]>> {
    const routes = new Map<Level, Map<Part, readonly string[]>>();
    const visit = (level: Level, part: Part, route: readonly string[], open: Standing[]): void => {
      const known = routes.get(level) ?? new Map<Part, readonly string[]>();
      if (known.has(part) || level.ways.get(part) !== "proven") return;
      routes.set(level, known.set(part, route));
      open.push([level, part]);
    };
    let open: Standing[] = [];
    for (const [level, part] of this.#start(holds)) visit(level, part, [], open);
    const waiting = new Set(this.passages);
    while (open.length > 0) {
      // It also walks over what is added on the way.
      for (const [level, part] of open) {
        const route = routes.get(level)?.get(part) ?? [];
        this.#leave(level, part, "proven", (to, need) => {
          if (need === null || holds(need)) visit(level, to, route, open);
        });
      }
      const next: Standing[] = [];
      const taken: [Position, readonly string[]][] = [];
      for (const passage of waiting) {
        const { from, to, need } = passage;
        if (from === null || !holds(need)) continue;
        const { level, parts } = this.#spot(from);
        const route = parts
          .flatMap((part) => (level === undefined ? [] : [routes.get(level)?.get(part)]))
          .find((one) => one !== undefined);
        if (route === undefined) continue;
        waiting.delete(passage);
        const { interior } = this.#spot(to);
        const isNew = interior !== null && !route.includes(interior.id);
        taken.push([to, isNew ? [...route, interior.id] : route]);
      }
      for (const [to, route] of taken)
        for (const [level, part] of this.#arrive(to)) visit(level, part, route, next);
      open = next;
    }
    return routes;
  }

  /** Finds what is cut off, and by what. */
  mark(holds: Holds): void {
    this.#enteredCuts.clear();
    const open: Standing[] = [];
    const mark = (level: Level, part: Part, by: Need): void => {
      if (level.ways.has(part) || level.cuts.has(part)) return;
      level.cuts.set(part, by);
      open.push([level, part]);
    };
    for (const level of this.#levels.values()) level.cuts.clear();
    for (const level of this.#levels.values()) {
      for (const [part, [need]] of level.stops) if (need !== undefined) mark(level, part, need);
    }
    for (const level of this.#levels.values())
      for (const [part, by] of level.closed) mark(level, part, by);
    const waiting = new Set(this.#waiting);
    for (;;) {
      for (const passage of waiting) {
        const { from, to, need } = passage;
        const missing = this.#missing(passage);
        const before = from === null ? null : this.blockOf(from);
        const isThere =
          from === null || this.reaches(from, "possible") || this.#isInside(from, "possible");
        if (!isThere && before === null && missing === null) continue;
        if (isThere && missing === null && holds(need)) continue;
        waiting.delete(passage);
        const by = missing ?? before ?? need;
        const { interior } = this.#spot(to);
        if (interior !== null && !this.#enteredCuts.has(interior.id))
          this.#enteredCuts.set(interior.id, by);
        for (const [level, part] of this.#arrive(to)) mark(level, part, by);
      }
      if (open.length === 0) return;
      for (const [level, part] of open) {
        const by = level.cuts.get(part);
        if (by !== undefined) this.#leave(level, part, "possible", (to) => mark(level, to, by));
      }
      open.length = 0;
    }
  }

  /** Whether a player gets to a spot in a reading. */
  reaches(position: Position | Region, reading: Reading): boolean {
    const { fixed, level, parts, interior } = this.#spot(position);
    if (fixed !== null) return false;
    if (interior !== null && !isIn(this.#entered.get(interior.id), reading)) return false;
    if (level !== undefined && parts.some((part) => isAt(level, part, reading))) return true;
    // A spot without ground within reach, such as one on a ledge.
    if (parts.length > 0 || position instanceof Region || level === undefined) return false;
    return (
      isIn("open", reading) && this.sure === "open" && this.#besideSpot(level, position) === null
    );
  }

  /** What closes the ground beside a spot that has none, or why nobody can tell. Null when it is open. */
  #besideSpot(level: Level, position: Position): Need | string | null {
    const known = this.#beside.get(position);
    if (known !== undefined) return known;
    const { ground } = level;
    const isFar = ground.awayFrom(position, FAR, () => true) === null;
    const doubt = isFar ? WAY_THERE : ground.isBuried(position) ? UNDER_GROUND : null;
    const found = level.closing?.(position) ?? doubt;
    this.#beside.set(position, found);
    return found;
  }

  /** Whether a player gets to a spot. */
  at(position: Position): Reach {
    const { fixed, level, parts, interior } = this.#spot(position);
    if (fixed !== null) return fixed;
    if (this.reaches(position, this.sure)) {
      return reachable(
        interior === null
          ? "Its ground hangs together with where a new character starts."
          : "Its floor hangs together with a way in.",
      );
    }
    const entered = interior === null ? undefined : this.#entered.get(interior.id);
    const isPossible = this.reaches(position, "possible");
    if (!isPossible) {
      const blocked = this.blockOf(position);
      if (blocked !== null) return this.#cutBy(blocked);
    }
    if (interior !== null && !isIn(entered, this.sure)) return unconfirmed(WAY_IN);
    if (this.sure === "open" && level !== undefined && parts.length === 0) {
      const why = this.#besideSpot(level, position);
      if (typeof why === "string") return unconfirmed(why);
    }
    if (interior === null && level?.ground.isFarFrom(position, NOWHERE) === true)
      return unavailable("It hangs in the air, far from anything to stand on.", null);
    return unconfirmed(this.sure === "open" ? WAY_THERE : doubtFrom(this.#awayFrom(position)));
  }

  /** How far a spot is from the ground to which a certain way leads. Null when that is far or no help. */
  #awayFrom(position: Position): Away | null {
    const { level } = this.#spot(position);
    if (level === undefined) return null;
    return level.ground.awayFrom(position, FAR, (part) => level.ways.get(part) === "proven");
  }

  /** Where a spot lies that no certain way leads to, in words that help to find it. Null when they don't. */
  hintOf(position: Position): Hint | null {
    if (this.sure !== "open" || this.reaches(position, "proven")) return null;
    return this.reaches(position, this.sure) ? hintFrom(this.#awayFrom(position)) : null;
  }

  /** What stops a player on the way to a spot, or null when nothing known does. */
  blockOf(position: Position | Region): Need | null {
    const { fixed, level, parts, interior } = this.#spot(position);
    if (fixed !== null) return fixed.kind === "unavailable" ? cutNeed(fixed.cut) : null;
    if (this.reaches(position, "possible")) return null;
    const [own] = parts.flatMap((part) => level?.cuts.get(part) ?? []);
    const beside =
      level === undefined ||
      parts.length > 0 ||
      position instanceof Region ||
      level.closing === null
        ? null
        : this.#besideSpot(level, position);
    const by = own ?? (beside === null || typeof beside === "string" ? undefined : beside);
    if (by !== undefined || interior === null || this.#entered.has(interior.id)) return by ?? null;
    return this.#enteredCuts.get(interior.id) ?? null;
  }

  #cutBy(need: Need): Reach {
    const by = this.cutOf(need);
    return by === null
      ? unconfirmed("Every known way there needs something from there.")
      : unavailable(by.reason, by.by);
  }

  /** Whether a player gets anywhere into some blocks of a map, or to some spot of an interior. */
  into(where: {
    readonly map: string;
    readonly cell: Cell | undefined;
    readonly blocks: readonly Block[];
  }): Reach {
    const { map, cell, blocks } = where;
    if (cell !== undefined && !cell.inBuild) return leftOut(cell);
    const level = this.#levels.get(map);
    let way: Reading | undefined;
    let by: Need | undefined;
    if (cell !== undefined && this.#isInterior(map)) {
      way = this.#entered.get(cell.id);
      by = this.#enteredCuts.get(cell.id);
    } else if (level !== undefined) {
      const parts = blocks.flatMap((block) => [...level.ground.within(block)]);
      const ways = parts.flatMap((part) => level.ways.get(part) ?? []);
      way = READINGS.find((reading) => ways.includes(reading));
      by = parts.flatMap((part) => level.cuts.get(part) ?? [])[0];
    }
    if (isIn(way, this.sure)) return reachable("A player can walk there.");
    if (way === undefined && by !== undefined) return this.#cutBy(by);
    return unconfirmed(WAY_THERE);
  }

  /**
   * Whether a wall that always stands lies on every straight line to a spot from where a player surely gets.
   * Then a jump or a spell that leads around the walls is the only way there.
   */
  isWalledOff(mapId: string, { x, z }: Point): boolean {
    const level = this.#levels.get(mapId);
    if (level === undefined || level.walls.length === 0) return false;
    for (const piece of this.groundOf(mapId)) {
      const [point] = piece;
      if (point === undefined) continue;
      // The walls reach from the bottom of the sea to far above every jump, so only the plan counts.
      const from = { x, y: point.y, z };
      if (!level.walls.some(({ block }) => isBetween(block, from, point))) return false;
    }
    return true;
  }

  /** The ground of a map that a player can walk on for certain. */
  groundOf(mapId: string): Iterable<readonly Point[]> {
    const level = this.#levels.get(mapId);
    if (level === undefined) return [];
    const parts = [...level.ways].flatMap(([part, way]) => (way === "proven" ? [part] : []));
    return level.ground.shapeOf(parts);
  }

  /** All ground of a map around some spots, whether or not a player gets there. */
  *groundNear(mapId: string, spots: Iterable<Point>, far: number): Iterable<readonly Point[]> {
    const level = this.#levels.get(mapId);
    if (level !== undefined) for (const spot of spots) yield* level.ground.piecesNear(spot, far);
  }

  /** The ground below some spots to which no certain way leads, each connected part with its pieces. */
  groundUnder(mapId: string, spots: readonly Point[]): Stretch[] {
    const level = this.#levels.get(mapId);
    if (level === undefined) return [];
    const parts = new Set(spots.flatMap((spot) => level.ground.under(spot) ?? []));
    return [...parts]
      .filter((part) => level.ways.get(part) !== "proven")
      .map((part) => ({
        pieces: [...level.ground.shapeOf([part])],
        isSure: isAt(level, part, this.sure),
      }));
  }

  /**
   * Whether someone of the game can walk from a spot into an area of the same map. They only use the mesh, so they
   * neither jump nor swim. Null when one of the two has no ground that tells.
   */
  canWalkTo(from: Position, { position, radius, width, depth }: AreaShape): boolean | null {
    const level = this.#levels.get(from.map.id);
    const start = level?.ground.under(from) ?? null;
    if (level === undefined || start === null || position.map.id !== from.map.id) return null;
    const half =
      radius ?? Math.hypot(width?.x ?? 0, width?.z ?? 0, depth?.x ?? 0, depth?.z ?? 0) / 2;
    const size = 2 * (half + SAMPLED);
    const parts = level.ground.within(uprightBlock(position, size, size));
    if (parts.size === 0) return null;
    const walked = level.ground.walkedFrom(start);
    return [...parts].some((part) => walked.has(part));
  }

  /** Whether a player walks at a point for certain, or it only has ground, or not even that. */
  stateOf(mapId: string, point: Point): "walked" | "separate" | null {
    const level = this.#levels.get(mapId);
    const part = level?.ground.at(point) ?? null;
    if (level === undefined || part === null) return null;
    return level.ways.get(part) === "proven" ? "walked" : "separate";
  }

  #start(holds: Holds): Standing[] {
    const { startPosition } = this.loaded.snapshot.balance.characterCreation;
    const start = this.#arrive(startPosition);
    const [[level, part] = []] = start;
    if (level === undefined || part === undefined)
      throw new Error("There is no ground where a new character starts.");
    const zone = level.zones[level.ground.areaOf(part)];
    if (zone !== undefined && zone.inside !== null && !holds(zone.enter))
      throw new Error("A new character starts in an area that ends the game or sends them away.");
    return start;
  }

  /** Visits the ground around a part, with what it takes to get there. Null when it takes nothing. */
  #leave(
    level: Level,
    part: Part,
    reading: Reading,
    /** `through` holds the numbers of the areas that a jump passes. */
    go: (to: Part, need: Need | null, through: readonly number[]) => void,
  ): void {
    const { ground, zones } = level;
    const own = zones[ground.areaOf(part)];
    for (const to of ground.bordersOf(part)) {
      const zone = zones[ground.areaOf(to)];
      go(
        to,
        level.closed.get(to) ??
          all(
            ...(own === undefined ? [] : [own.leave]),
            ...(zone === undefined ? [] : [zone.enter]),
          ),
        [],
      );
    }
    for (const { to, through } of ground.testedFrom(part)) {
      const passed = through.flatMap((number) => zones[number] ?? []);
      go(
        to,
        level.closed.get(to) ??
          all(
            own?.leave ?? NOTHING,
            ...passed.flatMap(({ enter, leave }) => [enter, leave]),
            zones[ground.areaOf(to)]?.enter ?? NOTHING,
          ),
        through,
      );
    }
    if (reading !== "proven")
      this.#step(
        level,
        part,
        (to) => !level.ways.has(to),
        (to, need) => go(to, need, []),
      );
  }

  /** Visits the ground to which a jump, a climb or a drop could lead, whether or not it works. */
  #step(
    { ground, zones, walls, closed }: Level,
    part: Part,
    isWanted: (to: Part) => boolean,
    go: (to: Part, need: Need | null) => void,
  ): void {
    for (const { to, wall } of ground.stepsFrom(part)) {
      if (!isWanted(to)) continue;
      const need = wall === null ? zones[ground.areaOf(to)]?.enter : walls[wall]?.closes;
      go(to, closed.get(to) ?? need ?? null);
    }
  }

  /** Whether anything leads into the interior of a spot, even if no floor shows the way to it. */
  #isInside(position: Position, reading: Reading): boolean {
    const { interior } = this.#spot(position);
    return (
      reading !== "proven" && interior !== null && isIn(this.#entered.get(interior.id), reading)
    );
  }

  /** The end of a passage that the build leaves out. */
  #missing({ from, to }: Passage): Need | null {
    for (const position of [from, to]) {
      const cell = this.loaded.rows.cell.get(position?.cell?.id ?? "");
      if (cell !== undefined && !cell.inBuild) return cut(NOT_IN_BUILD, cell.id);
    }
    return null;
  }

  #isLeftOut({ cell }: Position): boolean {
    return this.loaded.rows.cell.get(cell?.id ?? "")?.inBuild === false;
  }

  #arrive(at: Position): Standing[] {
    if (this.#isLeftOut(at)) return [];
    const level = this.#levels.get(at.map.id);
    const part = level?.ground.under(at) ?? null;
    return level === undefined || part === null ? [] : [[level, part]];
  }

  #spot(position: Position | Region): Spot {
    const known = this.#spots.get(position);
    if (known !== undefined) return known;
    if (position instanceof Region) {
      const level = this.#levels.get(position.mapId);
      const parts = position.blocks.flatMap((block) => [...(level?.ground.within(block) ?? [])]);
      const spot = { fixed: null, level, parts, interior: null };
      this.#spots.set(position, spot);
      return spot;
    }
    const { map } = position;
    const cell = this.loaded.rows.cell.get(position.cell?.id ?? "");
    const level = this.#levels.get(map.id);
    const isInterior = this.#isInterior(map.id);
    const inside = level?.zones.find(
      (zone) => zone.inside !== null && isOver(zone.block, position),
    );
    const fixed =
      cell === undefined && isInterior
        ? unavailable("It lies outside every interior.", null)
        : cell !== undefined && !cell.inBuild
          ? leftOut(cell)
          : inside?.inside == null
            ? null
            : unavailable(inside.inside.reason, inside.inside.by);
    const shapes = this.#touched.get(position);
    const parts =
      fixed !== null || level === undefined
        ? []
        : shapes === undefined
          ? level.ground.around(position)
          : level.ground.aroundShapes(shapes);
    const spot = { fixed, level, parts, interior: isInterior ? (cell ?? null) : null };
    this.#spots.set(position, spot);
    return spot;
  }

  #isInterior(mapId: string): boolean {
    return this.loaded.rows.map.get(mapId)?.doorName === null;
  }
}

/** The things of the scenes that the game knows by the collider a player looks at. */
export function touchedAt({ snapshot }: LoadedSnapshot): Map<Position, readonly AreaShape[]> {
  const { touchAreas, doors, containers, plants, placedItems, dialogues, quests } = snapshot;
  const shapes = Map.groupBy(touchAreas, ({ id }) => id);
  const found = new Map<Position, readonly AreaShape[]>();
  const add = (id: string | null, position: Position | null): void => {
    if (position === null) return;
    // A copied object keeps the id of its original, so one can stand in two cells.
    const copies = shapes.get(id ?? "") ?? [];
    const own =
      copies.length > 1
        ? copies.find(({ shapes: [first] }) => first?.position.cell?.id === position.cell?.id)
        : copies[0];
    if (own !== undefined) found.set(position, own.shapes);
  };
  for (const { id, position } of [...doors, ...containers, ...plants, ...placedItems])
    add(id, position);
  for (const { objectId, position } of dialogues.flatMap(({ speakers }) => speakers))
    add(objectId, position);
  for (const { objectId, position } of quests.flatMap(({ objects }) =>
    objects.flatMap(({ places }) => places),
  ))
    add(objectId, position);
  return found;
}

/** From the most certain one. */
const READINGS = ["proven", "open", "possible"] as const;
const UNDER_GROUND = "It may be stuck under the ground.";
const NOT_IN_BUILD = "This build of the game leaves the area out.";

function leftOut({ id }: Cell): Reach {
  return unavailable(NOT_IN_BUILD, id);
}

function cutNeed({ reason, by }: Cut): Need {
  return cut(reason, by);
}

/** Whether a player gets to some ground of an interior that they are in, or of the world. */
function isAt({ ways, apart }: Level, part: Part, reading: Reading): boolean {
  return isIn(ways.get(part), reading) || (isIn("open", reading) && apart.has(part));
}

function isOver(block: Block, spot: Position): boolean {
  return spot.y + BODY >= block.low && spot.y <= block.high && isUnder(block, spot);
}
