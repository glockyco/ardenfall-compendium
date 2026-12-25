import type { Piece } from "./links.ts";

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
  /** The price or the chance. */
  value?: string;
  unit?: string;
  /** The place or what holds it, and then everything that a player has to know. */
  lines: Piece[][];
  isTheft?: boolean;
  /** The picture of whoever gives it. */
  face?: string;
  /** The kind of its mark on the map. */
  kind: string;
  /** Why nobody knows whether a player gets to it. */
  unconfirmed?: string;
  /** Where to go for it on the world map. */
  spots: { x: number; z: number }[];
}
export interface SourceGroup {
  id: string;
  title: string;
  /** What holds for every row. */
  notes: Piece[][];
  rows: SourceRow[];
  /** How many of them stand open. */
  open: number;
}
export interface VersionSources {
  groups: SourceGroup[];
  /** What nobody has confirmed, when there is something that is certain. */
  unsure: Pick<SourceGroup, "notes" | "rows">;
}
