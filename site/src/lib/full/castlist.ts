import type { Named, Piece } from "./links.ts";
import type { Photo } from "./photos.ts";
import { isPlaceName } from "./words.ts";

/** Someone in a list, with what a player would look for. */
export interface Card {
  href: string;
  name: string;
  /** The kind of its mark, where the list has several. */
  kind?: string;
  picture?: Photo;
  /** The picture shows the figure in front of nothing. */
  isCutout?: boolean;
  /** The one value that a player compares in the whole list, such as the level, or the first thing that one does. */
  line?: string;
  /** Where someone is, for a row. */
  where?: Piece[];
  /** The place in which several of the list are, so that it stands once above them. */
  home?: Named;
  /** Each choice above the list that keeps it, with the line that it shows then, or null for its own. */
  kinds?: Record<string, string | null>;
  /** The addresses of the places where they are and of the regions around those. */
  places: string[];
  /** Whether several people have this name. */
  isShared?: boolean;
}
/** By name. A name that several people share, such as `Bisawa Villager`, tells least and comes last. */
export const byName = (a: Card, b: Card): number =>
  Number(a.isShared ?? false) - Number(b.isShared ?? false) || a.name.localeCompare(b.name, "en");
export interface Shelf {
  id: string;
  title: string;
  /** The page of what the title names. */
  href?: string;
  picture?: Photo;
  /** What holds for all of them, such as `Most enemies are of level 9`. */
  line?: string;
  cards: Card[];
}
/** So many people make a place worth a heading of its own. */
const SEVERAL = 3;
/**
 * The place that stands once above several people instead of on each of their rows. Someone who can be in several places
 * or regions has none.
 */
export function sharedHomes(
  people: readonly { card: Card; regions: ReadonlySet<string> }[],
): Map<Card, Named> {
  const settled = people.filter(({ card }) => card.where?.length === 1);
  const homes = new Map<Card, Named>();
  for (const [name, own] of Map.groupBy(settled, ({ card }) => card.where![0]!.text)) {
    const href = own[0]!.card.where![0]!.href;
    if (!href || !isPlaceName(name) || own.length < SEVERAL) continue;
    for (const { card, regions } of own) if (regions.size === 1) homes.set(card, { name, href });
  }
  return homes;
}
/** The cards of a shelf by the place that stands above them, and then those who are alone at theirs. */
export function byHome(cards: readonly Card[]): { home: Named | undefined; cards: Card[] }[] {
  const groups = [...Map.groupBy(cards, ({ home }) => home?.href).values()];
  return groups
    .map((own) => ({ home: own[0]!.home, cards: own }))
    .toSorted((a, b) => Number(!a.home) - Number(!b.home) || b.cards.length - a.cards.length);
}
/** A region with the places in it at which the list has anyone. */
export interface PlaceGroup {
  address: string;
  name: string;
  places: { address: string; name: string }[];
}
/** What a list shows above its shelves. */
export interface CastData {
  shelves: Shelf[];
  /** The choices above the list, such as the merchants. */
  kinds: { id: string; title: string }[];
  regions: PlaceGroup[];
}

export interface Filter {
  /** A part of the name or of a line. */
  typed: string;
  /** The address of a place or of a region. */
  place: string;
  /** One of the choices above the list. */
  kind: string;
}
/** The shelves with the cards that fit. A shelf without any is left out. */
export function filtered(shelves: readonly Shelf[], { typed, place, kind }: Filter): Shelf[] {
  const words = typed.trim().toLowerCase();
  const fits = ({ name, line, kinds = {}, places }: Card) =>
    [name, line, ...Object.values(kinds)].some((text) => text?.toLowerCase().includes(words)) &&
    (!place || places.includes(place)) &&
    (!kind || kind in kinds);
  /** A merchant who also starts a quest shows the goods among the merchants. */
  const asked = (card: Card): Card => {
    const line = card.kinds?.[kind];
    return line ? { ...card, line } : card;
  };
  return shelves
    .map((shelf) => ({ ...shelf, cards: shelf.cards.filter(fits).map(asked) }))
    .filter(({ cards }) => cards.length > 0);
}
