import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { slug } from "./marks.ts";
import type {
  ClosedPlaceDocument,
  RulesDocument,
  CreationDocument,
  CreatureDocument,
  EnchantmentDocument,
  Group,
  GalleryDocument,
  GuessDocument,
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
  if (!path) throw new Error(`${variable} is missing. Build with "bun run build".`);
  return path;
}

const documents = folder("COMPENDIUM_DOCUMENTS");
/** What a page needs has to be in the documents. A sentence with a gap would be worse than a build that stops. */
export function sure<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`the documents don't say ${what}`);
  return value;
}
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
/** A document that stands alone. */
export const documentIn = <T>(name: string): T =>
  JSON.parse(readFileSync(join(documents, `${name}.json`), "utf8")) as T;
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
const basics = documentIn<RulesDocument>("basics");
/** What a crime costs. */
const { bounties } = basics;
const factions = documentsIn<FactionDocument>("factions");
/** What holds for the standing with every faction. */
const standings = documentIn<StandingsDocument>("standings");
/** The effects that someone can have without choosing them, by the name that the game shows. */
const states = new Map(documentIn<StateDocument[]>("effects").map((state) => [state.name, state])); // prettier-ignore
/** The words of the world that the game explains itself. */
const words = documentIn<readonly WordDocument[]>("words");
/** What sorts the enchantments by what they do for a player. */
const enchantmentGroups =
  documentIn<readonly (EnchantmentDocument & { group: Group })[]>("enchantments");
/** The questions about the world. */
const lore = documentIn<LoreDocument>("lore");
/** The pictures of the gallery. */
const gallery = documentIn<readonly GalleryDocument[]>("gallery");
/** The pictures of the guessing game. */
const guesses = documentIn<readonly GuessDocument[]>("guesses");
/** The places that the game names and that nobody gets to. */
const closedPlaces = documentIn<readonly ClosedPlaceDocument[]>("closed");
/** The game's own map, cut to the playable area. */
const worldMap = documentIn<WorldMap>("map");
const tilePath = (tile: string) => join(documents, "map", `${tile}.webp`);
/** The maps of the interiors, by the address of their place. */
const interiorMaps = new Map(
  documentIn<InteriorMap[]>("interiors").map((map) => [map.address, map]),
);
const shapesPath = (address: string) => join(documents, "interiors", `${address}.json`);

const places = documentIn<PlacesDocument>("places");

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
  enchantmentGroups,
  factions,
  gallery,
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
export const creation = documentIn<CreationDocument>("creation");
