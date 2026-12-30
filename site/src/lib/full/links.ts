/** A part of a text. One with an address is a link. */
export interface Piece {
  text: string;
  href?: string;
  /** The values of the things behind a price. The page then writes what merchants ask the reader's character. */
  asks?: readonly number[];
}

/** A name in a text, with the page that it leads to. */
export interface Named {
  name: string;
  href: string;
}

export const textOf = (pieces: readonly Piece[]) => pieces.map(({ text }) => text).join("");

const isLetter = (letter: string | undefined) => letter !== undefined && /\p{L}/u.test(letter);

/** Makes links of the names in a text, each where it stands first. A name inside a longer word stays text. */
export function linked(text: string, links: readonly Named[]): Piece[] {
  const found: { from: number; to: number; href: string }[] = [];
  // The longest name first, because it can hold a shorter one.
  for (const { name, href } of links.toSorted((a, b) => b.name.length - a.name.length)) {
    let from = text.indexOf(name);
    const isTaken = () =>
      isLetter(text[from - 1]) ||
      isLetter(text[from + name.length]) ||
      found.some((other) => from < other.to && from + name.length > other.from);
    while (from >= 0 && isTaken()) from = text.indexOf(name, from + 1);
    if (from >= 0) found.push({ from, to: from + name.length, href });
  }
  const pieces: Piece[] = [];
  let at = 0;
  for (const { from, to, href } of found.toSorted((a, b) => a.from - b.from)) {
    if (from > at) pieces.push({ text: text.slice(at, from) });
    pieces.push({ text: text.slice(from, to), href });
    at = to;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}

/** Several sentences as one paragraph. */
export const inOne = (sentences: readonly (readonly Piece[])[]): Piece[] =>
  sentences.flatMap((pieces, index) => [...(index > 0 ? [{ text: " " }] : []), ...pieces]);

/** Sentences one after the other, without the empty ones. The link of a key can end one without a full stop. */
export const joined = (sentences: readonly (readonly Piece[])[]): Piece[] =>
  sentences
    .filter(({ length }) => length > 0)
    .flatMap((pieces, at, all) => {
      const before = all[at - 1]?.at(-1);
      return before ? [{ text: /[.!?]$/.test(before.text) ? " " : ". " }, ...pieces] : pieces;
    });

/** The things of a list such as `1 Potion of Speed, 4 Potions of Levitation`, each without its comma. */
export function listed(pieces: readonly Piece[]): Piece[][] {
  const things: Piece[][] = [[]];
  for (const piece of pieces) {
    // A name with a comma in it stays whole.
    const [first, ...rest] = piece.href ? [piece.text] : piece.text.split(", ");
    if (first) things.at(-1)!.push({ ...piece, text: first });
    for (const text of rest) things.push(text ? [{ text }] : []);
  }
  return things;
}
