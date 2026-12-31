import type { Range, Source } from "../../../../pipeline/src/publish/document.ts";
import { creatures, items } from "./documents.server.ts";
import { isSteady } from "./sources.ts";
import { and, atPlace, several, span, splitPlace } from "./words.ts";

/** Whether a creature leaves an item: every one of them, those in some places, or some without a pattern. */
type Dropped = "every" | "some" | { places: string[]; of: number };

/** Null for what it doesn't drop. The page of the creature and that of the item both ask here. */
function droppedBy(address: string, name: string): Dropped | null {
  const creature = creatures.get(address);
  const drops = creature?.drops.filter(({ item }) => item.name === name) ?? [];
  if (!creature || drops.length === 0) return null;
  const isAlways = ({ isSure, chance }: (typeof drops)[number]) => isSure && chance.kind === "certain"; // prettier-ignore
  if (drops.some(isAlways)) return "every";
  const versions = items.get(drops[0]!.item.address ?? "")?.versions ?? [];
  const { sources } = versions.find((version) => version.name === name) ?? versions[0]!;
  const own = sources.filter((source) => source.kind === "creature" && source.page?.address === address && isSteady(source)); // prettier-ignore
  const places = [...new Set(own.map(({ place }) => place!.name))];
  const homes = new Set(creature.places.map(({ place }) => place.name)); // prettier-ignore
  if (places.length > 0 && places.length < homes.size) return { places, of: homes.size };
  const isEvery = [...homes].every(
    (home) =>
    creature.dropsAt.some(({ place, drops: here }) => place.name === home && here.some((drop) => isAlways(drop) && drop.item.name === name)), // prettier-ignore
  );
  return homes.size > 0 && isEvery ? "every" : "some";
}

/** `2 of 3` where only some of those in a place leave it each time. */
export function carriersAt({ page, place, chance }: Source, name: string): string | null {
  if (chance.kind !== "certain") return null;
  const here = creatures.get(page?.address ?? "")?.dropsAt.find((one) => one.place.name === place?.name); // prettier-ignore
  const drop = here?.drops.find(({ item }) => item.name === name);
  const isSome = here && drop?.chance.kind === "certain" && Number.isInteger(drop.carriers) && drop.carriers < here.count; // prettier-ignore
  return isSome ? `${drop.carriers} of ${here.count}` : null;
}

export const amountIn = ({ from, to }: Range) => (to > 1 ? span(from, to) : "it");
/**
 * The same for a creature in one place: how the sentence starts and ends
 * around the name of the place. Null for one that leaves it by chance.
 */
export function dropHere({ page, from, count, amount, place }: Source, name: string) {
  const dropped = page && droppedBy(page.address, name);
  if (dropped === "some" || !place) return null;
  return {
    before: `${count > 1 ? "Every" : "The"} ${from} ${splitPlace(place.name)[0]}`,
    after: ` drops ${amountIn(amount)}.`,
  };
}
/** Whether each one leaves the item, so that one sentence can stand above several creatures. */
export const isDroppedByAll = ({ page }: Source, name: string) =>
  !page || (droppedBy(page.address, name) ?? "every") === "every";

const plural = (from: string) => several(from).replace(/^./, (letter) => letter.toUpperCase());
/** So many places stand by name. */
const FEW = 3;
/** `Every Javak in Westford drops it, and so do 2 of the 3 in Eastford`. Counts leave no room for a wrong guess. */
function someOf(address: string, name: string, from: string, what: string): string {
  const creature = creatures.get(address)!;
  const homes = new Set(creature.places.map(({ place }) => place.name)); // prettier-ignore
  const all = creature.dropsAt.filter(({ place }) => homes.has(place.name)).flatMap(({ place, count, drops }) => {
    const drop = drops.find(({ item }) => item.name === name);
    return drop ? [{ where: atPlace(place.name), count, ...drop }] : [];
  }); // prettier-ignore
  const isCounted = all.length > 0 && all.every(({ chance, count, carriers }) => chance.kind === "certain" && Number.isInteger(count) && Number.isInteger(carriers)); // prettier-ignore
  if (!isCounted) return `Not every ${from} drops ${what}`;
  const sure = all.filter(({ count, carriers }) => carriers === count);
  const some = all.filter(({ count, carriers }) => carriers < count);
  if (sure.length > 0 && some.length > 0 && all.length <= FEW)
    return `${sure.length === 1 && sure[0]!.count === 1 ? "The" : "Every"} ${from} ${and(sure.map(({ where }) => where))} drops ${what}, and so ${some.length === 1 && some[0]!.carriers === 1 ? "does" : "do"} ${and(some.map(({ where, count, carriers }, at) => `${carriers} of the ${count}${at === 0 ? "" : " more"} ${where}`))}`; // prettier-ignore
  const sum = (of: "count" | "carriers") => all.reduce((total, each) => total + each[of], 0);
  return `${sum("carriers")} of the ${sum("count")} ${plural(from)} there drop ${what}`;
}
/** For the row of the creature on the page of the item, such as `Every Javak drops it`. */
export function dropLine({ page, from }: Source, name: string, amount: Range, isMany: boolean) {
  const what = amountIn(amount);
  const dropped = (page && droppedBy(page.address, name)) || "every";
  if (dropped === "some") return someOf(page!.address, name, from!, what);
  if (dropped === "every") return `${isMany ? "Every" : "The"} ${from} drops ${what}`;
  const { places, of } = dropped;
  if (places.length <= FEW) return `${plural(from!)} ${and(places.map(atPlace))} drop ${what}`;
  return `${plural(from!)} drop ${what} in ${places.length} of their ${of} places`;
}
