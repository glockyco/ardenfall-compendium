import type {
  Item,
  LeveledEffect,
  LeveledValue,
  SpellAction,
  Tooltip,
} from "../../../contract/generated/snapshot.ts";
import { roundHalfToEven } from "../rules/rounding.ts";
import { isRecord, isRef, type RowIndex } from "./load.ts";

/** Members whose numbers and texts are identities or positions, not facts a tooltip can show. */
const NO_FACT = new Set([
  "id",
  "parent",
  "slot",
  "assetName",
  "gameClass",
  "icon",
  "sha256",
  "imageSha256",
]);

/**
 * Every number a row states at the given levels, with the numbers of the spells, enchantments and
 * effects it applies at the levels it applies them with. `levels` holds one value for each slot.
 */
export function factNumbers(rows: RowIndex, row: unknown, levels: readonly number[]): Set<number> {
  const numbers = new Set<number>();
  const open = new Set<unknown>();

  const visitRow = (target: unknown, targetLevels: readonly number[]): void => {
    // Effects can name each other.
    if (!isRecord(target) || open.has(target)) return;
    open.add(target);
    // `StatusEffectData.GetTooltip` raises the level to the effect's minimum.
    const minimum = typeof target.minLevel === "number" ? target.minLevel : -Infinity;
    const raised = targetLevels.map((level) => Math.max(level, minimum));
    for (const level of raised) numbers.add(level);
    const read = readClasses(target);

    const visit = (value: unknown): void => {
      if (typeof value === "number") numbers.add(value);
      else if (typeof value === "string") {
        for (const shown of shownNumbers(value)) numbers.add(shown);
      } else if (Array.isArray(value)) value.forEach(visit);
      else if (isLeveled(value)) {
        const number = valueAt(value, raised);
        if (number !== null) numbers.add(number);
      } else if (isTooltip(value)) {
        visitTooltip(value);
      } else if (isRecord(value) && !isRef(value)) {
        if (isRef(value.ref) && Array.isArray(value.levels)) {
          visitRow(rows[value.ref.kind].get(value.ref.id), levelsAt(value.levels, raised));
        }
        if (isRef(value.effect)) visitEffect(value.effect.id, value.level, 1);
        const split = isProjectiles(value) ? visitProjectiles(value) : null;
        for (const [key, entry] of Object.entries(value)) {
          if (!NO_FACT.has(key) && !split?.has(key)) visit(entry);
        }
      }
    };
    const visitEffect = (id: string, level: unknown, share: number): void =>
      visitRow(
        rows.effect.get(id),
        levelsAt([level], raised).map((applied) => applied * share),
      );
    /**
     * `ProjectileSpellEffect.GetSubTooltips` shows what one projectile does. Returns the members that
     * this has read.
     */
    const visitProjectiles = ({
      projectiles,
      eachProjectile,
      damage,
      effects,
    }: Projectiles): Set<string> => {
      const share = eachProjectile === true ? 1 : 1 / (valueAt(projectiles, raised) ?? 1);
      const all = damage === null ? null : valueAt(damage, raised);
      if (all !== null) numbers.add(all * share);
      for (const { effect, level, lifetime } of effects) {
        visitEffect(effect.id, level, share);
        visit(lifetime);
      }
      return new Set(["damage", "effects"]);
    };
    /**
     * The values of a tooltip are read apart from the facts. Where the row has facts for a class,
     * the shown number has to be among them, or a wrong fact would pass on the tooltip's word.
     */
    const visitTooltip = (tooltip: Tooltip): void => {
      visit(tooltip.text);
      for (const { member, value } of tooltip.values ?? []) {
        if (!read.has(member.slice(0, member.lastIndexOf(".")))) visit(value);
      }
    };

    visit(target);
    open.delete(target);
  };

  visitRow(row, levels);
  return numbers;
}

/** The classes of a spell's or enchantment's actions that have facts besides their tooltip. */
function readClasses(row: Record<string, unknown>): Set<string> {
  const actions = [
    ...(Array.isArray(row.actions) ? row.actions : []),
    ...(Array.isArray(row.casts) ? row.casts.map((cast) => cast.action) : []),
  ];
  return new Set(
    actions
      .filter((action) => isRecord(action) && Object.values(action).some(isLeveled))
      .map((action) => action.gameClass),
  );
}

