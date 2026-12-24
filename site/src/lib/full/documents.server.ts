import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  ItemDocument,
  PlaceDocument,
  PlacesDocument,
} from "../../../../pipeline/src/publish/document.ts";
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";

function folder(variable: string): string {
  const path = process.env[variable];
  if (!path) throw new Error(`${variable} is missing. Build with "bun run build:full".`);
  return path;
}

const items = new Map<string, ItemDocument>();
const documents = folder("COMPENDIUM_DOCUMENTS");
const itemsFolder = join(documents, "items");
for (const file of readdirSync(itemsFolder).sort()) {
  if (!file.endsWith(".json")) continue;
  const document = JSON.parse(readFileSync(join(itemsFolder, file), "utf8")) as ItemDocument;
  items.set(document.address, document);
}
if (items.size === 0) throw new Error(`${itemsFolder} holds no documents`);

/** By their address. */
const placeDocuments = new Map<string, PlaceDocument>();
for (const file of readdirSync(join(documents, "places")).sort()) {
  if (!file.endsWith(".json")) continue;
  const text = readFileSync(join(documents, "places", file), "utf8");
  const document = JSON.parse(text) as PlaceDocument;
  placeDocuments.set(document.address, document);
}
/** The game's own map, cut to the playable area. */
const worldMap = JSON.parse(readFileSync(join(documents, "map.json"), "utf8")) as WorldMap;
const tilePath = (tile: string) => join(documents, "map", `${tile}.webp`);

const places = JSON.parse(readFileSync(join(documents, "places.json"), "utf8")) as PlacesDocument;

/** The names on the map. A small place comes before the region around it. */
const names = places.outdoors
  .filter(({ unconfirmed }) => !unconfirmed)
  .toSorted((a, b) => Number(a.isRegion) - Number(b.isRegion))
  .map(({ name, centre: { x, z } }) => ({ name, x, y: z }));

export { items, names, placeDocuments, places, tilePath, worldMap };

export function itemAt(address: string): ItemDocument {
  const document = items.get(address);
  if (!document) throw new Error(`there is no item "${address}"`);
  return document;
}

export const imagePath = (sha256: string) => join(folder("COMPENDIUM_IMAGES"), `${sha256}.png`);
