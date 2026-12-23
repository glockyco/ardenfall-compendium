using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

/// <summary>A definition that people, creatures and spawners share. Inherited values are resolved.</summary>
public sealed record Character
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required Ref? Parent { get; init; }
    public required CharacterFacts Facts { get; init; }
}

/// <summary>One individual that the world holds a record for.</summary>
public sealed record Person
{
    public required string Id { get; init; }

    /// <summary>The definition the individual starts from.</summary>
    public required Ref? Character { get; init; }

    public required CharacterFacts Facts { get; init; }

    /// <summary>Null for an individual that only a quest or another event brings into the world.</summary>
    public required Position? Position { get; init; }
}

public sealed record CharacterFacts
{
    public required string? Name { get; init; }

    /// <summary>True when the game draws the name from the race's name sets for each new game.</summary>
    public required bool RandomName { get; init; }

    public required Ref? Race { get; init; }
    public required string? Gender { get; init; }
    public required string? Age { get; init; }
    public required bool Humanoid { get; init; }
    public required bool Boss { get; init; }
    public required LevelRule Level { get; init; }
    public required double MaxHealth { get; init; }
    public required IReadOnlyList<StatValue> Attributes { get; init; }
    public required IReadOnlyList<Ref> MajorSkills { get; init; }
    public required double ExperienceOnKill { get; init; }
    public required double SimpleDamage { get; init; }
    public required double DamageMultiplier { get; init; }
    public required double PhysicalThreshold { get; init; }
    public required double MagicThreshold { get; init; }
    public required IReadOnlyList<Resistance> Resistances { get; init; }
    public required IReadOnlyList<Attack> Attacks { get; init; }
    public required IReadOnlyList<string> AbilityClasses { get; init; }
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }
    public required IReadOnlyList<Ref> Perks { get; init; }
    public required IReadOnlyList<Ref> Traits { get; init; }
    public required IReadOnlyList<Ref> Factions { get; init; }
    public required string? CrimeRole { get; init; }
    public required bool CanBePickpocketed { get; init; }

    /// <summary>What the character carries, with what its modules add.</summary>
    public required IReadOnlyList<CountedRef> LootLists { get; init; }

    public required IReadOnlyList<CountedRef> Items { get; init; }
    public required Ref? Shop { get; init; }
    public required IReadOnlyList<Ref> TeachesStats { get; init; }
    public required IReadOnlyList<TravelRoute> TravelRoutes { get; init; }
    public required IReadOnlyList<Ref> Dialogues { get; init; }
}

public sealed record StatValue
{
    public required Ref Stat { get; init; }
    public required int Value { get; init; }
}

/// <summary>The level of a thing: the area's level plus an offset, or a fixed number.</summary>
public sealed record LevelRule
{
    public required bool FromArea { get; init; }
    public required int Offset { get; init; }
    public required int? Fixed { get; init; }
}

public sealed record Resistance
{
    public required string DamageType { get; init; }
    public required string? DamageForm { get; init; }

    /// <summary>`magic` or `physical` when it covers only that origin.</summary>
    public required string? Origin { get; init; }

    public required ItemFilter? OnlyAgainst { get; init; }

    /// <summary>The game's own number. Negative values are weaknesses.</summary>
    public required double Amount { get; init; }
}

public sealed record Attack
{
    public required string AssetName { get; init; }
    public required string GameClass { get; init; }
    public required double? DamageMultiplier { get; init; }
    public required string? DamageType { get; init; }
    public required string? DamageForm { get; init; }
    public required double? PierceChance { get; init; }
    public required double? PiercePercent { get; init; }
    public required double? StunChance { get; init; }
    public required double? Range { get; init; }
    public required bool? CanBlock { get; init; }
    public required bool? CanParry { get; init; }
    public required IReadOnlyList<Ref> Effects { get; init; }
    public required Ref? Spell { get; init; }
}

public sealed record TravelRoute
{
    public required Ref Place { get; init; }
    public required int Cost { get; init; }
}

public sealed record Race
{
    public required string Id { get; init; }
    public required Ref? Parent { get; init; }
    public required string? Name { get; init; }
    public required string? ShortName { get; init; }
    public required IReadOnlyList<string> Groups { get; init; }
    public required string LifeMode { get; init; }
}

/// <summary>A race the player can choose, as the character creation offers it.</summary>
public sealed record PlayableRace
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Description { get; init; }
    public required Ref? Character { get; init; }
    public required IReadOnlyList<StatValue> SkillModifiers { get; init; }
}

public sealed record Stat
{
    public required string Id { get; init; }

    /// <summary>The id that the game's code compares with.</summary>
    public required string GameId { get; init; }

    public required bool IsAttribute { get; init; }
    public required string? Name { get; init; }
    public required string? ShortName { get; init; }
    public required string? Description { get; init; }
    public required string? LongDescription { get; init; }
    public required Icon? Icon { get; init; }
    public required IReadOnlyList<string> Affects { get; init; }
    public required IReadOnlyList<string> AffectsSkills { get; init; }
}

public sealed record Perk
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Description { get; init; }
    public required Icon? Icon { get; init; }
    public required IReadOnlyList<Requirement> Requirements { get; init; }
}

public sealed record Trait
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Description { get; init; }
    public required string? LongDescription { get; init; }
    public required Icon? Icon { get; init; }
    public required Requirement? Requirement { get; init; }
}

public sealed record Requirement
{
    public required string GameClass { get; init; }
    public required Ref? Subject { get; init; }
    public required int? Amount { get; init; }
}

public sealed record Faction
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Description { get; init; }
    public required Icon? Icon { get; init; }
    public required bool Joinable { get; init; }
    public required bool HasReputation { get; init; }
    public required IReadOnlyList<Ref> AlsoJoins { get; init; }
    public required IReadOnlyList<FactionStance> Stances { get; init; }
}

public sealed record FactionStance
{
    public required Ref Faction { get; init; }
    public required int Standing { get; init; }
    public required bool Enemy { get; init; }
}

/// <summary>The numbers the game's formulas use, under the game's own names.</summary>
public sealed record Balance
{
    public required IReadOnlyList<BalanceValue> Values { get; init; }

    /// <summary>Items every new character starts with.</summary>
    public required IReadOnlyList<CountedRef> StartingItems { get; init; }

    /// <summary>What a new character receives for a mark in a Demo save.</summary>
    public required IReadOnlyList<DemoReward> DemoRewards { get; init; }
}

/// <summary>One number, or both ends of a range that a stat interpolates.</summary>
public sealed record BalanceValue
{
    public required string Name { get; init; }
    public required IReadOnlyList<double> Values { get; init; }
}

public sealed record DemoReward
{
    public required string Mark { get; init; }
    public required CountedRef Item { get; init; }
}
