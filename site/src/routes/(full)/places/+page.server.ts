import { placeShelves } from "#lib/full/placelist.server.ts";
import { placesInOrder } from "#lib/full/placeviews.server.ts";

export function load() {
  const ordered = placesInOrder();
  return ordered ? { ordered } : { shelves: placeShelves() };
}
