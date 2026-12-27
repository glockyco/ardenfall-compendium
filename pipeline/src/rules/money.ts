import type { Item } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";

/** Coins, and piles and stacks of them. */
export const isMoney = ({ gameClass }: Pick<Item, "gameClass">): boolean =>
  gameClass === "CurrencyItemData";

/**
 * As how many of its page one thing counts. `Inventory.AddItemInternal` never puts money into the bag. It adds the
 * value of each to what the player has, so a stack that is worth 5 gives 5.
 */
export function unitsOf(rows: Pick<RowIndex, "item">, itemId: string): number {
  const item = rows.item.get(itemId);
  return item !== undefined && isMoney(item) ? item.value : 1;
}
