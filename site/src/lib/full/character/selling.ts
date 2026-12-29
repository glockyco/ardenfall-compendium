import { mixedAt } from "../../../../../pipeline/src/rules/scaling.ts";
import { sellingPrice } from "../../../../../pipeline/src/rules/prices.ts";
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

/**
 * For whom the prices of the pages are that a merchant asks. They stay those of a new character, because they also
 * follow what each merchant thinks of a player. Null for a reader whose character pays the same.
 */
export function askedNote(): string | null {
  const { trade } = character;
  const rateFor = (of: (id: string) => number) =>
    mixedAt(trade, of(trade.skill), of(trade.attribute));
  const percent = Math.round((rateFor((id) => statAt(id).start) / rateFor(valueOf) - 1) * 100);
  if (percent === 0) return null;
  return `The prices that merchants ask are those for a new character. You pay about ${Math.abs(percent)}% ${percent < 0 ? "less" : "more"}.`;
}
