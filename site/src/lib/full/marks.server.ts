import { type Drawing, spotKey } from "../../../../pipeline/src/map/interiors.ts";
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
import { castUrl, lookOf } from "./cast.server.ts";
import { lineFor } from "./castlists.server.ts";
import { dropsOf } from "./creatures.server.ts";
import {
  creatures,
  interiorMaps,
  items,
  placeDocuments,
  places,
  typeOf,
} from "./documents.server.ts";
import { foundAt } from "./found.ts";
import { kindOf } from "./kinds.ts";
import type { Floors, Held, Holds, Inside, ItemSpots, Lead, MarkRow, Region } from "./marks.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf } from "./photos.ts";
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
  isUnconfirmed,
  odds,
  told,
  valueOf,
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

/** The page of someone and how they look, for a row that is about them. */
const about = (page: CastLink | null): Pick<MarkRow, "href" | "look"> => {
  const href = castUrl(page);
  const look = page ? figureOf(page.kind, photosOf(page.kind, page.address).cutout) : undefined;
  return { ...(href ? { href } : {}), ...(look ? { look } : {}) };
};
const looking = (address: string | null): Pick<MarkRow, "look"> => {
  const look = lookOf(address);
  return look ? { look } : {};
};
/** The photo of a place, wide enough for the panel of a mark. */
function viewOver(address: string): Pick<MarkRow, "view"> {
  const { scene } = photosOf("place", address);
  if (!scene) return {};
  const files = scene.srcset.split(", ").map((each) => each.split(" ") as [string, string]);
  const [src] = files.find(([, width]) => parseInt(width) >= 640) ?? files.at(-1)!;
  return { view: { src, ...(scene.sky ? { sky: scene.sky } : {}) } };
}

/** What a creature drops, the likeliest first. */
function dropsIn(address: string): Holds[] {
  const creature = creatures.get(address);
  const all = creature ? dropsOf(creature) : [];
  return holding(
    "Drops",
    all.map(({ name, href, look, amount, chance }) => ({
      name,
      href,
      ...(look ? { look } : {}),
      ...(amount ? { many: amount } : {}),
      value: chance,
    })),
  );
}

/** So many things stand in the panel of a mark. */
const MOST = 5;
const holding = (title: string, all: readonly Held[], rest?: string): Holds[] =>
  all.length === 0
    ? []
    : [
        {
          title,
          rows: all.slice(0, MOST),
          ...(all.length > MOST ? { more: rest ?? all.length - MOST } : {}),
        },
      ];

/** What each container gives, by its spot: first what always lies in it, then the likeliest. */
const loot = new Map<string, (Held & { share: number; worth: number; list: string })[]>();
for (const { address, type, versions } of items.values())
  for (const { name, sources, facts } of versions)
    for (const source of sources) {
      if (!/^(?:container|body)$/.test(source.kind) || isUnconfirmed(source)) continue;
      const share = source.chance.kind === "certain" ? 1 : source.chance.each.to;
      const held = {
        name,
        href: `/items/${address}`,
        ...looking(address),
        ...(source.amount.to > 1 ? { many: range(source.amount) } : {}),
        value: share === 1 ? "Always" : odds(share),
        share,
        worth: facts.value,
        list: type === "Quest item" ? "quest items" : kindOf(type).title.replace(/ and .*$/, ""),
      };
      for (const spot of source.spots) {
        const own = loot.get(spotKey(spot)) ?? [];
        own.push(held);
        loot.set(spotKey(spot), own);
      }
    }
/** What most of some things are, by the names of their lists: `recipes, potions and food`. */
const kindsOf = (lists: readonly string[]) =>
  and(
    [...Map.groupBy(lists, (list) => list)]
      .toSorted(([, a], [, b]) => b.length - a.length)
      .slice(0, 3)
      .map(([list]) => (list === "Miscellaneous" ? "other things" : list.toLowerCase())),
  );
/** What the containers of a row hold. Two that look alike can hold different things. */
function lootOf(spots: readonly Spot[]): Pick<MarkRow, "holds" | "holdsAt"> {
  const holds: Holds[] = [];
  const at = spots.map((spot) => {
    const all = (loot.get(spotKey(spot)) ?? []).toSorted((a, b) => b.share - a.share || b.worth - a.worth); // prettier-ignore
    const [own] = holding(
      "Can hold",
      all.map(({ share: _, worth: __, list: ___, ...held }) => held),
      `Also ${kindsOf(all.slice(MOST).map(({ list }) => list))}`,
    );
    if (!own) return -1;
    if (all.every(({ share }) => share === 1)) own.title = "Holds";
    const known = holds.findIndex((each) => JSON.stringify(each) === JSON.stringify(own));
    return known >= 0 ? known : holds.push(own) - 1;
  });
  if (holds.length === 0) return {};
  return { holds, ...(at.some((index) => index !== 0) ? { holdsAt: at } : {}) };
}

