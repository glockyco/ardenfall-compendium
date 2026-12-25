import type { Thumb } from "./photos.ts";

/** A value in a list. A number has the lowest and the highest of all versions for sorting. */
export interface Cell {
  text: string;
  low?: number;
  high?: number;
}
export interface Column {
  id: string;
  label: string;
  /** Numbers stand on the right and sort from the highest first. */
  numeric: boolean;
}
export interface Row {
  href: string;
  name: string;
  icon: string | null;
  /** The thing itself, small. Without it, the drawing stands there. */
  picture: Thumb | null;
  /** What stands below the name. */
  note: string;
  cells: Cell[];
  /** The first source in a few words. Null when no source is confirmed. */
  source: string | null;
  /** Why nobody can say that a player gets it. Null when a source is confirmed. */
  unconfirmed: string | null;
  /** The value of each filter that finds the row. */
  picks: Record<string, string[]>;
  /** More words that the name filter finds. */
  words: string;
}
export interface Filter {
  id: string;
  label: string;
  options: string[];
}
export interface Sort {
  /** A column, or `name`. */
  by: string;
  down: boolean;
}
export interface Listing {
  columns: Column[];
  filters: Filter[];
  sort: Sort;
  rows: Row[];
}

const byName = (a: Row, b: Row) => a.name.localeCompare(b.name, "en");

/** Sorts a copy. What nobody can get comes last, and so does a row without the value. */
export function sorted(rows: readonly Row[], columns: readonly Column[], { by, down }: Sort) {
  const at = columns.findIndex(({ id }) => id === by);
  const compare = (a: Row, b: Row): number => {
    if (at < 0) return byName(a, b) * (down ? -1 : 1);
    const [x, y] = [a.cells[at]!, b.cells[at]!];
    if (!x.text || !y.text) return Number(!x.text) - Number(!y.text) || byName(a, b);
    const order = columns[at]!.numeric
      ? down
        ? y.high! - x.high!
        : x.low! - y.low!
      : x.text.localeCompare(y.text, "en", { numeric: true }) * (down ? -1 : 1);
    return order || byName(a, b);
  };
  return rows.toSorted((a, b) => Number(!a.source) - Number(!b.source) || compare(a, b));
}

/** The rows that match every filter and hold every typed word. */
export function filtered(rows: readonly Row[], picked: Record<string, string>, typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const wanted = Object.entries(picked).filter(([, value]) => value);
  return rows.filter((row) => {
    if (!wanted.every(([id, value]) => row.picks[id]?.includes(value))) return false;
    const text = `${row.name} ${row.note} ${row.words}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The part of the address that keeps a search, filters and an order other than the first one. */
export function queryOf(typed: string, picked: Record<string, string>, sort: Sort, first: Sort) {
  const query = new URLSearchParams();
  if (typed) query.set("q", typed);
  for (const [id, value] of Object.entries(picked)) if (value) query.set(id, value);
  if (sort.by !== first.by || sort.down !== first.down)
    query.set("sort", (sort.down ? "-" : "") + sort.by);
  return query.size > 0 ? `?${query}` : "";
}
