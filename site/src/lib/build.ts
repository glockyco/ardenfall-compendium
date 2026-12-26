import { siteName } from "./site.ts";

// vite.config.ts replaces these with what the documents of the build say.
declare const __INDEXED__: boolean;
declare const __DEMO__: boolean;
declare const __QUEST_PAGES__: boolean;

/** Whether search engines may show the pages. Documents that aren't public stand behind a password. */
export const isIndexed = __INDEXED__;
/** Whether the pages are about the Demo and not about the full game. */
export const isDemo = __DEMO__;
/** Whether each quest has a page of its own. Else the written guide tells of the only one. */
export const hasQuestPages = __QUEST_PAGES__;

/** The game that the pages of this build describe. */
export const game = isDemo ? "the Ardenfall Demo" : "Ardenfall";
/** The title of a page, such as `Bisawa - Ardenfall Demo Compendium`. */
export const titled = (name: string) =>
  `${name} - ${isDemo ? "Ardenfall Demo Compendium" : siteName}`;
