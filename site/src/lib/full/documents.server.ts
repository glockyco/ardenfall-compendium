import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ItemDocument, PlacesDocument } from "../../../../pipeline/src/publish/document.ts";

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

const places = JSON.parse(readFileSync(join(documents, "places.json"), "utf8")) as PlacesDocument;

/** The names on the map. A small place comes before the region around it. */
const names = places.outdoors
  .toSorted((a, b) => Number(a.isRegion) - Number(b.isRegion))
  .map(({ name, centre: { x, z } }) => ({ name, x, y: z }));

export { items, names, places };

export function itemAt(address: string): ItemDocument {
  const document = items.get(address);
  if (!document) throw new Error(`there is no item "${address}"`);
  return document;
}

export const imagePath = (sha256: string) => join(folder("COMPENDIUM_IMAGES"), `${sha256}.png`);
