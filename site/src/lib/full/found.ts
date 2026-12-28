import type { PlaceFind, Range } from "../../../../pipeline/src/publish/document.ts";
import { whoseBody } from "../../../../pipeline/src/publish/nameless.ts";
import { isTaking, odds } from "./sources.ts";
import { isPlain, lower, one, several } from "./words.ts";

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const many = (name: string, count: number) => `${count} ${several(name)}`;

/** What both sentences about a find are made of. */
function partsOf({ kind, from, chance, amount, count, conditions }: PlaceFind) {
  const isSure = chance.kind === "certain";
  const all = { from: count * amount.from, to: count * amount.to };
  const holder = from ?? "container";
  const whose = whoseBody(holder);
  const body = whose === null ? (isPlain(holder) ? lower(holder) : holder) : `body of ${whose}`;
  const each = count === 1 ? "" : isSure ? "each of " : "one of ";
  return {
    /** How many one of them holds, when it is more than one for certain. */
    held: isSure && amount.to > 1 ? range(amount) : null,
    /** How many there are together, for certain and more than one. */
    all: isSure && all.to > 1 ? range(all) : null,
    odds: isSure ? null : odds(chance.any),
    inside:
      kind === "body"
        ? `on ${count === 1 ? `the ${body}` : `${each}${count} bodies`}`
        : `in ${each}${count === 1 ? one(holder) : many(holder, count)}`,
    canRob: conditions.some((condition) => isTaking(condition) && condition.isInPockets),
    victim: count === 1 ? holder : `one of ${many(holder, count)}`,
  };
}

/** How a player gets something that is worth the way, without a full stop. */
export function foundAt(find: PlaceFind): string {
  const { kind, from, count } = find;
  const { held, all, odds: luck, inside, canRob, victim } = partsOf(find);
  const where = held === null ? capitalized(inside) : `${held} ${inside}`;
  const how = {
    lying: `You find ${all ?? "it"} there`,
    container: where,
    body: where,
    shop: `Sold by ${from}`,
    person: canRob
      ? `Pickpocket or kill ${victim}${held === null ? "" : ` for ${held}`}`
      : held === null
        ? `Carried by ${from}`
        : `${from} carries ${held}`,
    creature: held === null ? `Dropped by ${from}` : `${from} drops ${held}`,
    minko: "Dropped by a Minko",
    plant:
      count > 1 && held !== null
        ? `${count} plants with ${held} each`
        : all === null
          ? "One grows there"
          : `${all} grow there`,
    gift: from === null ? "You get it there" : `You get ${held ?? "it"} from ${from}`,
    reward: `Reward of the quest "${from}"${held === null ? "" : `: ${held}`}`,
    recipe: `Recipe ${from}`,
    start: "Starting item",
  }[kind];
  return luck === null ? how : `${how}, ${luck} chance`;
}

/** The same as a sentence at a mark of the map, where a reader looks at the spot itself. */
export function foundHere(find: PlaceFind): string {
  const { kind, from, count } = find;
  const { held, all, odds: luck, inside, canRob, victim } = partsOf(find);
  const chance = luck === null ? "" : ` with a chance of ${luck}`;
  const where = `${held === null ? "Lies" : `${held} lie`} ${inside}${chance}`;
  const how = {
    lying: `You find ${all ?? "it"} here${chance}`,
    container: where,
    body: where,
    shop: `Sold by ${from}${chance}`,
    person: canRob
      ? `Pickpocket or kill ${victim}${held === null ? "" : ` for ${held}`}${chance} to get it`
      : `${from} carries ${held ?? "it"}${chance}`,
    creature: `${from} drops ${held ?? "it"}${chance}`,
    minko: `A Minko drops it${chance}`,
    plant:
      count > 1 && held !== null
        ? `${count} plants with ${held} each`
        : `${all === null ? "One grows" : `${all} grow`} here${chance}`,
    gift: `You get ${from === null ? "it here" : `${held ?? "it"} from ${from}`}${chance}`,
    reward: `Reward of the quest "${from}"${held === null ? "" : `: ${held}`}${chance}`,
    recipe: `Recipe ${from}${chance}`,
    start: `Starting item${chance}`,
  }[kind];
  return `${how}.`;
}
