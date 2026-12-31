import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDemo } from "#lib/build.ts";
import { cavernReplies } from "../guide/replies.ts";
import { slug } from "./marks.ts";
import type {
  ClosedPlaceDocument,
  BasicsDocument,
  RulesDocument,
  CreationDocument,
  CreatureDocument,
  EnchantmentDocument,
  Group,
  FactionDocument,
  LoreDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  PlaceLink,
  PlacesDocument,
  QuestDocument,
  SpellDocument,
  StandingsDocument,
  StateDocument,
  WordDocument,
} from "../../../../pipeline/src/publish/document.ts";
import type { InteriorMap } from "../../../../pipeline/src/map/interiors.ts";
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";

function folder(variable: string): string {
  const path = process.env[variable];
  if (!path) throw new Error(`${variable} is missing. Build with "bun run build:full".`);
  return path;
}

/** A picture of the guessing game and where it was taken. */
interface GuessDocument {
  address: string;
  /** The place that it shows, by its address. */
  place: string;
  region: string;
  isEasy: boolean;
  x: number;
  y: number;
}

const documents = folder("COMPENDIUM_DOCUMENTS");
/** The documents of one kind, by their address. */
function documentsIn<T extends { readonly address: string }>(kind: string): Map<string, T> {
  const found = new Map<string, T>();
  for (const file of readdirSync(join(documents, kind)).sort()) {
    if (!file.endsWith(".json")) continue;
    const document = JSON.parse(readFileSync(join(documents, kind, file), "utf8")) as T;
    found.set(document.address, document);
  }
  return found;
}
/** A list that not every game publishes. */
function listIn<T>(name: string): readonly T[] {
  const file = join(documents, `${name}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T[]) : [];
}
const items = documentsIn<ItemDocument>("items");
if (items.size === 0) throw new Error(`${documents} holds no items`);

const placeDocuments = documentsIn<PlaceDocument>("places");
const people = documentsIn<PersonDocument>("people");
const creatures = documentsIn<CreatureDocument>("creatures");
const spells = documentsIn<SpellDocument>("spells");
const quests = documentsIn<QuestDocument>("quests");
/**
 * Every item and spell that a player can get. All that names, counts or compares them reads these. The others have a
 * page, a row in the list of their kind and a place at the end of the search.
 */
const obtainable = {
  items: [...items.values()].filter((item) => item.obtainable),
  spells: [...spells.values()].filter((spell) => spell.obtainable),
};
const questUrlAt = (address: string): string | undefined =>
  quests.has(address) ? `/quests/${address}` : undefined;
/** Where a quest is described, by its name. Undefined for one that nobody with a page starts. */
const questUrl = (name: string): string | undefined => questUrlAt(slug(name));
/** The numbers of the rules, for the page about them. */
const basics = JSON.parse(readFileSync(join(documents, "basics.json"), "utf8")) as
  BasicsDocument | RulesDocument;
/** What a crime costs. */
const { bounties } = basics;
const factions = documentsIn<FactionDocument>("factions");
/** What holds for the standing with every faction. */
const standings = JSON.parse(
  readFileSync(join(documents, "standings.json"), "utf8"),
) as StandingsDocument;
/** The effects that someone can have without choosing them, by the name that the game shows. */
const states = new Map((JSON.parse(readFileSync(join(documents, "effects.json"), "utf8")) as StateDocument[]).map((state) => [state.name, state])); // prettier-ignore
/** The words of the world that the game explains itself. The Demo publishes none. */
const words = listIn<WordDocument>("words");
/** What sorts the enchantments by what they do for a player. The Demo has too few to need it. */
const enchantmentGroups = listIn<EnchantmentDocument & { group: Group }>("enchantments");
/** The questions about the world. The Demo publishes none. */
const loreFile = join(documents, "lore.json");
const lore = existsSync(loreFile)
  ? (JSON.parse(readFileSync(loreFile, "utf8")) as LoreDocument)
  : null;
/** The pictures of the guessing game. Only a try of it has some so far. */
const guesses = listIn<GuessDocument>("guesses");
/** The places that the game names and that nobody gets to. The Demo publishes none. */
const closedPlaces = listIn<ClosedPlaceDocument>("closed");
/** The game's own map, cut to the playable area. */
const worldMap = JSON.parse(readFileSync(join(documents, "map.json"), "utf8")) as WorldMap;
const tilePath = (tile: string) => join(documents, "map", `${tile}.webp`);
/** The maps of the interiors, by the address of their place. */
const interiorMaps = new Map(
  (JSON.parse(readFileSync(join(documents, "interiors.json"), "utf8")) as InteriorMap[]).map(
    (map) => [map.address, map],
  ),
);
const shapesPath = (address: string) => join(documents, "interiors", `${address}.json`);

const places = JSON.parse(readFileSync(join(documents, "places.json"), "utf8")) as PlacesDocument;

/** Whether it is a village or a town. */
export const isSettlement = ({ type }: PlaceDocument): boolean => type === "Settlement";

/** The name of a place with what sets it apart from its namesakes. */
export const titleOf = ({ name, addition }: PlaceDocument) =>
  addition ? `${name} ${addition}` : name;
/** The same for a link to it. The name of a spot beside a place, such as `North of Westford`, stays. */
export function placeTitle({ name, address }: Pick<PlaceLink, "name" | "address">): string {
  const place = placeDocuments.get(address);
  return place?.name === name ? titleOf(place) : name;
}

/** What kind of place it is, for readers. */
export const typeOf = ({ type, isDungeon }: PlaceDocument) => (isDungeon ? "Dungeon" : type);

/** The names on the map. The towns come first, and a small place before the region around it. */
const names = places.outdoors
  .map(({ name, address, isRegion, centre: { x, z } }) => ({
    name,
    x,
    y: z,
    isRegion,
    isMain: isSettlement(placeDocuments.get(address)!),
  }))
  .toSorted(
    (a, b) => Number(b.isMain) - Number(a.isMain) || Number(a.isRegion) - Number(b.isRegion),
  )
  .map(({ isRegion: _, ...name }) => name);

export {
  basics,
  bounties,
  closedPlaces,
  creatures,
  documentsIn,
  enchantmentGroups,
  factions,
  guesses,
  interiorMaps,
  items,
  lore,
  names,
  obtainable,
  people,
  placeDocuments,
  places,
  quests,
  questUrl,
  questUrlAt,
  shapesPath,
  spells,
  standings,
  states,
  tilePath,
  words,
  worldMap,
};

export const documentsFolder = documents;
/** The pictures from the game, which `photos.server.ts` reads. */
export const photosFolder = join(documents, "photos");

export function itemAt(address: string): ItemDocument {
  const document = items.get(address);
  if (!document) throw new Error(`there is no item "${address}"`);
  return document;
}

export const imagePath = (sha256: string) => join(folder("COMPENDIUM_IMAGES"), `${sha256}.png`);

/** What a player chooses for a new character, and what each level brings. */
export const creation = withCavern(
  JSON.parse(readFileSync(join(documents, "creation.json"), "utf8")) as CreationDocument,
);
/** With the replies that only `guide/replies.ts` knows. */
function withCavern(all: CreationDocument): CreationDocument {
  if (!isDemo) return all;
  const { trait, stat } = cavernReplies;
  const { id, points, reward } = stat;
  if (
    !all.traits.some(({ name }) => name === trait.name) ||
    all.openings.some((one) => one.stat === id)
  )
    // prettier-ignore
    throw new Error("guide/replies.ts doesn't fit the traits and openings of the documents");
  return {
    ...all,
    traits: all.traits.map((one) =>
      one.name === trait.name ? { ...one, rewards: [...one.rewards, trait.reward] } : one,
    ),
    openings: [...all.openings, { stat: id, points, rewards: [reward] }],
  };
}
