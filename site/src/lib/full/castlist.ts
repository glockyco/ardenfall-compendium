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
  /** The one thing that a player gets or meets there. */
  line: string;
  /** The same for a list that has no heading to say what it is about. */
  brief?: string;
  /** The names of the places where they are. */
  places: string[];
}
export interface Shelf {
  id: string;
  /** Without one, its cards stand only in the whole list. */
  title: string | null;
  /** The page of what the title names. */
  href?: string;
  cards: Card[];
}

export interface Filter {
  /** A part of the name or of the line. */
  typed: string;
  place: string;
}
/** The shelves with the cards that fit. A shelf without any is left out. */
export function filtered(shelves: readonly Shelf[], { typed, place }: Filter): Shelf[] {
  const words = typed.trim().toLowerCase();
  const fits = (card: Card) =>
    `${card.name} ${card.line}`.toLowerCase().includes(words) &&
    (!place || card.places.includes(place));
  return shelves
    .map((shelf) => ({ ...shelf, cards: shelf.cards.filter(fits) }))
    .filter(({ cards }) => cards.length > 0);
}
