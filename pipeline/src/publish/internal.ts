import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { ItemDocument, PlaceDocument } from "./document.ts";

/** Members that hold a hash, an address or a word that the site switches on. */
const NOT_SHOWN = new Set(["sha256", "pictureSha256", "address", "kind", "map", "tint"]);

const INTERNAL: readonly (readonly [RegExp, string])[] = [
  [/_/, "an underscore"],
  [/\{[^}]*\}/, "a place that nothing filled"],
  [/<\/?[a-z]/i, "markup"],
  [/[0-9a-f]{12,}|\.11400000/i, "an id"],
  [/\b(?:undefined|null|NaN)\b/, "a missing value"],
  [/\bBASE\b|PLACEHOLDER|\bCONSUMABLE\b/, "a placeholder"],
  [/^\s|\s$/, "a space at the end"],
];

/** What a player must never read. Each problem names the page and the member. */
export function internalText(
  { snapshot }: LoadedSnapshot,
  documents: readonly ItemDocument[],
  places: readonly PlaceDocument[],
): string[] {
  // Assets with a plain word for a name, such as `lockpick`, prove nothing.
  const assetNames = new Set(
    [...snapshot.items, ...snapshot.characters, ...snapshot.shops, ...snapshot.lootLists]
      .map(({ assetName }) => assetName)
      .filter((name) => /[^a-z]/i.test(name) && !/^[A-Z][A-Za-z']*(?: [A-Za-z']+)*$/.test(name)),
  );
  const problems: string[] = [];
  const visit = (value: unknown, path: string): void => {
    if (typeof value === "string") {
      if (value === "") problems.push(`${path}: an empty text`);
      const isBookText = path.endsWith(".pages");
      for (const [pattern, what] of INTERNAL) {
        if (pattern.test(value) && !(isBookText && what === "an underscore"))
          problems.push(`${path}: ${what} in "${value.slice(0, 80)}"`);
      }
      if (assetNames.has(value)) problems.push(`${path}: the asset name "${value}"`);
    } else if (typeof value === "number") {
      if (!Number.isFinite(value)) problems.push(`${path}: no number`);
    } else if (Array.isArray(value)) {
      for (const entry of value) visit(entry, path);
    } else if (typeof value === "object" && value !== null) {
      for (const [key, entry] of Object.entries(value)) {
        if (!NOT_SHOWN.has(key)) visit(entry, `${path}.${key}`);
      }
    }
  };

  const addressesOf = (
    documents: readonly { readonly address: string; readonly name: string }[],
  ): ReadonlySet<string> => {
    const addresses = new Map<string, string>();
    for (const document of documents) {
      visit(document, document.address);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(document.address))
        problems.push(`${document.name}: "${document.address}" is no readable address`);
      const other = addresses.get(document.address);
      if (other !== undefined)
        problems.push(`${document.address}: "${other}" and "${document.name}" share the address`);
      addresses.set(document.address, document.name);
    }
    return new Set(addresses.keys());
  };
  const itemPages = addressesOf(documents);
  const placePages = addressesOf(places);
  for (const document of documents) {
    const labels = document.versions.map(({ label }) => label);
    if (new Set(labels).size < labels.length)
      problems.push(`${document.address}: two versions have the same label`);
    if (document.versions.length === 0) problems.push(`${document.address}: no version`);
    for (const { name, sources, withoutSource, facts } of document.versions) {
      if ((sources.length === 0) !== (withoutSource !== null))
        problems.push(`${document.address}: ${name} needs either sources or a word about none`);
      if (facts.teaches !== null && facts.teaches.products.length === 0)
        problems.push(`${document.address}: the recipe makes nothing`);
    }
  }
  const check = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(check);
    else if (typeof value === "object" && value !== null) {
      if ("address" in value && typeof value.address === "string") {
        // A place carries its ways in or its kind, and a way in carries its spot.
        const isPlace =
          "entrances" in value || "spot" in value || ("kind" in value && value.kind === "place");
        if (!(isPlace ? placePages : itemPages).has(value.address))
          dead.add(`${value.address}: a link leads to no ${isPlace ? "place" : "page"}`);
      }
      Object.values(value).forEach(check);
    }
  };
  const dead = new Set<string>();
  check(documents);
  check(places);
  return [...problems, ...dead];
}
