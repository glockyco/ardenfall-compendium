import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import type { Card, Shelf } from "./castlist.ts";
import { enemiesLine } from "./danger.ts";
import { placeDocuments } from "./documents.server.ts";
import { islandsText } from "./islandnames.server.ts";
import { islandsPage } from "./islands.server.ts";
import { islandsPath } from "./placelinks.ts";
import { placeUrl, sorted, tileOf } from "./places.server.ts";
import { placesIn, regionsInOrder } from "./regionorder.server.ts";

const cardOf = (place: PlaceDocument): Card => ({ ...tileOf(place), places: [] });

function islandsCard(): Card[] {
  if (!islandsText) return [];
  const { name, picture } = islandsPage();
  return [{ href: islandsPath, name, kind: "places", ...(picture ? { picture } : {}), line: "", places: [] }]; // prettier-ignore
}

/** Every place, by the region that it lies in, from the start of the game outward. */
export function placeShelves(): Shelf[] {
  const regions = regionsInOrder().map((region) => {
    const line = enemiesLine(region) ?? "";
    const cards = sorted(placesIn(region.address)).map(cardOf);
    // A single card can say all that its region does.
    const isSaid = cards.length === 1 && cards[0]!.line === line;
    return {
      id: region.address,
      title: region.name,
      href: placeUrl(region.address),
      line: isSaid ? "" : line,
      cards,
    };
  });
  const shown = new Set(regions.flatMap(({ id, cards }) => [placeUrl(id), ...cards.map(({ href }) => href)])); // prettier-ignore
  const elsewhere = sorted([...placeDocuments.values()].filter(({ address }) => !shown.has(placeUrl(address)))); // prettier-ignore
  // The islands float above several regions.
  const cards = [...islandsCard(), ...elsewhere.map(cardOf)];
  return cards.length > 0 ? [...regions, { id: "elsewhere", title: "Other places", cards }] : regions; // prettier-ignore
}
