import type {
  Box,
  Cell,
  Door,
  LevelRule,
  Place as PlaceRow,
  Position,
} from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Place, PlaceDocument, PlaceLink, PlacesDocument, Spot } from "./document.ts";
import { shownText, slug } from "./text.ts";

/** Farther away than this, a direction from the nearest place helps less than the region. */
const NEAR = 150;
/** The area in square metres up to which a named region is as good a place as a village. */
const SMALL_REGION = 40_000;

const DIRECTIONS = [
  "East",
  "Northeast",
  "North",
  "Northwest",
  "West",
  "Southwest",
  "South",
  "Southeast",
];

interface NamedPlace {
  readonly row: PlaceRow;
  readonly name: string;
  readonly isRegion: boolean;
  readonly boxes: readonly Box[];
  readonly area: number;
  readonly centre: Point;
  /** The cell of the mark on the map. Null without a mark. */
  readonly cellId: string | null;
  readonly type: "Region" | "Town" | "Outdoor place";
}

/** A place that gets a page. */
export interface PlacePage {
  readonly address: string;
  readonly name: string;
  readonly addition: string | null;
  readonly type: PlaceDocument["type"];
  /** The name of the wide part of the world around it or its first way in. Null for such a part. */
  readonly region: string | null;
  readonly centre: Spot | null;
}

/** Someone goes through a door here and arrives there. */
export interface Crossing {
  readonly portalId: string;
  readonly from: Position;
  readonly to: Position;
  readonly doors: readonly Door[];
  /** The crossing that leads back through the same passage. */
  readonly backId: string | null;
}

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Where things are, in names that a player reads in the game. */
export class World {
  readonly #reachable: ReadonlySet<string>;
  readonly #entrances = new Map<string, Position[]>();
  readonly #places: readonly NamedPlace[];
  /** By the place outdoors, the id of the interior or the name of the region. */
  readonly #pages = new Map<NamedPlace | string, PlacePage>();
  /** Every way that a player can take. */
  readonly crossings: readonly Crossing[];

