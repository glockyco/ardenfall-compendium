import type { Photo } from "./photos.ts";

/**
 * A person, a creature, a thing, a quest or a place as a card: how it looks, its name and one line. Every card leads
 * to a page. What has none stands in a row, because a reader without a mouse knows a link by the look of a card.
 */
export interface CardItem {
  /** Unique on the page, for a card that the map can choose. */
  id?: string;
  name: string;
  /** Where the whole card leads. */
  href: string;
  /** What a player finds there. */
  line?: string | undefined;
  /** When a player doesn't meet someone, or how to get there, on a line of its own. */
  when?: string;
  /** A picture from the game. */
  picture?: Photo;
  /** The picture shows a figure in front of nothing. */
  isCutout?: boolean;
  /** The game's drawing, for something without a picture. */
  icon?: string | undefined;
  /** The emblem of a faction, beside its name. */
  emblem?: string;
  /** The kind of its mark on the map. It gives the sun behind the figure its colour. */
  kind: string;
  /** Why we don't know whether a player gets to it. */
  unconfirmed?: string;
  /** Where the map beside the cards shows it. */
  spots?: readonly unknown[];
}
