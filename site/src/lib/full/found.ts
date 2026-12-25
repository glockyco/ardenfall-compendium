import type { PlaceFind, Range } from "../../../../pipeline/src/publish/document.ts";
import { odds } from "./sources.ts";

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** A plain word such as `Grave marker` gets an article, and a name of its own keeps its capitals. */
const isPlain = (name: string) => !/\s\p{Lu}/u.test(name);
const one = (name: string) =>
  isPlain(name) ? `${/^[aeiou]/i.test(name) ? "an" : "a"} ${lower(name)}` : name;
const many = (name: string, count: number) =>
  `${count} ${isPlain(name) ? lower(name) : name}${/(?:s|x|ch|sh)$/.test(name) ? "es" : "s"}`;

/** How a player gets something that is worth the way, without a full stop. */
export function foundAt({ kind, from, chance, amount, count, conditions }: PlaceFind): string {
  const isSure = chance.kind === "certain";
  const all = { from: count * amount.from, to: count * amount.to };
  const each = count === 1 ? "" : isSure ? "each of " : "one of ";
  const canRob = conditions.some(({ short }) => short.startsWith("Pickpocket"));
  const holder = from ?? "container";
  const body = holder.startsWith("Body of ") ? lower(holder) : holder;
  const some = isSure && all.to > 1 ? range(all) : null;
  const how = {
    lying: some ? `${some} lie there` : "Lies there",
    container: `In ${each}${count === 1 ? one(holder) : many(holder, count)}`,
    body: `On ${count === 1 ? `the ${isPlain(body) ? lower(body) : body}` : `${each}${count} bodies`}`,
    shop: `Sold by ${from}`,
    person: canRob
      ? `Pickpocket or kill ${count === 1 ? holder : `one of ${many(holder, count)}`}`
      : `Carried by ${from}`,
    creature: `Dropped by ${from}`,
    minko: "Dropped by a Minko",
    plant: some ? `${some} grow there` : "Grows there",
    gift: from === null ? "You get it there" : `You get it from ${from}`,
    reward: `Reward of the quest "${from}"`,
    recipe: `Recipe ${from}`,
    start: "Starting item",
  }[kind];
  const isSaid = kind === "lying" || kind === "plant";
  if (!isSure) return `${how}, ${odds(chance.any)}`;
  return some && !isSaid ? `${how}, ${some}` : how;
}
