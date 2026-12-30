import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import { placeDocuments, places } from "./documents.server.ts";

/** Where every character begins. */
const START = "bisawa";
const centres = new Map(places.outdoors.map(({ address, centre }) => [address, centre]));
const start = centres.get(START);
/** How far a spot is from where a character begins, in metres. */
export const farOf = (spot: { x: number; z: number } | undefined) =>
  spot && start ? Math.hypot(spot.x - start.x, spot.z - start.z) : Infinity;

/** How near to the start of the game anything of a region lies. */
export function nearest(address: string): number {
  const own = placeDocuments.get(address)?.places.map((place) => farOf(centres.get(place.address))) ?? []; // prettier-ignore
  return Math.min(farOf(centres.get(address)), ...own);
}

/**
 * The regions in which a player finds places, from the start of the game outward. An interior with ways into two
 * regions belongs to the one that its document names.
 */
export const regionsInOrder = (): PlaceDocument[] =>
  [...placeDocuments.values()]
    .filter(({ type, address }) => type === "Region" && placesIn(address).length > 0)
    .toSorted((a, b) => nearest(a.address) - nearest(b.address) || a.name.localeCompare(b.name, "en")); // prettier-ignore
export const placesIn = (region: string): PlaceDocument[] =>
  [...placeDocuments.values()].filter((place) => place.region?.address === region);