  constructor(private readonly loaded: LoadedSnapshot) {
    const crossings = this.#allCrossings();
    this.#reachable = this.#reach(crossings);
    this.crossings = crossings.filter(({ from }) => this.isReachable(from));
    this.#places = loaded.snapshot.places.flatMap(namedPlace).filter((place) => {
      const cell = this.#cellOf(place);
      return cell !== undefined && this.#reachable.has(cell.id);
    });
    this.#makePages();
  }

  get pages(): PlacePage[] {
    return [...this.#pages.values()].sort((x, y) => x.address.localeCompare(y.address, "en"));
  }

  /**
   * Whether a player can come here. The build still holds test rooms, and records of people in areas that
   * it leaves out. An interior counts when a door leads there from outside.
   */
  isReachable({ cell }: Position): boolean {
    return cell !== null && this.#reachable.has(cell.id);
  }

  spot({ map, x, y, z }: Position): Spot {
    return {
      map: this.#isWorld(map.id) ? "world" : "interior",
      x: metres(x),
      y: metres(y),
      z: metres(z),
    };
  }

  /** `LevelValue.GetValue`: a level of its own, or that of the cell with an offset, and at least 1. */
  level(rule: LevelRule, { cell }: Position): number {
    const area = cell === null ? 1 : (this.loaded.rows.cell.get(cell.id)?.level ?? 1);
    return Math.max(rule.fromArea ? area + rule.offset : (rule.fixed ?? 1), 1);
  }

  place(position: Position): Place {
    const cell = position.cell === null ? undefined : this.loaded.rows.cell.get(position.cell.id);
    if (!this.#isWorld(position.map.id)) {
      const name = shownText(cell?.name ?? null);
      if (name === null) throw new Error(`The interior ${cell?.id} has no name.`);
      const { address } = this.#pageOf(cell?.id ?? "");
      return { name, address, region: null, entrances: this.#waysInto(cell?.id ?? "") };
    }
    const around = this.#around(position);
    const region = this.#regionOf(around, cell);
    const outdoors = (name: string, page: NamedPlace | string): Place => ({
      name,
      address: this.#pageOf(page).address,
      region: region === name ? null : region,
      entrances: [],
    });

    const inside = around.find((place) => !isWide(place));
    if (inside !== undefined) {
      // A place reaches down to its cellars and shore. What lies above it is an island in the sky.
      const isAbove = inside.boxes.every(
        (box) => !isOver(box, position) || position.y > box.centerY + Math.abs(box.sizeY) / 2,
      );
      return outdoors(isAbove ? `High above ${inside.name}` : inside.name, inside);
    }
    const [nearest] = this.#nearest(position);
    if (nearest !== undefined && (nearest.distance <= NEAR || region === null)) {
      return outdoors(
        `${direction(nearest.place.centre, position)} of ${nearest.place.name}`,
        nearest.place,
      );
    }
    if (region === null) throw new Error("The snapshot names no place at all.");
    return outdoors(region, region);
  }

  /** The page that covers a spot, by the name of the spot. */
  link(position: Position): PlaceLink {
    const { name, address } = this.place(position);
    return { kind: "place", name, address };
  }

  /** The page of a place row of the snapshot. Null when a player can't come there. */
  linkOf(row: PlaceRow): PlaceLink | null {
    const [place] = namedPlace(row);
    const known = this.#places.find(({ row: { id } }) => id === place?.row.id);
    return known === undefined ? null : linkTo(this.#pageOf(known));
  }

  region(name: string): PlaceLink {
    return linkTo(this.#pageOf(name));
  }

  /** The smaller places in a place, and in a region the interiors with a way in from there too. */
  within({ address, type, name }: PlacePage): PlaceLink[] {
    const inside: PlacePage[] = [];
    if (type === "Region") {
      for (const page of this.#pages.values()) {
        const entrances = page.type === "Interior" ? this.#entrancesOf(page) : [];
        if (
          page.region === name ||
          entrances.some((entrance) => this.place(entrance).region === name)
        )
          inside.push(page);
      }
    } else {
      const around = this.#places.find((place) => this.#pageOf(place).address === address);
      for (const place of around === undefined ? [] : this.#places) {
        const isInside = around?.boxes.some((box) => isOver(box, place.centre)) === true;
        if (place !== around && isInside && place.area < (around?.area ?? 0))
          inside.push(this.#pageOf(place));
      }
    }
    return inside.sort((x, y) => x.address.localeCompare(y.address, "en")).map(linkTo);
  }

  /** Every place that the map can name. */
  places(): PlacesDocument {
    const outdoors = this.#places.map((place) => {
      const { name, address, region } = this.#pageOf(place);
      return { name, address, isRegion: isWide(place), region, centre: worldSpot(place.centre) };
    });
    const interiors = [...this.#pages].flatMap(([key, { name, address, type }]) =>
      type === "Interior" && typeof key === "string"
        ? [{ name, address, entrances: this.#waysInto(key) }]
        : [],
    );
    const byName = (a: { readonly name: string }, b: { readonly name: string }) =>
      a.name.localeCompare(b.name, "en");
    return { outdoors: outdoors.sort(byName), interiors: interiors.sort(byName) };
  }

  /** Gives each place its address. Places with one name are told apart by where they are. */
  #makePages(): void {
    interface Draft {
      readonly key: NamedPlace | string;
      readonly name: string;
      readonly type: PlacePage["type"];
      readonly region: string | null;
      readonly centre: Spot | null;
      /** Any spot in it or in front of it. */
      readonly at: Point | null;
    }
    const drafts: Draft[] = this.#places.map((place) => {
      const region = isWide(place)
        ? null
        : this.#regionOf(this.#around(place.centre), this.#cellOf(place));
      return {
        key: isWide(place) ? place.name : place,
        name: place.name,
        type: place.type,
        region: region === place.name ? null : region,
        centre: worldSpot(place.centre),
        at: place.centre,
      };
    });
    const { snapshot, rows } = this.loaded;
    for (const { id, map, name, crimeRegion } of snapshot.cells) {
      if (!this.#reachable.has(id)) continue;
      const shown = shownText(name);
      if (!this.#isWorld(map.id)) {
        if (shown === null) throw new Error(`The interior ${id} has no name.`);
        const [entrance] = this.#entrances.get(id) ?? [];
        const outside = rows.cell.get(entrance?.cell?.id ?? "");
        drafts.push({
          key: id,
          name: shown,
          type: "Interior",
          region: entrance === undefined ? null : this.#regionOf(this.#around(entrance), outside),
          centre: null,
          at: entrance ?? null,
        });
        continue;
      }
      const region = shownText(rows.crimeRegion.get(crimeRegion?.id ?? "")?.name ?? null);
      if (region === null || drafts.some(({ key }) => key === region)) continue;
      drafts.push({
        key: region,
        name: region,
        type: "Region",
        region: null,
        centre: null,
        at: null,
      });
    }

    for (const [address, same] of Map.groupBy(drafts, ({ name }) => slug(name))) {
      const differences: ((draft: Draft) => string | null)[] = [
        () => null,
        ({ type, region }) => (type === "Region" ? "region" : region && `in ${region}`),
        ({ at, name }) => {
          const nearest = at === null ? undefined : this.#nearest(at, name)[0];
          if (at === null || nearest === undefined) return null;
          return `${direction(nearest.place.centre, at).toLowerCase()} of ${nearest.place.name}`;
        },
      ];
      const additions = differences
        .map((read) => same.map(read))
        .find((words) => new Set(words.map((word) => slug(word ?? ""))).size === same.length);
      if (additions === undefined) throw new Error(`Nothing tells the places ${address} apart.`);
      same.forEach(({ key, name, type, region, centre }, position) => {
        const addition = additions[position] ?? null;
        const full = addition === null ? address : `${address}-${slug(addition)}`;
        this.#pages.set(key, { address: full, name, addition, type, region, centre });
      });
    }
  }

  #pageOf(key: NamedPlace | string): PlacePage {
    const page = this.#pages.get(typeof key === "string" || !isWide(key) ? key : key.name);
    if (page === undefined)
      throw new Error(`There is no page for ${typeof key === "string" ? key : key.name}.`);
    return page;
  }

  #entrancesOf(page: PlacePage): readonly Position[] {
    const [cellId] = [...this.#pages].find(([, other]) => other === page) ?? [];
    return typeof cellId === "string" ? (this.#entrances.get(cellId) ?? []) : [];
  }

  #waysInto(cellId: string): Place["entrances"] {
    return (this.#entrances.get(cellId) ?? []).map((entrance) => {
      const { name, address } = this.place(entrance);
      return { place: name, address, spot: this.spot(entrance) };
    });
  }

  #nearest(point: Point, exceptName?: string): { place: NamedPlace; distance: number }[] {
    return this.#places
      .filter(({ isRegion, name }) => !isRegion && name !== exceptName)
      .map((place) => ({
        place,
        distance: Math.min(...place.boxes.map((box) => gap(box, point))),
      }))
      .sort((a, b) => a.distance - b.distance);
  }

  #cellOf({ centre, cellId }: NamedPlace): Cell | undefined {
    return cellId === null ? this.#cellAt(centre) : this.loaded.rows.cell.get(cellId);
  }

  /** The named places over a point, the smallest first. */
  #around(point: Point): NamedPlace[] {
    return this.#places
      .filter(({ boxes }) => boxes.some((box) => isOver(box, point)))
      .sort((a, b) => a.area - b.area);
  }

  #regionOf(around: readonly NamedPlace[], cell: Cell | undefined): string | null {
    const crimeRegion =
      cell?.crimeRegion == null ? null : this.loaded.rows.crimeRegion.get(cell.crimeRegion.id);
    return around.find(isWide)?.name ?? shownText(crimeRegion?.name ?? null);
  }

  /** The outdoor cell at a point, by the grid of its map. */
  #cellAt({ x, z }: Point): Cell | undefined {
    const { snapshot, rows } = this.loaded;
    return snapshot.cells.find(({ map: { id }, gridX, gridY }) => {
      const map = rows.map.get(id);
      return (
        map !== undefined &&
        this.#isWorld(id) &&
        gridX === Math.floor(x / map.cellSize) - map.gridOffsetX &&
        gridY === Math.floor(z / map.cellSize) - map.gridOffsetY
      );
    });
  }

  #isWorld(mapId: string): boolean {
    // The maps of interiors have no name for a door into them, because each cell has its own.
    return (this.loaded.rows.map.get(mapId)?.doorName ?? null) !== null;
  }

  /** A portal without a door is only a place to arrive at. */
  #allCrossings(): Crossing[] {
    const { snapshot, rows } = this.loaded;
    const doors = Map.groupBy(snapshot.doors, ({ portal }) => portal?.id ?? null);
    return snapshot.portals.flatMap(({ id, position, leadsTo }): Crossing[] => {
      const own = doors.get(id);
      const other = leadsTo === null ? undefined : rows.portal.get(leadsTo.id);
      if (own === undefined || other === undefined) return [];
      const isBack = other.leadsTo?.id === id && doors.has(other.id);
      const backId = isBack ? other.id : null;
      return [{ portalId: id, from: position, to: other.position, doors: own, backId }];
    });
  }

  /** Follows the doors from every outdoor cell of the build. */
  #reach(crossings: readonly Crossing[]): Set<string> {
    const { snapshot, rows } = this.loaded;
    const isBuilt = (id: string) => rows.cell.get(id)?.inBuild === true;
    const reached = new Set(
      snapshot.cells
        .filter(({ map, inBuild }) => inBuild && this.#isWorld(map.id))
        .map((c) => c.id),
    );
    const ways = crossings.flatMap(({ from: position, to: { cell } }) => {
      const from = position.cell?.id;
      return from === undefined || cell === null ? [] : [{ from, to: cell.id, position }];
    });
    for (let grew = true; grew;) {
      grew = false;
      for (const { from, to } of ways) {
        if (!reached.has(from) || reached.has(to) || !isBuilt(to)) continue;
        reached.add(to);
        grew = true;
      }
    }
    for (const { from, to, position } of ways) {
      if (!reached.has(from) || from === to || !this.#isWorld(position.map.id)) continue;
      const known = this.#entrances.get(to);
      if (known === undefined) this.#entrances.set(to, [position]);
      else known.push(position);
    }
    return reached;
  }
}

