import type { PlaceFind } from "../../../../pipeline/src/publish/document.ts";
import { whoseBody } from "../../../../pipeline/src/publish/nameless.ts";
import { isRole } from "../../../../pipeline/src/publish/roles.ts";
import { withArticle } from "../../../../pipeline/src/publish/text.ts";
import { amountHere, isTaking, odds, range } from "./sources.ts";
import { capitalized, isPlain, lower, one, several } from "./words.ts";

/** Whoever has no name of their own gets an article: `an Outlaw`, but `Ann`. */
const named = (name: string | null): string =>
  name !== null && isRole(name) ? withArticle(name) : `${name}`;
const many = (name: string, count: number) => `${count} ${several(name)}`;

/** What both sentences about a find are made of. */
function partsOf({ kind, from, chance, amount, count, conditions }: PlaceFind) {
  const taking = conditions.find(isTaking);
  const isSure = chance.kind === "certain";
  const all = { from: count * amount.from, to: count * amount.to };
  const holder = from ?? "container";
  const whose = whoseBody(holder);
  const body =
    whose === null ? (isPlain(holder) ? lower(holder) : holder) : `body of ${named(whose)}`;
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
    who: taking?.who ?? (kind === "creature" ? withArticle(`${from}`) : named(from)),
    victim: count === 1 ? (taking?.who ?? named(holder)) : `one of ${many(holder, count)}`,
  };
}

/** How a player gets something that is worth the way, without a full stop. */
export function foundAt(find: PlaceFind): string {
  const { kind, from, count } = find;
  const { held, all, odds: luck, inside, canRob, victim, who } = partsOf(find);
  const where = held === null ? capitalized(inside) : `${held} ${inside}`;
  const how = {
    lying: `You find ${all ?? "it"} there`,
    container: where,
    body: where,
    shop: `Sold by ${who}`,
    person: canRob
      ? `Pickpocket or kill ${victim}${held === null ? "" : ` for ${held}`}`
      : held === null
        ? `Carried by ${who}`
        : `${capitalized(who)} carries ${held}`,
    creature: held === null ? `Dropped by ${who}` : `${capitalized(who)} drops ${held}`,
    minko: "Dropped by a Minko",
    plant:
      count > 1 && held !== null
        ? `${count} plants with ${held} each`
        : all === null
          ? "One grows there"
          : `${all} grow there`,
    gift: from === null ? "You get it there" : `You get ${held ?? "it"} from ${who}`,
    reward: `Reward of the quest "${from}"${held === null ? "" : `: ${held}`}`,
    recipe: `Recipe ${from}`,
    start: "Starting item",
  }[kind];
  return luck === null ? how : `${how}, ${luck} chance`;
}

/** The same as a sentence at a mark of the map, where a reader looks at the spot itself. */
export function foundHere(find: PlaceFind): string {
  const { kind, from, count } = find;
  const { held, odds: luck, inside, canRob, victim, who } = partsOf(find);
  const here = amountHere(find);
  const all = luck === null && here.to > 1 ? range(here) : null;
  const chance = luck === null ? "" : ` with a chance of ${luck}`;
  const where = `${held === null ? "Lies" : `${held} lie`} ${inside}${chance}`;
  const how = {
    lying: `You find ${all ?? "it"} here${chance}`,
    container: where,
    body: where,
    shop: `Sold by ${who}${chance}`,
    person: canRob
      ? `Pickpocket or kill ${victim}${held === null ? "" : ` for ${held}`}${chance} to get it`
      : `${capitalized(who)} carries ${held ?? "it"}${chance}`,
    creature: `${capitalized(who)} drops ${held ?? "it"}${chance}`,
    minko: `A Minko drops it${chance}`,
    plant:
      count > 1 && held !== null
        ? `${count} plants with ${held} each`
        : `${all === null ? "One grows" : `${all} grow`} here${chance}`,
    gift: `You get ${from === null ? "it here" : `${held ?? "it"} from ${who}`}${chance}`,
    reward: `Reward of the quest "${from}"${held === null ? "" : `: ${held}`}${chance}`,
    recipe: `Recipe ${from}${chance}`,
    start: `Starting item${chance}`,
  }[kind];
  return `${how}.`;
}
