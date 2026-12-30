import type { Find, SourceRow } from "./itemsources.ts";
import { joined, type Piece, textOf } from "./links.ts";
import type { RowSpot } from "./rows.ts";

/** Nearer than that, two marks for one person are the same spot. In meters. */
const NEAR = 60;
const isNear = (a: RowSpot, b: RowSpot) =>
  JSON.stringify(a.inside) === JSON.stringify(b.inside) && Math.hypot(a.x - b.x, a.z - b.z) < NEAR;

/** What a row says of its place, as one or more finds. */
function findsOf(
  { finds, what, many, value, unit, lines, isTheft }: SourceRow,
  at: number,
): Find[] {
  const takes = joined(lines);
  if (finds) return finds.map((find) => ({ ...find, takes: joined([find.takes, takes]), ...(isTheft ? { isTheft } : {}) })); // prettier-ignore
  const own = what === undefined ? `You find ${many ?? "it"} there` : `${what}${many ? `, ${many} ${at === 0 ? "in all" : "more"}` : ""}`; // prettier-ignore
  return [
    {
      what: own,
      ...(value ? { value } : {}),
      ...(unit ? { unit } : {}),
      takes,
      ...(isTheft ? { isTheft } : {}),
    },
  ];
}
const PLAIN = "You find it there";
/** Several single things that lie in one place. The second one reads like a slip without a word that it is another. */
function apart(finds: readonly Find[]): Find[] {
  const [first, ...others] = finds.filter(({ what }) => what === PLAIN);
  if (others.length === 0) return [...finds];
  return finds.map((find) => find.what !== PLAIN ? find : { ...find, what: find === first ? "You find one there" : "You find another one there" }); // prettier-ignore
}
/** What all finds of a place give together: a sentence after the chance of each, or one chance in place of them. */
export type Joint = { text: string } | { value: string; unit: string };
/** The one number of a place whose finds all have the same chance. */
function evened<T extends SourceRow>(row: T, joint: Joint | null): T {
  if (joint === null || !("value" in joint)) return row;
  const { value: _, unit: __, together: ___, finds, ...rest } = row;
  const bare = finds?.map(({ value: _, unit: __, ...find }) => find);
  return { ...rest, ...joint, ...(bare ? { finds: bare } : {}) } as unknown as T;
}
/** Several finds in one place, each with its own chance. */
function placeOf<T extends SourceRow>(rows: readonly T[], joint: Joint | null): T {
  const { many: _, value: __, unit: ___, what: ____, together: _____, isTheft: ______, ...rest } = rows[0]!; // prettier-ignore
  const own = apart(rows.flatMap(findsOf));
  // Beside a chance, what is there for sure says so, unless it asks for something first.
  const isMixed = own.some(({ value }) => value);
  const finds = own.map((find) => (isMixed && find.takes.length === 0 ? { value: "Always", ...find } : find)); // prettier-ignore
  // The row says it once where all of them are thefts.
  const isAll = finds.every(({ isTheft }) => isTheft);
  return {
    ...rest,
    ...(isAll ? { isTheft: true } : {}),
    finds: isAll ? finds.map(({ isTheft: _, ...find }) => find) : finds,
    ...(joint && "text" in joint ? { together: joint.text } : {}),
    lines: [],
    spots: rows.flatMap(({ spots }) => spots),
  } as unknown as T;
}

/** Several ways to get it from one person, in one row and with one mark for each spot. */
function personOf<T extends SourceRow>(rows: readonly T[]): T {
  const [first, ...others] = rows as [T, ...T[]];
  const seen = new Set([first.at, first.ways, ...first.lines].flatMap((line = []) => line.flatMap(({ href }) => href ?? []))); // prettier-ignore
  const isNew = ({ href }: Piece) => href !== undefined && !seen.has(href);
  const where = textOf(first.at ?? []);
  const lines = others.map((row): Piece[] => {
    const { at = [], ways = [], value, asks, unit } = row;
    const { what, lines: own } = row.also ?? row;
    const price = !value ? [] : value.endsWith("%") ? [{ text: `Also ${value} ${unit}` }] : [{ text: "Also for " }, { text: value, ...(asks ? { asks } : {}) }, { text: ` ${unit}` }]; // prettier-ignore
    // The place stands above already. In a sentence, a second link to the same page is only a name.
    const place = textOf(at) === where ? [] : at.filter((piece) => piece.href === undefined || isNew(piece)); // prettier-ignore
    const said = own.map(
      (line) =>
      line.map((piece) => (piece.href === undefined || isNew(piece) ? piece : { text: piece.text })), // prettier-ignore
    );
    const line = joined(
      [price, what ? [{ text: what }] : [], place, ...said, ways.some(isNew) ? ways : []].filter(
        (part) => part.some(({ text }) => /\p{L}/u.test(text)),
      ),
    );
    if (row.kind !== "creatures" || price.length > 0 || line.length === 0) return line;
    // Two of one kind in one place share the row, and one of them can come back in its own time.
    const isSaid = first.lines.some((told) => textOf(told) === textOf(line));
    return isSaid ? [] : [{ text: "There is another one. " }, ...line];
  });
  const spots = [...first.spots];
  for (const spot of others.flatMap((row) => row.spots))
    if (!spots.some((other) => isNear(spot, other))) spots.push(spot);
  return { ...first, lines: [...first.lines, ...lines.filter(({ length }) => length > 0)], spots };
}

/**
 * One row for each person and each place, because a reader takes two rows for two of them. The rows come in the order
 * of effort, so the first way of each leads. `isSomeone` tells whether a row is about someone, and `togetherIn` says
 * how likely a place gives it over all its rows. In a list that goes through the places one by one,
 * `isByPlace` keeps the places of a person apart.
 */
export function together<T extends SourceRow>(
  rows: readonly T[],
  isSomeone: (row: T) => boolean,
  togetherIn: (rows: readonly T[]) => Joint | null,
  isByPlace = false,
): T[] {
  const keyOf = (row: T) =>
    row.href === undefined ? row : `${row.href} ${row.name} ${row.unconfirmed === undefined} ${isByPlace ? (row.label ?? "") : ""}`; // prettier-ignore
  return [...Map.groupBy(rows, keyOf).values()].map((own) => {
    const [first] = own as [T];
    if (isSomeone(first)) return own.length === 1 ? first : personOf(own);
    const joint = togetherIn(own);
    return evened(own.length === 1 ? first : placeOf(own, joint), joint);
  });
}
