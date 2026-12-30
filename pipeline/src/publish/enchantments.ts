import type { Enchantment, Icon } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";
import type { EnchantmentDocument } from "./document.ts";
import type { PublishedItems } from "./items.ts";
import { shownText } from "./text.ts";

/** Where the name of an item goes in the pattern of an enchantment, such as `Barbed {0}`. */
const ITEM = "{0}";

/**
 * Every enchantment that an item of the pages has, by its name and by what sets it off, because the game gives one name
 * to several. What it does stands on its items, whose levels differ.
 */
export function publishEnchantments({ context, pageOf }: PublishedItems): EnchantmentDocument[] {
  const { snapshot, rows } = context.loaded;
  const found = new Map<string, { document: EnchantmentDocument; rows: Set<Enchantment> }>();
  for (const { id, equipment } of snapshot.items) {
    const version = pageOf.get(id)?.version;
    if (version === undefined || equipment === null) continue;
    for (const { enchantment } of [...equipment.enchantments, ...equipment.builtInEnchantments]) {
      const row = rows.enchantment.get(enchantment.ref.id);
      const name = shownText(row?.name ?? null);
      if (row === undefined || name === null) continue;
      const own = version.facts.effects.filter(({ from }) => from === name);
      for (const when of new Set(own.map((effect) => effect.when))) {
        const key = JSON.stringify([name, when]);
        const known = found.get(key) ?? { document: { name, when, called: [], icon: null, group: null }, rows: new Set() }; // prettier-ignore
        known.rows.add(row);
        found.set(key, known);
      }
    }
  }
  return [...found.values()]
    .map(({ document, rows: own }) => ({
      ...document,
      called: [...new Set([...own].flatMap(({ itemNamePattern }) => calledBy(itemNamePattern)))].sort(), // prettier-ignore
      icon: [...own].map((row) => iconOf(row, rows)).find((icon) => icon !== null) ?? null,
    }))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "en") || (a.when ?? "").localeCompare(b.when ?? "", "en"),
    );
}

/** What stands beside the name of an item, such as `Barbed` or `of the Victor`. */
function calledBy(pattern: string | null): string[] {
  if (pattern === null || !pattern.includes(ITEM)) return [];
  const words = shownText(pattern.replace(ITEM, " "));
  return words === null ? [] : [words];
}

/** Its own symbol, else that of the skill or attribute that it raises, else that of its first effect. */
function iconOf({ icon, actions }: Enchantment, rows: RowIndex): Icon | null {
  if (icon !== null) return icon;
  const effects = actions.flatMap((action) => action.effects.flatMap(({ effect }) => rows.effect.get(effect.id) ?? [])); // prettier-ignore
  const stats = effects.flatMap(({ statChanges }) => statChanges.flatMap(({ stat }) => rows.stat.get(stat.id)?.icon ?? [])); // prettier-ignore
  return stats[0] ?? effects.find((effect) => effect.icon !== null)?.icon ?? null;
}
