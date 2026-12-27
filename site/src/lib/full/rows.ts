import type { Pocket } from "./character/pockets.ts";
import type { Reach, Spot } from "../../../../pipeline/src/publish/document.ts";
import type { Area } from "#lib/map/area.ts";
import type { CardItem } from "./cards.ts";
import type { Named, Piece } from "./links.ts";
import type { Look, Photo } from "./photos.ts";

export interface RowSpot extends Pick<Spot, "x" | "y" | "z">, Partial<Pick<Spot, "map">> {
  /** The address of the interior in which it lies. Without one, it lies on the world map. */
  inside?: string;
  /** What its mark is called, where that isn't the name of the row. */
  name?: string;
  /** The one person who stands there, by the address of their page. A place shows them once. */
  who?: string;
}
/** An interior in which something of a page lies. */
export interface InsideMap {
  address: string;
  name: string;
  area: Area;
  /** The address of the shapes of its ground. */
  shapes: string;
  /** The floors that a reader can choose, each as the number of layers that it takes away. */
  floors: readonly number[];
  /** How many layers have to be gone at least and at most to show a spot, by `spotKey`. */
  ranges: Readonly<Record<string, readonly [least: number, most: number]>>;
  /** The ways into it on the world map. */
  entrances: { x: number; z: number }[];
  /** The ways out of it on its own map. */
  ways: { name: string; x: number; y: number; z: number }[];
}
/** What someone does at some hours of the day. */
export interface Hour extends Row {
  /** Hours from 0, which can go on into the next day. */
  from: number;
  to: number;
  /** Such as `6:00 to 18:00`. */
  value: string;
}
/** One thing on the page of a place. */
export interface Row {
  /** Unique on the page. */
  id: string;
  /** The kind of its mark on the map. */
  kind: string;
  name: string;
  /** What its marks on the map are called, where that isn't the name. */
  label?: string;
  href?: string;
  /** How it looks, when it is an item. */
  look?: Look;
  /** A photo from the game. */
  picture?: Photo;
  /** The picture shows a figure in front of nothing. */
  isCutout?: boolean;
  /** How many there are, when that says something. */
  many?: string;
  lines: Piece[][];
  /** What a player gets there, in one line for a card. */
  brief?: Piece[];
  /** What opens it. */
  lock?: Piece[];
  /** That it takes a crime. */
  crime?: string;
  /** The only way there, where nobody walks, jumps or swims. */
  way?: Piece[];
  /** Why we don't know whether a player gets to it. */
  unconfirmed?: string;
  /** Which of the numbers of the page hold there, by their index. */
  view?: number;
  /** Where it is, on the ground of the world or of the interior that the page is about. */
  spots: RowSpot[];
  /** The ground at its spots that it keeps to or sees. */
  reaches?: Reach[];
  /** Only the map shows it, because the first sentence of the page says the rest. */
  isMapOnly?: true;
  /** The stops of a round, in the order of the walk. */
  round?: RowSpot[];
}

/** A row with a price, its hours or what sets it apart. */
export interface PlaceRow extends Row {
  value?: string;
  unit?: string;
  tags?: { text: string; isCrime?: boolean }[];
}
/** Something in a pocket. The chance to take it follows the reader's character. */
export interface PocketRow extends PlaceRow {
  pocket: Pocket;
}

export interface Part {
  id: string;
  title: string;
  /** The kind of mark beside the title. */
  kind: string;
  rows: Row[];
}

/** Links beside the map of a place, each with one line. */
export interface List {
  id: string;
  title: string;
  rows: Row[];
}
/** Someone or something with a page, which the map of the place can show. `names` are the pages that a row links. */
export type PlaceCard = CardItem & { id: string; spots: RowSpot[]; names?: Named[] };
/** People, things or creatures with their pictures. */
export interface Group {
  id: string;
  title: string;
  cards: PlaceCard[];
  /** The same cards by the only way to them, which stands once above each part. */
  flights?: { way: Piece[]; cards: PlaceCard[] }[];
}
