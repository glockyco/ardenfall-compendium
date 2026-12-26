import type { CharacterDocument } from "../../../pipeline/src/publish/document.ts";
import { siteName } from "./site.ts";

// vite.config.ts replaces these with what the documents of the build say.
declare const __INDEXED__: boolean;
declare const __DEMO__: boolean;
declare const __QUEST_PAGES__: boolean;
declare const __CHARACTER__: CharacterDocument;

/** Whether search engines may show the pages. Documents that aren't public stand behind a password. */
export const isIndexed = __INDEXED__;
/** Whether the pages are about the Demo and not about the full game. */
export const isDemo = __DEMO__;
/** Whether the quests of the documents have pages, and a list. */
export const hasQuestPages = __QUEST_PAGES__;
/** Whether the written guide stands at the address of its quest. It tells of the Demo. */
export const hasGuide = isDemo;

/** What the pages need to calculate for the reader's character, by the rules of this game. */
export const character = __CHARACTER__;

/** The game that the pages of this build describe. */
export const game = isDemo ? "the Ardenfall Demo" : "Ardenfall";
/** What search engines and chats show below the title: the first facts of the page. */
export const described = (facts: string) => `${game.replace(/^the /, "")}: ${facts}`;
/** The title of a page, such as `Bisawa - Ardenfall Demo Compendium`. */
export const titled = (name: string) =>
  `${name} - ${isDemo ? "Ardenfall Demo Compendium" : siteName}`;
