import { character, isDemo } from "#lib/build.ts";
import { demoPages, pages } from "#lib/site.ts";
import { islandsPath } from "#lib/guide/islands.ts";
import { achievements, listPath, withGuides } from "./achievementlinks.server.ts";
import { notable } from "./cast.server.ts";
import { creatures, factions, items, placeDocuments, quests, spells } from "./documents.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { kindsWith, listUrl } from "./kinds.ts";
import { hasIslands } from "./placeviews.server.ts";

/** Every page that search engines may index, for the sitemap. The complete lists behind a page aren't in it. */
export const indexed: string[] = [
  ...pages.filter((page) => isDemo || !demoPages.includes(page)),
  "/quests",
  ...[...quests.keys()].map((address) => `/quests/${address}`),
  ...(achievements.length > 0 ? [listPath] : []),
  ...withGuides.map((address) => `${listPath}/${address}`),
  "/map",
  "/items",
  ...kindsWith([...items.values()].map(({ type }) => type)).map(listUrl),
  ...[...items.keys()].map((address) => `/items/${address}`),
  "/places",
  ...[...placeDocuments.keys()].map((address) => `/places/${address}`),
  ...(hasIslands ? [islandsPath] : []),
  "/people",
  ...[...notable.keys()].map((address) => `/people/${address}`),
  "/creatures",
  ...[...creatures.keys()].map((address) => `/creatures/${address}`),
  "/factions",
  ...[...factions.keys()].map(factionUrl).filter((path) => path !== "/factions"),
  "/spells",
  ...[...spells.keys()].map((address) => `/spells/${address}`),
  "/character",
  "/races",
  "/traits",
  ...character.stats.map(({ address }) => `/character/${address}`),
];
