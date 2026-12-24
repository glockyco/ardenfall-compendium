import type {
  LootEntry,
  LootGroup,
  LootList,
  WeightRange,
} from "../../../contract/generated/snapshot.ts";
import { entryWeight } from "../rules/loot.ts";

// In the full game an entry without an item gives nothing. In the Demo `BaseWeightedItemData.GetCountedItems`
// throws there, and `ItemListAsset.GetCountedItems` catches it for the whole group of the list. So one empty
// draw takes everything away that the other draws of the group gave.

/** A part of a list, as it is whenever nothing in it throws, and how likely that is at each level. */
interface Sure<T> {
  readonly part: T;
  readonly chance: (level: number) => number;
}

/** The list that gives in the full game what this one gives in the Demo. */
export function demoList(list: LootList, levels: number): LootList {
  return { ...list, groups: list.groups.map((group) => outer(sureGroup(group, levels), levels)) };
}

/** A group of a list gives nothing when something in it throws. */
function outer({ part, chance }: Sure<LootGroup[]>, levels: number): LootGroup {
  const [only] = part;
  if (
    only !== undefined &&
    part.length === 1 &&
    chancesOf(chance, levels).every((one) => one === 1)
  )
    return only;
  const entries = [
    entry({ groups: part, weightsByLevel: byLevel(chance, levels) }),
    entry({ weightsByLevel: byLevel((level) => 1 - chance(level), levels) }),
  ];
  return { takesAll: false, minDraws: 1, maxDraws: 1, entries };
}

function sureGroup(group: LootGroup, levels: number): Sure<LootGroup[]> {
  const entries = group.entries.map((one) => sureEntry(one, levels));
  if (group.takesAll) {
    const chance = (level: number) => product(entries.map((one) => one.chance(level)));
    return { part: [{ ...group, entries: entries.map(({ part }) => part) }], chance };
  }
  const share = (level: number): number => {
    const weights = group.entries.map((one) => entryWeight(one, level));
    if (weights.some((weight) => weight < 0))
      throw new Error("A loot list of the Demo has a negative weight, which nobody looked at yet.");
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const sure = weights.map((weight, at) => weight * (entries[at]?.chance(level) ?? 0));
    // Without any weight the first draw finds no entry and gives nothing.
    return total === 0 ? 1 : sure.reduce((sum, weight) => sum + weight, 0) / total;
  };
  if (chancesOf(share, levels).every((one) => one === 1)) return { part: [group], chance: () => 1 };
  const kept = entries.map(({ part, chance }, at): LootEntry => {
    const weight = (level: number) => entryWeight(group.entries[at] ?? part, level) * chance(level);
    return { ...part, weightsByLevel: byLevel(weight, levels) };
  });
  // The more it draws, the likelier one of the draws is empty.
  const counts = Array.from({ length: Math.max(group.maxDraws - group.minDraws, 0) + 1 }, (_, more) => Math.max(group.minDraws + more, 0)); // prettier-ignore
  const chance = (level: number) =>
    counts.reduce((sum, count) => sum + share(level) ** count, 0) / counts.length;
  const drawing = counts.map((count) =>
    entry({
      groups: [{ takesAll: false, minDraws: count, maxDraws: count, entries: kept }],
      weightsByLevel: byLevel((level) => share(level) ** count, levels),
    }),
  );
  return { part: [{ takesAll: false, minDraws: 1, maxDraws: 1, entries: drawing }], chance };
}

function sureEntry(one: LootEntry, levels: number): Sure<LootEntry> {
  if (one.groups.length > 0) {
    const groups = one.groups.map((group) => sureGroup(group, levels));
    return {
      part: { ...one, groups: groups.flatMap(({ part }) => part) },
      chance: (level) => product(groups.map(({ chance }) => chance(level))),
    };
  }
  // A list catches what is thrown in it.
  return { part: one, chance: () => (one.list === null && one.item === null ? 0 : 1) };
}

function entry(members: Pick<LootEntry, "weightsByLevel"> & Partial<LootEntry>): LootEntry {
  return { item: null, list: null, groups: [], minCount: 1, maxCount: 1, weight: 0, ...members };
}

const product = (values: readonly number[]) => values.reduce((all, value) => all * value, 1);
const chancesOf = (read: (level: number) => number, levels: number) =>
  Array.from({ length: levels }, (_, at) => read(at + 1));

function byLevel(read: (level: number) => number, levels: number): WeightRange[] {
  const ranges: WeightRange[] = [];
  for (const [at, weight] of chancesOf(read, levels).entries()) {
    const last = ranges.at(-1);
    if (last?.weight === weight) ranges[ranges.length - 1] = { ...last, to: at + 1 };
    else ranges.push({ from: at + 1, to: at + 1, weight });
  }
  return ranges;
}
