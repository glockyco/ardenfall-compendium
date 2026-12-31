import type { Pocket } from "./character/pockets.ts";
import { joined, type Piece } from "./links.ts";
import type { Look } from "./photos.ts";
import type { InsideMap, RowSpot } from "./rows.ts";

/** One of several things that a player can search in a place. */
export interface Find {
  /** Such as `Chest` or `Crate (10)`, or a sentence for what lies around. */
  what: string;
  /** The chance of one of them, or `Always` for what is there for sure beside others with a chance. */
  value?: string;
  unit?: string;
  /** What it takes to open or reach it. */
  takes: Piece[];
  isTheft?: boolean;
}
/** One of several places in which someone leaves an item. */
export interface Home {
  name: string;
  href: string;
  /** How many of them live there. */
  many?: string;
  /** The chance of a kill there, unless it is the same everywhere. */
  value?: string;
  /** What a player has to know only there. */
  notes: Piece[];
}
/** One source of an item as its page and the map beside it show it. */
export interface SourceRow {
  /** Unique within its version. */
  id: string;
  /** Who gives it, or the place of something without a name. */
  name: string;
  /** The place, which its marks on the map are called by. */
  label?: string;
  href?: string;
  many?: string;
  /** What a player can search in the place, where that is several things. They have the chances then. */
  finds?: Find[];
  /** The places of a kind of creature or people that leaves it in several, the best one first. */
  homes?: Home[];
  /** The price, or the chance of one of them. */
  value?: string;
  /** The values of the things that the price is for, by which it follows the reader's character. */
  asks?: readonly number[];
  unit?: string;
  /** What a thief's chance to take it depends on. The page shows that of the reader's character as the value. */
  pocket?: Pocket;
  /** What holds it, or how it is there, such as `Chest` or `You find it there`. */
  what?: string;
  /** Where someone is. */
  at?: Piece[];
  /** The chance of several together, as a sentence. */
  together?: string;
  /** The ways into the interior, as a sentence. */
  ways?: Piece[];
  /** Everything else that a player has to know. */
  lines: Piece[][];
  /** How `what` and `lines` read below another way to get it from the same person. No page shows it. */
  also?: Pick<SourceRow, "what" | "lines">;
  isTheft?: boolean;
  /** The picture of whoever gives it. */
  face?: string;
  /** How what the row leads to looks, where that is no giver. */
  look?: Look;
  /** The kind of its mark on the map. */
  kind: string;
  spots: RowSpot[];
}
export interface SourceGroup {
  id: string;
  title: string;
  /** What holds for every row. */
  notes: Piece[][];
  rows: SourceRow[];
}
/** One way to get an item. It can stand for several sources, such as a merchant in three places. */
export interface WayRow extends SourceRow {
  /** Its sources stand one by one among the rest, so the map doesn't show them twice. */
  isSummed: boolean;
  /** It stands for all containers. Their marks would cover the map, so they show on demand. */
  isBulk: boolean;
}
export interface VersionSources {
  /** The ways that a player is told first. */
  notes: Piece[][];
  rows: WayRow[];
  /** Every other source, by the way to get it. */
  rest: SourceGroup[];
  /** How to fly to the islands, once for all rows that ask for it, and whether one of the first rows does. */
  flight?: { pieces: Piece[]; isOpen: boolean } | undefined;
  /** The maps of the interiors in which some of them lie. */
  insides: InsideMap[];
}

const said = (text: string | undefined): Piece[] => (text === undefined ? [] : [{ text }]);
/** What stands below the name of a row, line by line. */
export const linesOf = ({ what, at = [], together, ways = [], lines }: SourceRow): Piece[][] =>
  [joined([said(what), at, said(together), ways]), ...lines].filter(({ length }) => length > 0);