function linkTo({ name, address }: PlacePage): PlaceLink {
  return { kind: "place", name, address };
}

function worldSpot({ x, y, z }: Point): Spot {
  return { map: "world", x: metres(x), y: metres(y), z: metres(z) };
}

/** The game shows a place on its map or announces it. Others only drive music and events. */
function namedPlace(row: PlaceRow): NamedPlace[] {
  const name = shownText(row.name);
  if (name === null || !(row.shownOnMap || row.announcedOnEntry) || row.volumes.length === 0)
    return [];
  const area = row.volumes.reduce((sum, { sizeX, sizeZ }) => sum + Math.abs(sizeX * sizeZ), 0);
  return [
    {
      row,
      name,
      isRegion: row.placeType === "Region",
      boxes: row.volumes,
      area,
      centre: row.position ?? middleOf(row.volumes),
      cellId: row.position?.cell?.id ?? null,
      type:
        row.placeType === "Region" && area > SMALL_REGION
          ? "Region"
          : row.placeType === "City"
            ? "Town"
            : "Outdoor place",
    },
  ];
}

/** A named part of the world, and not only a hollow that the game calls a region. */
function isWide({ type }: NamedPlace): boolean {
  return type === "Region";
}

/** The middle of all boxes, where a large box counts for more. */
function middleOf(boxes: readonly Box[]): Point {
  const weights = boxes.map(({ sizeX, sizeZ }) => Math.abs(sizeX * sizeZ));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const mean = (read: (box: Box) => number) =>
    boxes.reduce((sum, box, at) => sum + read(box) * (weights[at] ?? 0), 0) / total;
  return {
    x: mean(({ centerX }) => centerX),
    y: mean(({ centerY }) => centerY),
    z: mean(({ centerZ }) => centerZ),
  };
}

// Some boxes have a negative size, which the game reads without the sign.
function isOver(box: Box, { x, z }: Point): boolean {
  return (
    Math.abs(x - box.centerX) <= Math.abs(box.sizeX) / 2 &&
    Math.abs(z - box.centerZ) <= Math.abs(box.sizeZ) / 2
  );
}

function gap(box: Box, { x, z }: Point): number {
  return Math.hypot(
    Math.max(0, Math.abs(x - box.centerX) - Math.abs(box.sizeX) / 2),
    Math.max(0, Math.abs(z - box.centerZ) - Math.abs(box.sizeZ) / 2),
  );
}

function direction(from: { readonly x: number; readonly z: number }, to: Point): string {
  const eighths = Math.round((Math.atan2(to.z - from.z, to.x - from.x) / Math.PI) * 4);
  return DIRECTIONS[(eighths + 8) % 8] ?? "East";
}

function metres(value: number): number {
  return Math.round(value * 10) / 10;
}
