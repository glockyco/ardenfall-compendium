using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Demo;

/// <summary>Follows the level of each effect that grows with every use.</summary>
public sealed class RepeatedUsesReader : IReader<RepeatedUse>
{
    private const int MostUses = 10;

    public IEnumerable<RepeatedUse> Read(ReadingRun run)
    {
        foreach (var (id, item) in GameAssets.All<ItemData>())
        {
            foreach (var (effect, level) in Effects(item))
            {
                if (effect?.StatusEffect == null || effect.StackMode.type != StatusEffectData.StackModeType.AddLevel) continue;
                if (run.Ref(effect.StatusEffect, id, "LeveledStatusEffect.StatusEffect") is { } reference)
                    yield return new RepeatedUse
                    {
                        Item = id,
                        Effect = reference,
                        Levels = Levels(level, effect.StatusEffect.minLevel, effect.StackMode.addLevel, effect.StackMode.maxLevel),
                    };
            }
        }
    }

    private static IEnumerable<(LeveledStatusEffect? Effect, float Level)> Effects(ItemData item) => item switch
    {
        ThrowingPotionData potion => Plain(potion.areaOfEffect.Get()),
        ConsumableItemData consumable => Plain(consumable.statusEffects.Get()),
        MeleeItemData melee => Bleeding(melee.bleedStatusEffect.Get(), melee.bleedMultiplier.Get()),
        BowItemData bow => Bleeding(bow.bleedStatusEffect.Get(), bow.bleedMultiplier.Get()),
        ThrowingItemData thrown => Bleeding(thrown.bleedStatusEffect.Get(), thrown.bleedMultiplier.Get()),
        _ => Array.Empty<(LeveledStatusEffect?, float)>(),
    };

    private static IEnumerable<(LeveledStatusEffect? Effect, float Level)> Plain(IEnumerable<LeveledStatusEffect?>? effects) =>
        (effects ?? Array.Empty<LeveledStatusEffect?>()).Select(effect => (effect, effect?.Level ?? 0f));

    private static IEnumerable<(LeveledStatusEffect? Effect, float Level)> Bleeding(LeveledStatusEffect? effect, float multiplier) =>
        new[] { (effect, (effect?.Level ?? 0f) * multiplier) };

    /// <summary>
    /// `StatusEffectUtil.ApplyEffectInstance`. A later use adds its own number to the level and forgets the
    /// level it has itself. `StatusEffectInstance` never goes below the lowest level of the effect.
    /// </summary>
    /// <param name="highest">Without a limit when it isn't above 0.</param>
    public static IReadOnlyList<double> Levels(float first, float lowest, float added, float highest)
    {
        var levels = new List<double> { Math.Max(first, lowest) };
        while (levels.Count < MostUses && added != 0 && (highest <= 0 || levels[^1] < highest))
        {
            var next = levels[^1] + added;
            if (highest > 0) next = Math.Min(Math.Max(next, 0), highest);
            levels.Add(Math.Max(next, lowest));
        }

        return levels;
    }
}
