import type { TopicText } from "../guide/topics.ts";
import type { MenuArt } from "../menu.ts";
import { linked, type Piece } from "./links.ts";

export interface ShownTopic {
  id: string;
  title: string;
  short: string;
  advice: Piece[];
  lead: Piece[];
  notes: { id: string; title: string; pieces: Piece[] }[];
  /** The symbol of the game that stands for it at the top and in the search. */
  icon: string;
  art: MenuArt;
}
/** The topics as the page shows them. Each links a name where it stands first. */
export const shownTopics = <Id extends string>(
  texts: readonly TopicText<Id>[],
  icons: Readonly<Record<Id, string>>,
  links: Readonly<Record<string, string>>,
): ShownTopic[] =>
  texts.map(({ id, title, short = title, advice, lead, notes }) => {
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
      notes: notes.map(({ id: note, title: name, text }) => ({ id: note, title: name, pieces: pieces(text) })), // prettier-ignore
      icon: icons[id],
      art: { symbol: icons[id], sun: "thing" },
    };
  });
