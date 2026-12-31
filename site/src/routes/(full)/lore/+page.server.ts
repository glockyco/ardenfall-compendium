import { greeting, loreWords } from "#lib/full/glossary.server.ts";
import { loreList, questions } from "#lib/full/lore.server.ts";

/** Only a game whose questions the documents hold has the page. */
export const prerender = questions.size > 0;
export const load = () => ({ ...loreList(), greeting, words: loreWords() });
