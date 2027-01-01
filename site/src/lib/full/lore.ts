import type { LorePost } from "../../../../pipeline/src/publish/document.ts";
import type { CardItem } from "./cards.ts";
import type { Named, Piece } from "./links.ts";
import type { Look, Photo } from "./photos.ts";

/** Someone, or a book, with what they say about a question. */
export interface LoreVoiceView {
  name: string;
  /** The page of the person or the book, at the answer when it stands there. */
  href: string;
  figure?: Photo;
  isBook: boolean;
  /** Empty where the text around it says who they are. */
  who: Piece[];
  /** What someone does while they speak stands apart from what they say, and so does a word of ours. */
  quote: readonly { readonly text: string; readonly kind: "said" | "act" | "ours" }[];
  notes: Piece[][];
}
export interface LoreAnswersView {
  /** One voice alone, or two that answer each other. */
  exchanges: LoreVoiceView[][];
  post: LorePost | null;
}
export interface LoreView extends LoreAnswersView {
  address: string;
  title: string;
  /** The part of the list that it belongs to. */
  about: Named;
  intro: Piece[];
  /** What search engines show. */
  description: string;
  picture: Photo;
  /** The height of the part of the picture that stays in view, in percent. */
  focus: number;
  spoilers: (LoreAnswersView & { title: string; quest: Named })[];
  next: CardItem[];
}
/** What a page tells about its own subject, with the books to read on. */
export interface LoreStoryView {
  sections: {
    title: string;
    /** One of the three is there, and the others are null. */
    blocks: { text: Piece[] | null; said: LoreVoiceView | null; post: LorePost | null }[];
  }[];
  books: { name: string; href: string; look: Look | undefined; line: string }[];
}
/** A subject of the lore that has no other page. */
export interface LoreSubjectView {
  title: string;
  address: string;
  intro: Piece[];
  picture: Photo;
  focus: number;
  story: LoreStoryView;
  questions: LoreLink[];
}
/** A question that someone answers, for the pages of those who speak and of what it is about. */
export interface LoreLink {
  /** What the page is about, where it is no question that `faces` answer. */
  line?: string;
  title: string;
  href: string;
  /** Who answers it, without the person of the page. */
  faces: { name: string; face: Photo }[];
  /** How many more people answer it. */
  more: number;
}
/** `Zoa, Mirk and 3 others say`. Null when nobody else does. */
export function saidBy({ faces, more }: Pick<LoreLink, "faces" | "more">): string | null {
  const others = more === 0 ? [] : [more === 1 ? "another person" : `${more} others`];
  const names = [...faces.map(({ name }) => name), ...others];
  if (names.length === 0) return null;
  return names.length === 1 ? `${names[0]} says` : `${names.slice(0, -1).join(", ")} and ${names.at(-1)} say`; // prettier-ignore
}
