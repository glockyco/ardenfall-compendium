import type { Range, Source } from "../../../../pipeline/src/publish/document.ts";
import { creatures, items } from "./documents.server.ts";
import { confirmed, isSteady, isUnconfirmed } from "./sources.ts";
import { splitPlace } from "./words.ts";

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
  const homes = new Set(creature.places.filter((home) => !isUnconfirmed(home)).map(({ place }) => place.name)); // prettier-ignore
  if (places.length > 0 && places.length < homes.size) return { places, of: homes.size };
  // One without the drop can live only where the way is unconfirmed, and its own page leaves that place's drops out.
  const isEvery = [...homes].every(
    (home) =>
    creature.dropsAt.some(({ place, drops: here }) => place.name === home && here.some(({ item, isSure }) => isSure && item.name === name)), // prettier-ignore
  );
  return homes.size > 0 && isEvery ? "every" : "some";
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
