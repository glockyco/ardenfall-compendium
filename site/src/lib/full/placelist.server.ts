import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import type { Card, Shelf } from "./castlist.ts";
import { placeDocuments } from "./documents.server.ts";
import { photosOf } from "./photos.server.ts";
import { placeUrl } from "./places.server.ts";

/** What tells a place apart: the doubt about it, its namesakes or what kind of place it is. Most are just outdoors. */
const lineOf = ({ unconfirmed, addition, type }: PlaceDocument) =>
  unconfirmed ? "Unconfirmed" : (addition ?? (type === "Outdoor place" ? "" : (type ?? "")));

function cardOf(place: PlaceDocument): Card {
  const { scene } = photosOf("place", place.address);
  return {
    href: placeUrl(place.address),
    name: place.name,
    kind: place.type === "Interior" ? "interiors" : "places",
    ...(scene ? { picture: scene } : {}),
    line: lineOf(place),
    places: [],
  };
}
/** Towns come first, because most of what a player looks for is there. */
const rank = ({ type, unconfirmed }: PlaceDocument) =>
  unconfirmed ? 3 : type === "Town" ? 0 : type === "Interior" ? 2 : 1;
const sorted = (places: readonly PlaceDocument[]) =>
  places.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en"));

/** Every place, by the region that it lies in. */
export function placeShelves(): Shelf[] {
  const all = [...placeDocuments.values()];
  const regions = all
    .filter(({ type }) => type === "Region")
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
    .flatMap(({ name, address }): Shelf[] => {
      const own = sorted(all.filter(({ region }) => region?.address === address));
      return own.length > 0
        ? [{ id: address, title: name, href: placeUrl(address), cards: own.map(cardOf) }]
        : [];
    });
  const elsewhere = sorted(all.filter(({ type, region }) => type !== "Region" && !region));
  return elsewhere.length > 0
    ? [...regions, { id: "elsewhere", title: "Elsewhere", cards: elsewhere.map(cardOf) }]
    : regions;
}
