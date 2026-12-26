import type { PlaceFind, Range } from "../../../../pipeline/src/publish/document.ts";
import { odds } from "./sources.ts";
import { lower } from "./words.ts";

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** A plain word such as `Grave marker` gets an article, and a name of its own keeps its capitals. */
const isPlain = (name: string) => !/\s\p{Lu}/u.test(name);
export const one = (name: string) =>
  isPlain(name) ? `${/^[aeiou]/i.test(name) ? "an" : "a"} ${lower(name)}` : name;
/** `barrels` or `Dead Looters`, inside a sentence. */
export const several = (name: string) =>
  /shelf$/.test(name)
    ? `${lower(name).slice(0, -1)}ves`
    : `${isPlain(name) ? lower(name) : name}${/(?:s|x|ch|sh)$/.test(name) ? "es" : "s"}`;
const many = (name: string, count: number) => `${count} ${several(name)}`;

/** How a player gets something that is worth the way, without a full stop. */
export function foundAt({ kind, from, chance, amount, count, conditions }: PlaceFind): string {
  const isSure = chance.kind === "certain";
  const all = { from: count * amount.from, to: count * amount.to };
  /** How many one of them holds, when it is more than one for certain. */
  const held = isSure && amount.to > 1 ? range(amount) : null;
  const canRob = conditions.some(({ short }) => short.startsWith("Pickpocket"));
  const holder = from ?? "container";
  const body = holder.startsWith("Body of ") ? lower(holder) : holder;
  const each = count === 1 ? "" : isSure ? "each of " : "one of ";
  const inside = (where: string) => (held ? `${held} ${where}` : capitalized(where));
  const how = {
    lying: isSure && all.to > 1 ? `${range(all)} lie there` : "Lies there",
    container: inside(`in ${each}${count === 1 ? one(holder) : many(holder, count)}`),
    body: inside(
      `on ${count === 1 ? `the ${isPlain(body) ? lower(body) : body}` : `${each}${count} bodies`}`,
    ),
    shop: `Sold by ${from}`,
    person: canRob
      ? `Pickpocket or kill ${count === 1 ? holder : `one of ${many(holder, count)}`}${held ? ` for ${held}` : ""}`
      : held
        ? `${from} carries ${held}`
        : `Carried by ${from}`,
    creature: held ? `${from} drops ${held}` : `Dropped by ${from}`,
    minko: "Dropped by a Minko",
    plant:
      isSure && count > 1 && held
        ? `${count} plants with ${held} each`
        : isSure && all.to > 1
          ? `${range(all)} grow there`
          : "Grows there",
    gift: from === null ? "You get it there" : `You get ${held ?? "it"} from ${from}`,
    reward: `Reward of the quest "${from}"${held ? `: ${held}` : ""}`,
    recipe: `Recipe ${from}`,
    start: "Starting item",
  }[kind];
  return isSure ? how : `${how}, ${odds(chance.any)} chance`;
}
