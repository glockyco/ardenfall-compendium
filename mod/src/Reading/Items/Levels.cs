using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Reads the values that depend on the levels of a spell, enchantment or effect. Each game picks the slot of a
/// value in its own way.
/// </summary>
internal static partial class Levels
{
    public static LeveledValue Constant(double value) => Create(0, value, 0, rounded: false);

    public static LeveledEffect? Effect(
        ReadingRun run, LeveledLeveledStatusEffect effect, int levelSlot, int lifetimeSlot, Ref owner, string member) =>
        run.Ref(effect.StatusEffect, owner, member) is { } reference
            ? new LeveledEffect
            {
                Effect = reference,
                Level = Of(effect.Level, levelSlot),
                Lifetime = Of(effect.Lifetime, lifetimeSlot),
                Stacking = Values.Stacking(effect.StackMode),
            }
            : null;

    private static LeveledValue Create(int slot, double baseValue, double perLevel, bool rounded) => new()
    {
        Slot = perLevel == 0 ? null : slot,
        Base = baseValue,
        PerLevel = perLevel,
        Rounded = rounded,
    };
}
