import type { GrownText, Scale, Share } from "../../../../pipeline/src/rules/scaling.ts";
import { textAt } from "../../../../pipeline/src/rules/scaling.ts";
import { reached, scaleIn } from "./character/steps.ts";
import { linesOf } from "./effects.ts";
import { shortText, whenText } from "./effecttext.ts";
import type { Named, Piece } from "./links.ts";
import type { PaidFor } from "./facts.ts";
import type { Look } from "./photos.ts";
import { type Strength, strengthFor } from "./shots.ts";
import { type Casts, effectOf, scaleOf, summonedBy } from "./versions.ts";

/** A value in a list. */
export interface Cell {
  text: string;
  /** What a list sorts by. */
  number?: number;
  /** What it asks of a skill, so that the list can say who lacks it. */
  asks?: Scale;
  /** The pages of what the text names. */
  names?: Named[];
  /** What the number becomes for who has the skill that the row asks for, such as `72 with skill 10`. */
  note?: string | null;
}
/** A number of the tooltip that follows the reader's character. Null where the item has none. */
export interface Growing {
  grows: { number: number; scale: Scale | null; isAdded: boolean } | null;
}
/** What the reader's character does with a slate, a scroll or a stave. */
export interface Casting {
  casts: Casts;
  /** What the spell does, for one without damage. */
  does: string;
}
/** What a merchant pays. Null for what nobody takes. */
export interface Sale {
  offer: { value: number; isOwn: boolean } | null;
  /** For a list of what is worth its room in a bag, the weight that shares the price. */
  weight?: number;
}
/** What merchants ask. Null for what none of them has. */
export interface Asked {
  asked: number | null;
}
/** Such as "80 s". Empty for what an item doesn't have. */
export const cellOf = (number: number | null | undefined, unit = ""): Cell =>
  number == null ? { text: "" } : { text: `${number}${unit}`, number };
export interface Column {
  id: string;
  label: string;
  /** Words and not a number. */
  isText?: boolean;
  /** A number by which the versions of an item compare, such as damage. */
  isStrength?: boolean;
  /** The game says nothing of it for some things, so an empty cell stays empty. */
  isPartial?: boolean;
}
/**
 * One version of an item. Its numbers, its effects and the way to get it belong together, so a list never shows the
 * number of one version beside the place of another.
 */
export interface Row {
  /** What a list shows once, in the version that fits best. */
  item: string;
  href: string;
  name: string;
  look: Look | undefined;
  /** What it is, below the name, such as "Light Weapon, both hands". */
  note: string;
  /** The pages of what the note names. */
  names: Named[];
  /** What it does. */
  effects: (GrownText & { when: string | null })[];
  cells: (Cell | Growing | Casting | Sale | Asked)[];
  /** The numbers of a weapon or a piece of armor. Empty for everything else. */
  strengths: Strength[];
  /** The first source in a few words. Null when no source is confirmed. */
  source: Piece[] | null;
  /** How strong the creatures are there, such as `Creatures of level 9 to 11`. Null where nobody attacks. */
  danger: string | null;
  /** The other versions of the item and the other ways to this one, such as `3 more versions, 1 more way`. */
  more: string | null;
  /** How surely a player gets it that way, from 0 for the surest. */
  rank: number;
  /** The first source of each other way to get it, by the words of the filter. */
  ways: Record<string, Pick<Row, "source" | "rank" | "danger">>;
  /** What sets it apart before anything else, such as that the law forbids it. */
  tag: string | null;
  /** Why nobody can say that a player gets it. Null when a source is confirmed. */
  unconfirmed: string | null;
  /** The value of each filter that finds the row. */
  picks: Record<string, string[]>;
  /** More words that the name filter finds. */
  words: string;
}
/** A row with the numbers of one character. */
export interface Counted extends Omit<Row, "effects" | "cells" | "strengths"> {
  cells: Cell[];
  /** What the versions of an item compare by. */
  strength: number;
}
export interface Filter {
  id: string;
  label: string;
  options: string[];
}
interface Sort {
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
  const grows = cells.find((cell) => "grows" in cell)?.grows;
  if (!grows) return null;
  const { number, scale, isAdded } = grows;
  const at = (skill?: number) => reached(number, scale, (one) => shareFor(one, skill), isAdded);
  return at() === at(asks.minimum) ? null : `${at(asks.minimum)} with skill ${asks.minimum}`;
}
/** The part of a number that a character reaches, or that they would reach with a skill at another level. */
type ShareFor = (scale: Scale, skill?: number) => Share;

