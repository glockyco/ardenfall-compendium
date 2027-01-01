import { closedBeside } from "#lib/full/closedplaces.server.ts";
import { interiorMaps, names, placeDocuments, typeOf } from "#lib/full/documents.server.ts";
import { insideOf } from "#lib/full/insides.server.ts";
import { regionOf } from "#lib/full/regions.server.ts";
import { factionNamed } from "#lib/full/factionlinks.server.ts";
import { piecesOf } from "#lib/full/guidetext.server.ts";
import { bugNotesOn } from "#lib/full/bugs.server.ts";
import { islandsNear } from "#lib/full/islands.server.ts";
import { inOne, joined, textOf } from "#lib/full/links.ts";
import { entranceOf, photosOf } from "#lib/full/photos.server.ts";
import {
  contentOf,
  keysTo,
  onWorldMap,
  placeAt,
  placeUrl,
  restOf,
  withPlaces,
} from "#lib/full/places.server.ts";
import { enemiesInFull } from "#lib/full/danger.ts";
import { startAt } from "#lib/full/start.server.ts";
import { loreOf, storyOf } from "#lib/full/lore.server.ts";

export const entries = () => [...placeDocuments.keys()].map((address) => ({ address }));

export function load({ params: { address } }: { params: { address: string } }) {
  const isRegion = placeDocuments.get(address)?.type === "Region";
  const around = isRegion ? regionOf(address) : null;
  const rest = around?.rest ?? restOf(placeAt(address));
  return { address, listed: listed(address, rest), ...(around ? { around } : {}) };
}

function listed(address: string, rest: ReturnType<typeof restOf>) {
  const place = placeAt(address);
  const { name, addition, type, region, centre, opening, whereabouts, about, spoilers, access } =
    place;
  // The sentence about an interior already says how to get in.
  const sentence = withPlaces(opening ?? access ?? "", address, keysTo(place));
  const namesRegion = region
    ? sentence.some(({ href }) => href === placeUrl(region.address))
    : type === "Region" && opening !== null;
  const content = contentOf(place);
  /** The list beside the map names every entrance, so the sentence about them stands only in search results. */
  const isListed = content.lists.some(({ id, rows }) => id === "entrances" && rows.length > 0);
  const texts = about.map(piecesOf);
  // A written text begins the page, so the line below the title says where the place is.
  const line = texts.length > 0 && !isListed ? withPlaces(whereabouts ?? "", address, []) : [];
  const spots = [...content.lists, ...content.below, ...rest]
    .flatMap(({ rows }) => rows)
    .concat(content.unlisted)
    .flatMap((row) => row.spots)
    .concat([...content.near, ...content.tiles, ...[...content.beside, ...content.groups].flatMap(({ cards }) => cards)].flatMap((card) => card.spots)); // prettier-ignore
  return {
    address,
    name,
    addition,
    type: typeOf(place),
    /** What the sentence leaves open: the kind of place and the region around it. */
    isSaid: namesRegion || (line.length > 0 && type !== "Interior"),
    whereabouts: line,
    region: region && { name: region.name, href: placeUrl(region.address) },
    enemies: enemiesInFull(place),
    centre,
    opening: joined([isListed || line.length > 0 ? [] : sentence, ...texts]),
    /** Search engines cut off anything longer. */
    description: textOf(joined([sentence, ...texts.slice(0, 1)])),
    spoilers: spoilers.map(({ title, texts }) => ({ title, pieces: inOne(texts.map(piecesOf)) })),
    /** The places behind invisible walls that a player sees from here. */
    closed: closedBeside(address),
    bugs: bugNotesOn(`places/${address}`),
    islands: islandsNear(address),
    faction: factionNamed(name),
    lore: loreOf(`/places/${address}`),
    story: storyOf(`/places/${address}`),
    start: startAt(address),
    picture: photosOf("place", address).scene,
    entrance: entranceOf(address),
    ...content,
    rest,
    worldMap: onWorldMap(place),
    /** The ground of an interior, which its map shows. */
    insides: interiorMaps.has(address) ? [insideOf(address, spots)] : [],
    names,
  };
}
