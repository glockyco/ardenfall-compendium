import { textAbout } from "./houses.server.ts";
import { itemUrl } from "./itemlinks.server.ts";
import type { PlaceDocument, Reward } from "../../../../pipeline/src/publish/document.ts";
import { described, game, isDemo, titled } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";
import { aboutIslands, cavern, type PlaceText } from "../guide/places.ts";
import { creation, interiorMaps, names, placeDocuments } from "./documents.server.ts";
import type { Fact } from "./facts.ts";
import { insideOf } from "./insides.server.ts";
import { linked, textOf, type Piece } from "./links.ts";
import { namedPhoto, photosOf } from "./photos.server.ts";
import { entrancesOf, onWorldMap } from "./places.server.ts";
import {
  beastCards,
  beastsIn,
  carriedIn,
  CAVERN,
  dayIn,
  errandsIn,
  helpIn,
  housesIn,
  hasIslands,
  ISLANDS,
  islandsView,
  lootOf,
  outsideOf,
  placesInOrder,
  roomRow,
  spotAt,
  startsIn,
  creatureFacts,
  written,
} from "./placeviews.server.ts";
import { locksPath } from "./statlinks.ts";
import { rulesNumbers } from "./rules.server.ts";
import type { GroundData, IslandsData, PlaceData, Shelf, VillageData } from "./place/views.ts";
import type { PlaceRow, RowSpot } from "./rows.ts";

const inOne = (texts: readonly string[], own: string): Piece[] => written(texts.join(" "), own);
/** The places around one. */
const nearTo = (own: string) => {
  const near = (textAbout(own)?.near ?? []).map((address) => `/places/${address}`);
  return (placesInOrder() ?? []).filter(({ href }) => near.includes(href));
};
function common(place: PlaceDocument, spots: readonly RowSpot[]): Omit<PlaceData, "near"> {
  const { address, name, centre } = place;
  const text = textAbout(address)!;
  const intro = inOne(text.intro, `/places/${address}`);
  return {
    head: { title: titled(name), description: `${name} in ${game}. ${text.about ?? textOf(intro)}`, path: `/places/${address}` }, // prettier-ignore
    name,
    picture: photosOf("place", address).scene,
    intro,
    centre: centre ? { x: centre.x, y: centre.z } : undefined,
    names,
    worldMap: onWorldMap(place),
    insides: interiorMaps.has(address) ? [insideOf(address, spots, false)] : [],
  };
}
const spotsOf = (rows: readonly { spots: readonly RowSpot[] }[]) => rows.flatMap(({ spots }) => spots); // prettier-ignore

function village(place: PlaceDocument): VillageData {
  const [quests, houses] = [startsIn(place), housesIn(place)];
  const { pockets, fine, worn } = carriedIn(place);
  const day = dayIn(place);
  return {
    kind: "village",
    ...common(place, []),
    quests,
    day,
    houses,
    pockets,
    fine,
    worn,
    theft: textAbout(place.address)?.theft,
    killing: rulesNumbers().bounties.kill.toLocaleString("en-US"),
    near: nearTo(place.address),
  };
}

/** The door with its picture, and its mark on the ground outside. */
function doorShelf(place: PlaceDocument, door: NonNullable<PlaceText["door"]>): Shelf {
  const { title, name, line, picture, alt } = door;
  const spots = place.ways.map(({ there }) => there).filter(({ map }) => map === "world");
  return {
    id: "door",
    title,
    rows: [{ id: "way-in", kind: "interiors", name, lines: [written(line)], spots }],
    picture: { ...namedPhoto(picture), alt },
  };
}

/** A narrow gap with a picture of what is behind it. The documents say what its replies need and give. */
function gapShelf(inside: string, gap: NonNullable<PlaceText["gap"]>): Shelf {
  const { id, title, name, line, at, picture, alt } = gap;
  const [x, y, z] = at;
  const givenBy = (rewards: readonly Reward[]) => rewards.find(({ from }) => from === name)?.experience; // prettier-ignore
  const opening = creation.openings.find(({ rewards }) => givenBy(rewards));
  const trained = creation.traits.flatMap(({ rewards }) => givenBy(rewards) ?? [])[0];
  if (!opening || !trained) throw new Error(`the documents give no XP for the ${name}`);
  const told = { points: opening.points, fit: givenBy(opening.rewards)!, trained };
  const said = Object.entries(told).reduce((text, [word, value]) => text.replace(`{${word}}`, `${value}`), line); // prettier-ignore
  return {
    id,
    title,
    rows: [{ id: `${id}-row`, kind: "places", name, lines: [written(said)], spots: [{ x, y, z, inside }] }], // prettier-ignore
    picture: { ...namedPhoto(picture), alt },
  };
}

