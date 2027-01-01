import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isFloating } from "../../../../pipeline/src/publish/at-place.ts";
import type { PlaceDocument, WrittenDocument } from "../../../../pipeline/src/publish/document.ts";
import { documentsFolder, placeDocuments } from "./documents.server.ts";

const file = join(documentsFolder, "islands.json");
/** How a player gets up to the floating islands. Documents without its text have no page about them. */
export const islandsText = existsSync(file)
  ? (JSON.parse(readFileSync(file, "utf8")) as WrittenDocument)
  : undefined;

const namesIn = ({ people, creatures, containers, finds, plants, shops, quests }: PlaceDocument) =>
  [...people, ...creatures, ...containers, ...finds, ...plants, ...shops, ...quests].flatMap(
    ({ where }) => (where !== null && isFloating(where) ? [where] : []),
  );
/** The floating islands that belong to a place, as the documents call them. */
export const islandsOf = (place: PlaceDocument): string[] => [...new Set(namesIn(place))];
export const islandNames: readonly string[] = [
  ...new Set([...placeDocuments.values()].flatMap(namesIn)),
];
if (islandNames.length > 0 && !islandsText)
  throw new Error("The documents name floating islands, but hold no text about them.");
