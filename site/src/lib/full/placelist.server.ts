import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import type { Card, Shelf } from "./castlist.ts";
import { placeDocuments } from "./documents.server.ts";
import { placeUrl, sorted, tileOf } from "./places.server.ts";

const cardOf = (place: PlaceDocument): Card => ({ ...tileOf(place), places: [] });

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
    ? [...regions, { id: "elsewhere", title: "Other places", cards: elsewhere.map(cardOf) }]
    : regions;
}
