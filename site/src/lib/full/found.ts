import type { PlaceFind, Range } from "../../../../pipeline/src/publish/document.ts";
import { odds } from "./sources.ts";
import { isPlain, lower, one, several } from "./words.ts";

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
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
    lying: isSure && all.to > 1 ? `You find ${range(all)} there` : "You find it there",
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
          : "One grows there",
    gift: from === null ? "You get it there" : `You get ${held ?? "it"} from ${from}`,
    reward: `Reward of the quest "${from}"${held ? `: ${held}` : ""}`,
    recipe: `Recipe ${from}`,
    start: "Starting item",
  }[kind];
  return isSure ? how : `${how}, ${odds(chance.any)} chance`;
}
