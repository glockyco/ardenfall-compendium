import type { Balance, LevelRule, Position } from "../../../contract/generated/snapshot.ts";
import type { RowIndex } from "../snapshot/load.ts";
import { balanceNumber } from "./checks.ts";

/** `LevelValue.GetValue`: a level of its own, or that of the cell with an offset, and at least 1. */
export function levelAt(rows: RowIndex, rule: LevelRule, { cell }: Position): number {
  return Math.max(rule.fromArea ? areaLevel(rows, cell) + rule.offset : fixedLevel(rule), 1);
}

/** The game counts an area without a cell of its own as level 1. */
function areaLevel(rows: RowIndex, cell: Position["cell"]): number {
  if (cell === null) return 1;
  const level = rows.cell.get(cell.id)?.level;
  if (level == null) throw new Error(`The export has no level for the cell ${cell.id}.`);
  return level;
}

function fixedLevel({ fixed }: LevelRule): number {
  if (fixed === null)
    throw new Error("The export has neither a level nor an area to take it from.");
  return fixed;
}

/** Which levels bring points: the first one, and after how many more they come again. */
export interface LevelTurns {
  readonly first: number;
  readonly each: number;
}
/**
 * `LevelUpUILayer.ShowNextLevel` opens the window for skills with every new level, and the one for attributes after it
 * when the level before was an even one.
 */
export const turnsOf = (isAttribute: boolean): LevelTurns =>
  isAttribute ? { first: 3, each: 2 } : { first: 2, each: 1 };

/**
 * How many points of a level one skill takes at most, and one that the player made a major skill. `ModifyStatsUI`
 * asks for these numbers when its window has `enableSkillUpgradeMaxDelta`, as that of a new level does.
 */
export const risesOf = (balance: Balance): { readonly skill: number; readonly major: number } => ({
  skill: balanceNumber(balance, "RPGBalanceLegacy.levelUpSkillMaxDelta"),
  major: balanceNumber(balance, "RPGBalanceLegacy.levelUpMajorSkillMaxDelta"),
});

interface Levels {
  readonly from: number;
  readonly to: number;
}
/** The part of all enemies that has to be within a range before a page says "most enemies" of it. */
const MOST = 3 / 4;

/** From the weakest to the strongest of some enemies, and the smallest range that holds most of them. */
export function levelsOf(enemies: readonly { readonly level: number; readonly count: number }[]): {
  all: Levels;
  most: Levels;
} {
  const levels = [...new Set(enemies.map(({ level }) => level))].sort((a, b) => a - b);
  const held = ({ from, to }: Levels) =>
    enemies.reduce((sum, { level, count }) => sum + (from <= level && level <= to ? count : 0), 0);
  const all = { from: levels[0]!, to: levels.at(-1)! };
  const enough = held(all) * MOST;
  const [most = all] = levels
    .flatMap((from) => levels.filter((to) => to >= from).map((to) => ({ from, to })))
    .filter((range) => held(range) >= enough)
    .sort((a, b) => a.to - a.from - (b.to - b.from) || held(b) - held(a));
  return { all, most };
}
