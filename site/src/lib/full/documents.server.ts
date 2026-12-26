import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  CharacterDocument,
  CreatureDocument,
  FactionDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  PlacesDocument,
  SpellDocument,
  StandingsDocument,
} from "../../../../pipeline/src/publish/document.ts";
import type { InteriorMap } from "../../../../pipeline/src/map/interiors.ts";
import { Today } from "./today.server.ts";
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";

function folder(variable: string): string {
  const path = process.env[variable];
  if (!path) throw new Error(`${variable} is missing. Build with "bun run build:full".`);
  return path;
}

const items = new Map<string, ItemDocument>();
const documents = folder("COMPENDIUM_DOCUMENTS");
export const today = new Today(
  JSON.parse(readFileSync(join(documents, "character.json"), "utf8")) as CharacterDocument,
);
const itemsFolder = join(documents, "items");
for (const file of readdirSync(itemsFolder).sort()) {
  if (!file.endsWith(".json")) continue;
  const document = JSON.parse(readFileSync(join(itemsFolder, file), "utf8")) as ItemDocument;
  items.set(document.address, today.item(document));
}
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
const spells = new Map(
  [...documentsIn<SpellDocument>("spells")].map(([address, spell]) => [
    address,
    today.spell(spell),
  ]),
);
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
const floorPath = (address: string, floor: string) =>
  join(documents, "interiors", address, `${floor}.webp`);

const places = JSON.parse(readFileSync(join(documents, "places.json"), "utf8")) as PlacesDocument;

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
    isMain: placeDocuments.get(address)?.type === "Settlement",
  }))
  .toSorted(
    (a, b) => Number(b.isMain) - Number(a.isMain) || Number(a.isRegion) - Number(b.isRegion),
  )
  .map(({ isRegion: _, ...name }) => name);

export {
  creatures,
  documentsIn,
  factions,
  floorPath,
  interiorMaps,
  items,
  names,
  people,
  placeDocuments,
  places,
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
