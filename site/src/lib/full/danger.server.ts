// How strong a player has to be for a place.
import { isFloating } from "../../../../pipeline/src/publish/at-place.ts";
import type { PlaceDocument } from "../../../../pipeline/src/publish/document.ts";
import { creatures, isSettlement, people } from "./documents.server.ts";
import { range } from "./sources.ts";

interface Levels {
  from: number;
  to: number;
}
/** Nobody meets what lives on an island in the sky on the way through the place below it. */
const isOnGround = (where: string | null) => !isFloating(where ?? "");

/** The levels of the creatures of a place that hurt a player, one for each kind. */
export function beastsIn(place: PlaceDocument, isHere = isOnGround): Levels[] {
  const rows = place.creatures.filter((row) => isHere(row.where) && row.page && !/^Tamed? /.test(row.name)); // prettier-ignore
  return [...Map.groupBy(rows, ({ page }) => page!.address)].flatMap(([address, same]) => {
    const labels = new Set(same.flatMap((row) => row.forms));
    const isHarmless = creatures
      .get(address)!
      .forms.filter(({ label }) => labels.has(label))
      .every(({ attacks }) => attacks.every(({ damage }) => !damage));
    if (isHarmless) return [];
    return [
      {
        from: Math.min(...same.map(({ level }) => level.from)),
        to: Math.max(...same.map(({ level }) => level.to)),
      },
    ];
  });
}
/** How dangerous a place is, such as `Level 3 to 9`. Null where nobody fights, and for a settlement, where nobody goes to fight. */
export function dangerOf(place: PlaceDocument): string | null {
  if (isSettlement(place)) return null;
  const foes = place.people.filter((row) => isOnGround(row.where) && people.get(row.page?.address ?? "")?.fight); // prettier-ignore
  const enemies = [...beastsIn(place), ...foes.map(({ level }) => level)];
  if (enemies.length === 0) return null;
  return `Level ${range({ from: Math.min(...enemies.map(({ from }) => from)), to: Math.max(...enemies.map(({ to }) => to)) })}`; // prettier-ignore
}
