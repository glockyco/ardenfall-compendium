import type { Named, Piece } from "./links.ts";
import type { LoreLink } from "./lore.ts";
import type { TalkAsk } from "../../../../pipeline/src/publish/document.ts";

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
export interface TalkReplyView {
  asks: readonly TalkAsk[];
  beats: readonly TalkBeat[];
}
export interface TalkCaseView {
  /** Null for what everyone else hears. */
  when: string | null;
  beats: readonly TalkBeat[];
}
export type TalkBeat =
  | { kind: "says"; lines: readonly TalkSpeech[] }
  | { kind: "effects"; effects: readonly (readonly Piece[])[] }
  | { kind: "replies"; replies: readonly TalkReplyView[] }
  | { kind: "cases" | "chance"; cases: readonly TalkCaseView[] }
  | { kind: "asked"; ask: string; href: string };
export interface TalkQuestion {
  /** The part of the address that leads to it. */
  id: string;
  asks: readonly TalkAsk[];
  beats: readonly TalkBeat[];
  /** The question of the lore that it answers. */
  lore: LoreLink | null;
  /** What a player can ask after the answer. */
  further: readonly TalkQuestion[];
}
export interface TalkView {
  name: string;
  href: string;
  first: readonly TalkBeat[];
  others: readonly { when: string; lines: readonly TalkSpeech[] }[];
  questions: readonly TalkQuestion[];
  /** The quests that change what they say. */
  quests: readonly Named[];
  size: number;
}

/** All questions in the order in which they stand, each after the one that leads to it. */
export const inOrder = (questions: readonly TalkQuestion[]): TalkQuestion[] =>
  questions.flatMap((question) => [question, ...inOrder(question.further)]);

/** The address of a question within the page of whoever answers it. */
export const askId = (ask: string) =>
  `ask-${ask.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)}`; // prettier-ignore
