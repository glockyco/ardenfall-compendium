import type { Photo } from "./photos.ts";

/** Someone in a list, with what a player would look for. */
export interface Card {
  href: string;
  name: string;
  /** The kind of its mark, where the list has several. */
  kind?: string;
  picture?: Photo;
  /** The picture shows the figure in front of nothing. */
  isCutout?: boolean;
  /** The one value that a player compares in the whole list, such as the level. */
  line?: string;
  /** What a reader can also type to find it, such as `Heals you`. The card doesn't show it. */
  words?: string;
  /** The names of the places where they are. */
  places: string[];
  /** Whether several people have this name. */
  isShared?: boolean;
}
/** By name. A name that several people share, such as `Bisawa Villager`, tells least and comes last. */
export const byName = (a: Card, b: Card): number =>
  Number(a.isShared ?? false) - Number(b.isShared ?? false) || a.name.localeCompare(b.name, "en");
export interface Shelf {
  id: string;
  /** Without one, its cards stand only in the whole list. */
  title: string | null;
  /** The page of what the title names. */
  href?: string;
  cards: Card[];
}

/** Everyone in the lists once, for the description of the page. */
export const namesOn = (shelves: readonly Shelf[]): string[] => [
  ...new Set(
    shelves
      .flatMap(({ cards }) => cards)
      .toSorted(byName)
      .map(({ name }) => name),
  ),
];

export interface Filter {
  /** A part of the name, the line or the words. */
  typed: string;
  place: string;
}
/** The shelves with the cards that fit. A shelf without any is left out. */
export function filtered(shelves: readonly Shelf[], { typed, place }: Filter): Shelf[] {
  const words = typed.trim().toLowerCase();
  const fits = (card: Card) =>
    `${card.name} ${card.line ?? ""} ${card.words ?? ""}`.toLowerCase().includes(words) &&
    (!place || card.places.includes(place));
  return shelves
    .map((shelf) => ({ ...shelf, cards: shelf.cards.filter(fits) }))
    .filter(({ cards }) => cards.length > 0);
}
