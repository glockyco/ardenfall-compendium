import type { Icon } from "../../../../contract/generated/snapshot.ts";
import type { NotePicture, TopicText } from "../guide/topics.ts";
import type { MenuArt } from "../menu.ts";
import type { CardItem } from "./cards.ts";
import { pictureOf } from "./cast.server.ts";
import { linked, type Piece } from "./links.ts";
import { iconUrl } from "./pictures.ts";
import { sure } from "./rules.server.ts";

/** What stands for a topic at the top and in the search: an item or a symbol of the game. */
export type Emblem = Pick<CardItem, "kind" | "picture" | "isCutout" | "icon">;
export const thing = (address: string): Emblem => {
  return { kind: "finds", picture: sure(pictureOf(address), `a picture of ${address}`), isCutout: true }; // prettier-ignore
};
export const symbol = (icon: Icon | null | undefined, what: string): Emblem => ({
  kind: "finds",
  icon: iconUrl(sure(icon, `the symbol of ${what}`)),
});
/** The same as a small circle. */
const artOf = ({ picture: cutout, icon }: Emblem): MenuArt =>
  cutout ? { cutout, sun: "thing" } : { symbol: icon!, sun: "thing" };

export interface ShownTopic {
  id: string;
  title: string;
  short: string;
  advice: Piece[];
  lead: Piece[];
  notes: { id: string; title: string; pieces: Piece[]; pictures: readonly NotePicture[] }[];
  emblem: Emblem;
  art: MenuArt;
}
/** The topics as the page shows them. Each links a name where it stands first. */
export const shownTopics = <Id extends string>(
  texts: readonly TopicText<Id>[],
  emblems: Record<Id, () => Emblem>,
  links: Readonly<Record<string, string>>,
): ShownTopic[] =>
  texts.map(({ id, title, short = title, advice, lead, notes }) => {
    const left = new Map(Object.entries(links));
    const pieces = (text: string): Piece[] => {
      const found = linked(text, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
      for (const { text: name, href } of found) if (href) left.delete(name);
      return found;
    };
    const emblem = emblems[id]();
    return {
      id,
      title,
      short,
      advice: pieces(advice),
      lead: pieces(lead),
      notes: notes.map(({ id: note, title: name, text, pictures = [] }) => ({ id: note, title: name, pieces: pieces(text), pictures })), // prettier-ignore
      emblem,
      art: artOf(emblem),
    };
  });
