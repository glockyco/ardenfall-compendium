import type { Drawing } from "../../../../pipeline/src/map/interiors.ts";
import type {
  CastLink,
  Condition,
  ItemDocument,
  Passage,
  PlaceDocument,
  Range,
  Source,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { interiorMaps, placeDocuments, places } from "./documents.server.ts";
import { foundAt } from "./found.ts";
import type { Floors, Inside, ItemSpots, Lead, MarkRow, Region } from "./marks.ts";
import { questUrl } from "./quests.server.ts";
import {
  markOf,
  catchesOf,
  getting,
  giver,
  goTo,
  keyFor,
  thereOf,
  isCrime,
  isSteady,
  told,
  wares,
  whenOf,
} from "./sources.ts";
import { and, spotName } from "./words.ts";

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);

/** Where something stands on one of the maps. */
type Placed = Pick<MarkRow, "spots" | "floors">;
const outdoors = (spots: readonly Spot[]) =>
  spots.filter(({ map }) => map === "world").map(({ x, z }): [number, number] => [x, z]);
/** The spots of an interior, with their floors where it has several. */
function indoors(address: string, spots: readonly Spot[]): Placed {
  const map = interiorMaps.get(address);
  const own = spots.filter((spot) => spot.map === "interior");
  const floors = own.map(({ x, y, z }): Floors | null => {
    const [sure, all] = [map?.sure, map?.all].map((drawing) => drawing?.spots[`${x},${y},${z}`]);
    return sure || all ? { ...(sure ? { sure } : {}), ...(all ? { all } : {}) } : null;
  });
  return {
    spots: own.map(({ x, z }) => [x, z]),
    ...(floors.some(Boolean) ? { floors } : {}),
  };
}
/** The way to the map of an interior, for one that has a map. */
const leadInto = (address: string): { leads?: Lead } =>
  interiorMaps.has(address)
    ? { leads: { to: "inside", address, name: placeDocuments.get(address)!.name } }
    : {};

/**
 * The one condition that a player has to know at the spot: what opens it, or that it isn't always there. The
 * pages say the rest. The doubt stands apart.
 */
function split(conditions: readonly Condition[]) {
  const doubt = conditions.find(({ kind }) => kind === "unconfirmed");
  const lock = conditions.find(({ kind }) => kind === "locked");
  return {
    lines: [lock ? told(lock) : whenOf(conditions)].filter((line) => line !== null),
    ...(doubt ? { unconfirmed: doubt.text } : {}),
  };
}

/** The page of someone, for a row that is about them. */
const about = (page: CastLink | null): { href?: string } => {
  const href = castUrl(page);
  return href ? { href } : {};
};

/** The key that opens the only way into an interior. */
const keyInto = (address: string): string | null => {
  const into = (placeDocuments.get(address)?.ways ?? []).flatMap((way) => way.in ?? []);
  return into.length === 1 ? keyFor(into[0]!.conditions) : null;
};

/** Everything that the world map can show, the kinds together. */
export function markRows(): MarkRow[] {
  const rows: MarkRow[] = [];
  const add = (row: MarkRow) => {
    if (row.spots.length > 0) rows.push(row);
  };
  for (const { name, address, isRegion, region, centre, unconfirmed } of places.outdoors)
    if (!isRegion)
      add({
        kind: "places",
        id: address,
        name,
        where: region ?? "",
        lines: [],
        href: `/places/${address}`,
        spots: outdoors([centre]),
        ...(placeDocuments.get(address)?.type === "Settlement" ? { isTown: true } : {}),
        ...(unconfirmed ? { unconfirmed } : {}),
      });
  for (const { name, entrances, unconfirmed, address } of places.interiors)
    add({
      kind: "interiors",
      id: address,
      name,
      where: and([...new Set(entrances.map(({ place }) => place))].map((place, at) => (at === 0 ? place : spotName(place)))), // prettier-ignore
      lines: [keyInto(address)].filter((line) => line !== null),
      href: `/places/${address}`,
      ...leadInto(address),
      spots: outdoors(entrances.map(({ spot }) => spot)),
      ...(unconfirmed ? { unconfirmed } : {}),
    });
  for (const place of placeDocuments.values())
    rows.push(...rowsOf(place, (spots) => ({ spots: outdoors(spots) })));
  return rows;
}

