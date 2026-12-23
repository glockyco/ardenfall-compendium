using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

public sealed record Spell
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required Icon? Icon { get; init; }
    public required Ref? Skill { get; init; }
    public required bool Illegal { get; init; }
    public required IReadOnlyList<LevelSlot> Slots { get; init; }
    public required IReadOnlyList<SpellCast> Casts { get; init; }
}

/// <summary>One of the four values an item sets for its spell or enchantment.</summary>
public sealed record LevelSlot
{
    public required int Slot { get; init; }
    public required string? Name { get; init; }
    public required bool ScalesWithSkill { get; init; }
}

public sealed record SpellCast
{
    /// <summary>Primary or secondary.</summary>
    public required string Input { get; init; }

    public required IReadOnlyList<SpellAction> Actions { get; init; }
}

/// <summary>What a spell or enchantment does. A member is null where the game class has no such value.</summary>
public sealed record SpellAction
{
    public required string GameClass { get; init; }
    public required LeveledValue? Damage { get; init; }
    public required string? DamageType { get; init; }
    public required string? DamageForm { get; init; }

    /// <summary>In metres.</summary>
    public required LeveledValue? Radius { get; init; }

    /// <summary>In seconds.</summary>
    public required LeveledValue? Lifetime { get; init; }

    public required IReadOnlyList<LeveledEffect> Effects { get; init; }

    /// <summary>The creature that a summoning creates.</summary>
    public required Ref? Summons { get; init; }

    public required LeveledValue? SummonLevel { get; init; }
}

public sealed record LeveledEffect
{
    public required Ref Effect { get; init; }
    public required LeveledValue Level { get; init; }
    public required LeveledValue Lifetime { get; init; }
    public required Stacking Stacking { get; init; }
}

/// <summary>`Base + PerLevel * level`, where the level is what the item sets for the slot.</summary>
public sealed record LeveledValue
{
    /// <summary>The level slot that the value reads, or null for a constant.</summary>
    public required int? Slot { get; init; }

    public required double Base { get; init; }
    public required double PerLevel { get; init; }
}

public sealed record Effect
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required Icon? Icon { get; init; }
    public required bool Hostile { get; init; }
    public required bool Negative { get; init; }
    public required bool Disease { get; init; }

    /// <summary>Alive, undead or not living.</summary>
    public required IReadOnlyList<string> AppliesTo { get; init; }

    public required IReadOnlyList<string> ActionClasses { get; init; }

    /// <summary>Effects that this one strengthens or weakens.</summary>
    public required IReadOnlyList<EffectChange> Changes { get; init; }
}

public sealed record EffectChange
{
    public required Ref Effect { get; init; }
    public required LeveledValue Multiplier { get; init; }
    public required LeveledValue Added { get; init; }
}

public sealed record Enchantment
{
    public required string Id { get; init; }
    public required string? Name { get; init; }

    /// <summary>The name pattern the game gives an enchanted item.</summary>
    public required string? ItemNamePattern { get; init; }

    public required Icon? Icon { get; init; }
    public required IReadOnlyList<LevelSlot> Slots { get; init; }
    public required IReadOnlyList<SpellAction> Actions { get; init; }
}
