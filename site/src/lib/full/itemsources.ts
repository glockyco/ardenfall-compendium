import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";
import type { InsideMap, RowSpot } from "./rows.ts";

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
  /** What holds them, such as `in a barrel and on a body`, where several things do. */
  holders?: string;
  /** The price or the chance. */
  value?: string;
  unit?: string;
  /** The place or what holds it, and then everything that a player has to know. */
  lines: Piece[][];
  isTheft?: boolean;
  /** The picture of whoever gives it. */
  face?: string;
  /** How what the row leads to looks, where that is no giver. */
  look?: Look;
  /** The kind of its mark on the map. */
  kind: string;
  /** Why nobody knows whether a player gets to it. */
  unconfirmed?: string;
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
  /** What nobody has confirmed, when there is something that is certain. */
  unsure: Pick<SourceGroup, "notes" | "rows">;
  /** The maps of the interiors in which some of them lie. */
  insides: InsideMap[];
}
