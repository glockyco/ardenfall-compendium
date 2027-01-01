import { isFloating } from "../../../../pipeline/src/publish/at-place.ts";
import type { ItemDocument, Source, Version } from "../../../../pipeline/src/publish/document.ts";

/** The places that a new player comes to first. */
const FIRST = ["katsowa-coastal-cavern", "bisawa", "sinang-hollow", "bubbledew-cavern"];
interface Entry {
  readonly item: ItemDocument;
  readonly version: Version;
}

/**
 * What a new character gets at the first places without paying, stealing, picking a lock or killing anyone, each with
 * the source there and the order of its place.
 */
export function nearStart(
  entries: readonly Entry[],
  isWanted: (entry: Entry) => boolean,
): { entry: Entry; source: Source; order: number }[] {
  return entries.filter(isWanted).flatMap((entry) => {
    const source = entry.version.sources.find(
      ({ kind, place, chance, conditions }) =>
        (kind === "lying" || kind === "container") &&
        place !== null &&
        FIRST.includes(place.address) &&
        // Nobody gets up to a floating island that early.
        !isFloating(place.name) &&
        chance.kind === "certain" &&
        conditions.every((condition) => condition.kind === "away"),
    );
    return source ? [{ entry, source, order: FIRST.indexOf(source.place!.address) }] : [];
  });
}
