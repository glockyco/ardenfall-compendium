using System.Collections.Generic;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Reads the values that depend on the levels of a spell, enchantment or effect.
/// </summary>
internal static class Levels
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

    /// <summary>A value without a slot of its own reads slot 0, as `SpellLevelSet.Level` does.</summary>
    public static LeveledValue Of(LeveledFloat value) => Of(value, value is SlotLeveledFloat slotted ? slotted.slot : 0);

    public static LeveledValue Of(LeveledInt value) =>
        Create(value is SlotLeveledInt slotted ? slotted.slot : 0, value.baseValue, value.perLevel, rounded: true);

    public static IReadOnlyList<double> Of(SpellLevels levels) =>
        new double[] { levels[0], levels[1], levels[2], levels[3] };

    public static IReadOnlyList<double> Of(LeveledEnchantmentData enchantment) => Of(enchantment.Levels);

    public static LeveledRef? Ref(ReadingRun run, LeveledSpellData? spell, Ref owner, string member) =>
        spell != null && run.Ref(spell.spellData, owner, member) is { } reference
            ? new LeveledRef { Ref = reference, Levels = Of(spell.Levels) }
            : null;

    public static IReadOnlyList<LevelSlot> Slots(ILevelSlotSource source)
    {
        var slots = new List<LevelSlot>();
        for (var slot = 0; slot < 4; slot++)
        {
            if (!source.IsLevelSlotEnabled(slot)) continue;
            slots.Add(new LevelSlot
            {
                Slot = slot,
                Name = source.GetLevelSlotName(slot),
                ScalesWithSkill = source.IsLevelSlotScaled(slot),
            });
        }

        return slots;
    }

    public static LeveledEffect? Effect(
        ReadingRun run, SlotLeveledStatusEffect? effect, Ref owner, string member) =>
        effect == null
            ? null
            : Effect(
                run,
                effect,
                Members.Field<int>(effect, "levelSlot"),
                Members.Field<int>(effect, "lifetimeSlot"),
                owner,
                member);

    public static LeveledValue Of(LeveledFloat value, int slot) =>
        Create(slot, value.baseValue, value.perLevel, rounded: false);

    private static LeveledValue Create(int slot, double baseValue, double perLevel, bool rounded) => new()
    {
        Slot = perLevel == 0 ? null : slot,
        Base = baseValue,
        PerLevel = perLevel,
        Rounded = rounded,
    };
}
