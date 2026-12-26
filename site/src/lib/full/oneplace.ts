import type { SourceRow } from "./itemsources.ts";
import type { Piece } from "./links.ts";
import type { RowSpot } from "./rows.ts";

/** Nearer than that, two marks for one person are the same spot. In meters. */
const NEAR = 60;
const isNear = (a: RowSpot, b: RowSpot) =>
  JSON.stringify(a.inside) === JSON.stringify(b.inside) && Math.hypot(a.x - b.x, a.z - b.z) < NEAR;

/** Splits a line of a row at the ways into its interior, which hold for all rows of the place. */
function parted(line: readonly Piece[]): { own: Piece[]; ways: Piece[] } {
  const at = line.findIndex(({ text }) => /^Entrances?: $/.test(text));
  if (at < 0) return { own: [...line], ways: [] };
  return { own: line.slice(0, Math.max(at - 1, 0)), ways: line.slice(at) };
}
const sentence = (pieces: readonly Piece[]): Piece[] =>
  pieces.length === 0 || /[.!?]$/.test(pieces.at(-1)!.text) ? [...pieces] : [...pieces, { text: "." }]; // prettier-ignore
const spaced = (parts: readonly (readonly Piece[])[]) =>
  parts
    .filter(({ length }) => length > 0)
    .flatMap((part, at) => [...(at > 0 ? [{ text: " " }] : []), ...sentence(part)]);

/** Several finds in one place: a line for each, with its chance and what it takes. The best one stands first. */
function placeOf<T extends SourceRow>(rows: readonly T[]): T {
  const [first] = rows as [T, ...T[]];
  const lines = rows.map(({ lines: [head = [], ...details], many, value, unit }) => {
    const { own, ways } = parted(head);
    const told = own.map(({ text }) => text).join("");
    // A row for several chests names each of them with its chance.
    const amount = many
      ? `${many} of them`
      : value && !told.includes("%")
        ? `${value} ${unit}`
        : "";
    // "Chest, 3% chance". Before a whole sentence the number stands alone.
    const isName = told !== "" && !/[.!?]$/.test(told);
    const start = isName && amount ? [[...own, { text: `, ${many ?? amount}` }]] : [amount ? [{ text: amount }] : [], own]; // prettier-ignore
    return { text: spaced([...start, ...details]), ways };
  });
  const chances = rows.flatMap(({ value }) => (value?.endsWith("%") ? [value] : []));
  // "under 1%", "over 99%" and "up to 45%" are chances too.
  const numberOf = (chance: string) => (chance.startsWith("under") ? 0 : Number(/[\d.]+/.exec(chance)![0])); // prettier-ignore
  const most = chances.toSorted((a, b) => numberOf(b) - numberOf(a))[0];
  const { many: _, value: __, unit: ___, isTheft: ____, ...rest } = first;
  const isAll = rows.every(({ isTheft }) => isTheft);
  return {
    ...rest,
    // Something that always lies there needs no chance beside it.
    ...(chances.length === rows.length && most ? { value: new Set(chances).size === 1 ? most : `up to ${numberOf(most)}%`, unit: "chance" } : {}), // prettier-ignore
    ...(isAll ? { isTheft: true } : {}),
    lines: [
      ...lines.map(({ text }, at) => (rows[at]!.isTheft && !isAll ? [...text, { text: " Theft." }] : text)), // prettier-ignore
      lines.find(({ ways }) => ways.length > 0)?.ways ?? [],
    ].filter(({ length }) => length > 0),
    spots: rows.flatMap(({ spots }) => spots),
  } as T;
}

/** What a second way to get it from the same person reads like after the first one. */
const also = (text: string) =>
  text
    .replace(/^(?:Worn, so you|You) only get it (?=by |from )/, "You also get it ")
    .replace(/^Pickpocket it/, "You can also pickpocket it")
    .replace(/^Gift$/, "Also a gift");

/** Several ways to get it from one person, in one row and with one mark for each spot. */
function personOf<T extends SourceRow>(rows: readonly T[]): T {
  const [first, ...others] = rows as [T, ...T[]];
  const seen = new Set(first.lines.flat().flatMap(({ href }) => href ?? []));
  const lines = others.map(({ lines: own, value, unit }) => {
    const price = value ? [{ text: value.endsWith("%") ? `${value} ${unit}` : `Also for ${value} ${unit}` }] : []; // prettier-ignore
    const parts = own.map((line) => {
      // The place stands above already.
      const left = line.filter(({ href }) => href === undefined || !seen.has(href));
      return left.map((piece, at) => (at === 0 ? { ...piece, text: also(piece.text) } : piece));
    });
    return spaced([price, ...parts.filter((part) => part.some(({ text }) => /\p{L}/u.test(text)))]);
  });
  const spots = [...first.spots];
  for (const spot of others.flatMap((row) => row.spots))
    if (!spots.some((other) => isNear(spot, other))) spots.push(spot);
  return { ...first, lines: [...first.lines, ...lines.filter(({ length }) => length > 0)], spots };
}

/**
 * One row for each person and each place, because a reader takes two rows for two of them. The rows come in the order
 * of effort, so the first way of each leads. `isSomeone` tells whether a row is about someone. In a list that goes
 * through the places one by one, `isByPlace` keeps the places of a person apart.
 */
export function together<T extends SourceRow>(
  rows: readonly T[],
  isSomeone: (row: T) => boolean,
  isByPlace = false,
): T[] {
  const keyOf = (row: T) =>
    row.href === undefined ? row : `${row.href} ${row.name} ${row.unconfirmed === undefined} ${isByPlace ? (row.label ?? "") : ""}`; // prettier-ignore
  return [...Map.groupBy(rows, keyOf).values()].map((own) =>
    own.length === 1 ? own[0]! : isSomeone(own[0]!) ? personOf(own) : placeOf(own),
  );
}
