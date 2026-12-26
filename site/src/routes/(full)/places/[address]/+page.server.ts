import { names, placeDocuments, typeOf } from "#lib/full/documents.server.ts";
import { factionNamed } from "#lib/full/factionlinks.server.ts";
import { photosOf } from "#lib/full/photos.server.ts";
import {
  contentOf,
  insideMap,
  insideOf,
  onWorldMap,
  placeAt,
  placeUrl,
  restOf,
  withPlaces,
} from "#lib/full/places.server.ts";

export const entries = () => [...placeDocuments.keys()].map((address) => ({ address }));

export function load({ params: { address } }: { params: { address: string } }) {
  const place = placeAt(address);
  const { name, addition, type, region, centre, opening, access, unconfirmed } = place;
  // The sentence about an interior already says how to get in, and the doubt that nobody knows it.
  const sentence = withPlaces(opening ?? (unconfirmed ? "" : (access ?? "")), address);
  const isSaid = region
    ? sentence.some(({ href }) => href === placeUrl(region.address))
    : type === "Region" && opening !== null;
  const content = contentOf(place);
  return {
    address,
    name,
    addition,
    type: typeOf(place),
    /** What the sentence leaves open: the kind of place and the region around it. */
    isSaid,
    region: region && { name: region.name, href: placeUrl(region.address) },
    centre,
    opening: sentence,
    faction: factionNamed(name),
    unconfirmed,
    picture: photosOf("place", address).scene,
    ...content,
    /** The list beside the map names every entrance, so the sentence about them stands only in search results. */
    isListed: content.lists.some(({ id, rows }) => id === "entrances" && rows.length > 0), // prettier-ignore
    rest: restOf(place),
    worldMap: onWorldMap(place),
    insideMap: insideMap(place),
    /** The ground of an interior, which its map shows. */
    inside: insideOf(place),
    names,
    credit: "Icons and map are from the game.",
  };
}
