import type { CardItem } from "./cards.ts";
import type { Named, Piece } from "./links.ts";
import type { Photo } from "./photos.ts";

/** Someone, or a book, with what they say about a question. */
export interface LoreVoiceView {
  name: string;
  /** The page of the person or the book, at the answer when it stands there. */
  href: string;
  figure?: Photo;
  isBook: boolean;
  who: Piece[];
  /** What someone does while they speak stands apart from what they say, and so does a word of ours. */
  quote: { text: string; kind: "said" | "act" | "ours" }[];
  /** For a book that nobody has found. */
  note?: string;
}
export interface LorePostView {
  quote: string;
  href: string;
  title: string;
  /** Where and when it was written. */
  when: string;
}
export interface LoreTextsView {
  /** One voice alone, or two that answer each other. */
  exchanges: LoreVoiceView[][];
  clues: Piece[][];
  post: LorePostView | null;
}
export interface LoreView extends LoreTextsView {
  address: string;
  title: string;
  intro: Piece[];
  /** What search engines show. */
  description: string;
  picture: Photo;
  spoilers: (LoreTextsView & { title: string; quest: Named })[];
  next: CardItem[];
}
/** A question that someone answers, for the pages of those who speak and of the places it is about. */
export interface LoreLink {
  title: string;
  href: string;
  /** The others who answer it. */
  faces: { name: string; face: Photo }[];
  /** How many more people answer it. */
  more: number;
}
