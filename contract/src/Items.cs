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

    /// <summary>
    /// The name as the asset holds it. A recipe's name is a pattern with `{0}` for the name of the recipe
    /// that it teaches. The word `base` or `placeholder` usually marks a prototype that other items inherit
    /// from. It proves nothing alone, because some characters, containers and quests refer to such items.
    /// </summary>
    public required string? Name { get; init; }

    public required string? Description { get; init; }

    /// <summary>What an inventory slot shows. Spells and potions use the icon of their spell or first effect.</summary>
    public required Icon? Icon { get; init; }

    public required Ref? Category { get; init; }
    public required IReadOnlyList<Ref> Tags { get; init; }

    /// <summary>In gold, before trade prices. An item with entries in `Equipment.Enchantments` adds `EnchantedCost`.</summary>
    public required int Value { get; init; }
    public required double Weight { get; init; }
    public required bool Stackable { get; init; }

    /// <summary>The game leaves the item out of its own lists.</summary>
    public required bool Hidden { get; init; }

    public required bool QuestItem { get; init; }
    public required bool Illegal { get; init; }

    /// <summary>The chance, from 0 to 1, that a dead owner does not leave the item behind.</summary>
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

    /// <summary>True fills every slot at once. False fills one of them.</summary>
    public required bool UsesAllSlots { get; init; }

    public required bool TwoHanded { get; init; }

    /// <summary>The skill that `MinimumSkill` asks for. Null when the item asks for none.</summary>
    public required Ref? Skill { get; init; }

    public required int? MinimumSkill { get; init; }

    /// <summary>
    /// The item's durability points, or null when it never breaks. Each use takes the points that the
    /// balance sets for the kind of item, such as `meleeDurabilityRemoveVal`.
    /// </summary>
    public required int? Durability { get; init; }

    public required IReadOnlyList<ItemEnchantment> Enchantments { get; init; }

    /// <summary>These don't count as an enchantment for the item's value.</summary>
    public required IReadOnlyList<ItemEnchantment> BuiltInEnchantments { get; init; }

    /// <summary>What an item with entries in `Enchantments` is worth on top of its value.</summary>
    public required int EnchantedCost { get; init; }
}

public sealed record ItemEnchantment
{
    public required LeveledRef Enchantment { get; init; }

    /// <summary>The item's tooltip leaves the enchantment out.</summary>
    public required bool Hidden { get; init; }

    /// <summary>The item takes the enchantment's `ItemNamePattern`. The first visible one that does wins.</summary>
    public required bool ChangesName { get; init; }
}

/// <summary>
/// A melee weapon, a bow, an arrow or a thrown weapon. A member is null where the game class has no such
/// field. Chances go from 0 to 1. A shot deals the damage of the bow plus that of the arrow.
/// </summary>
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

    /// <summary>Multiplies the level of `BleedEffect`.</summary>
    public required double? BleedMultiplier { get; init; }

    public required AppliedEffect? BleedEffect { get; init; }
    public required double? PierceChance { get; init; }

    /// <summary>The share of the target's armour, from 0 to 1, that a piercing hit ignores.</summary>
    public required double? PiercePercent { get; init; }

    public required double? StaggerMultiplier { get; init; }
    public required double? Knockback { get; init; }
    public required double? HeavyKnockback { get; init; }
    public required double? SpeedMultiplier { get; init; }
    public required bool? CanBlock { get; init; }
    public required bool? CanParry { get; init; }

    /// <summary>The distance in metres at which a player's damage starts to fall.</summary>
    public required double? FalloffDistance { get; init; }

    /// <summary>The metres after `FalloffDistance` until no damage is left. A negative number means that damage never falls.</summary>
    public required double? Falloff { get; init; }

    /// <summary>The chance that an arrow or thrown weapon can be picked up where it lands.</summary>
    public required double? RecoverChance { get; init; }

    /// <summary>The chance that an arrow or thrown weapon ends up in the inventory of the character it hits.</summary>
    public required double? StaysInTargetChance { get; init; }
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

    /// <summary>For one cast, whatever the level.</summary>
    public required double ManaCost { get; init; }

    /// <summary>In seconds.</summary>
    public required double Cooldown { get; init; }

    /// <summary>`Slate` or `Scroll`, which one cast uses up. Null for a stave.</summary>
    public required string? SlateType { get; init; }

    /// <summary>
    /// The level that a slate needs in the skill of its spell. Null for a scroll, which needs none, and for
    /// a stave, whose `Equipment` holds it.
    /// </summary>
    public required int? MinimumSkill { get; init; }

    /// <summary>As in `Equipment`, which holds it for a stave. Null when a slate never breaks.</summary>
    public required int? Durability { get; init; }
}

public enum SpellItemKind
{
    Slate,
    Stave,
}

public sealed record Potion
{
    /// <summary>True is drunk and false is thrown.</summary>
    public required bool Drinkable { get; init; }

    /// <summary>With the levels before the drinker's or thrower's alchemy skill raises them.</summary>
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }

    /// <summary>In metres, for a thrown potion. 0 affects only the character it hits.</summary>
    public required double Radius { get; init; }

    /// <summary>The asset name of the element that it spreads where it lands, which can destroy `Vines`.</summary>
    public required string? Element { get; init; }
}

public sealed record Book
{
    /// <summary>What the reader sees, with the game's markup. `&lt;page&gt;` starts a new page.</summary>
    public required string? Text { get; init; }

    /// <summary>The picture on a single page. Null for a bound book, which shows none.</summary>
    public required string? ImageSha256 { get; init; }

    /// <summary>The stat that reading the book to its end raises once.</summary>
    public required Ref? GainedStat { get; init; }

