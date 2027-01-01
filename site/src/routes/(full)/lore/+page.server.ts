import { greeting, loreWords } from "#lib/full/glossary.server.ts";
import { loreOverview } from "#lib/full/loreoverview.server.ts";

export const load = () => ({ ...loreOverview(), greeting, words: loreWords() });
