import type { Balance, CharacterFacts } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";
import { balanceNumber } from "./checks.ts";

/**
 * The skill that everyone but the player has at a level, the same in all skills. `CharacterStatsController` takes it
 * from `RPGCalculations.CalcValueLvl`.
 */
export function skillAt(balance: Balance, level: number): number {
  const of = (name: string) => balanceNumber(balance, name);
  const base = of("RPGBalanceLegacy.autoSkillNPCBase");
  const each = of("RPGBalanceLegacy.autoSkillNPCMultPerLvl");
  return Math.ceil(Math.fround(Math.min(base + each * level, of("RPGBalance.skillLevelCap"))));
}

/**
 * What everyone but the player has of an attribute at a level, by its id in the code. After
 * `RPGCalculations.ApplyAutoAttributeLeveling`, every second level adds a point to the best two in turn.
 */
export function attributeAt(
  rows: RowIndex,
  { attributes }: Pick<CharacterFacts, "attributes">,
  id: string,
  level: number,
): number {
  const all = attributes.map(({ stat, value }) => ({ id: rows.stat.get(stat.id)?.gameId, value }));
  const own = all.find((one) => one.id === id);
  if (own === undefined) throw new Error(`The export has no attribute ${id} for a character.`);
  const added = Math.max(0, Math.floor((level - 1) / 2));
  const at = all.toSorted((a, b) => b.value - a.value).indexOf(own);
  return own.value + (at > 1 ? 0 : Math.floor((added + 1 - at) / 2));
}