/** The numbers of an item, with those the game computes from them before it shows them. */
export function itemNumbers(rows: RowIndex, item: Item): Set<number> {
  const numbers = factNumbers(rows, item, []);
  // `MeleeItem.GetItemStatInfos` shows the damage of a heavy attack.
  if (item.weapon !== null && item.weapon.heavyAttackMultiplier !== null) {
    numbers.add(item.weapon.damage * item.weapon.heavyAttackMultiplier);
  }
  if (item.equipment?.enchantedCost != null && item.equipment.enchantments.length > 0) {
    // `EquipItem.GetFullItemMoneyValue`
    numbers.add(item.value + item.equipment.enchantedCost);
  }
  // Clothes say how much people of a faction mind them, which their tags hold.
  for (const { id } of item.tags)
    for (const { amount } of rows.itemTag.get(id)?.reputation ?? []) numbers.add(amount);
  // A recipe shows the tooltip of what it makes.
  const recipe = item.teachesRecipe === null ? undefined : rows.recipe.get(item.teachesRecipe.id);
  if (recipe !== undefined) {
    for (const number of factNumbers(rows, recipe, [])) numbers.add(number);
    for (const product of recipe.products) {
      const made = rows.item.get(product.item.id);
      if (made === undefined || made === item) continue;
      for (const number of factNumbers(rows, made, [])) numbers.add(number);
    }
  }
  return numbers;
}

type Projectiles = Pick<SpellAction, "damage" | "eachProjectile"> & {
  projectiles: LeveledValue;
  effects: readonly LeveledEffect[];
};

/** An action whose projectiles share its damage and the levels of its effects, or each have all of them. */
function isProjectiles(value: Record<string, unknown>): value is Projectiles {
  return isLeveled(value.projectiles) && Array.isArray(value.effects);
}

function isLeveled(value: unknown): value is LeveledValue {
  return isRecord(value) && "slot" in value && "base" in value && "perLevel" in value;
}

function isTooltip(value: unknown): value is Tooltip {
  return isRecord(value) && Array.isArray(value.values) && "text" in value;
}

/** `LeveledFloat.GetValue` or `LeveledInt.GetValue`. Null when no level is given for the slot. */
export function valueAt(value: LeveledValue, levels: readonly number[]): number | null {
  const level = value.slot === null || value.perLevel === 0 ? 0 : levels[value.slot];
  if (level === undefined) return null;
  const number = value.base + value.perLevel * level;
  return value.rounded ? roundHalfToEven(number) : number;
}

function levelsAt(values: readonly unknown[], levels: readonly number[]): number[] {
  return values.flatMap((value) => {
    const level = isLeveled(value) ? valueAt(value, levels) : value;
    return typeof level === "number" ? [level] : [];
  });
}

/** The text without the game's markup. */
export function plainText(text: string): string {
  return text.replace(/<[^<>]*>/g, "");
}

/** The numbers a player reads in a text. A place such as `{0}` that nothing filled is none. */
export function shownNumbers(text: string): number[] {
  return [
    ...plainText(text)
      .replace(/\{\d+\}/g, "")
      .matchAll(/\d+(?:\.\d+)?/g),
  ].map((match) => Number(match[0]));
}

/**
 * Whether a shown number can stand for a fact. `StringTooltip.GetValueFromField` shows a value as it
 * is, as a percentage, as the percentage it adds or takes away, or without its sign. It rounds to
 * whole numbers, tenths or hundredths, and a mana cost loses its fraction.
 */
export function shows(facts: ReadonlySet<number>, shown: number): boolean {
  const decimals = String(shown).split(".")[1]?.length ?? 0;
  const tolerance = 0.5 * 10 ** -decimals + 1e-4;
  for (const fact of facts) {
    for (const form of [fact, fact * 100, (1 - fact) * 100, fact * 100 - 100]) {
      if (Math.abs(Math.abs(form) - shown) <= tolerance) return true;
    }
    if (Math.trunc(Math.abs(fact)) === shown) return true;
  }
  return false;
}