/** What a player meets and finds in an interior: who has a quest or goods, the creatures, and what is worth taking. */
function insideHolds({ quests, shops, creatures, finds }: PlaceDocument): Held[] {
  const isKnown = ({ conditions }: { conditions: readonly Condition[] }) => !isUnconfirmed({ conditions }); // prettier-ignore
  const beasts = [...Map.groupBy(creatures.filter(isKnown), ({ name }) => name).values()]
    .map((same) => ({
      page: same[0]!.page,
      name: same[0]!.name,
      count: same.reduce((sum, { most }) => sum + most, 0),
      level: {
        from: Math.min(...same.map(({ level }) => level.from)),
        to: Math.max(...same.map(({ level }) => level.to)),
      },
    }))
    .toSorted((a, b) => b.level.to - a.level.to || b.count - a.count);
  return [
    ...quests.filter(isKnown).map(({ quest }) => ({
      name: quest,
      line: "Quest",
      ...(questUrl(quest) ? { href: questUrl(quest)! } : {}),
    })),
    ...shops.filter(isKnown).map(({ merchant, page, sells }) => ({
      name: merchant,
      line: wares(sells),
      ...about(page),
    })),
    ...beasts.map(({ name, page, count, level }) => ({
      name,
      ...(count > 1 ? { many: `${count}` } : {}),
      line: `Level ${range(level)}`,
      ...about(page),
    })),
    // What a creature drops stands on its page.
    ...finds
      .filter((find) => isKnown(find) && find.kind !== "creature")
      .map((find) => ({
        name: find.item.name,
        line: foundAt(find),
        ...(find.item.address ? { href: `/items/${find.item.address}` } : {}),
        ...looking(find.item.address),
      })),
  ];
}
/** The levels of the creatures in an interior, which say how dangerous it is. */
function levelsIn({ creatures }: PlaceDocument): string[] {
  const all = creatures.filter(({ conditions }) => !isUnconfirmed({ conditions }));
  if (all.length === 0) return [];
  const levels = all.flatMap(({ level }) => [level.from, level.to]);
  return [`Creatures of level ${range({ from: Math.min(...levels), to: Math.max(...levels) })}`];
}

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
        ...viewOver(address),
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
      type: typeOf(placeDocuments.get(address)!) ?? "",
      lines: [
        ...levelsIn(placeDocuments.get(address)!),
        ...[keyInto(address)].filter((line) => line !== null),
      ],
      href: `/places/${address}`,
      ...viewOver(address),
      holds: holding("Inside", insideHolds(placeDocuments.get(address)!)),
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
    if (own.spots.length > 0) rows.push({ ...rest, whereHref: `/places/${place.address}`, ...own });
  };
  const at = (where: string | null) => where ?? place.name;
  const isHere = ({ map }: Spot) => map === (place.type === "Interior" ? "interior" : "world");
  for (const { quest, from, page, where, spots, conditions } of place.quests) {
    const { lines, ...doubt } = split(conditions);
    add({
      kind: "quests",
      name: quest,
      where: at(where),
      lines: [...(from ? [`Starts with ${from}`] : []), ...lines],
      at: spots,
      ...about(page),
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
        lines: [
          (kind === "people" && page && lineFor(castUrl(page) ?? "", place)) ||
            `Level ${range(level)}`,
          ...(there ? [there] : []),
          ...lines,
        ],
        at: spots,
        ...(kind === "creatures" && page ? { holds: dropsIn(page.address) } : {}),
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
        ...looking(find.item.address),
        ...doubt,
      });
    }
  for (const kind of ["containers", "doors"] as const)
    for (const { name, where, spots, conditions } of place[kind]) {
      const { lines, ...doubt } = split(conditions);
      add({
        kind,
        name,
        where: at(where),
        lines,
        at: spots.filter(isHere),
        ...(kind === "containers" ? lootOf(spots.filter(isHere)) : {}),
        ...doubt,
      });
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

/** Who or what gives an item, with the price or the chance: `Crate 30%` or `Gekki 31 Diyuul`. */
function briefOf(source: Source): string {
  const { value, unit } = valueOf(source);
  const price = value && source.kind === "shop" ? `${value} ${unit}` : value;
  return [giver(source), price].filter(Boolean).join(" ");
}

const isCounted = (source: Source) =>
  [`${source.count} plants`, `${source.count} pieces`].includes(getting(source));

/** Every way to get an item that has a spot on a map. The best ones come first, as in its document. */
export function itemSpots({ address, name: item, versions }: ItemDocument): ItemSpots {
  const rows: MarkRow[] = [];
  const inside: Record<string, MarkRow[]> = {};
  for (const { name, sources } of versions)
    for (const source of sources) {
      const { place, kind } = source;
      const { lines: _, ...doubt } = split(source.conditions);
      const isInside = source.spots.some(({ map }) => map !== "world");
      // Whoever has it stands there with their picture, and everything else with that of the item.
      const { look = lookOf(address) } = about(source.page);
      const row = {
        ...(look ? { look } : {}),
        kind: markOf[kind],
        // The list counts the spots.
        name: giver({ ...source, count: 1 }),
        where: place?.name ?? "",
        ...(place ? { whereHref: `/places/${place.address}` } : {}),
        share: source.chance.kind === "certain" ? 1 : Math.round(source.chance.any * 1000) / 1000,
        brief: [versions.length > 1 ? `${name}:` : "", briefOf(source)].filter(Boolean).join(" "),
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
  return { name: item, ...looking(address), rows, inside };
}

export const regions = (): Region[] =>
  places.outdoors
    .filter(({ isRegion, unconfirmed }) => isRegion && !unconfirmed)
    .map(({ name, centre }) => ({ name, x: centre.x, y: centre.z }));