/** What a place holds. `placed` picks the spots that lie on the map. */
function rowsOf(place: PlaceDocument, placed: (spots: readonly Spot[]) => Placed): MarkRow[] {
  const rows: MarkRow[] = [];
  const add = (row: Omit<MarkRow, keyof Placed> & { at: readonly Spot[] }) => {
    const { at: spots, ...rest } = row;
    const own = placed(spots);
    if (own.spots.length > 0) rows.push({ ...rest, ...own });
  };
  const at = (where: string | null) => where ?? place.name;
  for (const { quest, from, where, spots, conditions } of place.quests) {
    const { lines, ...doubt } = split(conditions);
    add({
      kind: "quests",
      name: quest,
      where: at(where),
      lines: [...(from ? [`Starts with ${from}`] : []), ...lines],
      at: spots,
      ...(questUrl(quest) ? { href: questUrl(quest)! } : {}),
      ...doubt,
    });
  }
  for (const { merchant, page, where, sells, spots, conditions } of place.shops) {
    const { lines, ...doubt } = split(conditions);
    add({
      kind: "shops",
      name: merchant,
      where: at(where),
      lines: [...(wares(sells) ? [wares(sells)] : []), ...lines],
      at: spots,
      ...about(page),
      ...doubt,
    });
  }
  // A ride stands on the pages of both ends.
  const leaving = place.rides.filter(({ from }) => from.address === place.address);
  for (const [, rides] of Map.groupBy(leaving, ({ who, spot }) => `${who} ${spot.x} ${spot.z}`)) {
    const [first] = rides;
    const doubts = rides.map(({ unconfirmed }) => unconfirmed);
    add({
      kind: "travel",
      name: first!.who,
      where: first!.from.name,
      lines: [`To ${and(rides.map(({ to }) => to.name))}`],
      at: [first!.spot],
      ...about(first!.page),
      ...(doubts.every(Boolean) ? { unconfirmed: doubts[0]! } : {}),
    });
  }
  for (const kind of ["people", "creatures"] as const)
    for (const { name, page, where, spots, conditions, level, chance } of place[kind]) {
      const { lines, ...doubt } = split(conditions);
      const there = thereOf([{ chance, conditions }]);
      add({
        kind,
        name,
        where: at(where),
        lines: [`Level ${range(level)}`, ...(there ? [there] : []), ...lines],
        at: spots,
        ...about(page),
        ...doubt,
      });
    }
  for (const kind of ["finds", "plants"] as const)
    for (const find of place[kind]) {
      const { lines, ...doubt } = split(find.conditions);
      add({
        kind,
        name: find.version ? `${find.item.name} (${find.version})` : find.item.name,
        where: at(find.where),
        lines: [...(kind === "finds" ? [foundAt(find)] : []), ...lines],
        at: find.spots,
        ...(find.item.address ? { href: `/items/${find.item.address}` } : {}),
        ...doubt,
      });
    }
  for (const kind of ["containers", "doors"] as const)
    for (const { name, where, spots, conditions } of place[kind]) {
      const { lines, ...doubt } = split(conditions);
      add({ kind, name, where: at(where), lines, at: spots, ...doubt });
    }
  return rows;
}

/** The ways out of an interior, and those between two parts of it. */
function wayRows({ address, name, ways }: PlaceDocument): MarkRow[] {
  return ways.flatMap(({ to, here, there, out, in: back, oneWay }): MarkRow[] => {
    const isInner = to.address === address;
    const row = (from: Spot, passage: Passage | null, lead: { leads?: Lead }): MarkRow => {
      const { lines, ...doubt } = split(passage?.conditions ?? []);
      return {
        kind: "ways",
        name: isInner ? (passage?.door ?? "Passage") : to.name,
        where: name,
        lines: [...lines, ...(oneWay ? [oneWay] : [])],
        ...indoors(address, [from]),
        ...doubt,
        ...lead,
      };
    };
    const spotOf = ({ x, z }: Spot): [number, number] => [x, z];
    if (!isInner)
      return [
        row(
          here,
          out,
          there.map === "world"
            ? { leads: { to: "world", spot: spotOf(there) } }
            : leadInto(to.address),
        ),
      ];
    return [
      ...(out ? [row(here, out, { leads: { to: "here", spot: spotOf(there) } })] : []),
      ...(back ? [row(there, back, { leads: { to: "here", spot: spotOf(here) } })] : []),
    ];
  });
}

/** Every interior that has a map, with everything that the map can show. */
export function insides(): Inside[] {
  const drawn = (drawing: Drawing | null) => {
    if (!drawing) return null;
    const { spots: _, ...rest } = drawing;
    return rest;
  };
  return [...interiorMaps.values()].map(({ address, sure, all }) => {
    const place = placeDocuments.get(address);
    if (!place) throw new Error(`there is a map of "${address}", but no such place`);
    const { name, unconfirmed } = place;
    const known = places.interiors.find((each) => each.address === address);
    return {
      address,
      name,
      where: known?.entrances[0]?.place ?? "",
      ...(unconfirmed ? { unconfirmed } : {}),
      drawings: { sure: drawn(sure), all: drawn(all) },
      rows: [...wayRows(place), ...rowsOf(place, (spots) => indoors(address, spots))],
    };
  });
}

const isCounted = (source: Source) =>
  [`${source.count} plants`, `${source.count} pieces`].includes(getting(source));

/** Every way to get an item that has a spot on a map. The best ones come first, as in its document. */
export function itemSpots({ name: item, versions }: ItemDocument): ItemSpots {
  const rows: MarkRow[] = [];
  const inside: Record<string, MarkRow[]> = {};
  for (const { name, sources } of versions)
    for (const source of sources) {
      const { place, kind } = source;
      const { lines: _, ...doubt } = split(source.conditions);
      const isInside = source.spots.some(({ map }) => map !== "world");
      const row = {
        kind: markOf[kind],
        // The list counts the spots.
        name: giver({ ...source, count: 1 }),
        where: place?.name ?? "",
        lines: [
          ...(versions.length > 1 ? [name] : []),
          // The number of marks already says how many plants or pieces there are.
          ...[
            [isCounted(source) ? "" : getting(source), ...catchesOf(source)]
              .filter(Boolean)
              .join(", "),
          ].filter(Boolean),
        ],
        ...(isSteady(source) && !isCrime(source) ? { isSteady: true as const } : {}),
        ...doubt,
      };
      const spots = goTo(source).map(({ x, z }): [number, number] => [x, z]);
      if (spots.length > 0)
        rows.push({ ...row, ...(isInside && place ? leadInto(place.address) : {}), spots });
      if (!place || !interiorMaps.has(place.address)) continue;
      const own = indoors(place.address, source.spots);
      if (own.spots.length > 0) (inside[place.address] ??= []).push({ ...row, ...own });
    }
  return { name: item, rows, inside };
}

export const regions = (): Region[] =>
  places.outdoors
    .filter(({ isRegion, unconfirmed }) => isRegion && !unconfirmed)
    .map(({ name, centre }) => ({ name, x: centre.x, y: centre.z }));
