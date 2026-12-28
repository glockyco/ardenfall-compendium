import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { StateDocument } from "./document.ts";
import { shownText } from "./text.ts";

/**
 * The effects that someone can have without choosing them, by id: what the world does to a player, what weapons and
 * spells do to an enemy, and what some creatures have from the start. The code of the game puts most of them on a
 * character, so the export can't tell which ones a player meets.
 */
export const STATES: readonly string[] = [
  "b402afcfb3eaf024eac3764a6b13a83c.11400000", // Fire
  "e06bca8e279174545b228dbda3252896.11400000", // Frost
  "ed0902c53eaabb443b669f0d92465dde.11400000", // Shock
  "38c9f48b4ba2e6c4399615d2ad8a573f.11400000", // Poison
  "d1c1d9575621f51488defa10a8403937.11400000", // Bleeding
  "4726a3b8617549942a9ad8e0c8fc33a2.11400000", // Stunned
  "485caff76b16d13448cf628cfe5ac58f.11400000", // Blind
  "75c74d52f81a7444eb887d33d532cd5b.11400000", // Wet
  "9ebf130d55cb0b148b7a3dd9fa95d4b5.11400000", // Dirty
  "df51e587cf5149a47b8a6f93314a8c3c.11400000", // Overburdened
  "a545680e6c2fc6e43beafe0a79ce2f39.11400000", // Exhausted
  "70e69ed98295f664f9f499e6db799491.11400000", // Bubble Dew
  "785d912034ad5a7418f958d6b2d559b8.11400000", // Well Rested
  "afd93fcff5f144b43b21dd7d93a2c409.11400000", // Burning
  "9c3a03fe726df814f9ed285a3dc7de7a.11400000", // Enforced
  "fbf55c2110c8bb24e90b465b84a1b85b.11400000", // Weakened
];

export function publishStates({ rows }: Pick<LoadedSnapshot, "rows">): StateDocument[] {
  const effects = STATES.map((id) => {
    const effect = rows.effect.get(id);
    const name = shownText(effect?.name ?? null);
    if (effect === undefined || name === null || effect.icon === null)
      throw new Error(`The effect ${id} has lost its name or its icon.`);
    return { ...effect, name, icon: effect.icon };
  });
  const names = new Map(effects.map(({ id, name }) => [id, name]));
  return effects
    .map(({ name, icon, changes }) => ({
      name,
      icon,
      // `StatusEffectData.modifyStatusEffects` multiplies the level of the other effect, and 0 ends it.
      ends: changes
        .filter(({ added, multiplier }) =>
          [added, multiplier].every(({ base, perLevel }) => base === 0 && perLevel === 0),
        )
        .flatMap(({ effect }) => names.get(effect.id) ?? [])
        .sort(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}
