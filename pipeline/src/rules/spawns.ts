import type { SpawnGroup, Spawner } from "../../../contract/generated/snapshot.ts";

export interface Presence {
  /** The chance of at least one. */
  readonly chance: number;
  /** How many there are at least when one appears. */
  readonly least: number;
  readonly most: number;
}

/**
 * How surely each character of a group is among those that appear, by its id. The rule is
 * `NPCRandomSpawnerGroup.SelectRandomCharacter`, which `NPCRandomSpawner.Spawn` asks once for each place of
 * the group.
 */
export function presence({ size, spawns }: SpawnGroup): Map<string, Presence> {
  const present = new Map<string, Presence>();
  const meet = (counts: readonly number[], chance: number): void => {
    const met = new Map<string, number>();
    spawns.forEach(({ character }, at) => {
      const count = counts[at] ?? 0;
      if (character !== null && count > 0)
        met.set(character.id, (met.get(character.id) ?? 0) + count);
    });
    for (const [id, count] of met) {
      const known = present.get(id);
      present.set(id, {
        chance: (known?.chance ?? 0) + chance,
        least: Math.min(known?.least ?? count, count),
        most: Math.max(known?.most ?? count, count),
      });
    }
  };
  if (size === null) {
    meet(
      spawns.map(() => 1),
      1,
    );
    return present;
  }
  // `Random.Range` returns its first argument when the second is not greater.
  const sizes = Array.from(
    { length: Math.max(size.max - size.min + 1, 1) },
    (_, offset) => size.min + offset,
  );
  let states = new Map([[spawns.map(() => 0).join(), 1]]);
  for (let placed = 0; placed <= Math.max(...sizes); placed++) {
    const share = sizes.filter((count) => count === placed).length / sizes.length;
    if (share > 0) {
      for (const [state, chance] of states) meet(state.split(",").map(Number), share * chance);
    }
    const next = new Map<string, number>();
    for (const [state, chance] of states) {
      const counts = state.split(",").map(Number);
      const picks = pick(spawns, counts);
      const picked = picks.reduce((sum, pickChance) => sum + pickChance, 0);
      picks.forEach((pickChance, position) => {
        if (pickChance === 0) return;
        const after = counts.map((count, at) => (at === position ? count + 1 : count)).join();
        next.set(after, (next.get(after) ?? 0) + chance * pickChance);
      });
      // Nobody takes the place when no entry is left.
      if (picked < 1) next.set(state, (next.get(state) ?? 0) + chance * (1 - picked));
    }
    states = next;
  }
  return present;
}

/** The chance of each entry to fill the next place, given how often each has appeared. */
function pick(spawns: SpawnGroup["spawns"], counts: readonly number[]): number[] {
  const rules = spawns.map(({ rule }, position) => ({
    weight: rule?.weight ?? 0,
    minCount: rule?.minCount ?? 0,
    maxCount: rule?.maxCount ?? null,
    count: counts[position] ?? 0,
  }));
  const due = rules.findIndex(({ weight, minCount, count }) => weight !== 0 && count < minCount);
  if (due !== -1) return rules.map((_, position) => (position === due ? 1 : 0));

  // The sum counts the entries that are used up and those without a maximum, not the available ones.
  const sum = rules.reduce(
    (total, { weight, maxCount, count }) =>
      maxCount === null || count >= maxCount ? total + weight : total,
    0,
  );
  // The game draws a whole number from 0 to one less than the sum, or 0 when the sum is 0.
  const numbers = Math.max(sum, 1);
  let reached = 0;
  let taken = 0;
  return rules.map(({ weight, maxCount, count }) => {
    if (weight === 0 || (maxCount !== null && count >= maxCount)) return 0;
    reached += weight;
    const upTo = Math.min(reached + 1, numbers);
    const share = Math.max(upTo - taken, 0) / numbers;
    taken = Math.max(taken, upTo);
    return share;
  });
}

/**
 * Who a spawner brings, by the id of the character: with its first group, and after the first ones are
 * dead. `NPCRandomSpawner.Spawn` brings one stage after the other and draws one group each time from then on. A player
 * meets only one of these groups at a time, so the chance is that of the best one and never their sum.
 */
export function charactersOf({ stages, respawns }: Pick<Spawner, "stages" | "respawns">): {
  readonly first: ReadonlyMap<string, Presence>;
  readonly later: ReadonlyMap<string, Presence>;
} {
  const drawn = drawnFrom(respawns);
  const [first, ...others] = stages.map(presence);
  if (first === undefined) return { first: drawn, later: new Map() };
  return { first, later: joined([...others, drawn], (one, other) => Math.max(one, other)) };
}

/**
 * Whom a draw can bring. When all weights are 0, the game always takes the first group, whatever the hour.
 */
function drawnFrom(groups: readonly SpawnGroup[]): Map<string, Presence> {
  const total = groups.reduce((sum, { weight }) => sum + (weight ?? 0), 0);
  const shares = groups.map(({ weight }, at) => total === 0 ? Number(at === 0) : (weight ?? 0) / total); // prettier-ignore
  const possible = groups.flatMap((group, at) => {
    const share = shares[at]!;
    if (share === 0) return [];
    return [new Map([...presence(group)].map(([id, one]) => [id, { ...one, chance: share * one.chance }]))]; // prettier-ignore
  });
  // The draw takes only one of them.
  return joined(possible, (one, other) => one + other);
}

/** Everyone in some groups, with the chances of each brought together by `join`. */
function joined(
  groups: readonly ReadonlyMap<string, Presence>[],
  join: (one: number, other: number) => number,
): Map<string, Presence> {
  const found = new Map<string, Presence>();
  for (const group of groups)
    for (const [id, { chance, least, most }] of group) {
      const known = found.get(id);
      found.set(id, {
        chance: join(known?.chance ?? 0, chance),
        least: Math.min(known?.least ?? least, least),
        most: Math.max(known?.most ?? most, most),
      });
    }
  return found;
}
