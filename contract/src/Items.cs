using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

public sealed record Item
{
    public required string Id { get; init; }

    /// <summary>The asset name. For matching rows across builds, never for readers.</summary>
    public required string AssetName { get; init; }

    /// <summary>The game class, such as `MeleeItemData`.</summary>
    public required string GameClass { get; init; }

    /// <summary>The item whose values this one inherits.</summary>
    public required Ref? Parent { get; init; }

    public required string? Name { get; init; }
    public required string? Description { get; init; }
    public required Icon? Icon { get; init; }
    public required Ref? Category { get; init; }
    public required IReadOnlyList<Ref> Tags { get; init; }
    public required int Value { get; init; }
    public required double Weight { get; init; }
    public required bool Stackable { get; init; }

    /// <summary>The game leaves the item out of its own lists.</summary>
    public required bool Hidden { get; init; }

    public required bool QuestItem { get; init; }
    public required bool Illegal { get; init; }

    /// <summary>The chance that a dead owner does not leave the item behind.</summary>
    public required double NotLootableChance { get; init; }

    public required Equipment? Equipment { get; init; }
    public required Weapon? Weapon { get; init; }
    public required Armor? Armor { get; init; }
    public required SpellItem? Spell { get; init; }
    public required Potion? Potion { get; init; }

    /// <summary>What eating or using the item applies.</summary>
    public required IReadOnlyList<AppliedEffect> ConsumeEffects { get; init; }

    public required Book? Book { get; init; }
    public required RepairKit? RepairKit { get; init; }

    /// <summary>The recipe that reading the item teaches.</summary>
    public required Ref? TeachesRecipe { get; init; }
}

public sealed record Equipment
{
    public required IReadOnlyList<string> Slots { get; init; }
    public required bool UsesAllSlots { get; init; }
    public required bool TwoHanded { get; init; }
    public required Ref? Skill { get; init; }
    public required int MinimumSkill { get; init; }

    /// <summary>Uses before the item breaks, or null when it never does.</summary>
    public required int? Durability { get; init; }

    public required IReadOnlyList<LeveledRef> Enchantments { get; init; }
    public required IReadOnlyList<LeveledRef> BuiltInEnchantments { get; init; }

    /// <summary>What the enchantments add to the item's value.</summary>
    public required int EnchantedCost { get; init; }
}

/// <summary>A melee weapon, a bow, an arrow or a thrown weapon. A member is null where the game class has no such field.</summary>
public sealed record Weapon
{
    public required WeaponKind Kind { get; init; }
    public required double Damage { get; init; }
    public required Ref? Attribute { get; init; }
    public required double? HeavyAttackMultiplier { get; init; }
    public required double? CriticalChance { get; init; }
    public required double? CriticalMultiplier { get; init; }
    public required double? StunChance { get; init; }
    public required double? StealthStunChance { get; init; }
    public required double? StealthMultiplier { get; init; }
    public required double? BleedChance { get; init; }
    public required double? BleedMultiplier { get; init; }
    public required AppliedEffect? BleedEffect { get; init; }
    public required double? PierceChance { get; init; }
    public required double? PiercePercent { get; init; }
    public required double? StaggerMultiplier { get; init; }
    public required double? Knockback { get; init; }
    public required double? HeavyKnockback { get; init; }
    public required double? SpeedMultiplier { get; init; }
    public required bool? CanBlock { get; init; }
    public required bool? CanParry { get; init; }
    public required double? FalloffDistance { get; init; }
    public required double? Falloff { get; init; }

    /// <summary>The chance that a shot arrow or thrown weapon can be picked up again.</summary>
    public required double? RecoverChance { get; init; }
}

public enum WeaponKind
{
    Melee,
    Bow,
    Arrow,
    Thrown,
}

public sealed record Armor
{
    public required double PhysicalRating { get; init; }
    public required double MagicRating { get; init; }
    public required double AddedMana { get; init; }
    public required Ref? Attribute { get; init; }
}

public sealed record SpellItem
{
    public required SpellItemKind Kind { get; init; }
    public required LeveledRef? Primary { get; init; }
    public required LeveledRef? Secondary { get; init; }
    public required double ManaCost { get; init; }
    public required double Cooldown { get; init; }

    /// <summary>The game's own subtype of a slate, such as a scroll. Null for a staff.</summary>
    public required string? SlateType { get; init; }

    public required int MinimumSkill { get; init; }
    public required int? Durability { get; init; }
}

public enum SpellItemKind
{
    Slate,
    Stave,
}

public sealed record Potion
{
    public required bool Drinkable { get; init; }
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }

    /// <summary>In metres, for a thrown potion.</summary>
    public required double Radius { get; init; }
}

public sealed record Book
{
    /// <summary>The sections in reading order, with the game's markup.</summary>
    public required IReadOnlyList<BookSection> Sections { get; init; }

    public required string? ImageSha256 { get; init; }
    public required Ref? GainedStat { get; init; }
    public required int GainedStatAmount { get; init; }
}

public sealed record BookSection
{
    public required string? Title { get; init; }
    public required string Text { get; init; }
}

