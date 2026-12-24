import type {
  Box,
  LevelRule,
  Place as PlaceRow,
  Position,
} from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Place, Spot } from "./document.ts";
import { shownText } from "./text.ts";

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
  readonly name: string;
  readonly isRegion: boolean;
  readonly boxes: readonly Box[];
  readonly area: number;
  readonly centre: { readonly x: number; readonly z: number };
}

/** Where things are, in names that a player reads in the game. */
export class World {
  readonly #reachable: ReadonlySet<string>;
  readonly #entrances = new Map<string, Position[]>();
  readonly #places: readonly NamedPlace[];

  constructor(private readonly loaded: LoadedSnapshot) {
    this.#places = loaded.snapshot.places.flatMap(namedPlace);
    this.#reachable = this.#reach();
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
      const entrances = (this.#entrances.get(cell?.id ?? "") ?? []).map((entrance) => ({
        place: this.place(entrance).name,
        spot: this.spot(entrance),
      }));
      return { name, region: null, entrances };
    }
    const crimeRegion =
      cell?.crimeRegion == null ? null : this.loaded.rows.crimeRegion.get(cell.crimeRegion.id);
    const around = this.#places
      .filter((place) => place.boxes.some((box) => isOver(box, position)))
      .sort((a, b) => a.area - b.area);
    const region =
      around.find(({ isRegion, area }) => isRegion && area > SMALL_REGION)?.name ??
      shownText(crimeRegion?.name ?? null);
    const outdoors = (name: string): Place => ({
      name,
      region: region === name ? null : region,
      entrances: [],
    });

    const inside = around.find(({ isRegion, area }) => !isRegion || area <= SMALL_REGION);
    if (inside !== undefined) {
      // A place reaches down to its cellars and shore. What lies above it is an island in the sky.
      const isAbove = inside.boxes.every(
        (box) => !isOver(box, position) || position.y > box.centerY + Math.abs(box.sizeY) / 2,
      );
      return outdoors(isAbove ? `High above ${inside.name}` : inside.name);
    }
    const nearest = this.#places
      .filter(({ isRegion }) => !isRegion)
      .map((place) => ({
        place,
        distance: Math.min(...place.boxes.map((box) => gap(box, position))),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (nearest !== undefined && (nearest.distance <= NEAR || region === null)) {
      return outdoors(`${direction(nearest.place.centre, position)} of ${nearest.place.name}`);
    }
    if (region === null) throw new Error("The snapshot names no place at all.");
    return outdoors(region);
  }

  #isWorld(mapId: string): boolean {
    // The maps of interiors have no name for a door into them, because each cell has its own.
    return (this.loaded.rows.map.get(mapId)?.doorName ?? null) !== null;
  }

  /** Follows the portals from every outdoor cell of the build. */
  #reach(): Set<string> {
    const { snapshot, rows } = this.loaded;
    const isBuilt = (id: string) => rows.cell.get(id)?.inBuild === true;
    const reached = new Set(
      snapshot.cells
        .filter(({ map, inBuild }) => inBuild && this.#isWorld(map.id))
        .map((c) => c.id),
    );
    const ways = snapshot.portals.flatMap(({ position, leadsTo }) => {
      const from = position.cell?.id;
      const to = leadsTo === null ? undefined : rows.portal.get(leadsTo.id)?.position.cell?.id;
      return from === undefined || to === undefined ? [] : [{ from, to, position }];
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

/** The game shows a place on its map or announces it. Others only drive music and events. */
function namedPlace(row: PlaceRow): NamedPlace[] {
  const name = shownText(row.name);
  if (name === null || !(row.shownOnMap || row.announcedOnEntry) || row.volumes.length === 0)
    return [];
  const [first] = row.volumes;
  if (first === undefined) return [];
  return [
    {
      name,
      isRegion: row.placeType === "Region",
      boxes: row.volumes,
      area: row.volumes.reduce((sum, { sizeX, sizeZ }) => sum + Math.abs(sizeX * sizeZ), 0),
      centre: row.position ?? { x: first.centerX, z: first.centerZ },
    },
  ];
}

// Some boxes have a negative size, which the game reads without the sign.
function isOver(box: Box, { x, z }: Position): boolean {
  return (
    Math.abs(x - box.centerX) <= Math.abs(box.sizeX) / 2 &&
    Math.abs(z - box.centerZ) <= Math.abs(box.sizeZ) / 2
  );
}

function gap(box: Box, { x, z }: Position): number {
  return Math.hypot(
    Math.max(0, Math.abs(x - box.centerX) - Math.abs(box.sizeX) / 2),
    Math.max(0, Math.abs(z - box.centerZ) - Math.abs(box.sizeZ) / 2),
  );
}

function direction(from: { readonly x: number; readonly z: number }, to: Position): string {
  const eighths = Math.round((Math.atan2(to.z - from.z, to.x - from.x) / Math.PI) * 4);
  return DIRECTIONS[(eighths + 8) % 8] ?? "East";
}

function metres(value: number): number {
  return Math.round(value * 10) / 10;
}
