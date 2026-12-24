using System.Collections.Generic;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// An item sets one level for its spell and sometimes a second one, which the mana, the cooldown and some
/// effects take. They become the slots 0 and 1.
/// </summary>
internal static partial class Levels
{
    public const int Secondary = 1;

    public static LeveledValue Of(LeveledFloat value, int slot = 0) =>
        Create(slot, value.baseValue, value.perLevel, rounded: false);

    public static LeveledValue Of(LeveledInt value, int slot = 0) =>
        Create(slot, value.baseValue, value.perLevel, rounded: true);

    public static IReadOnlyList<double> Of(LeveledEnchantmentData enchantment) => new double[] { enchantment.level };

    public static LeveledRef? Ref(ReadingRun run, LeveledSpellData? spell, Ref owner, string member) =>
        spell != null && run.Ref(spell.spellData, owner, member) is { } reference
            ? new LeveledRef { Ref = reference, Levels = new double[] { spell.level, spell.GetSecondaryLevel() } }
            : null;

    /// <summary>`SlateSpellItem.GetSpellInstanceLevel` scales only the first level.</summary>
    public static IReadOnlyList<LevelSlot> Slots(SpellData spell) => new[] { Slot(0, scaled: true), Slot(Secondary, scaled: false) };

    /// <summary>`EquipItem.GetCalculatedEnchantmentLevel` always scales.</summary>
    public static IReadOnlyList<LevelSlot> Slots(EnchantmentData enchantment) => new[] { Slot(0, scaled: true) };

    public static LeveledEffect? Effect(
        ReadingRun run, LeveledLeveledStatusEffect? effect, Ref owner, string member) =>
        effect == null ? null : Effect(run, effect, 0, 0, owner, member);

    private static LevelSlot Slot(int slot, bool scaled) => new() { Slot = slot, Name = null, ScalesWithSkill = scaled };
}
