using System.Collections.Generic;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal static partial class Levels
{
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

    private static LeveledValue Of(LeveledFloat value, int slot) =>
        Create(slot, value.baseValue, value.perLevel, rounded: false);
}
