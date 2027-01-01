import { type At, onPhone, SCREEN, type ScreenText, screens, stacked } from "../guide/screens.ts";
import type { TopicText } from "../guide/topics.ts";
import type { Piece } from "./links.ts";
import { ruleUrl } from "./statlinks.ts";
import { inRed } from "./topics.server.ts";

interface Mark {
  name: string;
  /** In percent of the picture, and of that for a phone. */
  at: At;
  onPhone: At;
  href: string;
  pieces: Piece[];
}
export type ShownScreen = Pick<ScreenText, "id" | "name" | "alt"> & {
  /** How high the picture for a phone is, as a part of its width. */
  phoneHeight: number;
  marks: Mark[];
};

/** The screens with the sentences of the topics, so that both always say the same. */
export const shownScreens = (topics: readonly TopicText[]): ShownScreen[] =>
  screens.map(({ id: screen, name: title, alt, cuts, marks }) => ({
    id: screen,
    name: title,
    alt,
    phoneHeight: stacked(cuts).height,
    marks: marks.map(
      ({ name, at, atOnPhone = at, topic: id, note: noteId, begins, sentences = 1 }) => {
        const topic = topics.find((one) => one.id === id);
        const note = topic?.notes.find((one) => one.id === noteId);
        const text = noteId ? note?.text : topic && `${topic.advice} ${topic.lead}`;
        const all = text?.split(/(?<=[.!?]) (?=\p{Lu})/u) ?? [];
        const first = all.findIndex((one) => one.startsWith(begins));
        if (!topic || first < 0)
          throw new Error(`no sentence of "${noteId ?? id}" begins with "${begins}"`);
        const pieces = [{ text: all.slice(first, first + sentences).join(" ") }];
        return {
          name,
          at: [(100 * at[0]) / SCREEN.width, (100 * at[1]) / SCREEN.height],
          onPhone: onPhone(atOnPhone, cuts),
          href: ruleUrl(noteId ?? id),
          pieces: topic.crime ? inRed(pieces, topic.crime) : pieces,
        };
      },
    ),
  }));
