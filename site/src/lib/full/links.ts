/** A part of a text. One with an address is a link. */
export interface Piece {
  text: string;
  href?: string;
  /** Such a part has no text of its own, so that whatever only shows texts leaves it out. */
  secret?: Secret;
  /** Whether the game writes it in red, because it is a crime. The words around it have to say so too. */
  isCrime?: boolean;
  /** The values of the things behind a price. The page then writes what merchants ask the reader's character. */
  asks?: readonly number[];
}
/** What gives a quest away and waits for a reader who asks for it. */
export interface Secret {
  /** The words to press, such as `Show which one`. */
  ask: string;
  pieces: readonly Piece[];
}
/** The end of a sentence that keeps something to itself. */
export const behind = (ask: string, pieces: readonly Piece[]): Piece => ({ text: "", secret: { ask, pieces } }); // prettier-ignore

/** A name in a text, with the page that it leads to. */
export interface Named {
  name: string;
  href: string;
}

export const textOf = (pieces: readonly Piece[]): string => pieces.map(({ text }) => text).join("");
/** The same with what waits for a press, to tell whether two texts say the same. */
export const wholeTextOf = (pieces: readonly Piece[]): string =>
  pieces.map(({ text, secret }) => text + (secret ? wholeTextOf(secret.pieces) : "")).join("");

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

/** A space at which no line ends. */
export const FIXED = "\u00a0";
/** A name such as Utsu-Ara stays in one line. Other words may still break after their hyphen. */
export const unbroken = (text: string) =>
  text.replace(/(?<=\p{Lu}[\p{L}']*-)(?=\p{Lu})/gu, "\u2060");
/** So many letters of the last two words stay together. A longer pair would leave a gap in the line before. */
const PAIR = 18;
/** What someone says, with each dash at the end of its line and no short word alone in the last one. */
export const typeset = <T extends { readonly text: string }>(parts: readonly T[]): T[] =>
  parts.map((part, at) => {
    // A hyphen at the end would leave the rest of its word alone in the last line.
    const text = unbroken(part.text.replace(/ (?=- )/g, FIXED)).replace(
      /(?<=\S-)(?=[^\s\u2060]\S*$)/,
      "\u2060",
    );
    const [pair = ""] = at === parts.length - 1 ? (/\S+ \S+$/.exec(text) ?? []) : [];
    const isKept = pair !== "" && pair.length <= PAIR;
    return {
      ...part,
      text: isKept ? text.slice(0, -pair.length) + pair.replace(" ", FIXED) : text,
    };
  });

/** Several sentences as one paragraph. */
export const inOne = (sentences: readonly (readonly Piece[])[]): Piece[] =>
  sentences.flatMap((pieces, index) => [...(index > 0 ? [{ text: " " }] : []), ...pieces]);

/** Sentences one after the other, without the empty ones. The link of a key can end one without a full stop. */
export const joined = (sentences: readonly (readonly Piece[])[]): Piece[] =>
  sentences
    .filter(({ length }) => length > 0)
    .flatMap((pieces, at, all) => {
      const before = textOf(all[at - 1] ?? []);
      return at > 0 ? [{ text: /[.!?]$/.test(before) ? " " : ". " }, ...pieces] : pieces;
    });

/** Several sentences in a row end with a full stop, also when a place or a price stands last. A phrase alone has none. */
export function ended(pieces: readonly Piece[]): Piece[] {
  const text = textOf(pieces);
  return /[.!?] /.test(text) && !/[.!?]["”]?$/.test(text)
    ? [...pieces, { text: "." }]
    : [...pieces];
}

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