function ground(place: PlaceDocument): GroundData {
  const { address, type } = place;
  const isInside = type === "Interior";
  const beasts = beastsIn(place);
  const cards = beastCards(address, beasts);
  const [things, loot, help] = [errandsIn(place), lootOf(place), isInside ? [] : helpIn(place)];
  const shelf = (id: string, title: string, rows: PlaceRow[]): Shelf[] => rows.length > 0 ? [{ id, title, rows }] : []; // prettier-ignore
  const { intro, helps: told, loot: lootTitle = "Loot", door, gap, room, before } = textAbout(address)!; // prettier-ignore
  const helps = (told?.rows ?? []).map(({ id, name, line, at, isSpark }): PlaceRow => ({ id, kind: isSpark ? "sparks" : "places", name, lines: [written(line)], spots: at.map(([x, y, z]) => ({ x, y, z, inside: address })) })); // prettier-ignore
  const behind = room ? [roomRow(place, room)] : [];
  const beside = [
    ...(door ? [doorShelf(place, door)] : []),
    ...shelf("quests", "For quests", things),
    ...shelf("services", "Merchants", help),
    ...(before ? shelf("before", before.title, outsideOf(before)) : []),
    ...(isInside ? shelf("loot", lootTitle, loot) : []),
    ...(gap ? [gapShelf(address, gap)] : []),
    ...(room ? [{ id: room.id, title: room.title, rows: behind, picture: { ...namedPhoto(room.picture), alt: room.alt } }] : []), // prettier-ignore
    ...shelf("helps", told?.title ?? "", helps),
  ];
  const across = isInside ? [] : shelf("loot", lootTitle, loot);
  const unlisted = entrancesOf(place);
  const doors = isInside
    ? unlisted.map(({ name, href }) => ({ name: name.replace("On the beach where you start", "the beach where you start"), href })) // prettier-ignore
    : place.ways.map(({ to }) => ({ name: to.name, href: `/places/${to.address}` }));
  /** The introduction right above the facts often names the ways already. */
  const isSaid = doors.every(({ name }) => intro.some((text) => text.includes(name)));
  const ways: Fact[] = isSaid
    ? []
    : isInside
      ? [{ label: doors.length > 1 ? "Exits" : "Entrance and exit", value: doors.flatMap(({ name, href }, at) => [...(at > 0 ? [{ text: " and " }] : []), { text: name, ...(href ? { href } : {}) }]) }] // prettier-ignore
      : doors.map((door) => ({ label: "Cave", value: [{ text: door.name, href: door.href! }] }));
  const locks = isInside ? place.ways.flatMap(({ in: into }) => into?.conditions ?? []).filter((condition) => condition.kind === "locked") : []; // prettier-ignore
  const lock = locks.map(({ items: [key], level }): Fact => ({ label: "Locked", value: key?.address ? [{ text: key.name, href: itemUrl(key)! }, { text: " or a lockpick" }] : "Lockpick", ...(level === null ? {} : { note: [{ text: `${level} lock`, href: locksPath }] }) })); // prettier-ignore
  const facts = [...creatureFacts(beasts), ...lock, ...ways];
  return {
    kind: "ground",
    ...common(place, spotsOf([...things, ...loot, ...helps, ...behind, ...cards, ...unlisted])), // prettier-ignore
    facts,
    beside,
    across,
    beasts: cards,
    unlisted: unlisted.map((row) => ({ ...row, name: row.name.replace("On the beach where you start", "The beach where you start") })), // prettier-ignore
    near: nearTo(address),
  };
}

