import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";

export interface Column {
  label: string;
  /** The page of what the column is about. An attribute or a skill needs none. */
  href?: string | undefined;
  /** Words need room and start on the left. Numbers end on the right. */
  isText?: boolean | undefined;
  /** Whether a phone says what the words are, where they don't say it themselves. It always does with several such columns. */
  isNamed?: boolean;
  /** For a list that a reader sorts. */
  sort?: Sorting | undefined;
}
export interface Sorting {
  /** The order that the rows have by this column. */
  order: "ascending" | "descending" | undefined;
  /** Undefined until the page's script runs. The head keeps its height, so the list below it doesn't move. */
  onSort: (() => void) | undefined;
}
/** The orders of a list that a phone offers above it, where the table has no room for its whole head. */
export interface Orders {
  options: readonly { code: string; label: string }[];
  value: string;
  onOrder: (code: string) => void;
  /** Whether the page's script runs. */
  isReady: boolean;
}
interface Cell {
  text: string | readonly Piece[];
  /** The reader's character lacks what it asks for. The note then says what they have, because a color alone tells nothing. */
  isLack?: boolean;
  /** What else to know of the number, in a few words below it. */
  note?: string | null | undefined;
}
/** One of several things that differ in a few numbers. */
export interface TableRow {
  id: string;
  name: string;
  /** What the column shows, where the page says the rest of the name already. */
  short?: string;
  /** What stands behind the name in a word or two. */
  note?: string | null;
  /** What it does or is for, below the name. */
  line?: string | readonly Piece[];
  /**
   * What its number becomes with the skill that the character lacks, such as `32 damage with skill 40`. A narrow list
   * has no room for that at the number.
   */
  later?: string | undefined;
  /** A word that sets it apart because the law forbids it, before the line. */
  tag?: string | null;
  /** Whether it stands back, because nobody can get it. */
  isFaint?: boolean;
  href?: string | undefined;
  look?: Look | undefined;
  /** In the order of the columns. */
  cells: readonly (string | Cell)[];
  /** A color that stands for the row elsewhere on the page too. The name says the same in words. */
  tone?: string;
}
export interface TableGroup {
  id: string;
  title?: string;
  /** What holds for all of its rows. */
  note?: string;
  rows: readonly TableRow[];
}
