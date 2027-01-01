import type { Item, LeveledValue, SpellAction } from "../../../contract/generated/snapshot.ts";
import { growthBy, type Scale } from "../rules/scaling.ts";
import { IN_RAIN } from "../rules/unexported.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Bonus } from "./document.ts";
import { rounded4 } from "./growth.ts";

/** A level that an item gives an effect: a part that stays, and one that follows the character. */
interface Level {
  readonly fixed: number;
  readonly grown: number;
}

/** What an item adds to the attributes and skills of the one who wears, drinks or casts it. */
export function bonusesOf(
  { rows }: LoadedSnapshot,
  { potion, spell, equipment, consumeEffects }: Item,
  scales: { readonly potion: Scale; readonly enchantment: Scale; readonly spell: Scale | null },
): Bonus[] {
  const found: Bonus[] = [];
  const add = (
    effectId: string,
    level: Level,
    lifetime: number | null,
    scale: Scale | null,
    isInRain = false,
  ) => {
    const rain = IN_RAIN[effectId];
    if (rain) add(rain.effect, { fixed: rain.level, grown: 0 }, lifetime, null, true);
    for (const { stat, isFactor, amount } of rows.effect.get(effectId)?.statChanges ?? []) {
      const id = rows.stat.get(stat.id)?.gameId;
      const [fixed, grown] = [
        amount.base + amount.perLevel * level.fixed,
        amount.perLevel * level.grown,
      ].map(rounded4) as [number, number];
      // A factor works on what the character has, and what takes points away is no bonus.
      if (id === undefined || isFactor || fixed + grown <= 0) continue;
      found.push({
        stat: id,
        // `ModStatEffect` rounds up.
        points: growthBy(grown === 0 ? [fixed] : [fixed, grown], { round: "up" }),
        scale: grown === 0 ? null : scale,
        seconds: lifetime,
        isInRain,
      });
    }
  };
  if (potion?.drinkable)
    for (const { effect, level, lifetime } of potion.effects)
      add(effect.id, { fixed: 0, grown: level }, lifetime, scales.potion);
  // Food does the same for everyone.
  for (const { effect, level, lifetime } of consumeEffects)
    add(effect.id, { fixed: level, grown: 0 }, lifetime, null);

  const all = (
    actions: readonly SpellAction[],
    slots: readonly { slot: number; scalesWithSkill: boolean }[],
    levels: readonly number[],
    scale: Scale | null,
    isTimed: boolean,
  ) => {
    const scaled = new Set(slots.flatMap(({ slot, scalesWithSkill }) => (scalesWithSkill ? slot : []))); // prettier-ignore
    const levelOf = ({ slot, base, perLevel }: LeveledValue): Level => {
      const own = slot === null ? 0 : perLevel * (levels[slot] ?? 0);
      return slot !== null && scaled.has(slot) && scale !== null
        ? { fixed: base, grown: own }
        : { fixed: base + own, grown: 0 };
    };
    for (const { target, effects } of actions)
      if (target !== "target")
        for (const { effect, level, lifetime } of effects) {
          const { fixed, grown } = levelOf(lifetime);
          // A time that follows the character stands in the text of the item.
          add(effect.id, levelOf(level), isTimed && grown === 0 ? fixed : null, scale);
        }
  };
  const { attribute, skill } = scales.enchantment;
  for (const { enchantment } of [
    ...(equipment?.enchantments ?? []),
    ...(equipment?.builtInEnchantments ?? []),
  ]) {
    const row = rows.enchantment.get(enchantment.ref.id);
    // An item without the two does for everyone what its text says.
    const isSame = scales.enchantment.minimum === 0 && (attribute === null || skill === null);
    // What a hit sets off ends soon and is no bonus to plan with.
    const worn = (row?.actions ?? []).filter(({ trigger }) => trigger === null || !/hit|kill|block|attack/i.test(trigger)); // prettier-ignore
    all(worn, row?.slots ?? [], enchantment.levels, isSame ? null : scales.enchantment, false);
  }
  const cast = spell?.primary;
  const row = cast && rows.spell.get(cast.ref.id);
  if (cast && row)
    all(
      row.casts.map(({ action }) => action),
      row.slots,
      cast.levels,
      scales.spell,
      true,
    );
  return found;
}
