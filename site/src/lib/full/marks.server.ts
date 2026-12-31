import { itemUrl } from "./itemlinks.server.ts";
import { type Drawing, spotKey } from "../../../../pipeline/src/map/interiors.ts";
import type {
  CastLink,
  Condition,
  ItemDocument,
  Passage,
  PlaceDocument,
  PlaceLink,
  Source,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";
import { cavern, whirlpools } from "#lib/guide/places.ts";
import { benches } from "./benches.server.ts";
import { castUrl, lookOf, whoOf } from "./cast.server.ts";
import { sentenceFor } from "./castlists.server.ts";
import { dropsAt } from "./creatures.server.ts";
import { hoursOf } from "./people.server.ts";
import {
  creatures,
  interiorMaps,
  items,
  people,
  placeDocuments,
  places,
  typeOf,
  isSettlement,
  questUrl,
} from "./documents.server.ts";
import { kindOf } from "./kinds.ts";
import {
  kinds,
  type Held,
  type Holds,
  type Inside,
  type ItemSpots,
  type Lead,
  type MarkRow,
  type Ranges,
  type Region,
} from "./marks.ts";
import { foundHere } from "./found.ts";
import { textAbout } from "./houses.server.ts";
import { isDrawn, onDrawing, onWorld } from "./insides.server.ts";
import { beforeMove, getHere, homeBehind, needs } from "./panel.server.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, type Photo } from "./photos.ts";
import { placePath } from "./placelinks.ts";
import { questAt } from "./quests.server.ts";
import type { WayPart } from "./questguides.server.ts";
import { idOfLabel, isOpenable } from "./track.ts";
import type { RowSpot } from "./rows.ts";
import { CAVERN, hasIslands, islandsView, spotAt } from "./placeviews.server.ts";
import { servicesIn } from "./services.server.ts";
import { ruleUrl } from "./statlinks.ts";
import {
  markOf,
  crimeOf,
  giver,
  goTo,
  keyFor,
  thereOf,
  isCostly,
  doing,
  isSteady,
  isTaking,
  isTheft,
  isUnconfirmed,
  odds,
  range,
  valueOf,
  wares,
} from "./sources.ts";
import { and, lower, placeInText, spotName } from "./words.ts";

/** Where something stands on one of the maps. */
type Placed = Pick<MarkRow, "spots" | "ranges">;
const outdoors = (spots: readonly Spot[]) =>
  spots.filter(({ map }) => map === "world").map(({ x, z }): [number, number] => [x, z]);
/** The spots of an interior, with what has to be gone to show them. */
function indoors(address: string, spots: readonly Spot[]): Placed {
  const map = interiorMaps.get(address);
  const own = spots.filter(({ map }) => map === "interior").map((spot) => onDrawing(address, spot));
  const ranges = own.map(({ x, y, z }): Ranges | null => {
    const [sure, all] = [map?.sure, map?.all].map((drawing) => drawing?.spots[`${x},${y},${z}`]);
    return sure || all ? { ...(sure ? { sure } : {}), ...(all ? { all } : {}) } : null;
  });
  return {
    spots: own.map(({ x, z }) => [x, z]),
    ...(ranges.some(Boolean) ? { ranges } : {}),
  };
}
/** How a player gets into a room that the map doesn't show, because the mark then stands at its door. */
const intoRoom = (address: string, spots: readonly Spot[], conditions: readonly Condition[]) =>
  interiorMaps.has(address) &&
  spots.some((spot) => spot.map === "interior" && !isDrawn(address, spot))
    ? conditions.flatMap(({ kind, text }) => (kind === "way" ? [text] : []))
    : [];
/** The way to the map of an interior, for one that has a map. */
const leadInto = (address: string, spot?: [number, number]): { leads?: Lead } =>
  interiorMaps.has(address)
    ? { leads: { to: "inside", address, name: placeDocuments.get(address)!.name, ...(spot ? { spot } : {}) } } // prettier-ignore
    : {};

/** What a player has to know at the spot. The doubt stands apart. */
function split(conditions: readonly Condition[], page: CastLink | null = null) {
  const doubt = conditions.find(({ kind }) => kind === "unconfirmed");
  const away = conditions.flatMap(({ kind, text }) => (kind === "away" ? [text] : []));
  return {
    lines: [...needs(conditions, page), ...away],
    ...(doubt ? { unconfirmed: doubt.text } : {}),
  };
}

/** What the law forbids about it. */
const forbidden = (about: Parameters<typeof crimeOf>[0]): { crime?: string } => {
  const crime = crimeOf(about);
  return crime ? { crime } : {};
};

/** The page of someone and how they look, for a row that is about them. */
const about = (page: CastLink | null): Pick<MarkRow, "href" | "look" | "who"> => {
  const href = castUrl(page);
  const look = page ? figureOf(page.kind, photosOf(page.kind, page.address).cutout) : undefined;
  return { ...(href ? { href } : {}), ...(look ? { look } : {}), ...whoOf(page) };
};
const looking = (address: string | null): Pick<MarkRow, "look"> => {
  const look = lookOf(address);
  return look ? { look } : {};
};
const viewOver = (address: string) => viewIn(photosOf("place", address).scene);
/** The photo of a place, wide enough for the panel of a mark. */
function viewIn(scene: Photo | undefined): Pick<MarkRow, "view"> {
  if (!scene) return {};
  const files = scene.srcset.split(", ").map((each) => each.split(" ") as [string, string]);
  const [src] = files.find(([, width]) => parseInt(width) >= 640) ?? files.at(-1)!;
  return { view: { src, ...(scene.sky ? { sky: scene.sky } : {}) } };
}

/** What a creature drops in this place, the likeliest first. */
function dropsIn(address: string, place: PlaceLink): Holds[] {
  const creature = creatures.get(address);
  const all = creature ? dropsAt(creature, place) : [];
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
/** The spots of all containers that can hold anything, also of those that nobody may reach. */
const filled = new Set<string>();
for (const { address, type, versions } of items.values())
  for (const { name, sources, facts } of versions)
    for (const source of sources) {
      if (!/^(?:container|body)$/.test(source.kind)) continue;
      for (const spot of source.spots) filled.add(spotKey(spot));
      if (isUnconfirmed(source)) continue;
      const share = source.chance.kind === "certain" ? 1 : source.chance.each.to;
      const held = {
        name,
        href: itemUrl({ name, address }),
        ...looking(address),
        ...(source.amount.to > 1 ? { many: range(source.amount) } : {}),
        value: share === 1 ? "Always" : odds(share),
        share,
        worth: facts.value,
        list: type === "Quest item" ? "quest items" : kindOf(type).short,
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
      .map(([list]) => (list === "Other" ? "other things" : list.toLowerCase())),
  );
/** What the containers of a row hold. Two that look alike can hold different things. */
function lootOf(spots: readonly Spot[]): Pick<MarkRow, "holds" | "holdsAt"> {
  const holds: Holds[] = [];
  const at = spots.map((spot) => {
    const all = (loot.get(spotKey(spot)) ?? []).toSorted((a, b) => b.share - a.share || b.worth - a.worth); // prettier-ignore
    const [own] = holding(
      "May contain",
      all.map(({ share: _, worth: __, list: ___, ...held }) => held),
      `Also ${kindsOf(all.slice(MOST).map(({ list }) => list))}`,
    );
    if (!own) return -1;
    if (all.every(({ share }) => share === 1)) own.title = "Contains";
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
      line: `Sells ${lower(wares(sells))}`,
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
      .filter((find) => isKnown(find) && isSteady(find) && find.kind !== "creature")
      .map((find) => ({
        name: find.item.name,
        line: foundHere(find),
        ...(find.item.address ? { href: itemUrl(find.item)! } : {}),
        ...looking(find.item.address),
        ...forbidden(find),
      })),
  ];
}
/** What an interior is and how dangerous, in the words of the list of places: `Dungeon, level 1 to 3`. */
function dangerOf(place: PlaceDocument): string {
  const known = place.creatures.filter(({ conditions }) => !isUnconfirmed({ conditions }));
  const all = known.flatMap(({ level }) => [level.from, level.to]);
  const type = typeOf(place) ?? kinds.find(({ id }) => id === "interiors")!.one;
  if (all.length === 0) return type;
  return `${type}, level ${range({ from: Math.min(...all), to: Math.max(...all) })}`;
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
        ...(isSettlement(placeDocuments.get(address)!) ? { isTown: true } : {}),
        ...(unconfirmed ? { unconfirmed } : {}),
      });
  for (const { name, entrances, unconfirmed, address } of places.interiors)
    add({
      kind: "interiors",
      id: address,
      name,
      where: and([...new Set(entrances.map(({ place }) => place))].map((place, at) => (at === 0 ? place : spotName(place)))), // prettier-ignore
      type: dangerOf(placeDocuments.get(address)!),
      lines: [keyInto(address)].flatMap((line) => (line === null ? [] : [`${line}.`])),
      href: `/places/${address}`,
      ...viewOver(address),
      holds: holding("Inside", insideHolds(placeDocuments.get(address)!)),
      ...leadInto(address),
      spots: outdoors(entrances.map(({ spot }) => spot)),
      ...(unconfirmed ? { unconfirmed } : {}),
    });
  if (hasIslands)
    for (const { id, name, spot, up, picture, centre } of islandsView())
      add({
        kind: "places",
        name,
        where: spot.replace(/^Floating island ./, (start) => start.at(-1)!.toUpperCase()),
        lines: [up],
        href: `${islandsPath}#${id}`,
        ...viewIn(picture),
        spots: outdoors([centre]),
      });
  if (isDemo) {
    const { name, where, line, at } = whirlpools;
    const href = ruleUrl("whirlpools");
    add({ kind: "whirlpools", name, where, lines: [line], href, spots: outdoors(at.map(spotAt)) }); // prettier-ignore
    add({
      kind: "interiors",
      name: cavern.name,
      where: cavern.loot.where,
      lines: [cavern.dive],
      href: cavernPath,
      ...viewOver(CAVERN),
      spots: outdoors([spotAt(cavern.steps[0].at)]),
    });
  }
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
    if (own.spots.length > 0) rows.push({ ...rest, whereHref: placePath({ name: rest.where, address: place.address }), ...own }); // prettier-ignore
  };
  const at = (where: string | null) => where ?? place.name;
  const isHere = ({ map }: Spot) => map === (place.type === "Interior" ? "interior" : "world");
  for (const { quest, from, page, where, spots, conditions } of place.quests) {
    const { lines, ...doubt } = split(conditions, page);
    add({
      kind: "quests",
      name: quest,
      where: at(where),
      lines: [...(from ? [`Given by ${from}.`] : []), ...lines], // prettier-ignore
      at: spots,
      ...about(page),
      ...(questUrl(quest) ? { href: questUrl(quest)! } : {}),
      ...doubt,
    });
  }
  for (const { merchant, page, where, sells, spots, conditions } of place.shops) {
    const { lines, ...doubt } = split(conditions, page);
    add({
      kind: "shops",
      name: merchant,
      where: at(where),
      lines: [...(wares(sells) ? [`Sells ${lower(wares(sells))}.`] : []), ...lines], // prettier-ignore
      at: spots,
      ...dayAt(page),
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
      lines: [
        `Takes you to ${and(rides.map(({ to }) => placeInText(to.name)))}.`,
        ...first!.conditions.map(({ text }) => text),
      ],
      at: [first!.spot],
      ...about(first!.page),
      ...(doubts.every(Boolean) ? { unconfirmed: doubts[0]! } : {}),
    });
  }
  const serving = servicesIn(place.address);
  for (const kind of ["people", "creatures"] as const)
    for (const { name, page, where, spots, conditions, level, chance } of place[kind]) {
      const { lines, ...doubt } = split(conditions, page);
      const does = kind === "people" ? serving.get(castUrl(page) ?? "") : undefined;
      const there = thereOf([{ chance, conditions }], "here");
      const beast = kind === "creatures" && page ? restOf(page.address) : null;
      add({
        kind,
        name,
        where: at(where),
        lines: [
          // The price says more than that someone heals.
          ...(does ?? []).map((service) => `${service}.`),
          ...(kind === "people" && page
            ? [beforeMove(page, { kind: "place", name: at(where), address: place.address }) ?? sentenceFor(castUrl(page) ?? "", place) ?? []].flat().filter((line) => !does?.some((service) => service.split(" ")[0] === line.split(" ")[0])) // prettier-ignore
            : [`Level ${range(level)}`]),
          ...(beast?.lines ?? []),
          ...(there ? [there] : []),
          ...lines,
        ],
        at: spots,
        ...(kind === "creatures" && page
          ? {
              holds: dropsIn(page.address, {
                kind: "place",
                name: at(where),
                address: place.address,
              }),
              ...(beast?.radius ? { radius: beast.radius } : {}),
            }
          : dayAt(page)),
        ...(does ? { isServing: true as const } : {}), // prettier-ignore
        ...about(page),
        ...doubt,
      });
    }
  for (const kind of ["finds", "plants"] as const)
    for (const find of place[kind]) {
      // What only luck brings is no reason to go to a spot. Its container has a mark and says what it can hold.
      if (!isSteady(find)) continue;
      const { lines, ...doubt } = split(find.conditions);
      add({
        kind,
        name: find.version ? `${find.item.name} (${find.version})` : find.item.name,
        where: at(find.where),
        lines: [...(kind === "finds" ? [foundHere(find)] : []), ...lines],
        at: find.spots,
        ...(find.item.address ? { href: itemUrl(find.item)! } : {}),
        ...looking(find.item.address),
        ...forbidden(find),
        ...(find.reasons.some(({ kind: about }) => /^(?:gear|only)$/.test(about)) ? { isNotable: true as const } : {}), // prettier-ignore
        ...doubt,
      });
    }
  for (const { id, name, spot, place: at, conditions } of benches)
    if (at.address === place.address) {
      const { lines, ...doubt } = split(conditions);
      add({ kind: "benches", id, name, where: at.name, lines, at: [spot], ...doubt });
    }
  for (const { name, where, spots, conditions } of place.containers) {
    const { lines, ...doubt } = split(conditions);
    const own = spots.filter((spot) => isHere(spot) && filled.has(spotKey(spot)));
    add({
      kind: "containers",
      name,
      where: at(where),
      lines: [...intoRoom(place.address, own, conditions), ...lines],
      at: own,
      ...lootOf(own),
      ...forbidden({ kind: "container", from: name, conditions }),
      ...doubt,
    });
  }
  // A door that anyone can open keeps nobody out, so it has no mark.
  for (const { name, where, spots, conditions } of place.doors)
    for (const spot of spots.filter(isHere)) {
      const { lines, ...doubt } = split(conditions);
      if (lines.length === 0) continue;
      add({
        kind: "doors",
        name: homeBehind(spot, place.address) ?? name,
        where: at(where),
        lines,
        at: [spot],
        ...forbidden({ kind: "door", from: null, conditions }),
        ...doubt,
      });
    }
  const { vines = [], helps } = textAbout(place.address) ?? {};
  const map = place.type === "Interior" ? "interior" : "world";
  const spotsOf = (all: readonly [x: number, y: number, z: number][]) => all.map(([x, y, z]): Spot => ({ map, x, y, z })); // prettier-ignore
  for (const { name, line, at: own } of vines)
    add({ kind: "doors", name, where: place.name, lines: [line], type: "Blocked way", at: spotsOf(own) }); // prettier-ignore
  for (const { name, line, at: own, isSpark } of helps?.rows ?? [])
    if (isSpark) add({ kind: "sparks", name, where: place.name, lines: [line], at: spotsOf(own) });
  return rows;
}

/** What someone does through the day, for the line of hours in the panel. Also of those without a page. */
function dayAt(page: CastLink | null): Pick<MarkRow, "hours"> {
  const person = page?.kind === "person" ? people.get(page.address) : undefined;
  const hours = person ? hoursOf(person) : [];
  return hours.length > 1 || hours[0]?.round ? { hours } : {};
}
/** What a creature does until it notices someone, and how far around it that is. */
function restOf(address: string): Pick<MarkRow, "radius"> & { lines: string[] } {
  const { does, wakes, sees } = creatures.get(address)!.rest;
  if (does === "mixed") return { lines: [] };
  if (does === "stands")
    return sees === null
      ? { lines: ["Stands still until it sees you."] }
      : {
          lines: [`Stands still until it sees you, from up to ${sees} m in front of it.`],
          radius: sees,
        };
  return wakes === null
    ? { lines: ["Sleeps until you come close."] }
    : { lines: [`Sleeps until you come within ${wakes} m.`], radius: wakes };
}

/** The ways out of an interior, and those between two parts of it. */
function wayRows({ address, name, ways }: PlaceDocument): MarkRow[] {
  return ways.flatMap(({ to, here, there, out, in: back, oneWay }): MarkRow[] => {
    const isInner = to.address === address;
    /** The far end of a door inside, as far as the map shows it. */
    const beyond = (spot: Spot): { leads?: Lead } =>
      isDrawn(address, spot) ? { leads: { to: "here", spot: spotOf(spot) } } : {};
    const row = (from: Spot, passage: Passage | null, lead: { leads?: Lead }): MarkRow => {
      const { lines, ...doubt } = split(passage?.conditions ?? []);
      // What a player has to know about a door in the cave itself, such as its hours.
      const about = (passage?.conditions ?? []).flatMap(({ kind, text }) => isInner && kind === "way" ? [text] : []); // prettier-ignore
      return {
        kind: "ways",
        name: isInner ? (passage?.door ?? "Passage") : to.name,
        where: name,
        lines: [...about, ...lines, ...(oneWay ? [oneWay] : [])],
        type: passage ? (isInner ? "Door" : "Exit") : "Entrance",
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
            : leadInto(to.address, spotOf(there)),
        ),
      ];
    return [
      ...(out && isDrawn(address, here) ? [row(here, out, beyond(there))] : []),
      ...(back && isDrawn(address, there) ? [row(there, back, beyond(here))] : []),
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
  const taking = source.conditions.find(isTaking);
  // What a creature leaves needs no words.
  const who = taking && source.kind !== "creature" ? `${doing(taking)} ${giver(source)}` : giver(source); // prettier-ignore
  return [who, price, isTheft(source) ? "(theft)" : ""].filter(Boolean).join(" ");
}

/** Every way to get an item that has a spot on a map. The best ones come first, as in its document. */
export function itemSpots({ address, name: item, versions }: ItemDocument): ItemSpots {
  const rows: MarkRow[] = [];
  const inside: Record<string, MarkRow[]> = {};
  for (const { name, sources } of versions)
    for (const source of sources) {
      const { place, kind } = source;
      const { lines: _, ...doubt } = split(source.conditions);
      const isInside = source.spots.some(({ map }) => map !== "world");
      const linesAt = (isEntrance: boolean) => [
        ...(versions.length > 1 ? [name] : []),
        ...getHere(source, isEntrance),
        ...(place ? intoRoom(place.address, source.spots, source.conditions) : []),
      ];
      // Whoever has it stands there with their picture, and everything else with that of the item.
      const { look = lookOf(address), who } = about(source.page);
      const row = {
        ...(look ? { look } : {}),
        ...(who ? { who } : {}),
        kind: markOf[kind],
        // The list counts the spots.
        name: giver({ ...source, count: 1 }),
        where: place?.name ?? "",
        ...(place ? { whereHref: placePath(place) } : {}),
        share: source.chance.kind === "certain" ? 1 : Math.round(source.chance.any * 1000) / 1000,
        brief: [versions.length > 1 ? `${name}:` : "", briefOf(source)].filter(Boolean).join(" "),
        lines: linesAt(false),
        ...(isSteady(source) && !isCostly(source) ? { isSteady: true as const } : {}),
        ...forbidden(source),
        ...doubt,
      };
      const spots = goTo(source).map(({ x, z }): [number, number] => [x, z]);
      if (spots.length > 0)
        rows.push({ ...row, lines: linesAt(isInside), ...(isInside && place ? leadInto(place.address) : {}), spots }); // prettier-ignore
      if (!place || !interiorMaps.has(place.address)) continue;
      const own = indoors(place.address, source.spots);
      if (own.spots.length > 0) (inside[place.address] ??= []).push({ ...row, ...own });
    }
  return { name: item, ...looking(address), rows, inside };
}

/** A pin of the map beside a walkthrough: its number, what stands behind it there and where it is. */
interface Stop {
  label: string;
  name: string;
  spots: readonly RowSpot[];
}
/** The pins of a step. Its choices have pins of their own, as long as their names don't tell how the quest ends. */
function stopsOf(step: WayPart, at: number, endings: readonly { name: string }[]): Stop[] {
  const number = `${at + 1}`;
  const all = (part: WayPart): RowSpot[] => [...part.spots, ...part.parts.flatMap(all)];
  if (step.below === "decision" && !isOpenable(step, endings))
    return [{ label: number, name: `Step ${number}`, spots: all(step) }];
  const [lettered, plain] = [step.parts.filter(({ label }) => label), step.parts.filter(({ label }) => !label)]; // prettier-ignore
  return [
    { label: number, name: step.name, spots: [...step.spots, ...plain.flatMap(all)] },
    ...lettered.map((part) => ({ label: part.label!, name: part.name || step.name, spots: all(part) })), // prettier-ignore
  ];
}
/** Where each step of a quest is, with the numbers and names that its page gives them. */
export function stepSpots(address: string): ItemSpots {
  const { name, guide, steps } = questAt(address);
  const all: Stop[] = guide
    ? guide.steps.flatMap((step, at) => stopsOf(step, at, guide.endings.rows))
    : steps.map(({ number, title, spots }) => ({ label: `${number}`, name: title, spots: spots ?? [] })); // prettier-ignore
  const rows: MarkRow[] = [];
  const inside: Record<string, MarkRow[]> = {};
  for (const { label, name: title, spots } of all) {
    const row = {
      kind: "quests",
      id: `step-${label}`,
      number: label,
      name: title,
      where: "",
      lines: [],
      href: `/quests/${address}#${idOfLabel(label)}`,
    };
    const outside = spots.filter((spot) => !spot.inside);
    if (outside.length > 0) rows.push({ ...row, spots: outside.map(({ x, z }) => [x, z]) });
    for (const [within, own] of Map.groupBy(
      spots.filter((spot) => spot.inside),
      (spot) => spot.inside!,
    )) {
      // prettier-ignore
      const doors = onWorld([], within).map(({ x, z }): [number, number] => [x, z]);
      if (doors.length > 0) rows.push({ ...row, ...leadInto(within), spots: doors });
      const drawn = indoors(
        within,
        own.map(({ x, y, z }) => ({ map: "interior", x, y, z })),
      );
      (inside[within] ??= []).push({ ...row, ...drawn });
    }
  }
  return { name, rows, inside };
}

/** The regions with the middle of each. One without a spot of its own has its name amid its places. */
export const regions = (): (Region & { address: string })[] =>
  [...placeDocuments.values()]
    .filter(({ type, unconfirmed }) => type === "Region" && !unconfirmed)
    .flatMap(({ name, address, centre, places: own }) => {
      const spots = centre ? [centre] : own.flatMap((place) => placeDocuments.get(place.address)?.centre ?? []); // prettier-ignore
      if (spots.length === 0) return [];
      const mean = (value: "x" | "z") => spots.reduce((sum, spot) => sum + spot[value], 0) / spots.length; // prettier-ignore
      return { name, address, x: mean("x"), y: mean("z") };
    });