public sealed record RepairKit
{
    public required int AddedDurability { get; init; }
    public required double AddedPercent { get; init; }
    public required double AddedPerSkill { get; init; }
    public required double MultiplierPerSkill { get; init; }
    public required int Uses { get; init; }
}

public sealed record ItemCategory
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required Icon? Icon { get; init; }
}

public sealed record ItemTag
{
    public required string Id { get; init; }
    public required string? Name { get; init; }

    /// <summary>The game's own grouping of tags, such as ingredient properties.</summary>
    public required string TagType { get; init; }
}

/// <summary>A spell or enchantment with the values of its four level slots.</summary>
public sealed record LeveledRef
{
    public required Ref Ref { get; init; }
    public required IReadOnlyList<double> Levels { get; init; }
}

public sealed record AppliedEffect
{
    public required Ref Effect { get; init; }
    public required double Level { get; init; }

    /// <summary>In seconds.</summary>
    public required double Lifetime { get; init; }

    public required Stacking Stacking { get; init; }
}

public sealed record Stacking
{
    public required string Type { get; init; }
    public required double Factor { get; init; }

    /// <summary>Null when the game sets no limit.</summary>
    public required double? MaxLevel { get; init; }
}

public sealed record CountedRef
{
    public required Ref Ref { get; init; }
    public required int Count { get; init; }
}

/// <summary>A list the game rolls items from.</summary>
public sealed record LootList
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required IReadOnlyList<LootGroup> Groups { get; init; }
}

public sealed record LootGroup
{
    /// <summary>True takes every entry once and ignores weights. False draws by weight, with replacement.</summary>
    public required bool TakesAll { get; init; }

    public required int MinDraws { get; init; }
    public required int MaxDraws { get; init; }
    public required IReadOnlyList<LootEntry> Entries { get; init; }
}

/// <summary>Yields an item, another list or nested groups. All three are empty for a draw that yields nothing.</summary>
public sealed record LootEntry
{
    public required Ref? Item { get; init; }
    public required Ref? List { get; init; }
    public required IReadOnlyList<LootGroup> Groups { get; init; }
    public required int MinCount { get; init; }
    public required int MaxCount { get; init; }

    /// <summary>The weight when no level range applies.</summary>
    public required int Weight { get; init; }

    /// <summary>In the game's order, which decides between overlapping ranges.</summary>
    public required IReadOnlyList<WeightRange>? WeightsByLevel { get; init; }
}

public sealed record WeightRange
{
    public required int From { get; init; }
    public required int To { get; init; }
    public required double Weight { get; init; }
}

public sealed record Shop
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required int Level { get; init; }
    public required int Gold { get; init; }

    /// <summary>In game seconds. Null uses the balance default.</summary>
    public required double? GoldRefresh { get; init; }

    public required bool BuysIllegalItems { get; init; }

    /// <summary>The item filters the shop trades at full price.</summary>
    public required IReadOnlyList<ItemFilter> Trades { get; init; }

    public required IReadOnlyList<ShopStock> Stock { get; init; }
    public required IReadOnlyList<Ref> Discounts { get; init; }
}

public sealed record ShopStock
{
    /// <summary>The id that dialogue uses to switch this stock on or off.</summary>
    public required string? SwitchId { get; init; }

    public required bool EnabledAtStart { get; init; }
    public required double? Refresh { get; init; }
    public required IReadOnlyList<CountedRef> Lists { get; init; }
    public required IReadOnlyList<CountedRef> Items { get; init; }
}

/// <summary>Matches an item by itself or by an item it inherits from. Without entries it matches everything.</summary>
public sealed record ItemFilter
{
    /// <summary>When not empty, only these pass.</summary>
    public required IReadOnlyList<Ref> Only { get; init; }

    /// <summary>These never pass.</summary>
    public required IReadOnlyList<Ref> Except { get; init; }
}

public sealed record TradeDiscount
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required double ValueMultiplier { get; init; }
    public required bool AppliesToBuying { get; init; }
    public required bool AppliesToSelling { get; init; }
    public required bool Everywhere { get; init; }
    public required bool AlwaysActive { get; init; }
    public required double? Duration { get; init; }
    public required ItemFilter? Items { get; init; }
    public required IReadOnlyList<Check> Conditions { get; init; }
}

public sealed record Recipe
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required string? Name { get; init; }

    /// <summary>The tab of the crafting window, such as alchemy or cooking.</summary>
    public required string Tab { get; init; }

    public required int? MinimumSkill { get; init; }
    public required IReadOnlyList<RecipeProduct> Products { get; init; }
    public required IReadOnlyList<RecipeIngredient> Ingredients { get; init; }
    public required bool KnownAtStart { get; init; }
}

public sealed record RecipeProduct
{
    public required Ref Item { get; init; }
    public required int MinimumSkill { get; init; }
}

/// <summary>Asks for one item or for any item with a tag.</summary>
public sealed record RecipeIngredient
{
    public required Ref? Item { get; init; }
    public required Ref? Tag { get; init; }
    public required int Count { get; init; }
}
