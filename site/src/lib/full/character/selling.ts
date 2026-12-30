import { grouped } from "../../../../../pipeline/src/publish/numbers.ts";
import { askingPrice, sellingPrice } from "../../../../../pipeline/src/rules/prices.ts";
import { character } from "#lib/build.ts";
import { statAt, valueOf } from "./learned.svelte.ts";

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

/**
 * For whom the prices of a list are that merchants ask, because a list has only those of a new character. Null for a
 * reader whose character pays the same.
 */
export function askedNote(): string | null {
  // Of something dear, so that no rounding shows.
  const [first, now] = [(id: string) => statAt(id).start, valueOf].map((of) => priceFor(of, 1e6)) as [number, number]; // prettier-ignore
  const percent = Math.round((now / first - 1) * 100);
  if (percent === 0) return null;
  return `The prices that merchants ask are those for a new character. You pay about ${Math.abs(percent)}% ${percent < 0 ? "less" : "more"}.`;
}
