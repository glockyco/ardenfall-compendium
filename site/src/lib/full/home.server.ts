import type { CardItem } from "./cards.ts";
import { faceOf, isCutout, notable } from "./cast.server.ts";
import { creatures, items, placeDocuments } from "./documents.server.ts";
import { kindOf, kinds } from "./kinds.ts";
import { purposes, purposesOf } from "./people.server.ts";
import { photosOf } from "./photos.server.ts";
import type { Photo } from "./photos.ts";

/** Something that home shows with its picture. */
interface Shown extends CardItem {
  picture: Photo;
}
const shown = (kind: string, name: string, href: string, picture: Photo | undefined): Shown[] =>
  picture ? [{ kind, name, href, picture, isCutout: kind !== "places" }] : [];

/** Who and what stands on home. Each of them has a picture of its own, and the counts say how many there are. */
export function homeParts() {
  // Quest givers come first, then traders, as in the list of people.
  const people = [...notable.values()]
    .toSorted((a, b) => first(a) - first(b) || a.name.localeCompare(b.name, "en"))
    .filter(({ address }) => isCutout("person", address))
    .flatMap(({ name, address }) =>
      shown("people", name, `/people/${address}`, faceOf("person", address)),
    );
  const beasts = [...creatures.values()]
    .filter(({ address }) => isCutout("creature", address))
    .flatMap(({ name, address }) => shown("creatures", name, `/creatures/${address}`, faceOf("creature", address))); // prettier-ignore
  // One of each kind, so that the row shows how different they are.
  const things = kinds.flatMap((kind) =>
    [...items.values()]
      .filter(({ type }) => kindOf(type) === kind)
      .flatMap(({ name, address }) =>
        shown("finds", name, `/items/${address}`, photosOf("item", address).cutout),
      ) // prettier-ignore
      .slice(0, 1),
  );
  const places = [...placeDocuments.values()]
    .toSorted((a, b) => Number(b.type === "Town") - Number(a.type === "Town"))
    .flatMap(({ name, address }) =>
      shown("places", name, `/places/${address}`, photosOf("place", address).scene),
    );
  return {
    people: { count: notable.size, shown: people.slice(0, 6) },
    creatures: { count: creatures.size, shown: beasts.slice(0, 6) },
    items: { count: items.size, shown: things.slice(0, 6) },
    places: places.slice(0, 3),
  };
}
const first = (person: Parameters<typeof purposesOf>[0]) =>
  purposes.findIndex((purpose) => purposesOf(person).includes(purpose));
