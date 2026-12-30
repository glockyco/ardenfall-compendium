import { grouped } from "../../../../../pipeline/src/publish/numbers.ts";
import { askingPrice, sellingPrice } from "../../../../../pipeline/src/rules/prices.ts";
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

/** What merchants ask the reader's character for something. */
export const askedFor = (value: number): number => priceFor(valueOf, value);
const priceFor = (of: (id: string) => number, value: number) => {
  const { trade } = character;
  return askingPrice(trade, { speech: of(trade.skill), charisma: of(trade.attribute) }, value);
};
/** What merchants ask the reader's character, from the cheapest of some things to the dearest. */
export function askedText(values: readonly number[]): string {
  const prices = values.map((value) => priceFor(valueOf, value));
  const [least, most] = [Math.min(...prices), Math.max(...prices)];
  return least === most ? grouped(least) : `${grouped(least)} to ${grouped(most)}`;
}
