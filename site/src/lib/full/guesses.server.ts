import type { Guessable } from "#lib/guess.ts";
import type { CardItem } from "./cards.ts";
import { guesses as documents, names, placeDocuments, titleOf } from "./documents.server.ts";
import type { Photo } from "./photos.ts";
import { photosOf } from "./photos.server.ts";
import { contentOf, placeAt, placeUrl, withPlaces } from "./places.server.ts";

export interface Guess extends Guessable {
  picture: Photo;
  /** The address of the place that it shows. */
  place: string;
}

export const guesses: readonly Guess[] = documents.map(({ address, place, ...own }) => ({
  ...own,
  code: address,
  name: titleOf(placeAt(place)),
  picture: photosOf("guess", address).scene!,
  place,
}));

/** Whom a player meets at a place, as its page shows them. */
const metAt = (address: string): { title: string; cards: CardItem[] } | null => {
  const { beside, groups } = contentOf(placeAt(address));
  const all = [...beside, ...groups].flatMap(({ cards }) => cards).filter((card) => card.isCutout);
  for (const [title, folder] of [
    ["People", "/people/"],
    ["Creatures", "/creatures/"],
  ] as const) {
    const cards = all.filter(({ href }) => href.startsWith(folder)).slice(0, 6);
    if (cards.length > 0)
      return { title, cards: cards.map(({ spots: _, id: __, names: ___, ...card }) => card) };
  }
  return null;
};
/** The town in the picture at the start. */
const FIRST = "akaga";

export function guessPage() {
  const addresses = [...new Set(guesses.map(({ place }) => place))];
  return {
    guesses,
    shown: Object.fromEntries(
      addresses.map((address) => {
        const { opening } = placeAt(address);
        return [address, { opening: withPlaces(opening ?? "", address, []), met: metAt(address) }];
      }),
    ),
    names,
    /** What a mark can be near to. */
    near: [...placeDocuments.values()].flatMap((place) =>
      place.type !== "Region" && place.centre?.map === "world"
        ? [{ name: titleOf(place), href: placeUrl(place.address), x: place.centre.x, y: place.centre.z }] // prettier-ignore
        : [],
    ),
    scene: photosOf("place", FIRST).scene,
  };
}
export type GuessPageData = ReturnType<typeof guessPage>;
