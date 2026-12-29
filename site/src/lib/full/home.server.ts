import { itemUrl } from "./itemlinks.server.ts";
import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import { demoPath, isDemo, rulesPath } from "../build.ts";
import { picture } from "../pictures.ts";
import { guidePath } from "../site.ts";
import { listPath, shownMedals } from "./achievementlinks.server.ts";
import type { CardItem } from "./cards.ts";
import { faceOf, isCutout, pictureOf } from "./cast.server.ts";
import {
  creatures,
  itemAt,
  people,
  placeDocuments,
  quests as written,
  isSettlement,
} from "./documents.server.ts";
import { kinds } from "./kinds.ts";
import { photosOf, questScene } from "./photos.server.ts";
import type { Photo } from "./photos.ts";
import { questRegions } from "./questlist.server.ts";
import { sampleOf } from "./samples.server.ts";

/** What home shows always has a picture. A missing one stops the build. */
function sure(photo: Photo | undefined, name: string): Photo {
  if (!photo) throw new Error(`home has no picture of ${name}`);
  return photo;
}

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
const WORTHWHILE = ["rusted-greataxe", "stave-of-frost-shot", "reinforced-cuirass"];
/** So many of a kind stand on home. */
const SOME = 3;

/** Whoever has the most quests, then the most goods, then the most services. */
function busiestPeople() {
  const seen = [...people.values()].filter(({ address }) => isCutout("person", address));
  const by = (count: (person: (typeof seen)[number]) => number) =>
    seen.filter((each) => count(each) > 0).toSorted((a, b) => count(b) - count(a) || byName(a, b));
  return [...new Set([by(({ quests }) => quests.length), by(({ sells }) => sells.length), by(({ services }) => services.length)].flat())]; // prettier-ignore
}
/** The places where most of what a player does happens, towns first. */
function busiestPlaces() {
  const busy = (place: PlaceDocument) =>
    Number(isSettlement(place)) * 1000 +
    10 * place.quests.length +
    5 * place.shops.length +
    place.people.length;
  return [...placeDocuments.values()]
    .filter(
      ({ address, type, unconfirmed }) =>
        type !== "Region" && !unconfirmed && photosOf("place", address).scene,
    ) // prettier-ignore
    .toSorted((a, b) => busy(b) - busy(a) || byName(a, b));
}

interface Shown extends CardItem {
  picture: Photo;
}
/** Those of each kind that players come across most often. */
export function homeParts() {
  const beasts = [...creatures.values()]
    .filter(({ address, unconfirmed }) => isCutout("creature", address) && !unconfirmed)
    .toSorted((a, b) => b.places.length - a.places.length || byName(a, b));
  const things = isDemo
    ? WORTHWHILE.map((address) => ({ item: itemAt(address), picture: sure(pictureOf(address), address) })) // prettier-ignore
    : kinds.flatMap((kind) => sampleOf(kind) ?? []);
  const card = (kind: string, name: string, href: string, photo: Photo | undefined): Shown => ({ kind, name, href, picture: sure(photo, name), isCutout: true }); // prettier-ignore
  return [
    {
      id: "people",
      title: "People",
      href: "/people",
      items: busiestPeople()
        .slice(0, SOME)
        .map(({ name, address }) => card("people", name, `/people/${address}`, faceOf("person", address))), // prettier-ignore
    },
    {
      id: "creatures",
      title: "Creatures",
      href: "/creatures",
      items: [...apart(beasts)]
        .slice(0, SOME)
        .map(({ name, address }) => card("creatures", name, `/creatures/${address}`, faceOf("creature", address))), // prettier-ignore
    },
    {
      id: "items",
      title: "Items",
      href: "/items",
      items: things
        .slice(0, SOME)
        .map(({ item: { name: own, address, easiest }, picture: photo }) => {
          const name = (isDemo && easiest?.version) || own;
          return card("finds", name, itemUrl({ name, address }), photo);
        }),
    },
    {
      id: "places",
      title: "Places",
      href: "/places",
      items: busiestPlaces()
        .slice(0, SOME)
        .map(({ name, address }) => card("places", name, `/places/${address}`, photosOf("place", address).scene)), // prettier-ignore
    },
  ].filter(({ items }) => items.length > 0);
}

/** One quest of each region, the one with the most to decide and to follow. */
export function homeQuests() {
  const weight = ({ address }: { address: string }) => {
    const { guide, leadsTo } = written.get(address)!;
    return (guide?.endings.length ?? 0) + leadsTo.length;
  };
  return questRegions()
    .map(({ quests }) => quests.map((quest) => ({ ...quest, address: quest.id })))
    .map((own) => own.toSorted((a, b) => weight(b) - weight(a))[0]!)
    .slice(0, 5)
    .map(({ name, href, giver }) => ({ name, href, face: giver?.picture }));
}

/** What home leads to besides the quests and the map: a picture and a name. */
export interface Door {
  name: string;
  href: string;
  picture?: Photo;
  isMap?: true;
  /** Whether the picture holds symbols of the game, which stand on a painted ground. */
  isDrawn?: true;
  /** The icons that stand for the achievements. */
  medals?: string[];
}
/** The pages that most visitors look for. The menu has all of them. */
export function homeDoors(): Door[] {
  const seen = (name: string, href: string, photo: Photo | undefined): Door => ({ name, href, picture: sure(photo, name) }); // prettier-ignore
  const drawn = (name: string, href: string, id: string): Door => ({ ...seen(name, href, photosOf("menu", id).cutout), isDrawn: true }); // prettier-ignore
  // The first quest with a picture of its own, besides the one that stands beside the doors.
  const others = [...written.keys()].filter((address) => address !== guidePath.split("/").at(-1));
  const quests = seen("Quests", "/quests", others.map(questScene).find(Boolean));
  const map: Door = { ...seen("Map", "/map", { ...picture("map"), width: 3120, height: 3120 }), isMap: true }; // prettier-ignore
  const character = drawn("Character", "/character", "character");
  if (!demoPath || !rulesPath)
    return [
      character,
      drawn("Spells", "/spells", "spells"),
      seen("Factions", "/factions", photosOf("menu", "factions").scene),
    ];
  return [
    seen("Demo guide", demoPath, { ...picture("demo-beach"), width: 2560, height: 1280 }),
    quests,
    map,
    character,
    { name: "Achievements", href: listPath, medals: shownMedals() },
    seen("Game Mechanics", rulesPath, { ...picture("rules"), width: 1920, height: 1080 }),
  ];
}
