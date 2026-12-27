import type { GroundName } from "#lib/map/place.ts";
import type { CardItem } from "../cards.ts";
import type { Fact } from "../facts.ts";
import type { Piece } from "../links.ts";
import type { Photo } from "../photos.ts";
import type { DayPart, IslandView } from "../placeviews.server.ts";
import type { InsideMap, PlaceCard, PlaceRow, PocketRow, Row } from "../rows.ts";

/** What the page of every kind of place shows. */
export interface PlaceData {
  head: { title: string; description: string; path: string };
  name: string;
  picture: Photo | undefined;
  intro: Piece[];
  centre: { x: number; y: number } | undefined;
  names: GroundName[];
  worldMap: string | null;
  insides: InsideMap[];
  /** The places around it, with what each is for. */
  near: (CardItem & PlaceCard)[];
}
export interface VillageData extends PlaceData {
  kind: "village";
  quests: PlaceRow[];
  /** Everyone at each part of the day, with what they do for a player. */
  day: DayPart[];
  houses: PlaceRow[];
  pockets: PocketRow[];
  /** The bounty for a failed try. */
  fine: { least: number; most: number } | null;
  worn: PlaceRow[];
  /** What a thief has to know here. */
  theft: string | undefined;
  /** The bounty for a kill. */
  killing: string;
}
export interface Shelf {
  id: string;
  title: string;
  rows: PlaceRow[];
  /** What a player has to recognize. */
  picture?: Photo & { alt: string };
}
export interface GroundData extends PlaceData {
  kind: "ground";
  facts: Fact[];
  beside: Shelf[];
  across: Shelf[];
  beasts: PlaceCard[];
  /** The ways out of a cave, which its map names. */
  unlisted: Row[];
}
export interface IslandsData extends PlaceData {
  kind: "islands";
  facts: Fact[];
  marks: PlaceRow[];
  down: Piece[][];
  islands: IslandView[];
}
