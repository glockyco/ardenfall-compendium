import { character, isDemo } from "#lib/build.ts";
import { demoPages, galleryPath, guessPath, pages } from "#lib/site.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";
import { achievements, listPath, withGuides } from "./achievementlinks.server.ts";
import {
  creatures,
  factions,
  gallery,
  guesses,
  items,
  people,
  placeDocuments,
  quests,
  spells,
  words,
} from "./documents.server.ts";
import { enchantmentsPath } from "./enchantments.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { wordsPath } from "./glossary.server.ts";
import { kindsWith, listUrl } from "./kinds.ts";
import { lorePath, loreUrl, questions } from "./lore.server.ts";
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
  enchantmentsPath,
  ...[...items.keys()].map((address) => `/items/${address}`),
  "/places",
  ...[...placeDocuments.keys()].map((address) => `/places/${address}`),
  ...(hasIslands ? [islandsPath, cavernPath] : []),
  ...(gallery.length > 0
    ? [galleryPath, ...gallery.map(({ address }) => `${galleryPath}/${address}`)]
    : []),
  ...(guesses.length > 0 ? [guessPath] : []),
  "/people",
  ...[...people.keys()].map((address) => `/people/${address}`),
  "/creatures",
  ...[...creatures.keys()].map((address) => `/creatures/${address}`),
  "/factions",
  ...[...factions.keys()].map(factionUrl).filter((path) => path !== "/factions"),
  ...(words.length > 0 ? [wordsPath] : []),
  ...(questions.size > 0 ? [lorePath, ...[...questions.keys()].map(loreUrl)] : []),
  "/spells",
  ...[...spells.keys()].map((address) => `/spells/${address}`),
  "/character",
  ...character.stats.map(({ address }) => `/character/${address}`),
];
