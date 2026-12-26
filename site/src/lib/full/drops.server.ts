import type { Range } from "../../../../pipeline/src/publish/document.ts";
import { creatures, items } from "./documents.server.ts";
import { confirmed, isSteady, isUnconfirmed } from "./sources.ts";

/** Whether a creature leaves an item: every one of them, those in some places, or some without a pattern. */
type Dropped = "every" | "some" | { places: number; of: number };

/** Null for what it doesn't drop. The page of the creature and that of the item both ask here. */
function droppedBy(address: string, name: string): Dropped | null {
  const creature = creatures.get(address);
  const drops = creature?.drops.filter(({ item }) => item.name === name) ?? [];
  if (!creature || drops.length === 0) return null;
  if (drops.some(({ isSure }) => isSure)) return "every";
  const versions = items.get(drops[0]!.item.address ?? "")?.versions ?? [];
  const { sources } = versions.find((version) => version.name === name) ?? versions[0]!;
  const own = confirmed(sources).filter((source) => source.kind === "creature" && source.page?.address === address && isSteady(source)); // prettier-ignore
  const places = new Set(own.map(({ place }) => place?.name)).size;
  const of = new Set(creature.places.filter((home) => !isUnconfirmed(home)).map(({ place }) => place.name)).size; // prettier-ignore
  return places === 0 || places >= of ? "some" : { places, of };
}

/** For the row of an item on the page of the creature, such as `Always` or `In 3 of 5 places`. */
export function dropShare(address: string, name: string): string {
  const dropped = droppedBy(address, name);
  if (dropped === null || dropped === "some") return "Not always";
  return dropped === "every" ? "Always" : `In ${dropped.places} of ${dropped.of} places`;
}
/** For the row of the creature on the page of the item, such as `Each one drops it`. */
export function dropLine(
  address: string | undefined,
  name: string,
  amount: Range,
  isMany: boolean,
): string {
  // prettier-ignore
  const { from, to } = amount;
  const what = to > 1 ? (from === to ? `${from}` : `${from} to ${to}`) : "it";
  const dropped = (address && droppedBy(address, name)) || "every";
  if (dropped === "some") return `Not every one drops ${what}`;
  if (dropped === "every") return isMany ? `Each one drops ${what}` : `Drops ${what}`;
  return `Drops ${what} in ${dropped.places} of ${dropped.of} places`;
}
