import { type BugNote, bugNotesOn, partsWithBugs } from "./bugs.server.ts";
import type { TopicText } from "../guide/topics.ts";
import type { MenuArt } from "../menu.ts";
import { inOne, linked, type Piece } from "./links.ts";

export interface ShownTopic {
  id: string;
  title: string;
  short: string;
  advice: Piece[];
  lead: Piece[];
  notes: { id: string; title: string; pieces: Piece[]; bugs: BugNote[] }[];
  /** The symbol of the game that stands for it at the top and in the search. */
  icon: string;
  art: MenuArt;
}
/** Everything that a note says. */
export const saidIn = ({ pieces, bugs }: ShownTopic["notes"][number]): Piece[] =>
  inOne([...(pieces.length > 0 ? [pieces] : []), ...bugs.map(({ text }) => [{ text }])]);
/** The topics as the page shows them. Each links a name where it stands first. */
export const shownTopics = <Id extends string>(
  texts: readonly TopicText<Id>[],
  icons: Readonly<Record<Id, string>>,
  links: Readonly<Record<string, string>>,
): ShownTopic[] => {
  const known = new Set(texts.flatMap(({ notes }) => notes.map(({ id }) => id)));
  for (const part of partsWithBugs("game-mechanics"))
    if (!known.has(part)) throw new Error(`a known bug has a note for game-mechanics#${part}, which doesn't exist`); // prettier-ignore
  return texts.map(({ id, title, short = title, advice, lead, notes }) => {
    const left = new Map(Object.entries(links));
    const pieces = (text: string): Piece[] => {
      const found = linked(text, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
      for (const { text: name, href } of found) if (href) left.delete(name);
      return found;
    };
    return {
      id,
      title,
      short,
      advice: pieces(advice),
      lead: pieces(lead),
      notes: notes
        .map(({ id: note, title: name, text }) => ({
          id: note,
          title: name,
          pieces: text ? pieces(text) : [],
          bugs: bugNotesOn(`game-mechanics#${note}`),
        })) // prettier-ignore
        .filter((note) => note.pieces.length + note.bugs.length > 0),
      icon: icons[id],
      art: { symbol: icons[id], sun: "thing" },
    };
  });
};
