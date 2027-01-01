import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import type { Card, Shelf } from "./castlist.ts";
import { enemiesLine } from "./danger.ts";
import { placeDocuments } from "./documents.server.ts";
import { placeUrl, sorted, tileOf } from "./places.server.ts";
import { placesIn, regionsInOrder } from "./regionorder.server.ts";

const cardOf = (place: PlaceDocument): Card => ({ ...tileOf(place), places: [] });

/** Every place, by the region that it lies in, from the start of the game outward. */
export function placeShelves(): Shelf[] {
  const regions = regionsInOrder().map((region) => ({
    id: region.address,
    title: region.name,
    href: placeUrl(region.address),
    line: enemiesLine(region) ?? "",
    cards: sorted(placesIn(region.address)).map(cardOf),
  }));
  const shown = new Set(regions.flatMap(({ id, cards }) => [placeUrl(id), ...cards.map(({ href }) => href)])); // prettier-ignore
  const elsewhere = sorted([...placeDocuments.values()].filter(({ address }) => !shown.has(placeUrl(address)))); // prettier-ignore
  return elsewhere.length > 0
    ? [...regions, { id: "elsewhere", title: "Other places", cards: elsewhere.map(cardOf) }]
    : regions;
}
