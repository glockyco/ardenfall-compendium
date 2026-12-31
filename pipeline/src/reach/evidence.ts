import type { Cell, Door, Place, Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { canBeClosed, zonesOf } from "./areas.ts";
import { type Hint, WAY_THERE } from "./away.ts";
import { Chain } from "./chain.ts";
import { Checks } from "./checks.ts";
import { itemKey, personKey, recipeKey, rowKey, type SceneKind, shopKey, spotKey } from "./keys.ts";
import { NO_WAY, type Passage, PlayableArea, Region } from "./playable.ts";
import type { Plays, WayThere } from "./plays.ts";
import type { Presence } from "./presence.ts";
import { allOf, type Reach, reachable } from "./reach.ts";
import { type Block, boxBlock, type Point, uprightBlock } from "./shapes.ts";
import { all, any, cut, fact, type Need, NOTHING, type Reading, Solver } from "./solver.ts";

/** Someone goes through a door here and arrives there. */
export interface Crossing {
  readonly portalId: string;
  readonly from: Position;
  readonly to: Position;
  readonly doors: readonly Door[];
  /** The crossing that leads back through the same passage. */
  readonly backId: string | null;
  /** Whether a player can go through. */
  readonly reach: Reach;
}

/** Around the middle of a place, in metres. The mark on the map can hang over a roof. */
const MIDDLE = 20;
/** Quests name a spot without a size, or one of a few centimetres. In metres. */
const CLOSE = 3;
/** Whoever opens a chest also takes what lies this close to it, sideways and up or down. In metres. */
const BESIDE = { aside: 1.5, up: 0.5 };

/**
 * What the export proves about where a player gets and what they can have. It is computed once for a build.
 *
 * The ground and the chain feed each other: a door opens ground, and the ground gives a key. So both grow in
 * turn until neither finds anything new, once in each `Reading`. In the full game, a player gets to all open ground.
 */
export class Evidence {
  readonly checks: Checks;
  readonly crossings: readonly Crossing[];
  readonly area: PlayableArea;
  readonly chain: Chain;
  /** The locked door on the only way to a spot, from a record of a play. */
  readonly #played = new Map<Position, Door>();
  /** The way that a record tells for its own spot. Null when a record says that a player just walks there. */
  readonly #told = new Map<Position, WayThere | null>();
  readonly #solver: Solver;
  /** What still holds without any move of a person, and without the moves to each spot. */
  readonly #whileKept = new Map<string, (need: Need) => boolean>();
  readonly #withoutMoves = new Map<
    string,
    {
      readonly any: (need: Need) => boolean;
      readonly each: ReadonlyMap<Position, (need: Need) => boolean>;
    }
  >();
  readonly #given = new Map<string, Position | Region>();
  readonly #spots = new WeakMap<Position, Reach>();
  /** Set once it is known what is cut off. From then on, a spot that nothing leads to counts as possible. */
  #isMarked = false;

  constructor(
    private readonly loaded: LoadedSnapshot,
    { fitting }: Pick<Plays, "fitting">,
  ) {
    const { snapshot } = loaded;
    const isOpen = !loaded.rules.onlyProven;
    const solver = new Solver(isOpen ? "open" : "proven");
    this.#solver = solver;
    this.checks = new Checks(loaded);
    const outside = snapshot.maps.find(({ doorName }) => doorName !== null)?.id ?? "";
    const near = (key: string, mapId: string, blocks: readonly Block[]): Need => {
      if (!this.#given.has(key)) this.#given.set(key, new Region(mapId, blocks));
      return fact(key);
    };
    this.chain = new Chain(loaded, this.checks, solver, (position) => this.#spot(position), {
      near: (key, positions, radius) => {
        const size = 2 * Math.max(radius, CLOSE);
        const byMap = Map.groupBy(positions, ({ map }) => map.id);
        return any(
          ...[...byMap].map(([mapId, same]) =>
            near(
              `${key} on ${mapId}`,
              mapId,
              same.map((at) => uprightBlock(at, size, size)),
            ),
          ),
        );
      },
      place: (id) => {
        const place = loaded.rows.place.get(id);
        return near(`place ${id}`, place?.position?.map.id ?? outside, blocksOf(place));
      },
    });

    const passages = this.#passages();
    const { presences } = this.chain;
    this.area = new PlayableArea(loaded, (need) => solver.cutOf(need), {
      isOpen,
      passages: [
        ...passages,
        ...this.#lost(),
        ...this.chain.landings.map(({ to, need }) => ({
          from: null,
          to,
          need,
          door: null,
          isMove: true,
        })),
        ...fitting.map(({ row, way, door }) => ({
          from: null,
          to: row.position,
          need: NOTHING,
          way,
          door,
          isMove: false,
        })),
      ],
      zones: zonesOf(loaded, this.checks, presences, (door) => this.chain.lockOf(door)),
      walls: Map.groupBy(
        snapshot.barriers
          .filter((row) => row.presentAtStart && presences.of("barrier", row).isLasting)
          .map((row) => ({
            mapId: row.position.map.id,
            block: boxBlock(row.position, row),
            closes: cut("It lies behind an invisible wall.", row.id),
          })),
        ({ mapId }) => mapId,
      ),
    });
    // The spot behind a door needs no ground of its own, because the door puts a player right there. A room without
    // walkable ground would otherwise look as if nobody could leave it through the door that they came in by.
    for (const { to, at, need } of passages) solver.rule(spotKey(to), all(at, need));
    for (const { kind, id, shows, row, way, door } of fitting) {
      if (way === null || !this.#told.has(row.position)) this.#told.set(row.position, way);
      if (door !== null) this.#played.set(row.position, door);
      solver.rule(spotKey(row.position), NOTHING);
      if (shows === "thing") solver.rule(rowKey(kind, id), NOTHING);
      // Whoever was there knows it better than the ground.
      this.#spots.set(row.position, reachable("Someone got there in the running game."));
    }
    for (const [position, { row, way, door }] of this.#besideChests(fitting)) {
      this.#told.set(position, way);
      if (door !== null) this.#played.set(position, door);
      solver.rule(spotKey(position), fact(spotKey(row.position)));
      this.#spots.set(position, reachable("It lies beside a chest that someone opened."));
    }
    for (const { id } of snapshot.items)
      if (!solver.isDecided(itemKey(id))) solver.rule(itemKey(id), cut(NO_SOURCE, null));
    for (const key of solver.undecided())
      if (!this.#given.has(key)) solver.rule(key, cut(NO_CAUSE, null));
    for (const [key, where] of this.#given) {
      solver.given(key, {
        holds: (reading) =>
          this.area.reaches(where, reading) ||
          (reading === "possible" && this.#isMarked && this.area.blockOf(where) === null),
        gap: () => {
          const reach = where instanceof Region ? null : this.area.at(where);
          return reach?.kind === "unavailable" ? reach.cut.reason : WAY_THERE;
        },
        blockOf: () => this.area.blockOf(where),
      });
    }
    this.#follow();

    this.crossings = passages.map((passage) => ({
      ...passage,
      reach: allOf(this.reachOf(all(passage.at, passage.need)), this.#beyond(passage.to)),
    }));
  }

  /**
   * The loose things beside a chest that someone opened, each with that play. A chest on a ledge has no ground of its
   * own, so the export can't tell that they lie on the same ledge.
   */
  #besideChests(fitting: Plays["fitting"]): [Position, Plays["fitting"][number]][] {
    const opened = fitting.filter(({ kind, shows }) => kind === "container" && shows === "thing");
    const played = new Set(fitting.map(({ row }) => row.position));
    return this.loaded.snapshot.placedItems.flatMap(({ position }) => {
      if (played.has(position)) return [];
      const chest = opened.find(({ row: { position: at } }) => {
        if (at.map.id !== position.map.id || Math.abs(at.y - position.y) > BESIDE.up) return false;
        return Math.hypot(at.x - position.x, at.z - position.z) <= BESIDE.aside;
      });
      return chest === undefined ? [] : [[position, chest]];
    });
  }

  /** The class of anything that a need can say. */
  reachOf(need: Need): Reach {
    return this.#solver.reach(need);
  }

  /**
   * The spots at which a person can do something, among those that a quest moves them to. Null when they can
   * do it where they are at first.
   */
  spotsAfterMove(personId: string, need: Need): readonly Position[] | null {
    const moves = this.chain.movesOf(personId);
    if (moves.size === 0) return null;
    let without = this.#withoutMoves.get(personId);
    if (without === undefined) {
      without = {
        any: this.#solver.without(new Set([...moves.values()].flatMap((facts) => [...facts]))),
        each: new Map([...moves].map(([spot, facts]) => [spot, this.#solver.without(facts)])),
      };
      this.#withoutMoves.set(personId, without);
    }
    if (without.any(need)) return null;
    const needed = [...without.each].flatMap(([spot, holds]) => (holds(need) ? [] : [spot]));
    // Any of several moves can be enough.
    return needed.length > 0 ? needed : [...moves.keys()];
  }

  /** Whether someone whom a quest keeps from the start of the game can do something before it lets them go. */
  isDoneWhileKept(personId: string, need: Need): boolean {
    const releases = this.chain.releasesOf(personId);
    if (releases.size === 0) return false;
    let holds = this.#whileKept.get(personId);
    if (holds === undefined) {
      const moves = [...this.chain.movesOf(personId).values()].flatMap((facts) => [...facts]);
      holds = this.#solver.without(new Set([...releases, ...moves]));
      this.#whileKept.set(personId, holds);
    }
    return holds(need);
  }

  at(position: Position): Reach {
    const known = this.#spots.get(position);
    if (known !== undefined) return known;
    const reach = this.area.at(position);
    this.#spots.set(position, reach);
    return reach;
  }

  /** How high or how far from the next path a spot lies, where that helps to find it. */
  hintOf(position: Position): Hint | null {
    return this.#told.has(position) ? null : this.area.hintOf(position);
  }

  /** What a page says about the only way to a spot, or null where a player walks, jumps or swims. */
  wayThereOf(position: Position): WayThere | null {
    // Ground at the foot of a wall can count as that of a chest high on it. Whoever was there knows better.
    const told = this.#told.get(position);
    if (told !== undefined) return told;
    return this.area.wayThereOf(position, (need) => this.#solver.holds(need, "proven"));
  }

  /** The doors that are closed, always or at some hours, on the easiest way to a spot, the first one first. */
  doorsBefore(position: Position): readonly Door[] {
    const played = this.#played.get(position);
    if (played !== undefined) return [played];
    return this.area.doorsBefore(position, (need) => this.#solver.holds(need, this.area.sure));
  }

  presenceOf(
    kind: SceneKind,
    row: { readonly id: string; readonly presentAtStart: boolean },
  ): Presence {
    return this.chain.presences.of(kind, row);
  }

  /** Whether a player gets to a row of a scene and finds it there. */
  of(kind: SceneKind, id: string): Reach {
    return this.reachOf(fact(rowKey(kind, id)));
  }

  item(id: string): Reach {
    return this.reachOf(fact(itemKey(id)));
  }

  /** Whether a player can meet someone, wherever that is. */
  person(id: string): Reach {
    return this.reachOf(fact(personKey(id)));
  }

  /** Whether a player can learn a recipe and get what it takes. */
  recipe(id: string): Reach {
    const recipe = this.loaded.rows.recipe.get(id);
    if (recipe === undefined) throw new Error(`There is no recipe ${id}.`);
    return this.reachOf(all(fact(recipeKey(id)), this.chain.recipe(recipe)));
  }

  shop(id: string): Reach {
    return this.reachOf(fact(shopKey(id)));
  }

  /** A quest that a player can start and end, whether it ends well or not. */
  quest(id: string): Reach {
    const quest = this.loaded.rows.quest.get(id);
    if (quest === undefined) throw new Error(`There is no quest ${id}.`);
    return this.reachOf(this.chain.quest(quest));
  }

  /** A spell has the class of what casts it. Null for one that no item casts. */
  spell(id: string): Reach | null {
    const casting = this.loaded.snapshot.items.filter(
      ({ spell }) => spell?.primary?.ref.id === id || spell?.secondary?.ref.id === id,
    );
    return casting.length === 0
      ? null
      : this.reachOf(any(...casting.map((item) => fact(itemKey(item.id)))));
  }

  /** Whether a player gets into a cell at all. */
  cell(cell: Cell): Reach {
    const { map, gridX, gridY } = cell;
    const row = this.loaded.rows.map.get(map.id);
    if (row === undefined) throw new Error(`The cell ${cell.id} lies on no map.`);
    const [west, south] = [gridX + row.gridOffsetX, gridY + row.gridOffsetY];
    const middle = { x: (west + 0.5) * row.cellSize, y: 0, z: (south + 0.5) * row.cellSize };
    const block = uprightBlock(middle, row.cellSize, row.cellSize);
    return this.area.into({ map: map.id, cell, blocks: [block] });
  }

  /**
   * The interiors that a new character has to pass on the way to a place outdoors, by the way with the
   * fewest doors. Null when no proven way of the calculation leads there.
   */
  wayTo({ volumes, position }: Pick<Place, "volumes" | "position">): readonly string[] | null {
    const outside = this.loaded.snapshot.maps.find(({ doorName }) => doorName !== null)?.id ?? "";
    return this.area.wayTo(
      position?.map.id ?? outside,
      volumes.map(({ centerX, centerY, centerZ, sizeX, sizeZ }) =>
        uprightBlock({ x: centerX, y: centerY, z: centerZ }, Math.abs(sizeX), Math.abs(sizeZ)),
      ),
      (need) => this.#solver.holds(need, "proven"),
    );
  }

  /**
   * Whether a player gets to some part of a place outdoors. One whose middle is cut off counts as cut off. The
   * box of a region can reach over a wall to ground outside of it, which proves nothing about the region.
   */
  place(place: Place, middle: Point, cell: Cell | undefined, mapId: string): Reach {
    const into = (blocks: readonly Block[]) => this.area.into({ map: mapId, cell, blocks });
    const centre = into([uprightBlock(middle, MIDDLE, MIDDLE)]);
    if (
      centre.kind === "unavailable" &&
      (centre !== NO_WAY || this.area.isWalledOff(mapId, middle))
    )
      return centre;
    return into(blocksOf(place));
  }

  /** An interior counts as a whole, because a door puts a player into it. */
  #beyond(position: Position): Reach {
    const cell = this.loaded.rows.cell.get(position.cell?.id ?? "");
    const isInterior = this.loaded.rows.map.get(position.map.id)?.doorName === null;
    return cell !== undefined && isInterior ? this.cell(cell) : this.at(position);
  }

  #spot(position: Position): Need {
    const key = spotKey(position);
    if (!this.#given.has(key)) this.#given.set(key, position);
    return fact(key);
  }

  #follow(): void {
    const solver = this.#solver;
    const settle = (reading: Reading): void => {
      const holds = (need: Need) => solver.holds(need, reading);
      for (;;) {
        const isLarger = this.area.grow(reading, holds);
        const isWiser = solver.ask(reading);
        if (!isLarger && !isWiser) return;
      }
    };
    solver.begin("proven");
    settle("proven");
    if (this.area.sure === "open") {
      solver.begin("open");
      settle("open");
    }
    solver.begin("possible");
    settle("possible");
    // What is on ground of its own doesn't depend on what else a player has, so finding it once is enough.
    this.area.mark((need) => solver.holds(need, "possible"));
    this.#isMarked = true;
    solver.ask("possible");
    settle("possible");
    this.area.mark((need) => solver.holds(need, "possible"));
  }

  /** The ways out of a part of the world that the build leaves out. Its doors are gone with it. */
  #lost(): Passage[] {
    const { portal, cell } = this.loaded.rows;
    return this.loaded.snapshot.portals.flatMap(({ position: from, leadsTo }) => {
      const to = portal.get(leadsTo?.id ?? "")?.position;
      if (to === undefined || cell.get(from.cell?.id ?? "")?.inBuild !== false) return [];
      return [{ from, to, need: NOTHING, door: null, isMove: false }];
    });
  }

  /** A portal without a door is only a place to arrive at. */
  #passages(): (Omit<Crossing, "reach"> & {
    readonly need: Need;
    readonly at: Need;
    readonly door: Door | null;
    readonly isMove: false;
  })[] {
    const { snapshot, rows } = this.loaded;
    const doors = Map.groupBy(snapshot.doors, ({ portal }) => portal?.id ?? null);
    return snapshot.portals.flatMap(({ id, position, leadsTo }) => {
      const own = doors.get(id);
      const other = leadsTo === null ? undefined : rows.portal.get(leadsTo.id);
      if (own === undefined || other === undefined) return [];
      const isBack = other.leadsTo?.id === id && doors.has(other.id);
      // The portal counts for where the door is, because that is where a player stands to use it.
      const need = any(
        ...own.map((door) =>
          all(this.chain.presences.of("door", door).need, this.chain.lockOf(door)),
        ),
      );
      const backId = isBack ? other.id : null;
      const at = this.#spot(position);
      // Two doors can use one passage, and either will do.
      const door = own.every(canBeClosed) ? (own[0] ?? null) : null;
      const passage = { portalId: id, from: position, to: other.position, doors: own, backId };
      return [{ ...passage, need, at, door, isMove: false }];
    });
  }
}

const NO_SOURCE = "Nothing in the game gives it.";
/** Every step of the game that could bring something about has a rule, so what no rule names never happens. */
const NO_CAUSE = "Nothing in the game brings about what it needs.";

function blocksOf(place: Place | undefined): Block[] {
  return (place?.volumes ?? []).map(({ centerX, centerY, centerZ, sizeX, sizeZ }) =>
    // Some boxes have a negative size, which the game reads without the sign.
    uprightBlock({ x: centerX, y: centerY, z: centerZ }, Math.abs(sizeX), Math.abs(sizeZ)),
  );
}
