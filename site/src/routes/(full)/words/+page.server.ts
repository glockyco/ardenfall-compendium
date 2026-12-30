import { words } from "#lib/full/documents.server.ts";
import { glossary } from "#lib/full/glossary.server.ts";

export const load = glossary;
/** Only a game whose words the documents hold has the page. */
export const prerender = words.length > 0;
