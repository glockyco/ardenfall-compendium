import type {
  CarriedItem,
  Container,
  CountedRef,
  ShopStock,
} from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";
import { levelAt } from "./levels.ts";
import { unitsOf } from "./money.ts";
import { leastOfSum, type Loot, LootOdds, type Odds } from "./loot.ts";

/** What someone always has, or the lists that the game draws from each time. */
export type Carried =
  | { readonly items: readonly CarriedItem[] }
  | { readonly lists: readonly CountedRef[]; readonly always: readonly CountedRef[] };

export type Amount = Pick<Odds, "chance" | "min" | "least" | "max">;
type Amounts = ReadonlyMap<string, Amount>;

/** What containers, people and shops can hold. */
export class Contents {
  readonly #loot: LootOdds;
  readonly #bodyLoot: LootOdds;
  readonly #worn = new Map<string, LootOdds>();

  /** The second parameter gives the id under which an item counts, see `LootOptions.countsAs`. */
  constructor(
    private readonly rows: RowIndex,
    private readonly countsAs: (itemId: string) => string,
  ) {
    const units = (id: string) => unitsOf(rows, id);
    this.#loot = new LootOdds(rows.lootList, { countsAs, units });
    this.#bodyLoot = new LootOdds(rows.lootList, {
      countsAs,
      units,
      offered: (id) => 1 - (rows.item.get(id)?.notLootableChance ?? 0),
    });
  }

  ofContainer(container: Container): Amounts {
    const { body, lootLists, items, position } = container;
    const level = levelAt(this.rows, container.level, position);
    const loot = body === null ? this.#loot : this.#bodyLoot;
    const contents: Loot[] = [loot.rollAll(refs(lootLists), refs(items), level)];
    const facts = body === null ? undefined : this.rows.character.get(body.character.id)?.facts;
    if (body !== null && facts !== undefined) {
      const carried = loot.rollAll(refs(facts.lootLists), refs(facts.items), level);
      const isKept = (id: string) =>
        this.rows.item.get(id)?.gameClass === "ArmorItemData"
          ? body.keepsArmor
          : body.keepsOtherItems;
      contents.push(new Map([...carried].filter(([id]) => isKept(id))));
    }
    return together(contents);
  }

  ofPerson(carries: Carried, level: number): Amounts {
    if ("lists" in carries) {
      // The seed is drawn once for a character, so a list that comes twice still gives the same roll.
      const lists = [...new Set(carries.lists.map(({ ref }) => ref.id))];
      return this.#loot.rollAll(
        lists.map((id) => ({ id, count: 1 })),
        refs(carries.always),
        level,
      );
    }
    const counts = new Map<string, Amount>();
    for (const { item, count } of carries.items) {
      const id = this.countsAs(item.id);
      const total = (counts.get(id)?.max ?? 0) + count * unitsOf(this.rows, item.id);
      counts.set(id, { chance: 1, min: total, least: total, max: total });
    }
    return counts;
  }

  /**
   * How many slots the things in `slots` can take that someone has at the same time. Of the things in one draw they
   * have only one.
   */
  mostWorn(
    carries: Extract<Carried, { readonly lists: unknown }>,
    level: number,
    slots: readonly string[],
  ): number {
    const key = slots.join();
    const known = this.#worn.get(key);
    const shared = (id: string) => sharedSlots(this.rows, id, slots);
    const loot =
      known ??
      new LootOdds(this.rows.lootList, {
        countsAs: (id) => (shared(id) > 0 ? WORN : id),
        units: (id) => shared(id) || 1,
      });
    this.#worn.set(key, loot);
    return loot.rollAll(refs(carries.lists), refs(carries.always), level).get(WORN)?.max ?? 0;
  }

  ofStock({ lists, items }: ShopStock, level: number): Amounts {
    return this.#loot.rollAll(refs(lists), refs(items), level);
  }
}

/** The id under which everything counts that takes a slot. */
const WORN = "worn";

/** How many of some slots a thing takes. A ring takes only one of the two that it fits. */
export function sharedSlots(rows: RowIndex, itemId: string, slots: readonly string[]): number {
  const equipment = rows.item.get(itemId)?.equipment;
  const shared = equipment?.slots.filter((slot) => slots.includes(slot)).length ?? 0;
  return equipment?.usesAllSlots === true ? shared : Math.min(shared, 1);
}

function refs(counts: readonly CountedRef[]): { id: string; count: number }[] {
  return counts.map(({ ref, count }) => ({ id: ref.id, count }));
}

/** Independent contents of one container. */
function together(contents: readonly Loot[]): Amounts {
  const sums = new Map<string, Amount>();
  for (const loot of contents) {
    for (const [id, { chance, min, least, max }] of loot) {
      const sum = sums.get(id) ?? { chance: 0, min: 0, least: Infinity, max: 0 };
      sums.set(id, {
        chance: 1 - (1 - sum.chance) * (1 - chance),
        min: sum.min + min,
        least: leastOfSum(sum, { min, least }),
        max: sum.max + max,
      });
    }
  }
  return sums;
}
