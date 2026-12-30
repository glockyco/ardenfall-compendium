import type { Wording } from "./wording.ts";
import type {
  AreaShape,
  Door,
  Box,
  Cell,
  Place as PlaceRow,
  Position,
  Quest,
} from "../../../contract/generated/snapshot.ts";
import type { Chain } from "../reach/chain.ts";
import type { Crossing, Evidence } from "../reach/evidence.ts";
import type { Figure } from "../reach/figures.ts";
import type { SceneKind } from "../reach/keys.ts";
import type { Reach } from "../reach/reach.ts";
import type { Need } from "../reach/solver.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { nameOfCharacter } from "./cast.ts";
import { laterBy, wayCondition } from "./conditions.ts";
import { byDay } from "./days.ts";
import { Moments } from "./moments.ts";
import type {
  ClosedPlaceDocument,
  Condition,
  Link,
  Place,
  PlaceDocument,
  PlaceLink,
  PlacesDocument,
  Spot,
} from "./document.ts";
import { doubtIn, marksFor } from "./gate.ts";
import { questName } from "./quests.ts";
import { homeOf } from "./homes.ts";
import { gameOf } from "../snapshot/identity.ts";
import { awayCondition } from "./hints.ts";
import {
  floatingIsland,
  START_SPOT,
  atPlace,
  placeNamed,
  isFloating,
  isSeveral,
} from "./at-place.ts";
import { shownText, slug, capitalized } from "./text.ts";
import { type Island, islandAt, islandsOf } from "./islands.ts";

/** Farther away than this, a direction from the nearest place helps less than the region. */
const NEAR = 150;
/** From this close to the way into a cave or a house, its name helps more than a village farther away. */
const AT_DOOR = 50;
/** So close to the first spot of a new character, a place is where they start. It covers the way out of there. */
const AT_START = 70;
/** So far above the middle of the nearest place, the rocks of an island don't lie on the ground. In metres. */
const HIGH = 50;
/** As far around the middle of a town, a direction says nothing. */
const MIDDLE = 30;
/** So many people with a home there make a place a village. */
const VILLAGE = 5;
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

/** Whoever stands below or above something sees it by itself up to this height. In metres. */
const SEEN_AT_ONCE = 5;

interface NamedPlace {
  readonly row: PlaceRow;
  readonly name: string;
  readonly isRegion: boolean;
  readonly boxes: readonly Box[];
  readonly area: number;
  readonly centre: Point;
  /** The cell of the mark on the map. Null without a mark. */
  readonly cellId: string | null;
  readonly type: "Region" | "Settlement" | "Place" | null;
  /** Why we don't know whether a player gets there. Null when they do. */
  readonly unconfirmed: string | null;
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
  readonly unconfirmed: string | null;
}

/** A crossing that the pages show. */
export interface ShownCrossing extends Crossing {
  readonly marks: readonly Condition[];
}

/** A row of a scene, as far as it matters for whether a player finds it. */
interface SceneRow {
  readonly id: string;
  readonly presentAtStart: boolean;
  readonly position: Position;
}

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Where things are, in names that a player reads in the game, and what the pages say about whether a player
 * gets there. Every row goes through here before it gets onto a page.
 */