/** The page of a place that someone wrote about. The others keep the lists of their documents. */
export function viewFor(address: string): VillageData | GroundData | IslandsData | undefined {
  if (hasIslands && address === ISLANDS) return islandsPage();
  if (isDemo && address === CAVERN) return cavernPage();
  const place = placeDocuments.get(address);
  if (!place || !textAbout(address)) return undefined;
  return place.quests.length > 0 && place.shops.length > 0 ? village(place) : ground(place);
}

/** A cave that lies outdoors in the game, so its loot comes from the document of the village. */
function cavernPage(): GroundData {
  const { name, intro, steps, loot, out } = cavern;
  const { x, z: y } = spotAt(steps[1].at);
  const row = (id: string, called: string, line: string): Omit<PlaceRow, "spots"> => ({ id: `${id}-row`, kind: "interiors", name: called, lines: [written(line)] }); // prettier-ignore
  const near = ["katsowa-coastal-cavern", "bisawa"].map((own) => `/places/${own}`);
  return {
    kind: "ground",
    head: { title: titled(name), description: described(intro), path: cavernPath },
    name,
    picture: photosOf("place", CAVERN).scene,
    intro: written(intro, cavernPath),
    centre: undefined,
    names,
    worldMap: `/map?at=${Math.round(x)},${Math.round(y)},0.5`,
    insides: [],
    facts: creatureFacts([]),
    beside: [
      ...steps.map(({ id, title, name: called, line, at, picture: { name: photo, alt } }): Shelf => ({ id, title, rows: [{ ...row(id, called, line), spots: [spotAt(at)] }], picture: { ...namedPhoto(`${cavernPath.slice(1)}/${photo}`), alt } })), // prettier-ignore
      { id: "loot", title: loot.title, rows: outsideOf({ ...loot, people: [] }) },
      { id: out.id, title: out.title, rows: [{ ...row(out.id, out.name, out.line), spots: [] }] },
    ],
    across: [],
    beasts: [],
    unlisted: [],
    near: (placesInOrder() ?? []).filter(({ href }) => near.includes(href)),
  };
}

const to = (text: string, links: [name: string, href: string][]): Piece[] => {
  const pieces: Piece[] = [];
  let rest = text;
  for (const [name, href] of links) {
    const at = rest.indexOf(name);
    if (at < 0) throw new Error(`"${text}" doesn't name ${name}`);
    pieces.push({ text: rest.slice(0, at) }, { text: name, href });
    rest = rest.slice(at + name.length);
  }
  return [...pieces, { text: rest }];
};
function islandsPage(): IslandsData {
  const all = islandsView();
  const path = islandsPath;
  const { intro } = aboutIslands;
  return {
    kind: "islands",
    head: { title: titled(aboutIslands.name), description: described(intro), path },
    name: aboutIslands.name,
    picture: photosOf("place", ISLANDS).scene,
    intro: written(intro, path),
    centre: undefined,
    names,
    worldMap: "/map?at=-190,-1160,-0.5",
    insides: [],
    near: [],
    facts: [
      { label: "Potions", value: to("1 Potion of Supreme Speed and 4 of Standard Levitation, or 3 if you take the bubble", [["Potion of Supreme Speed", "/items/potion-of-speed#supreme"], ["Standard Levitation", "/items/potion-of-levitation#standard"]]) }, // prettier-ignore
      { label: "Potions from", value: to("The Treasured Ogobi in the first cave", [["Treasured Ogobi", "/creatures/treasured-ogobi"], ["first cave", "/places/katsowa-coastal-cavern"]]) }, // prettier-ignore
      { label: "The flight step by step", value: to("Island Hopper", [["Island Hopper", "/achievements/island-hopper"]]) }, // prettier-ignore
    ],
    marks: all.map(({ id, name, up, centre }): PlaceRow => ({ id: `to-${id}`, kind: "places", name, href: `#${id}`, lines: [linked(up, [{ name: "vent", href: `${guidePath}#vent` }])], spots: [centre] })), // prettier-ignore
    down: [
      to("From the northeast island, drink a Potion of Lesser Slowfall and jump. The chest on its west side holds four.", [["Potion of Lesser Slowfall", "/items/potion-of-lesser-slowfall"]]), // prettier-ignore
      [
        {
          text: "From the others, jump into the sea where you see no rocks. The water breaks the fall.",
        },
      ],
    ],
    islands: all,
  };
}
