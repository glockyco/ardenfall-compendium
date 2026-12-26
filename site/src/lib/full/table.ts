import type { Look } from "./photos.ts";

export interface Column {
  label: string;
  /** Words need room and start on the left. Numbers end on the right. */
  isText?: boolean;
}
export interface Cell {
  text: string;
  /** The reader's character lacks what it asks for. */
  isLack?: boolean;
}
/** One of several things that differ in a few numbers. */
export interface TableRow {
  id: string;
  name: string;
  /** What the column shows, where the page says the rest of the name already. */
  short?: string;
  /** What stands behind the name in a word or two. */
  note?: string | null;
  href?: string | undefined;
  look?: Look | undefined;
  /** In the order of the columns. */
  cells: readonly (string | Cell)[];
}
export interface TableGroup {
  id: string;
  title?: string;
  /** What holds for all of its rows. */
  note?: string;
  rows: readonly TableRow[];
}
