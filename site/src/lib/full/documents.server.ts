import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDemo } from "#lib/build.ts";
import { withArrows } from "./arrows.ts";
import { slug } from "./marks.ts";
import type {
  BasicsDocument,
  CreationDocument,
  CreatureDocument,
  FactionDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  PlacesDocument,
  QuestDocument,
  SpellDocument,
  StandingsDocument,
} from "../../../../pipeline/src/publish/document.ts";
import type { InteriorMap } from "../../../../pipeline/src/map/interiors.ts";
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";

function folder(variable: string): string {
  const path = process.env[variable];
  if (!path) throw new Error(`${variable} is missing. Build with "bun run build:full".`);
  return path;
}

const documents = folder("COMPENDIUM_DOCUMENTS");
const itemsFolder = join(documents, "items");
const { items: known, arrow } = withArrows(
  readdirSync(itemsFolder)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(itemsFolder, file), "utf8")) as ItemDocument),
);
const items = new Map(known.map((document) => [document.address, document]));
if (items.size === 0) throw new Error(`${itemsFolder} holds no documents`);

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
const placeDocuments = documentsIn<PlaceDocument>("places");
const people = documentsIn<PersonDocument>("people");
const creatures = documentsIn<CreatureDocument>("creatures");
const spells = documentsIn<SpellDocument>("spells");
const quests = documentsIn<QuestDocument>("quests");
const questUrlAt = (address: string): string | undefined =>
  quests.has(address) ? `/quests/${address}` : undefined;
/** Where a quest is described, by its name. Undefined for one that nobody with a page starts. */
const questUrl = (name: string): string | undefined => questUrlAt(slug(name));
/** What a crime costs. The full game has no page about its rules yet, and so no numbers for them. */
const bounties = isDemo
  ? (JSON.parse(readFileSync(join(documents, "basics.json"), "utf8")) as BasicsDocument).bounties
  : null;
const factions = documentsIn<FactionDocument>("factions");
/** What holds for the standing with every faction. */
const standings = JSON.parse(
  readFileSync(join(documents, "standings.json"), "utf8"),
) as StandingsDocument;
/** The game's own map, cut to the playable area. */
const worldMap = JSON.parse(readFileSync(join(documents, "map.json"), "utf8")) as WorldMap;
const tilePath = (tile: string) => join(documents, "map", `${tile}.webp`);
/** The maps of the interiors, by the address of their place. */
const interiorMaps = new Map(
  (JSON.parse(readFileSync(join(documents, "interiors.json"), "utf8")) as InteriorMap[]).map(
    (map) => [map.address, map],
  ),
);
const shapesPath = (address: string, ground: string) =>
  join(documents, "interiors", address, `${ground}.json`);

const places = JSON.parse(readFileSync(join(documents, "places.json"), "utf8")) as PlacesDocument;

/** Whether it is a village or a town. The Demo has no kinds of places, but the people of its village are a faction. */
export const isSettlement = ({ type, name, address }: PlaceDocument): boolean =>
  type === "Settlement" ||
  [...factions.values()].some((one) => one.name === name && one.home?.address === address);

/** What kind of place it is, for readers. */
export const typeOf = ({ type, isDungeon }: PlaceDocument) => (isDungeon ? "Dungeon" : type);

/** The names on the map. The towns come first, and a small place before the region around it. */
const names = places.outdoors
  .filter(({ unconfirmed }) => !unconfirmed)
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
  arrow,
  bounties,
  creatures,
  documentsIn,
  factions,
  interiorMaps,
  items,
  names,
  people,
  placeDocuments,
  places,
  quests,
  questUrl,
  questUrlAt,
  shapesPath,
  spells,
  standings,
  tilePath,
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
export const creation = JSON.parse(
  readFileSync(join(documents, "creation.json"), "utf8"),
) as CreationDocument;
