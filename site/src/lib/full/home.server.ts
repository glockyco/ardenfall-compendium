import type { CardItem } from "./cards.ts";
import { faceOf, isCutout, notable } from "./cast.server.ts";
import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import { creatures, items, placeDocuments } from "./documents.server.ts";
import { kinds } from "./kinds.ts";
import { sampleOf } from "./samples.server.ts";
import { photosOf } from "./photos.server.ts";
import type { Photo } from "./photos.ts";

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

/** So many of a kind stand on home. */
const SOME = 6;

/**
 * Who and what stands on home, each with a picture of its own: those that players come across most often. The counts
 * say how many there are.
 */
export function homeParts() {
  const seen = [...notable.values()].filter(({ address }) => isCutout("person", address));
  const givers = seen
    .filter(({ quests }) => quests.length > 0)
    .toSorted((a, b) => b.quests.length - a.quests.length || byName(a, b));
  const traders = seen
    .filter((each) => each.sells.length > 0 && !givers.slice(0, SOME / 2).includes(each))
    .toSorted((a, b) => b.sells.length - a.sells.length || byName(a, b));
  const people = [...givers.slice(0, SOME / 2), ...traders.slice(0, SOME / 2)];
  const others = [...givers, ...traders].filter((each) => !people.includes(each));
  const beasts = [...creatures.values()]
    .filter(({ address, unconfirmed }) => isCutout("creature", address) && !unconfirmed)
    .toSorted((a, b) => b.places.length - a.places.length || byName(a, b));
  const things = kinds.flatMap((kind) => sampleOf(kind) ?? []);
  const places = busiest().flatMap(({ name, address }) =>
    shown("places", name, `/places/${address}`, photosOf("place", address).scene),
  );
  return {
    people: {
      count: notable.size,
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
        .flatMap(({ item: { name, address }, picture }) =>
          shown("finds", name, `/items/${address}`, picture),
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
