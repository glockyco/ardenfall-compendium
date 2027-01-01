import { greeting, loreWords } from "#lib/full/glossary.server.ts";
import { loreList } from "#lib/full/lore.server.ts";

export const load = () => ({ ...loreList(), greeting, words: loreWords() });
