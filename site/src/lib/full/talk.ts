import type { TalkAsk } from "../../../../pipeline/src/publish/document.ts";
import type { Piece } from "./links.ts";
import type { LoreLink } from "./lore.ts";
import { slug } from "./marks.ts";

/** Words, or what someone does while they speak. */
export interface TalkSaid {
  pieces: readonly Piece[];
  isAct: boolean;
}
/** One paragraph. */
export interface TalkSpeech {
  /** Null for the person of the page. */
  speaker: string | null;
  parts: readonly TalkSaid[];
}
export interface TalkCaseView {
  /** Null for what everyone else hears. */
  when: string | null;
  beats: readonly TalkBeat[];
}
export type TalkBeat =
  | { kind: "says"; lines: readonly TalkSpeech[] }
  | { kind: "effects"; effects: readonly (readonly Piece[])[] }
  | { kind: "replies"; replies: readonly TalkQuestion[] }
  | { kind: "cases" | "chance"; cases: readonly TalkCaseView[] };
/** What a player can say, with the answer. What the answer lets them say next stands in it. */
export interface TalkQuestion {
  /** The part of the address that leads to it. A reply within an answer has none. */
  id?: string;
  asks: readonly TalkAsk[];
  /** What it does to a reputation. */
  gains: readonly string[];
  beats: readonly TalkBeat[];
  /** The question of the lore that it answers. */
  lore?: LoreLink;
}
export interface TalkView {
  /** Who of several people says it. */
  who: string | null;
  first: readonly TalkBeat[];
  others: readonly { when: string; lines: readonly TalkSpeech[] }[];
  questions: readonly TalkQuestion[];
  /** What a quest changes, each question with its answers. A question of null is a greeting. */
  quests: readonly {
    name: string;
    /** Whether the labels alone don't say which of several answers a player gets. */
    isUnclear: boolean;
    answers: readonly { ask: string | null; cases: readonly TalkCaseView[] }[];
  }[];
  /** Whether all of it can stand open. */
  isShort: boolean;
}

/** The part of a page that holds the answer to a question, by the number of the conversation. */
export const askId = (talk: number, ask: string) =>
  `ask-${talk === 0 ? "" : `${talk + 1}-`}${slug(ask).slice(0, 60)}`;