export class World {
  readonly #entrances = new Map<string, Position[]>();
  readonly #places: readonly NamedPlace[];
  readonly #islands: readonly Island[];
  /** Where each person sleeps who has a home outdoors. */
  readonly #homes: readonly Point[];
  /** By the place outdoors, the id of the interior or the name of the region. */
  readonly #pages = new Map<NamedPlace | string, PlacePage>();
  /** By the position at which the game creates someone, where they are by day. */
  readonly #byDay: ReadonlyMap<Position, Position>;
  readonly crossings: readonly ShownCrossing[];
  /** What a player does before something in the world changes. */
  readonly moments: Moments;

  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly evidence: Evidence,
    private readonly itemLink: (itemId: string) => Link | null,
    /** Whether the pages leave out what is unconfirmed. */
    readonly onlyProven: boolean,
    wording: Wording,
  ) {
    const speakersOf = (id: string) => {
      const holders = evidence.chain.holders.get(id);
      if (holders === undefined) return null;
      const names = holders.map(({ figure, name }) =>
        figure === null ? (shownText(name) ?? "") : nameOfCharacter(loaded.rows, figure.facts),
      );
      return [...new Set(names)];
    };
    const placeOf = (position: Position) =>
      this.marksAt(position) === null ? null : this.place(position).name;
    this.moments = new Moments(loaded, speakersOf, placeOf, wording);
    this.crossings = evidence.crossings.flatMap((crossing) => {
      const marks = marksFor(crossing.reach, onlyProven);
      return marks === null ? [] : [{ ...crossing, marks }];
    });
    for (const { from, to } of this.crossings) {
      if (to.cell === null || !this.#isWorld(from.map.id)) continue;
      const known = this.#entrances.get(to.cell.id);
      if (known === undefined) this.#entrances.set(to.cell.id, [from]);
      else known.push(from);
    }
    // In an interior, the same rocks are walls.
    this.#islands = islandsOf(
      loaded.snapshot.floatingIslands.filter(({ position }) => this.#isWorld(position.map.id)),
    );
    const mapId = loaded.snapshot.maps.find(({ id }) => this.#isWorld(id))?.id ?? "";
    this.#homes = loaded.snapshot.people.flatMap((person) => {
      const home = homeOf(person)?.position;
      return home !== undefined && this.#isWorld(home.map.id) ? [home] : [];
    });
    this.#places = loaded.snapshot.places
      .flatMap((row) => this.#named(row))
      .flatMap((place) => {
        const reach = evidence.place(place.row, place.centre, this.#cellOf(place), mapId);
        const marks = marksFor(reach, onlyProven);
        return marks === null ? [] : [{ ...place, unconfirmed: doubtIn(marks) }];
      });
    this.#makePages();
    this.#byDay = new Map(
      loaded.snapshot.people.flatMap(({ position, routines }) => {
        const place = byDay(routines, (area) => this.canWalkTo(position, area) !== false);
        return place === null ? [] : [[position, place] as const];
      }),
    );
  }

  /** Whether something may lead into or out of an interior that the pages leave out. */
  hasDoubtfulWay(page: PlacePage): boolean {
    const [cellId] = [...this.#pages].find(([, other]) => other === page) ?? [];
    return this.evidence.crossings.some(
      ({ from, to, reach }) =>
        reach.kind === "unconfirmed" &&
        marksFor(reach, this.onlyProven) === null &&
        (from.cell?.id === cellId) !== (to.cell?.id === cellId),
    );
  }

  get pages(): PlacePage[] {
    return [...this.#pages.values()].sort((x, y) => x.address.localeCompare(y.address, "en"));
  }

  /** What a page says about a spot, or null when it must not show it. */
  marksAt(position: Position): readonly Condition[] | null {
    return marksFor(this.evidence.at(position), this.onlyProven);
  }

  /** How far to look up or down for something. Empty when that is no help: it is close, or the place says it already. */
  hintAt(position: Position): readonly Condition[] {
    const hint = this.evidence.hintOf(position);
    return hint === null ||
      hint.is === "beside" ||
      hint.metres < SEEN_AT_ONCE ||
      isFloating(this.place(position).name)
      ? []
      : [awayCondition(hint.is, hint.metres)];
  }

  /** Whether someone who starts at a spot can walk into the area of one of their routines. Null when nothing tells. */
  canWalkTo(from: Position, area: AreaShape): boolean | null {
    return this.evidence.area.canWalkTo(from, area);
  }

  /** What a page says about anything that a need can say, or null when it must not show it. */
  marksOf(need: Need): readonly Condition[] | null {
    return marksFor(this.evidence.reachOf(need), this.onlyProven);
  }

  /** Whether someone does something at this spot. A quest can move a person before they do it. */
  happensAt({ origin, position }: Figure, need: Need): boolean {
    if (origin.kind !== "person") return true;
    const isEarly = this.evidence.isDoneWhileKept(origin.id, need);
    if (origin.keptBy !== null || isEarly) return origin.keptBy !== null && isEarly;
    const spots = this.evidence.spotsAfterMove(origin.id, need);
    return spots === null ? !origin.isMoved : spots.includes(position);
  }

  isShown(need: Need): boolean {
    return this.marksOf(need) !== null;
  }

  /** The rules that say what each thing takes. */
  get chain(): Chain {
    return this.evidence.chain;
  }

  /** What has to happen before a row of a scene is there, or null when no page must show it. */
  conditionsOf(kind: SceneKind, row: SceneRow): readonly Condition[] | null {
    const marks = marksFor(this.evidence.of(kind, row.id), this.onlyProven);
    if (marks === null) return null;
    const { need, broughtBy } = this.evidence.presenceOf(kind, row);
    const way = this.evidence.wayThereOf(row.position);
    const told = [
      ...(way === null ? [] : [wayCondition(way, this.itemLink)]),
      ...(kind === "door" ? [] : this.hintAt(row.position)),
      ...marks,
    ];
    return broughtBy === null || this.evidence.reachOf(need).kind !== "reachable"
      ? told
      : [laterBy(this.moments, broughtBy, (quest) => this.questName(quest)), ...told];
  }

  /** The doors that are closed, always or at some hours, on the easiest way to a spot, the first one first. */
  doorsBefore(position: Position): readonly Door[] {
    return this.evidence.doorsBefore(position);
  }

  /** The name of a quest that the journal shows and that a page may name. */
  questName(quest: Quest | null): string | null {
    return quest === null || this.marksOf(this.chain.quest(quest)) === null
      ? null
      : questName(quest);
  }

  /** For the report about what the pages leave out. */
  reachOf(kind: SceneKind, id: string): Reach {
    return this.evidence.of(kind, id);
  }

  questReach(id: string): Reach {
    return this.evidence.quest(id);
  }

  /** Where a player finds what the game puts at this position. People leave theirs for the places of their day. */
  spot(position: Position): Spot {
    const day = this.#byDay.get(position);
    return this.ground(day !== undefined && this.#isBeside(day, position) ? day : position);
  }

  /**
   * Whether both lie on one page. The texts name the place where the game creates someone, so a spot in another place
   * would contradict them.
   */
  #isBeside(one: Position, other: Position): boolean {
    if (one.map.id !== other.map.id) return false;
    // The place of one's day can be an interior that no page shows.
    if (!this.#isWorld(one.map.id)) return one.cell?.id === other.cell?.id;
    return this.link(one).address === this.link(other).address;
  }

  /** The same spot of the ground, whoever starts there. */
  ground({ map, x, y, z }: Position): Spot {
    return {
      map: this.#isWorld(map.id) ? "world" : "interior",
      x: metres(x),
      y: metres(y),
      z: metres(z),
    };
  }

  /** In metres as the crow flies. A spot in an interior has no distance of its own. */
  fromStart({ map, x, z }: Spot): number {
    const { startPosition } = this.loaded.snapshot.balance.characterCreation;
    return map === "world" ? Math.hypot(x - startPosition.x, z - startPosition.z) : 0;
  }

  /**
   * Where a place outdoors lies, by the region and the nearest town, which players know. Null when neither
   * says anything.
   */
  openingOf(page: PlacePage): string | null {
    const { name, type, centre, region } = page;
    if (centre === null) return null;
    const subject = capitalized(placeNamed(name));
    const are = isSeveral(name) ? "are" : "is";
    if (this.fromStart(centre) < AT_START) return `${subject} is where a new character starts.`;
    const town = this.#nearestTown(page, centre);
    const isInTown =
      type !== "Settlement" && town?.boxes.some((box) => isOver(box, centre)) === true;
    const beside =
      town === undefined
        ? null
        : `${direction(town.centre, centre).toLowerCase()} of ${placeNamed(town.name)}`;
    const passage = this.#passageTo(page);
    const through = passage === null ? "" : ` You first get there through ${placeNamed(passage)}.`;
    if (type === "Region") return beside === null ? null : `${subject} ${are} ${beside}.`;
    if (type === "Settlement") {
      const around = region === null ? "" : ` ${atPlace(region)}`;
      const from = beside === null ? "" : region === null ? ` ${beside}` : `, ${beside}`;
      return `${subject} is a settlement${around}${from}.${through}`;
    }
    if (isInTown) {
      const isAside = Math.hypot(centre.x - town.centre.x, centre.z - town.centre.z) > MIDDLE;
      return `${subject} ${are} in ${isAside ? `the ${beside}` : town.name}.${through}`;
    }
    // A small world can have no town. Then the nearest place says where this one is.
    const near =
      town === undefined && passage === null ? this.#nearestPlace(page, centre) : undefined;
    if (near !== undefined)
      return `${subject} ${are} ${direction(near.centre, centre).toLowerCase()} of ${placeNamed(near.name)}.`;
    const spot = [beside, region === null ? null : atPlace(region)].filter((part) => part !== null);
    if (spot.length === 0 && passage !== null)
      return `You first get to ${placeNamed(name)} through ${placeNamed(passage)}.`;
    return spot.length === 0 ? null : `${subject} ${are} ${spot.join(" ")}.${through}`;
  }

  #nearestPlace({ address }: PlacePage, centre: Point): NamedPlace | undefined {
    const away = ({ centre: { x, z } }: NamedPlace) => Math.hypot(x - centre.x, z - centre.z);
    return this.#places
      .filter(
        (place) =>
          place.type !== "Region" &&
          place.unconfirmed === null &&
          this.#pageOf(place).address !== address,
      )
      .toSorted((a, b) => away(a) - away(b))[0];
  }

  #nearestTown({ address }: PlacePage, centre: Point): NamedPlace | undefined {
    const away = ({ centre: { x, z } }: NamedPlace) => Math.hypot(x - centre.x, z - centre.z);
    return this.#places
      .filter(
        (place) =>
          place.type === "Settlement" &&
          place.unconfirmed === null &&
          this.#pageOf(place).address !== address,
      )
      .sort((a, b) => away(a) - away(b))[0];
  }

  /**
   * The interior that a new character has to pass, for a place right behind it. Farther on, everyone has been
   * through it already.
   */
  #passageTo({ address, unconfirmed }: PlacePage): string | null {
    const known = this.#places.find((one) => this.#pageOf(one).address === address);
    if (unconfirmed !== null || known === undefined) return null;
    const last = this.evidence.wayTo(known.row)?.at(-1);
    const isBehind = this.crossings.some(
      ({ from, to }) =>
        last !== undefined &&
        from.cell?.id === last &&
        this.#isWorld(to.map.id) &&
        this.place(to).address === address,
    );
    return isBehind ? shownText(this.loaded.rows.cell.get(last ?? "")?.name ?? null) : null;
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
    const [nearest] = this.#nearest(position);
    const island = islandAt(this.#islands, position);
    if (island !== undefined) {
      // Everything on one island gets the same name, so its middle decides which place it's beside.
      const middle = { ...position, ...island.centre };
      const beside =
        this.#around(middle).find((place) => !isWide(place)) ?? this.#nearest(middle)[0]?.place;
      const isAbove =
        inside?.boxes.every(
          (box) => !isOver(box, position) || position.y > box.centerY + Math.abs(box.sizeY) / 2,
        ) ?? position.y - (beside?.centre.y ?? Infinity) > HIGH;
      if (beside !== undefined && isAbove)
        return outdoors(
          floatingIsland(direction(beside.centre, island.centre), placeNamed(beside.name)),
          beside,
        );
    }
    if (inside !== undefined) return outdoors(inside.name, inside);
    const door = this.#nearestDoor(position);
    // A player knows a village before the door of a cellar beside it.
    const isByVillage = nearest?.place.type === "Settlement" && nearest.distance <= NEAR;
    const isAtDoor =
      door !== null && !isByVillage && door.distance < (nearest?.distance ?? Infinity);
    if (nearest !== undefined && (nearest.distance <= NEAR || region === null)) {
      const { centre, name } = nearest.place;
      // Every player knows this spot, and nobody knows yet where the nearest place is.
      if (this.fromStart(this.ground(position)) < AT_START)
        return outdoors(START_SPOT[gameOf(this.loaded.snapshot.build)], nearest.place);
      return outdoors(
        isAtDoor
          ? `Near ${placeNamed(door.name)}`
          : `${direction(centre, position)} of ${placeNamed(name)}`,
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

  /** The page of a place row of the snapshot. Null when it gets none. */
  linkOf(row: PlaceRow): { readonly link: PlaceLink; readonly unconfirmed: string | null } | null {
    const [place] = this.#named(row);
    const known = this.#places.find(({ row: { id } }) => id === place?.row.id);
    if (known === undefined) return null;
    return { link: linkTo(this.#pageOf(known)), unconfirmed: known.unconfirmed };
  }

  /** The game shows a place on its map or announces it. Others only drive music and events. */
  #named(row: PlaceRow): Omit<NamedPlace, "unconfirmed">[] {
    const { placeType, volumes, position } = row;
    const name = shownText(row.name);
    if (name === null || !(row.shownOnMap || row.announcedOnEntry) || volumes.length === 0)
      return [];
    const area = volumes.reduce((sum, { sizeX, sizeZ }) => sum + Math.abs(sizeX * sizeZ), 0);
    const homes = this.#homes.filter((home) => volumes.some((box) => isOver(box, home))).length;
    // Not every game says what kind of place it is. Then a village is where several people have their homes.
    const isSettlement = placeType === "City" || (placeType === null && homes >= VILLAGE);
    const isWide = placeType === "Region" && area > SMALL_REGION;
    const kind = placeType === null ? null : "Place";
    return [
      {
        row,
        name,
        isRegion: placeType === "Region",
        boxes: volumes,
        area,
        centre: position ?? middleOf(volumes),
        cellId: position?.cell?.id ?? null,
        type: isWide ? "Region" : isSettlement ? "Settlement" : kind,
      },
    ];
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
      if (around === undefined) return [];
      for (const place of this.#places)
        if (
          place !== around &&
          place.area < around.area &&
          around.boxes.some((box) => isOver(box, place.centre))
        )
          inside.push(this.#pageOf(place));
    }
    return inside.sort((x, y) => x.address.localeCompare(y.address, "en")).map(linkTo);
  }

  /** The places that the game names and that a player can't get to. `isBuilt` tells whether their land is in the game. */
  closedPlaces(): (ClosedPlaceDocument & { readonly isBuilt: boolean })[] {
    const mapId = this.loaded.snapshot.maps.find(({ id }) => this.#isWorld(id))?.id ?? "";
    return this.loaded.snapshot.places
      .flatMap((row) => this.#named(row))
      .flatMap((place) => {
        const { row, name, type, centre: middle } = place;
        const cell = this.#cellOf(place);
        if (this.evidence.place(row, middle, cell, mapId).kind !== "unavailable") return [];
        const isBuilt = cell?.inBuild !== false;
        const address = slug(name);
        const centre = worldSpot(middle);
        const page = { address, name, addition: null, type, region: null, centre, unconfirmed: null }; // prettier-ignore
        const town = isBuilt ? this.#nearestTown(page, middle) : undefined;
        return {
          name,
          address,
          opening: isBuilt ? this.openingOf(page) : null,
          beside: town === undefined ? null : this.#pageOf(town).address,
          isBuilt,
        };
      });
  }

  /** Every place that the map can name. */
  places(): PlacesDocument {
    const outdoors = this.#places.map((place) => {
      const { name, address, region, unconfirmed } = this.#pageOf(place);
      const centre = worldSpot(place.centre);
      return { name, address, isRegion: isWide(place), region, centre, unconfirmed };
    });
    const interiors = [...this.#pages].flatMap(([key, { name, address, type, unconfirmed }]) =>
      type === "Interior" && typeof key === "string"
        ? [{ name, address, entrances: this.#waysInto(key), unconfirmed }]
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
      readonly unconfirmed: string | null;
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
        unconfirmed: place.unconfirmed,
      };
    });
    const { snapshot, rows } = this.loaded;
    for (const cell of snapshot.cells) {
      const { id, map, name, crimeRegion } = cell;
      const marks = marksFor(this.evidence.cell(cell), this.onlyProven);
      if (marks === null) continue;
      const unconfirmed = doubtIn(marks);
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
          unconfirmed,
        });
        continue;
      }
      const region = shownText(rows.crimeRegion.get(crimeRegion?.id ?? "")?.name ?? null);
      if (region === null) continue;
      const known = drafts.findIndex(({ key }) => key === region);
      // One spot that a player gets to is enough for the whole region.
      const isDoubted = known !== -1 && drafts[known]?.unconfirmed != null;
      if (known !== -1 && (!isDoubted || unconfirmed !== null)) continue;
      if (known !== -1) drafts.splice(known, 1);
      drafts.push({
        key: region,
        name: region,
        type: "Region",
        region: null,
        centre: null,
        at: null,
        unconfirmed,
      });
    }

    for (const [address, same] of Map.groupBy(drafts, ({ name }) => slug(name))) {
      /** The address of a page stays when a place gets another article. */
      const differences: ((draft: Draft) => { address: string; words: string } | null)[] = [
        () => null,
        ({ type, region }) =>
          type === "Region"
            ? { address: "region", words: "region" }
            : region === null
              ? null
              : { address: `in ${region}`, words: atPlace(region) },
        ({ at, name }) => {
          const nearest = at === null ? undefined : this.#nearest(at, name)[0];
          if (at === null || nearest === undefined) return null;
          const side = direction(nearest.place.centre, at).toLowerCase();
          const { name: near } = nearest.place;
          return { address: `${side} of ${near}`, words: `${side} of ${placeNamed(near)}` };
        },
      ];
      const additions = differences
        .map((read) => same.map(read))
        .find(
          (words) => new Set(words.map((word) => slug(word?.address ?? ""))).size === same.length,
        );
      if (additions === undefined) throw new Error(`Nothing tells the places ${address} apart.`);
      same.forEach(({ key, name, type, region, centre, unconfirmed }, position) => {
        const addition = additions[position] ?? null;
        const full = addition === null ? address : `${address}-${slug(addition.address)}`;
        this.#pages.set(key, {
          address: full,
          name,
          addition: addition?.words ?? null,
          type,
          region,
          centre,
          unconfirmed,
        });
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

  /** The closest way into an interior. The spot of the way itself needs another name. */
  #nearestDoor({ x, z }: Point): { readonly name: string; readonly distance: number } | null {
    let nearest: { name: string; distance: number } | null = null;
    for (const [cellId, entrances] of this.#entrances) {
      const name = shownText(this.loaded.rows.cell.get(cellId)?.name ?? null);
      for (const entrance of name === null ? [] : entrances) {
        const distance = Math.hypot(entrance.x - x, entrance.z - z);
        if (distance >= 1 && distance <= AT_DOOR && distance < (nearest?.distance ?? Infinity))
          nearest = { name: name ?? "", distance };
      }
    }
    return nearest;
  }

  #cellOf({ centre, cellId }: Pick<NamedPlace, "centre" | "cellId">): Cell | undefined {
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
}

function linkTo({ name, address }: PlacePage): PlaceLink {
  return { kind: "place", name, address };
}

function worldSpot({ x, y, z }: Point): Spot {
  return { map: "world", x: metres(x), y: metres(y), z: metres(z) };
}

/** A named part of the world, and not only a hollow that the game calls a region. */
function isWide({ type }: Pick<NamedPlace, "type">): boolean {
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

function direction(
  from: { readonly x: number; readonly z: number },
  to: { readonly x: number; readonly z: number },
): string {
  const eighths = Math.round((Math.atan2(to.z - from.z, to.x - from.x) / Math.PI) * 4);
  return DIRECTIONS[(eighths + 8) % 8] ?? "East";
}

function metres(value: number): number {
  return Math.round(value * 10) / 10;
}