    public required int? GainedStatAmount { get; init; }
}

/// <summary>
/// One use restores this share of an item's durability, up to all of it:
/// `(AddedDurability / durability + AddedShare) * (BaseMultiplier + SkillMultiplier * skill / 100)`.
/// The skill is the one the repaired item asks for.
/// </summary>
public sealed record RepairKit
{
    public required int AddedDurability { get; init; }
    public required double AddedShare { get; init; }
    public required double BaseMultiplier { get; init; }
    public required double SkillMultiplier { get; init; }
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

    /// <summary>In seconds. -1 has no end.</summary>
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

/// <summary>A list the game rolls items from. Every group yields its items.</summary>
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

/// <summary>
/// Yields an item, another list or nested groups. All three are empty for a draw that yields nothing.
/// A list or nested groups are rolled once, and the counts of all they yield are multiplied by one number
/// between `MinCount` and `MaxCount`.
/// </summary>
public sealed record LootEntry
{
    public required Ref? Item { get; init; }
    public required Ref? List { get; init; }
    public required IReadOnlyList<LootGroup> Groups { get; init; }
    public required int MinCount { get; init; }
    public required int MaxCount { get; init; }

    /// <summary>The weight at every level. The game ignores it when `WeightsByLevel` is set.</summary>
    public required int Weight { get; init; }

    /// <summary>
    /// The weight that the game uses at each level. The ranges don't overlap, and at any other level the
    /// weight is 0. They differ from the ranges in the asset, because the game reads those with an offset.
    /// </summary>
    public required IReadOnlyList<WeightRange>? WeightsByLevel { get; init; }
}

/// <summary>Both ends belong to the range.</summary>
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

    /// <summary>The level at which the game rolls all of the shop's lists.</summary>
    public required int Level { get; init; }

    public required int Gold { get; init; }

    /// <summary>In game seconds. Null uses the balance default `defaultShopGoldRefreshTime`.</summary>
    public required double? GoldRefresh { get; init; }

    /// <summary>
    /// The game seconds after which the shop drops what the player sold to it. Null uses the balance
    /// default `defaultShopPlayerRefreshTime`.
    /// </summary>
    public required double? SoldItemsRefresh { get; init; }

    public required bool BuysIllegalItems { get; init; }

    /// <summary>
    /// The shop pays the full price for an item that one of these matches, and the balance's
    /// `merchantUnsupportedBuyMult` for others. Without entries it pays the full price for everything.
    /// </summary>
    public required IReadOnlyList<ItemFilter> Trades { get; init; }

    public required IReadOnlyList<ShopStock> Stock { get; init; }
    public required IReadOnlyList<Ref> Discounts { get; init; }
}

public sealed record ShopStock
{
    /// <summary>The id that dialogue uses to switch this stock on or off.</summary>
    public required string? SwitchId { get; init; }

    public required bool EnabledAtStart { get; init; }

    /// <summary>In game seconds. Null uses the balance default `defaultShopRefreshTime`.</summary>
    public required double? Refresh { get; init; }

    /// <summary>The count is how often the game rolls the list.</summary>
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

    /// <summary>The name in the message when a player gains or loses it.</summary>
    public required string? Name { get; init; }

    /// <summary>The name in the price breakdown of the trade window.</summary>
    public required string? TradeMenuName { get; init; }

    public required double ValueMultiplier { get; init; }

    /// <summary>The player buys an item.</summary>
    public required bool AppliesToBuying { get; init; }

    /// <summary>The player sells an item.</summary>
    public required bool AppliesToSelling { get; init; }

    /// <summary>True applies at every shop. False applies at the shops that list it.</summary>
    public required bool Everywhere { get; init; }

    public required bool AlwaysActive { get; init; }

    /// <summary>In game seconds. Null lasts until something ends it.</summary>
    public required double? Duration { get; init; }

    /// <summary>Applies to an item that one of these matches. Null applies to every item.</summary>
    public required IReadOnlyList<ItemFilter>? Items { get; init; }

    /// <summary>All of them have to hold.</summary>
    public required IReadOnlyList<Check> Conditions { get; init; }

    /// <summary>Any one of these events starts it.</summary>
    public required IReadOnlyList<Check> StartedBy { get; init; }
}

public sealed record Recipe
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required string? Name { get; init; }

    /// <summary>The text that a recipe with several products shows in place of their tooltips.</summary>
    public required string? Description { get; init; }

    /// <summary>The tab of the crafting window, such as alchemy or cooking.</summary>
    public required string Tab { get; init; }

    /// <summary>The alchemy skill needed to make it, or null when it needs none.</summary>
    public required int? MinimumSkill { get; init; }

    /// <summary>
    /// The player gets the last product whose minimum skill they meet, and the first one when they meet none.
    /// </summary>
    public required IReadOnlyList<RecipeProduct> Products { get; init; }

    public required IReadOnlyList<RecipeIngredient> Ingredients { get; init; }
    public required bool KnownAtStart { get; init; }
}

public sealed record RecipeProduct
{
    public required Ref Item { get; init; }

    /// <summary>The alchemy skill, or null for the only product of a recipe.</summary>
    public required int? MinimumSkill { get; init; }
}

/// <summary>Asks for one item or for any item with a tag.</summary>
public sealed record RecipeIngredient
{
    public required Ref? Item { get; init; }
    public required Ref? Tag { get; init; }

    /// <summary>
    /// All of them have to be the same item in one stack. `PotionRecipe.GetInventoryIngredientCount` divides
    /// each stack by this count, so three different healing plants don't make up for three of one.
    /// </summary>
    public required int Count { get; init; }
}
