import { type BugNote, bugNotesOn, partsWithBugs } from "./bugs.server.ts";
import type { Sign, TopicText } from "../guide/topics.ts";
import type { MenuArt } from "../menu.ts";
import { inOne, linked, type Piece } from "./links.ts";

/** What the game shows of a rule, with its symbols. */
export type ShownSign =
  | { kind: "replies"; replies: { look: string; check: string; says: string }[] }
  | { kind: "symbol"; look: string; alt: string; text: string };

export interface ShownTopic {
  id: string;
  title: string;
  short: string;
  advice: Piece[];
  lead: Piece[];
  notes: {
    id: string;
    title: string;
    pieces: Piece[];
    bugs: BugNote[];
    sign: ShownSign | undefined;
  }[];
  /** The symbol of the game that stands for it at the top and in the search. */
  icon: string;
  art: MenuArt;
}
/** Everything that a note says. */
export const saidIn = ({ pieces, bugs }: ShownTopic["notes"][number]): Piece[] =>
  inOne([...(pieces.length > 0 ? [pieces] : []), ...bugs.map(({ text }) => [{ text }])]);

/** Marks the words that the game writes in red. */
export const inRed = (pieces: readonly Piece[], words: string): Piece[] =>
  pieces.flatMap((piece) => {
    const at = piece.text.indexOf(words);
    return at < 0 || piece.href
      ? [piece]
      : [
          { text: piece.text.slice(0, at) },
          { text: words, isCrime: true },
          { text: piece.text.slice(at + words.length) },
        ];
  });

const signOf = (sign: Sign, symbolOf: (id: string) => string): ShownSign =>
  sign.kind === "symbol"
    ? { kind: sign.kind, look: symbolOf(sign.symbol), alt: sign.alt, text: sign.text }
    : {
        kind: sign.kind,
        replies: sign.replies.map(({ of, check, says }) => ({ look: symbolOf(of), check, says })),
      };

/** The topics as the page shows them. Each links a name where it stands first. */
export const shownTopics = <Id extends string>(
  texts: readonly TopicText<Id>[],
  icons: Readonly<Record<Id, string>>,
  links: Readonly<Record<string, string>>,
  symbolOf: (id: string) => string,
): ShownTopic[] => {
  const known = new Set(texts.flatMap(({ notes }) => notes.map(({ id }) => id)));
  for (const part of partsWithBugs("game-mechanics"))
    if (!known.has(part)) throw new Error(`a known bug has a note for game-mechanics#${part}, which doesn't exist`); // prettier-ignore
  return texts.map(({ id, title, short = title, advice, lead, crime, notes }) => {
    const left = new Map(Object.entries(links));
    const pieces = (text: string): Piece[] => {
      const found = linked(text, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
      for (const { text: name, href } of found) if (href) left.delete(name);
      return crime ? inRed(found, crime) : found;
    };
    return {
      id,
      title,
      short,
      advice: pieces(advice),
      lead: pieces(lead),
      notes: notes
        .map(({ id: note, title: name, text, sign }) => ({
          id: note,
          title: name,
          pieces: text ? pieces(text) : [],
          sign: sign && signOf(sign, symbolOf),
          bugs: bugNotesOn(`game-mechanics#${note}`),
        })) // prettier-ignore
        .filter((note) => note.pieces.length + note.bugs.length > 0),
      icon: icons[id],
      art: { symbol: icons[id], sun: "thing" },
    };
  });
};
