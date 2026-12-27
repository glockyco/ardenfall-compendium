import type { LootEntry, LootGroup, LootList } from "../../../contract/generated/snapshot.ts";

// What `ItemListAsset.GetCountedItems` yields. Every rule here is read from `ItemListAsset`,
// `ItemGroup`, `BaseItemGroup`, `WeightedItemData` and `BaseWeightedItemData`.
//
// The numbers hold when the draws are independent, which is the case for a request without a seed:
// `ItemListRequester` then starts a new random generator for each group and each drawn entry. Shops
// and containers ask without a seed.
//
// Characters of the world, `LeveledItemSpawner` and `ItemRewardPreview` ask with a seed, and
// `ItemListRequester` derives the seed of each step from the parent's seed and a small number:
// - `ItemListAsset.GetItems` gives each repetition of a counted list the same number, so a list that
//   a character carries three times yields the same items three times instead of three rolls.
// - Entries of a group that takes all share one request, so two of them that name the same list
//   yield the same items.
// - A draw uses `(draw + 1) ^ (entry + 1)`, so draw 1 of entry 2 and draw 2 of entry 1 share a seed.
// Over many seeds each single roll keeps the chances below. Chances over repetitions don't. The snapshot
// holds what these rolls give, in `Person.carries`, `Spawner.carries` and `Character.carries`.

/** What one roll yields of one item. */
export interface Odds {
  /** The chance of at least one. */
  readonly chance: number;
  readonly expected: number;
  readonly variance: number;
  readonly min: number;
  /** The fewest in a roll that has any. */
  readonly least: number;
  readonly max: number;
}

/** The odds of each item by its id. An item that cannot appear is left out. */
export type Loot = ReadonlyMap<string, Odds>;

/** One item's count as a random number: the chance of zero, its mean and the mean of its square. */
interface Amount {
  readonly none: number;
  readonly mean: number;
  readonly square: number;
  readonly min: number;
  /** The smallest count above zero. Infinite when there is none. */
  readonly least: number;
  readonly max: number;
}

type Amounts = ReadonlyMap<string, Amount>;

const NOTHING: Amount = { none: 1, mean: 0, square: 0, min: 0, least: Infinity, max: 0 };

export class LootError extends Error {}

export interface LootOptions {
  /**
   * The id under which an item counts. Rows that a player can't tell apart have to count as one item before
   * the draw, because one draw gives only one of them.
   */
  readonly countsAs?: (itemId: string) => string;
  /** As how many one of an item counts. One without it. */
  readonly units?: (itemId: string) => number;
  /** The chance that an item that was rolled is offered to the player. */
  readonly offered?: (itemId: string) => number;
}

export class LootOdds {
  readonly #amounts = new Map<string, Amounts>();
  readonly #open = new Set<string>();

  constructor(
    private readonly lists: ReadonlyMap<string, LootList>,
    private readonly options: LootOptions = {},
  ) {}

