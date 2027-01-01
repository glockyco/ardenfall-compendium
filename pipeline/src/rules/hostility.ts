import type { CharacterFacts, Snapshot } from "../../../contract/generated/snapshot.ts";

type Row = Pick<CharacterFacts, "factions">;

/**
 * Whether someone attacks a new character on sight. `CharacterRelationshipController.GetAttackRelationship` asks each
 * of their factions, and `FactionInstance.IsTotalCharacterEnemy` whether it is an enemy of any faction of the other.
 * Wild beasts are enemies of every living humanoid, so the faction called Player alone doesn't tell.
 */
export function hostility({
  factions,
  characters,
}: Pick<Snapshot, "factions" | "characters">): (facts: Row) => boolean {
  const player = factions.find(({ name }) => name === "Player")?.id;
  if (player === undefined) throw new Error("The export has no faction of the player.");
  const belongsTo = (id: string) => (row: Row) => row.factions.some((one) => one.id === id);
  // The export has several characters to play as. What they share holds for every player.
  const players = characters.map(({ facts }) => facts).filter(belongsTo(player));
  const own = new Set([
    player,
    ...(players[0]?.factions ?? [])
      .map(({ id }) => id)
      .filter((id) => players.every(belongsTo(id))),
  ]);
  const enemies = new Set(
    factions
      .filter(({ stances }) => stances.some(({ faction, enemy }) => enemy && own.has(faction.id)))
      .map(({ id }) => id),
  );
  return (facts) => facts.factions.some(({ id }) => enemies.has(id));
}