/** `isLow` tells whether the character lacks what a scale asks for. */
export function countedFor(
  row: Row,
  shareFor: ShareFor,
  isLow: (scale: Scale) => boolean,
  paidFor: PaidFor,
  askedFor: (value: number) => number,
): Counted {
  const { effects, cells, note, strengths, ...rest } = row;
  const lacking = cells.flatMap((cell) => ("asks" in cell && isLow(cell.asks) ? [cell.asks] : []))[0]; // prettier-ignore
  const main = cells.findIndex((cell) => "grows" in cell);
  const cast = cells.flatMap((cell) => ("casts" in cell ? [castOf(cell, shareFor).text] : []));
  const does = linesOf(effects.map((effect) => ({ when: effect.when, text: textAt(effect, shareFor) }))) // prettier-ignore
    .map(({ when, text }) => [when && `${whenText(when)}:`, shortText(text)].filter(Boolean).join(" ")); // prettier-ignore
  return {
    ...rest,
    strength: strengthFor(strengths, shareFor),
    // The filter by name or effect finds a spell by what it does.
    words: [rest.words, ...cast].join(" "),
    note: [note && does.length > 0 ? `${note}.` : note, ...does].filter(Boolean).join(" "),
    cells: cells.map((cell, at) =>
      "grows" in cell
        ? {
            ...cellOf(
              cell.grows &&
                Number(reached(cell.grows.number, cell.grows.scale, shareFor, cell.grows.isAdded)),
            ),
            note: lacking && at === main ? onceLearned(row, lacking, shareFor) : null,
          }
        : "casts" in cell
          ? castOf(cell, shareFor)
          : "asked" in cell
            ? cellOf(cell.asked === null ? null : askedFor(cell.asked))
            : "offer" in cell
              ? cellOf(cell.offer && Number((paidFor(cell.offer.value, cell.offer.isOwn) / (cell.weight ?? 1)).toFixed(cell.weight ? 1 : 0))) // prettier-ignore
              : cell,
    ),
  };
}
function castOf(
  { casts, does }: { casts: Casts; does: string },
  shareFor: (scale: Scale) => Share,
): Cell {
  const { text, damage } = effectOf(casts, does, shareFor);
  return { text, names: summonedBy(casts), number: damage };
}
/** Every rule that a number of the row follows. */
export const scalesIn = ({ effects, cells }: Row): Scale[] => [
  ...effects.flatMap((effect) => scaleIn(effect) ?? []),
  ...cells.flatMap((cell) =>
    "grows" in cell
      ? (cell.grows?.scale ?? [])
      : "casts" in cell
        ? (scaleOf(cell.casts) ?? [])
        : [],
  ),
];

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en");

/**
 * Each item once. A weapon or a piece of armor stands in its strongest version, the same one as in the table on its page,
 * unless the list goes by something else, such as the price. Then the version stands there that comes first in this
 * order, as it does for everything without such numbers. Of equal ones it is the one that is the surest to get. What
 * nobody can get comes last, and so does a row without the value.
 */
export function sorted(rows: readonly Counted[], columns: readonly Column[], { by, down }: Sort) {
  const at = columns.findIndex(({ id }) => id === by);
  const compare = (a: Counted, b: Counted): number => {
    const doubt = Number(!a.source) - Number(!b.source);
    if (doubt !== 0) return doubt;
    if (by === "source") return (a.rank - b.rank) * (down ? -1 : 1);
    if (at < 0) return 0;
    const [x, y] = [a.cells[at]!, b.cells[at]!];
    if (!x.text || !y.text) return Number(!x.text) - Number(!y.text);
    return (x.number! - y.number!) * (down ? -1 : 1);
  };
  const isByStrength = at < 0 ? by === "name" : columns[at]!.isStrength === true;
  const first = (best: Counted, each: Counted) => {
    const order = isByStrength ? Number(!each.source) - Number(!best.source) : compare(each, best);
    return (order || best.strength - each.strength || each.rank - best.rank) < 0 ? each : best;
  };
  const names = by === "name" && down ? -1 : 1;
  return [...Map.groupBy(rows, ({ item }) => item).values()]
    .map((own) => own.reduce(first))
    .toSorted((a, b) => compare(a, b) || byName(a, b) * names);
}

/**
 * The rows that match every filter and hold every typed word. Whoever looks for one way to get things sees how to get
 * them in that way.
 */
export function filtered(rows: readonly Counted[], picked: Record<string, string>, typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const wanted = Object.entries(picked).filter(([, value]) => value);
  return rows
    .filter((row) => {
      if (!wanted.every(([id, value]) => row.picks[id]?.includes(value))) return false;
      const text = `${row.name} ${row.note} ${row.words}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .map((row) => ({ ...row, ...row.ways[picked["from"] ?? ""] }));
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