  /** One roll of a list at a level. */
  roll(listId: string, level: number): Loot {
    return toLoot(this.#list(listId, level));
  }

  /** Independent rolls of several lists, together with items that always come. */
  rollAll(
    lists: readonly { readonly id: string; readonly count: number }[],
    items: readonly { readonly id: string; readonly count: number }[],
    level: number,
  ): Loot {
    const parts: Amounts[] = lists.map(({ id, count }) =>
      drawTimes(this.#list(id, level), count, count),
    );
    for (const { id, count } of items) parts.push(drawTimes(this.#item(id), count, count));
    return toLoot(together(parts));
  }

  #list(id: string, level: number): Amounts {
    const key = `${level}\n${id}`;
    const known = this.#amounts.get(key);
    if (known !== undefined) return known;
    const list = this.lists.get(id);
    if (list === undefined) throw new LootError(`There is no loot list ${id}.`);
    if (this.#open.has(id)) throw new LootError(`Loot list ${id} contains itself.`);
    this.#open.add(id);
    try {
      const amounts = together(list.groups.map((group) => this.#group(group, level)));
      this.#amounts.set(key, amounts);
      return amounts;
    } finally {
      this.#open.delete(id);
    }
  }

  #group(group: LootGroup, level: number): Amounts {
    if (group.takesAll) return together(group.entries.map((entry) => this.#entry(entry, level)));
    const chances = drawChances(group.entries.map((entry) => entryWeight(entry, level)));
    const options: { chance: number; amounts: Amounts }[] = [];
    group.entries.forEach((entry, position) => {
      const chance = chances[position] ?? 0;
      if (chance > 0) options.push({ chance, amounts: this.#entry(entry, level) });
    });
    return drawTimes(oneOf(options), group.minDraws, group.maxDraws);
  }

  #entry(entry: LootEntry, level: number): Amounts {
    // The game looks at the groups first, then at the list, then at the item.
    const yielded =
      entry.groups.length > 0
        ? together(entry.groups.map((group) => this.#group(group, level)))
        : entry.list !== null
          ? this.#list(entry.list.id, level)
          : entry.item !== null
            ? this.#item(entry.item.id)
            : new Map<string, Amount>();
    return multiplied(yielded, entry.minCount, entry.maxCount);
  }

  #item(id: string): Amounts {
    const offered = this.options.offered?.(id) ?? 1;
    const units = this.options.units?.(id) ?? 1;
    const one = {
      none: 1 - offered,
      mean: offered * units,
      square: offered * units * units,
      min: offered < 1 ? 0 : units,
      least: units,
      max: units,
    };
    return new Map([[this.options.countsAs?.(id) ?? id, one]]);
  }
}

/**
 * The weight of an entry at a level. The export already turned the ranges of the asset, which can
 * overlap, into the weight that `BaseWeightedItemData.GetWeight` returns at each level.
 */
export function entryWeight(entry: LootEntry, level: number): number {
  const ranges = entry.weightsByLevel;
  if (ranges === null) return entry.weight;
  const [range, ...others] = ranges.filter(({ from, to }) => from <= level && level <= to);
  if (others.length > 0) throw new LootError(`Several weights apply at level ${level}.`);
  return range?.weight ?? 0;
}

/**
 * The chance of each entry in one draw. The game draws a number below the sum of all weights and
 * takes the first positive entry whose running sum reaches it. A negative weight lowers the sum and
 * is skipped in the running sum, so it takes chances away from the last entries.
 */
function drawChances(weights: readonly number[]): number[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let reached = 0;
  let taken = false;
  return weights.map((weight) => {
    if (weight <= 0) return 0;
    if (total <= 0) {
      if (taken) return 0;
      taken = true;
      return 1;
    }
    const before = Math.min(reached, total);
    reached += weight;
    return (Math.min(reached, total) - before) / total;
  });
}

function exactly(count: number): Amount {
  if (count < 0) throw new LootError(`A count of ${count} is negative.`);
  return {
    none: count === 0 ? 1 : 0,
    mean: count,
    square: count * count,
    min: count,
    least: count === 0 ? Infinity : count,
    max: count,
  };
}

/** Everything at once, drawn independently. */
function together(parts: readonly Amounts[]): Amounts {
  const sums = new Map<string, Amount>();
  for (const part of parts) {
    for (const [item, added] of part) {
      const sum = sums.get(item) ?? NOTHING;
      sums.set(item, {
        none: sum.none * added.none,
        mean: sum.mean + added.mean,
        square: sum.square + added.square + 2 * sum.mean * added.mean,
        min: sum.min + added.min,
        least: leastOfSum(sum, added),
        max: sum.max + added.max,
      });
    }
  }
  return sums;
}

/** The smallest sum above zero of two counts, each at its smallest or at its smallest above zero. */
export function leastOfSum(
  a: { readonly min: number; readonly least: number },
  b: { readonly min: number; readonly least: number },
): number {
  return a.min + b.min > 0 ? a.min + b.min : Math.min(a.least, b.least);
}

/** Exactly one of the options, or nothing when there are none. */
function oneOf(options: readonly { chance: number; amounts: Amounts }[]): Amounts {
  const mixed = new Map<string, Amount>();
  for (const item of new Set(options.flatMap(({ amounts }) => [...amounts.keys()]))) {
    let [none, mean, square, min, least, max] = [0, 0, 0, Infinity, Infinity, 0];
    for (const { chance, amounts } of options) {
      const amount = amounts.get(item) ?? NOTHING;
      none += chance * amount.none;
      mean += chance * amount.mean;
      square += chance * amount.square;
      min = Math.min(min, amount.min);
      least = Math.min(least, amount.least);
      max = Math.max(max, amount.max);
    }
    mixed.set(item, { none, mean, square, min, least, max });
  }
  return mixed;
}

/** The sum of a random number of independent draws. */
function drawTimes(draw: Amounts, from: number, to: number): Amounts {
  // The game's loop runs zero times for a negative number.
  const times = range(from, to).map((count) => Math.max(count, 0));
  const meanTimes = average(times);
  const varianceTimes = average(times.map((count) => count * count)) - meanTimes * meanTimes;
  return mapAmounts(draw, ({ none, mean, square, min, least, max }) => {
    const drawnMean = meanTimes * mean;
    const variance = meanTimes * (square - mean * mean) + varianceTimes * mean * mean;
    return {
      none: average(times.map((count) => none ** count)),
      mean: drawnMean,
      square: variance + drawnMean * drawnMean,
      min: Math.min(...times) * min,
      // Without a draw that must give something, one that does is enough.
      least: Math.min(
        ...times.filter((count) => count > 0).map((count) => (min > 0 ? count * min : least)),
      ),
      max: Math.max(...times) * max,
    };
  });
}

/** One count that the game draws once and multiplies everything the entry yielded with. */
function multiplied(amounts: Amounts, from: number, to: number): Amounts {
  const counts = range(from, to).map(exactly);
  const zero = average(counts.map((count) => count.none));
  const mean = average(counts.map((count) => count.mean));
  const square = average(counts.map((count) => count.square));
  return mapAmounts(amounts, (amount) => ({
    none: zero + (1 - zero) * amount.none,
    mean: mean * amount.mean,
    square: square * amount.square,
    min: Math.min(...counts.map((count) => count.min)) * amount.min,
    least: Math.min(...counts.map((count) => count.least)) * amount.least,
    max: Math.max(...counts.map((count) => count.max)) * amount.max,
  }));
}

/** The whole numbers that `Random.Next(from, to + 1)` can return, each with the same chance. */
function range(from: number, to: number): number[] {
  // `Next` returns its first argument when both are equal and throws when the second is smaller.
  if (to === from - 1) return [from];
  if (to < from) throw new LootError(`The game throws for a range from ${from} to ${to}.`);
  return Array.from({ length: to - from + 1 }, (_, offset) => from + offset);
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function mapAmounts(amounts: Amounts, change: (amount: Amount) => Amount): Amounts {
  return new Map([...amounts].map(([item, amount]) => [item, change(amount)]));
}

function toLoot(amounts: Amounts): Loot {
  const loot = new Map<string, Odds>();
  for (const [item, { none, mean, square, min, least, max }] of amounts) {
    if (max === 0) continue;
    const variance = Math.max(square - mean * mean, 0);
    loot.set(item, { chance: 1 - none, expected: mean, variance, min, least, max });
  }
  return loot;
}
