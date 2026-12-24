import type { CountedRef } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

/**
 * What a new character has. It is a copy of the definition of its race, so it carries what that one does,
 * and the character creation can add a list of its own. A player can pick any of the races.
 */
export function startingItems({ snapshot, rows }: LoadedSnapshot): CountedRef[] {
  const { playableRaces, balance } = snapshot;
  const worn = new Map<string, CountedRef>();
  for (const { character } of playableRaces) {
    for (const { item, count } of rows.character.get(character?.id ?? "")?.carries ?? [])
      worn.set(item.id, { ref: item, count });
  }
  return [...worn.values(), ...(balance.characterCreation.startingItems ?? [])];
}
