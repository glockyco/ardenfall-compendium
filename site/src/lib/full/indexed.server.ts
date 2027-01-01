import { character } from "#lib/build.ts";
import { bugsPath, galleryPath, guessPath, pages } from "#lib/site.ts";
import { listPath } from "./achievementlinks.server.ts";
import {
  creatures,
  factions,
  gallery,
  items,
  people,
  placeDocuments,
  quests,
  spells,
} from "./documents.server.ts";
import { enchantmentsPath } from "./enchantments.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { wordsPath } from "./glossary.server.ts";
import { islandNames } from "./islandnames.server.ts";
import { kindsWith, listUrl } from "./kinds.ts";
import { lorePath, loreUrl, questions, subjects } from "./lore.server.ts";
import { islandsPath } from "./placelinks.ts";
import { startLink } from "./start.server.ts";

/** Every page that search engines may index, for the sitemap. The complete lists behind a page aren't in it. */
export const indexed: string[] = [
  ...pages,
  ...(startLink ? [startLink.href] : []),
  "/quests",
  ...[...quests.keys()].map((address) => `/quests/${address}`),
  listPath,
  "/map",
  "/items",
  ...kindsWith([...items.values()].map(({ type }) => type)).map(listUrl),
  enchantmentsPath,
  ...[...items.keys()].map((address) => `/items/${address}`),
  "/places",
  ...[...placeDocuments.keys()].map((address) => `/places/${address}`),
  ...(islandNames.length > 0 ? [islandsPath] : []),
  galleryPath,
  ...gallery.map(({ address }) => `${galleryPath}/${address}`),
  guessPath,
  bugsPath,
  "/people",
  ...[...people.keys()].map((address) => `/people/${address}`),
  "/creatures",
  ...[...creatures.keys()].map((address) => `/creatures/${address}`),
  "/factions",
  ...[...factions.keys()].map(factionUrl),
  wordsPath,
  lorePath,
  ...[...questions.keys(), ...subjects.keys()].map(loreUrl),
  "/spells",
  ...[...spells.keys()].map((address) => `/spells/${address}`),
  "/character",
  ...character.stats.map(({ address }) => `/character/${address}`),
];
