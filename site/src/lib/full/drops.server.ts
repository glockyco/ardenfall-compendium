import type { Range, Source } from "../../../../pipeline/src/publish/document.ts";
import { creatures, items } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { placeNamed } from "./named.server.ts";
import { confirmed, isSteady, isUnconfirmed } from "./sources.ts";
import { and, atPlace, splitPlace } from "./words.ts";

/** Whether a creature leaves an item: every one of them, those in some places, or some without a pattern. */
type Dropped = "every" | "some" | { places: string[]; of: number };

/** Null for what it doesn't drop. The page of the creature and that of the item both ask here. */
function droppedBy(address: string, name: string): Dropped | null {
  const creature = creatures.get(address);
  const drops = creature?.drops.filter(({ item }) => item.name === name) ?? [];
  if (!creature || drops.length === 0) return null;
  if (drops.some(({ isSure }) => isSure)) return "every";
  const versions = items.get(drops[0]!.item.address ?? "")?.versions ?? [];
  const { sources } = versions.find((version) => version.name === name) ?? versions[0]!;
  const own = confirmed(sources).filter((source) => source.kind === "creature" && source.page?.address === address && isSteady(source)); // prettier-ignore
  const places = [...new Set(own.map(({ place }) => place!.name))];
  const of = new Set(creature.places.filter((home) => !isUnconfirmed(home)).map(({ place }) => place.name)).size; // prettier-ignore
  return places.length === 0 || places.length >= of ? "some" : { places, of };
}

/** For the row of an item on the page of the creature, such as `Always` or `In 3 of 5 places`. */
export function dropShare(address: string, name: string): string {
  const dropped = droppedBy(address, name);
  if (dropped === null || dropped === "some") return "Not always";
  return dropped === "every" ? "Always" : `In ${dropped.places.length} of ${dropped.of} places`;
}
/** So few places fit into a row. The page of the item has them all. */
const FEW = 2;
/** Which places those are, such as `Only in Westford`. Null when they are many, or when it isn't about places. */
export function dropPlaces(address: string, name: string): Piece[] | null {
  const dropped = droppedBy(address, name);
  if (dropped === null || typeof dropped === "string" || dropped.places.length > FEW) return null;
  return linked(
    `Only ${and(dropped.places.map((place) => atPlace(place)))}`,
    creatures.get(address)!.places.flatMap(({ place }) => (dropped.places.includes(place.name) ? placeNamed(place) : [])), // prettier-ignore
  );
}
const amountIn = ({ from, to }: Range) =>
  to > 1 ? (from === to ? `${from}` : `${from} to ${to}`) : "it";
/**
 * The same for a creature that leaves it only in some places, and for one of these: how the sentence starts and ends
 * around the name of the place. Null for one that leaves it everywhere or by chance.
 */
export function dropHere({ page, from, count, amount, place }: Source, name: string) {
  const dropped = page && droppedBy(page.address, name);
  if (!dropped || typeof dropped === "string" || !place) return null;
  return {
    before: `${count > 1 ? "Each" : "The"} ${from} ${splitPlace(place.name)[0]}`,
    after: ` drops ${amountIn(amount)}`,
  };
}
/** For the row of the creature on the page of the item, such as `Each one drops it`. */
export function dropLine(
  address: string | undefined,
  name: string,
  amount: Range,
  isMany: boolean,
): string {
  const what = amountIn(amount);
  const dropped = (address && droppedBy(address, name)) || "every";
  if (dropped === "some") return `Not every one drops ${what}`;
  if (dropped === "every") return isMany ? `Each one drops ${what}` : `Drops ${what}`;
  return `Drops ${what} in ${dropped.places.length} of ${dropped.of} places`;
}
