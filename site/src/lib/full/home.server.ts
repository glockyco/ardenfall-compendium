import type { CardItem } from "./cards.ts";
import { faceOf, isCutout, pictureOf } from "./cast.server.ts";
import type { ItemDocument, PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import {
  creatures,
  itemAt,
  items,
  names,
  people as everyone,
  placeDocuments,
  worldMap,
} from "./documents.server.ts";
import { demoGuide } from "./demoguide.server.ts";
import { kinds } from "./kinds.ts";
import { sampleOf } from "./samples.server.ts";
import { photosOf, questScene } from "./photos.server.ts";
import { quests } from "./documents.server.ts";
import { questShelves } from "./quests.server.ts";
import type { Photo } from "./photos.ts";
import { isDemo } from "../build.ts";
import { islandsPath } from "../guide/islands.ts";
import { demoPath, rulesPath } from "../site.ts";

/** Something that home shows with its picture. */
interface Shown extends CardItem {
  picture: Photo;
}
const shown = (kind: string, name: string, href: string, picture: Photo | undefined): Shown[] =>
  picture ? [{ kind, name, href, picture, isCutout: kind !== "places" }] : [];

/** The first of each family, such as one of all creatures with the same last word. */
function* apart<T extends { name: string }>(all: readonly T[]) {
  const seen = new Set<string>();
  for (const each of all) {
    const family = each.name.split(" ").at(-1)!;
    if (!seen.has(family)) yield each;
    seen.add(family);
  }
}
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en");

/** What helps a new character of the Demo most and costs nothing. */
const WORTHWHILE = [
  "rusted-greataxe",
  "stave-of-frost-shot",
  "reinforced-cuirass",
  "potion-of-restore-health",
  "scrap-leather-backpack",
  "amulet-of-leaping",
];
function findOf(address: string) {
  const picture = pictureOf(address) ?? photosOf("item", address).cutout;
  if (!picture) throw new Error(`home has no picture of ${address}`);
  return { item: itemAt(address), picture };
}

/** So many of a kind stand on home. */
const SOME = 6;

/**
 * Who and what stands on home, each with a picture of its own: those that players come across most often. The counts
 * say how many there are.
 */
export function homeParts() {
  const seen = [...everyone.values()].filter(({ address }) => isCutout("person", address));
  const givers = seen
    .filter(({ quests }) => quests.length > 0)
    .toSorted((a, b) => b.quests.length - a.quests.length || byName(a, b));
  const traders = seen
    .filter((each) => each.sells.length > 0 && !givers.slice(0, SOME / 2).includes(each))
    .toSorted((a, b) => b.sells.length - a.sells.length || byName(a, b));
  const people = [...givers.slice(0, SOME / 2), ...traders.slice(0, SOME / 2)];
  // In a small world these are fewer than a line holds, so others whom a player needs follow.
  const helpers = seen.toSorted((a, b) => b.services.length - a.services.length || byName(a, b));
  const others = [...new Set([...givers, ...traders, ...helpers])].filter((each) => !people.includes(each)); // prettier-ignore
  const beasts = [...creatures.values()]
    .filter(({ address, unconfirmed }) => isCutout("creature", address) && !unconfirmed)
    .toSorted((a, b) => b.places.length - a.places.length || byName(a, b));
  const things: { item: ItemDocument; picture: Photo }[] = isDemo
    ? WORTHWHILE.map(findOf)
    : kinds.flatMap((kind) => sampleOf(kind) ?? []);
  const places = busiest().flatMap(({ name, address }) =>
    shown("places", name, `/places/${address}`, photosOf("place", address).scene),
  );
  return {
    people: {
      count: everyone.size,
      shown: [...people, ...others]
        .slice(0, SOME)
        .flatMap(({ name, address }) =>
          shown("people", name, `/people/${address}`, faceOf("person", address)),
        ),
    },
    creatures: {
      count: creatures.size,
      shown: [...apart(beasts)]
        .slice(0, SOME)
        .flatMap(({ name, address }) =>
          shown("creatures", name, `/creatures/${address}`, faceOf("creature", address)),
        ),
    },
    items: {
      count: items.size,
      shown: things
        .slice(0, SOME)
        .flatMap(({ item: { name, address, easiest }, picture }) =>
          shown("finds", (isDemo && easiest?.version) || name, `/items/${address}`, picture),
        ),
    },
    places: places.slice(0, 3),
  };
}

/** The places where most of what a player does happens, towns first. */
function busiest() {
  const busy = ({ type, quests, shops, people }: PlaceDocument) =>
    Number(type === "Settlement") * 1000 + 10 * quests.length + 5 * shops.length + people.length;
  return [...placeDocuments.values()]
    .filter(({ type, unconfirmed }) => type !== "Region" && !unconfirmed)
    .toSorted((a, b) => busy(b) - busy(a) || byName(a, b));
}

/** The parts of the guide to the Demo. */
export function homeGuide() {
  const asked = (name: string, href: string, scene: Photo | undefined) => {
    if (!scene) throw new Error(`home has no picture for ${name}`);
    return { kind: "places", name, href, picture: scene };
  };
  const { parts, scene } = demoGuide();
  return {
    /** What players of the Demo ask for most. */
    asked: [
      asked("Healing", `${rulesPath}#healing`, photosOf("person", "zoa").spot),
      asked("Money", `${demoPath}#money`, photosOf("person", "hiamo").spot),
      asked("Floating islands", islandsPath, photosOf("place", "floating-islands").scene),
    ],
    scene,
    parts: parts.map(({ id, number, title }) => ({ id, number, title })),
  };
}

/** The towns with the most colourful land around them, the best first. The Demo has only the second one. */
const TOWNS = ["Akaga", "Bisawa"];
/** So many metres of the world lie side by side on home, and so many times wider than high is what shows. */
const SPAN = 400;
const SHAPE = 2.4;
/** The picture of the map around a town, in tiles that load when they come into view. */
export function homeMap() {
  const spot = TOWNS.flatMap((town) => names.find(({ name }) => name === town) ?? [])[0];
  if (!spot || worldMap.tiles.length === 0) return undefined;
  const { west, east, south, north, tileSize } = worldMap;
  const span = Math.min(SPAN, east - west);
  const high = span / SHAPE;
  const within = (at: number, from: number, to: number) => Math.max(from, Math.min(to, at));
  const left = within(spot.x - span / 2, west, east - span);
  const top = within(spot.y + high / 2, south + high, north);
  // Sharp enough for a screen that shows two pixels for one.
  const level = Math.min(worldMap.maxZoom, Math.ceil(Math.log2(2400 / span)));
  const size = tileSize / 2 ** level;
  const share = (part: number, whole: number) => `${Math.round((part / whole) * 1e4) / 100}%`;
  const tiles = worldMap.tiles.flatMap((tile) => {
    const [zoom, column, row] = tile.split("/").map(Number) as [number, number, number];
    const [x, y] = [column * size - left, top - (row + 1) * size];
    return zoom === level && x < span && x + size > 0 && y < high && y + size > 0
      ? [{ src: `/tiles/${tile}.webp`, x: share(x, span), y: share(y, high), isAside: x + size < span * 0.27 || x > span * 0.73 }] // prettier-ignore
      : [];
  });
  return {
    shape: SHAPE,
    tiles,
    width: share(size, span),
    height: share(size, high),
    towns: names
      .filter(
        ({ name, isMain, x, y }) =>
          (isMain || name === spot.name) &&
          x > left + 30 &&
          x < left + span - 30 &&
          y < top - 20 &&
          y > top - high + 20,
      ) // prettier-ignore
      .map(({ name, x, y }) => ({ name, x: share(x - left, span), y: share(top - y, high) })),
  };
}

const LANTERN = "a-lantern-for-the-sea";
/** The quests of home beside the one with the creature. With many of them, some of those with a face. */
export function homeQuests() {
  const lantern = quests.get(LANTERN);
  const scene = questScene(LANTERN);
  // One of each region after the other, and nobody twice.
  const shelves = questShelves().map(({ cards }) => cards.filter(({ isCutout }) => isCutout));
  const longest = Math.max(0, ...shelves.map((cards) => cards.length));
  const faces = Array.from({ length: longest }, (_, at) => shelves.flatMap((cards) => cards[at] ?? [])).flat(); // prettier-ignore
  const givers = [...new Map(faces.toReversed().map((card) => [card.picture!.src, card])).values()].toReversed(); // prettier-ignore
  return {
    lantern:
      lantern && scene ? { name: lantern.name, href: `/quests/${LANTERN}`, scene } : undefined,
    others:
      quests.size > SOME
        ? givers
            .slice(0, SOME)
            .flatMap(({ name, href, kind, picture }) =>
              picture ? [{ name, href, kind, picture, isCutout: true }] : [],
            )
        : [],
  };
}
