import type { ClosedPlaceDocument } from "./document.ts";
import type { Published } from "./site.ts";
import { isNamedIn, saidIn } from "./words.ts";

/**
 * The places that a player can't get to although the game names them: those behind invisible walls, whose land they
 * see, and those that people talk about. The export holds others that nobody in the game mentions.
 */
export function publishClosedPlaces({ items }: Pick<Published, "items">): ClosedPlaceDocument[] {
  const said = saidIn(items);
  return items.context.world
    .closedPlaces()
    .filter(({ name, isBuilt }) => isBuilt || isNamedIn(name, said))
    .map(({ isBuilt: _, ...place }) => place)
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}
