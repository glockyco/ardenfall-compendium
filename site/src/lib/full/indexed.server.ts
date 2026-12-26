import { hasGuide, hasQuestPages } from "#lib/build.ts";
import { guidePath, pages, rulesPath } from "#lib/site.ts";
import { notable } from "./cast.server.ts";
import { creatures, factions, items, placeDocuments, spells } from "./documents.server.ts";
import { kindsWith, listUrl } from "./kinds.ts";
import { quests } from "./questlinks.server.ts";

/** Every page that search engines may index, for the sitemap. The complete lists behind a page aren't in it. */
export const indexed: string[] = [
  ...pages.filter((page) => page !== guidePath && (hasGuide || page !== rulesPath)),
  ...new Set([
    ...(hasGuide ? [guidePath] : []),
    ...(hasQuestPages ? ["/quests"] : []),
    ...[...quests.keys()].map((address) => `/quests/${address}`),
  ]),
  "/map",
  "/items",
  ...kindsWith([...items.values()].map(({ type }) => type)).map(listUrl),
  ...[...items.keys()].map((address) => `/items/${address}`),
  "/places",
  ...[...placeDocuments.keys()].map((address) => `/places/${address}`),
  "/people",
  ...[...notable.keys()].map((address) => `/people/${address}`),
  "/creatures",
  ...[...creatures.keys()].map((address) => `/creatures/${address}`),
  "/factions",
  ...[...factions.keys()].map((address) => `/factions/${address}`),
  "/spells",
  ...[...spells.keys()].map((address) => `/spells/${address}`),
];
