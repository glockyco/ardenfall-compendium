import { sellingPrice } from "../../../../../pipeline/src/rules/prices.ts";
import { character } from "#lib/build.ts";
import { valueOf } from "./learned.svelte.ts";

/** The attribute and the skill that prices follow. */
export const tradeStats = [character.trade.attribute, character.trade.skill];
/** What a merchant pays the reader's character for one thing. `isOwn` tells whether they deal in such things. */
export const paidFor = (value: number, isOwn: boolean): number =>
  sellingPrice(
    character.trade,
    { speech: valueOf(character.trade.skill), charisma: valueOf(character.trade.attribute) },
    value,
    isOwn,
  );
