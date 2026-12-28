import type { GrownText, Scale, Share } from "../../../../pipeline/src/rules/scaling.ts";
import { textAt } from "../../../../pipeline/src/rules/scaling.ts";
import { reached, scaleIn } from "./character/steps.ts";
import { merged } from "./effects.ts";
import type { Named, Piece } from "./links.ts";
import type { PaidFor } from "./facts.ts";
import type { Look } from "./photos.ts";
import { type Casts, effectOf, scaleOf, summonedBy } from "./versions.ts";

/** A value in a list. A number has the lowest and the highest of all versions for sorting. */
export interface Cell {
  text: string;
  low?: number;
  high?: number;
  /** What it asks of a skill, so that the list can say who lacks it. */
  asks?: Scale;
  /** The pages of what the text names. */
  names?: Named[];
  /** What the number becomes for who has the skill that the row asks for, such as `72 with skill 10`. */
  note?: string | null;
}
/** Numbers of the tooltip that follow the reader's character, one for each version. */
export interface Growing {
  grows: { number: number; scale: Scale | null; isAdded: boolean }[];
}
/** What the reader's character does with a slate, a scroll or a stave. */
export interface Casting {
  casts: Casts;
  /** What the spell does, for one without damage. */
  does: string;
}
/** What a merchant pays for each version. */
export interface Sale {
  offers: { value: number; isOwn: boolean }[];
  /** For a list of what is worth its room in a bag, the weight that shares the price. */
  weight?: number;
}
/** The range over all versions, such as "80 to 200 s". */
export function rangeOf(values: readonly number[], unit = ""): Cell {
  if (values.length === 0) return { text: "" };
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return { text: `${low === high ? low : `${low} to ${high}`}${unit}`, low, high };
}
export interface Column {
  id: string;
  label: string;
  /** Words and not a number. */
  isText?: boolean;
  /** The game says nothing of it for some things, so an empty cell stays empty. */
  isPartial?: boolean;
}
export interface Row {
  href: string;
  name: string;
  look: Look | undefined;
  /** What it is, below the name, such as "Light Weapon, both hands". */
  note: string;
  /** The pages of what the note names. */
  names: Named[];
  /** What it does, for each version in the same words. */
  effects: GrownText[][];
  cells: (Cell | Growing | Casting | Sale)[];
  /** The first source in a few words. Null when no source is confirmed. */
  source: Piece[] | null;
  /** What that leaves out of its versions and of the ways to them. */
  more: string | null;
  /** How surely a player gets it that way, from 0 for the surest. */
  rank: number;
  /** Why nobody can say that a player gets it. Null when a source is confirmed. */
  unconfirmed: string | null;
  /** The value of each filter that finds the row. */
  picks: Record<string, string[]>;
  /** More words that the name filter finds. */
  words: string;
}
/** A row with the numbers of one character. */
export interface Counted extends Omit<Row, "effects" | "cells"> {
  cells: Cell[];
}
export interface Filter {
  id: string;
  label: string;
  options: string[];
}
export interface Sort {
  /** A column, `name` or `source`. */
  by: string;
  down: boolean;
}
export interface Listing {
  columns: Column[];
  /** The number that a player compares, which a phone shows alone. Null where the line below the name has it. */
  main: string | null;
  filters: Filter[];
  sort: Sort;
  rows: Row[];
}

/** What the first number of a row becomes, as `72 with skill 10`. Null for who has the skill, and without a number. */
function onceLearned({ cells }: Row, asks: Scale, shareFor: ShareFor): string | null {
  const grows = cells.flatMap((cell) => ("grows" in cell ? [cell.grows] : []))[0] ?? [];
  const at = (skill?: number) =>
    rangeOf(grows.map(({ number, scale, isAdded }) => Number(reached(number, scale, (one) => shareFor(one, skill), isAdded)))).text; // prettier-ignore
  return grows.length === 0 || at() === at(asks.minimum) ? null : `${at(asks.minimum)} with skill ${asks.minimum}`; // prettier-ignore
}
/** The part of a number that a character reaches, or that they would reach with a skill at another level. */
export type ShareFor = (scale: Scale, skill?: number) => Share;

/** `isLow` tells whether the character lacks what a scale asks for. */
export function countedFor(
  row: Row,
  shareFor: ShareFor,
  isLow: (scale: Scale) => boolean,
  paidFor: PaidFor,
): Counted {
  const { effects, cells, note, ...rest } = row;
  const lacking = cells.flatMap((cell) => ("asks" in cell && cell.asks && isLow(cell.asks) ? [cell.asks] : []))[0]; // prettier-ignore
  const main = cells.findIndex((cell) => "grows" in cell);
  const cast = cells.flatMap((cell) => ("casts" in cell ? [castOf(cell, shareFor).text] : []));
  const [first = []] = effects;
  const does = first.map((_, at) => merged(effects.map((own) => textAt(own[at]!, shareFor))));
  return {
    ...rest,
    // The filter by name or effect finds a spell by what it does.
    words: [rest.words, ...cast].join(" "),
    note: [note && does.length > 0 ? `${note}.` : note, ...does].filter(Boolean).join(" "),
    cells: cells.map((cell, at) =>
      "grows" in cell
        ? { ...rangeOf(cell.grows.map(({ number, scale, isAdded }) => Number(reached(number, scale, shareFor, isAdded)))), note: lacking && at === main ? onceLearned(row, lacking, shareFor) : null } // prettier-ignore
        : "casts" in cell
          ? castOf(cell, shareFor)
          : "offers" in cell
            ? rangeOf(cell.offers.map(({ value, isOwn }) => Number((paidFor(value, isOwn) / (cell.weight ?? 1)).toFixed(cell.weight ? 1 : 0)))) // prettier-ignore
            : cell,
    ),
  };
}
function castOf(
  { casts, does }: { casts: Casts; does: string },
  shareFor: (scale: Scale) => Share,
): Cell {
  const { text, damage } = effectOf(casts, does, shareFor);
  return { text, names: summonedBy(casts), low: damage, high: damage };
}
/** Every rule that a number of the row follows. */
export const scalesIn = ({ effects, cells }: Row): Scale[] => [
  ...effects.flat().flatMap((effect) => scaleIn(effect) ?? []),
  ...cells.flatMap((cell) =>
    "grows" in cell
      ? cell.grows.flatMap(({ scale }) => scale ?? [])
      : "casts" in cell
        ? (scaleOf(cell.casts) ?? [])
        : [],
  ),
];

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en");

/** Sorts a copy. What nobody can get comes last, and so does a row without the value. */
export function sorted(rows: readonly Counted[], columns: readonly Column[], { by, down }: Sort) {
  const at = columns.findIndex(({ id }) => id === by);
  const compare = (a: Counted, b: Counted): number => {
    if (by === "source") return (a.rank - b.rank) * (down ? -1 : 1) || byName(a, b);
    if (at < 0) return byName(a, b) * (down ? -1 : 1);
    const [x, y] = [a.cells[at]!, b.cells[at]!];
    if (!x.text || !y.text) return Number(!x.text) - Number(!y.text) || byName(a, b);
    const order = down ? y.high! - x.high! : x.low! - y.low!;
    return order || byName(a, b);
  };
  return rows.toSorted((a, b) => Number(!a.source) - Number(!b.source) || compare(a, b));
}

/** The rows that match every filter and hold every typed word. */
export function filtered(rows: readonly Counted[], picked: Record<string, string>, typed: string) {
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
