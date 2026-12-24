import type { Enchantment, Item, Recipe } from "../../../contract/generated/snapshot.ts";

interface NamingRows {
  readonly enchantment: ReadonlyMap<string, Pick<Enchantment, "itemNamePattern">>;
  readonly recipe: ReadonlyMap<string, Pick<Recipe, "name">>;
}

/** The name that the game shows for an item. `Item.name` alone can hold a place for another name. */
export function shownItemName(rows: NamingRows, item: Item): string | null {
  // `PotionRecipeItemData.GetItemName`
  if (item.teachesRecipe !== null) {
    return fill(item.name, rows.recipe.get(item.teachesRecipe.id)?.name ?? "");
  }
  // `EquipItem.GetFullItemName`: the first visible enchantment that changes the name does so.
  const enchantments = [
    ...(item.equipment?.enchantments ?? []),
    ...(item.equipment?.builtInEnchantments ?? []),
  ];
  for (const { enchantment, hidden, changesName } of enchantments) {
    if (hidden || !changesName) continue;
    const pattern = rows.enchantment.get(enchantment.ref.id)?.itemNamePattern ?? null;
    if (pattern !== null) return fill(pattern, item.name ?? "");
  }
  return item.name;
}

function fill(pattern: string, name: string): string;
function fill(pattern: string | null, name: string): string | null;
function fill(pattern: string | null, name: string): string | null {
  return pattern?.replaceAll("{0}", () => name) ?? null;
}
