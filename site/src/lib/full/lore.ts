import type { Named, Piece } from "./links.ts";
import type { CardItem } from "./cards.ts";
import type { Photo } from "./photos.ts";

/** Someone, or a book, with what they say about a question. */
export interface LoreVoiceView {
  name: string;
  href: string;
  /** A face, or the look of a book. */
  face?: Photo;
  isBook: boolean;
  who: Piece[];
  /** What someone does while they speak stands between asterisks. */
  quote: { pieces: Piece[]; isAct: boolean }[];
  /** What a player does to hear it, and the page that shows the whole answer. */
  heard: { name: string; href?: string } | null;
}
export interface LoreSideView {
  title: string;
  voices: LoreVoiceView[];
}
export interface LorePostView {
  quote: string;
  href: string;
  title: string;
  /** Where and when it was written. */
  when: string;
}
export interface LoreView {
  address: string;
  title: string;
  intro: Piece[];
  picture: Photo;
  sides: LoreSideView[];
  clues: Piece[][];
  post: LorePostView | null;
  /** What only somebody who has played the quest should read. */
  after: { quest: Named; sides: LoreSideView[]; clues: Piece[][]; post: LorePostView | null }[];
  next: CardItem[];
}
/** A question that someone answers, for the pages of those who speak and of the places it is about. */
export interface LoreLink {
  title: string;
  href: string;
  picture: Photo;
  /** The others who answer it. */
  faces: { name: string; face: Photo }[];
  /** How many more people answer it. */
  more: number;
}
