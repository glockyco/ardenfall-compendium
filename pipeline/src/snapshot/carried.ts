import type {
  CarriedItem,
  CharacterFacts,
  CountedRef,
  LevelRule,
  Position,
  Ref,
} from "../../../contract/generated/snapshot.ts";
import { LootOdds } from "../rules/loot.ts";
import type { Finding } from "./findings.ts";
import type { LoadedSnapshot, RowIndex } from "./load.ts";

/** Whether the lists and items of each character can give what the game's own roll gave it. */
export function checkCarried({ snapshot, rows }: LoadedSnapshot): Finding[] {
  const loot = new LootOdds(rows.lootList);
  const findings: Finding[] = [];
  const compare = (
    owner: string,
    carried: readonly CarriedItem[],
    level: number,
    lists: readonly CountedRef[],
    items: readonly CountedRef[],
    isDecided: (item: string) => boolean,
    /** Whoever owns an area has one of each key to it, whatever their lists say. */
    ownsKeys = false,
  ): void => {
    const counted = (refs: readonly CountedRef[]) =>
      refs.map(({ ref, count }) => ({ id: ref.id, count }));
    const possible = loot.rollAll(counted(lists), counted(items), level);
    const counts = new Map<string, number>();
    for (const { item, count } of carried) counts.set(item.id, (counts.get(item.id) ?? 0) + count);
    for (const item of new Set([...counts.keys(), ...possible.keys()])) {
      if (!isDecided(item)) continue;
      const count = counts.get(item) ?? 0;
      const { min, max } = possible.get(item) ?? { min: 0, max: 0 };
      const extra = ownsKeys && keys.has(item) ? 1 : 0;
      if (count >= min && count <= max + extra) continue;
      findings.push({
        rule: `carried ${owner.split(" ", 1)[0]}`,
        subject: `${owner}\n${level}\n${item}\n${count}`,
        message: `${owner} carries ${count} of item ${item} at level ${level}, possible are ${min} to ${max}`,
      });
    }
  };

  const keys = new Set(
    [...snapshot.doors, ...snapshot.containers].flatMap(
      ({ lock }) => lock?.keys.map(({ id }) => id) ?? [],
    ),
  );
  // An outfit takes the place of all armour.
  const besides = (outfit: readonly Ref[] | null) => (item: string) =>
    outfit === null || !rows.item.get(item)?.armor;

  for (const { id, facts, carries } of snapshot.characters) {
    // A definition without a race never appears.
    if (facts.race === null) continue;
    compare(`character ${id}`, carries, 1, facts.lootLists, facts.items, besides(null));
  }
  for (const { id, facts, carries, outfit, position } of snapshot.people) {
    const level = levelAt(rows, facts.level, position);
    compare(`person ${id}`, carries, level, facts.lootLists, facts.items, besides(outfit), true);
  }
  for (const { id, carries, additions, stages, respawns, level, position } of snapshot.spawners) {
    if (carries === null) continue;
    const [spawn] = [...stages, ...respawns].flatMap((group) => group.spawns);
    const character = spawn?.character ?? null;
    const facts: CharacterFacts | undefined =
      character === null ? undefined : rows.character.get(character.id)?.facts;
    if (facts === undefined) continue;
    const lists = [...facts.lootLists, ...(additions?.lootLists ?? [])];
    const items = [...facts.items, ...(additions?.items ?? [])];
    compare(
      `spawner ${id}`,
      carries,
      levelAt(rows, level, position),
      lists,
      items,
      besides(additions?.outfit ?? null),
    );
  }
  return findings;
}

/** `LevelValue.GetValue`: a level of its own, or that of the cell with an offset, and at least 1. */
function levelAt(rows: RowIndex, rule: LevelRule, { cell }: Position): number {
  const area = cell === null ? 1 : (rows.cell.get(cell.id)?.level ?? 1);
  return Math.max(rule.fromArea ? area + rule.offset : (rule.fixed ?? 1), 1);
}
