using System.Collections.Generic;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Demo;

// What the released Demo decides by other rules than the game it belongs to. These records hold results,
// asked from the Demo itself, and no rules. They serve the public site only until the full game is out. On
// release day delete this folder, its reader in the pipeline and the steps that name either, together.

/// <summary>The files in the folder `demo` of a Demo snapshot. Each member becomes one file.</summary>
public sealed record DemoValues
{
    /// <summary>In place of `Snapshot.Shops`. In the Demo a shop is a person.</summary>
    public required IReadOnlyList<Merchant> Merchants { get; init; }

    /// <summary>In place of the health and damage of `CharacterFacts`, which grow with the level in the Demo.</summary>
    public required IReadOnlyList<Creature> Creatures { get; init; }

    /// <summary>In place of `Snapshot.Recipes`. In the Demo the alchemy skill decides which potion comes out.</summary>
    public required IReadOnlyList<Brew> Brews { get; init; }

    /// <summary>Beside `Character.Carries`, which is level 1.</summary>
    public required IReadOnlyList<Loadout> Loadouts { get; init; }

    /// <summary>In place of `Stacking.Factor`, for the items whose effect grows with each use.</summary>
    public required IReadOnlyList<RepeatedUse> RepeatedUses { get; init; }

    /// <summary>What the Demo takes from summoned creatures. The current game leaves them as they are.</summary>
    public required IReadOnlyList<Companion> Companions { get; init; }
}

/// <summary>How a creature that someone summons differs from the same one in the wild. All rows that apply multiply.</summary>
public sealed record Companion
{
    /// <summary>The spell that summons it, or an effect on it.</summary>
    public required Ref Source { get; init; }

    /// <summary>A factor for its health.</summary>
    public required LeveledValue Health { get; init; }

    /// <summary>A factor for its damage to everyone but the player.</summary>
    public required LeveledValue DamageToOthers { get; init; }
}

public sealed record Merchant
{
    /// <summary>The person who trades.</summary>
    public required string Id { get; init; }

    /// <summary>The level of the person, at which the Demo rolls the stock.</summary>
    public required int Level { get; init; }

    public required int Gold { get; init; }

    /// <summary>In game days. The stock and the gold are new after so many midnights.</summary>
    public required int StockDays { get; init; }

    public required int GoldDays { get; init; }

    public required bool BuysIllegalItems { get; init; }

    /// <summary>What the merchant pays the full share for. As in `Shop.Trades`, none means everything.</summary>
    public required IReadOnlyList<ItemFilter> Trades { get; init; }

    /// <summary>Who buys at the prices below.</summary>
    public required Buyer Buyer { get; init; }

    /// <summary>How often the Demo rolled the stock for `Chance` and `AverageCount`.</summary>
    public required int Rolls { get; init; }

    public required IReadOnlyList<Ware> Stock { get; init; }

    /// <summary>The discounts that change the merchant's prices once a quest or dialogue switches them on.</summary>
    public required IReadOnlyList<Ref> Discounts { get; init; }
}

/// <summary>
/// A new character without major skills, whom the merchant neither likes nor dislikes.
/// </summary>
public sealed record Buyer
{
    public required int Charisma { get; init; }

    /// <summary>The Speech that the Demo gives with this Charisma.</summary>
    public required int Speech { get; init; }
}

public sealed record Ware
{
    public required Ref Item { get; init; }

    /// <summary>The share of the rolls that hold the item, from 0 to 1. Null when each of them does.</summary>
    public required double? Chance { get; init; }

    /// <summary>The fewest in a roll that holds the item.</summary>
    public required int MinCount { get; init; }

    public required int MaxCount { get; init; }

    /// <summary>In the rolls that hold the item.</summary>
    public required double AverageCount { get; init; }

    /// <summary>What one costs as new.</summary>
    public required int Price { get; init; }

    /// <summary>What one costs with each discount alone, in the order of `Merchant.Discounts`.</summary>
    public required IReadOnlyList<int> DiscountedPrices { get; init; }
}

/// <summary>
/// A definition at one of the levels that the Demo gives anyone. Every definition has a row for each of them,
/// and its people and spawners say which of them occur. The attributes are the same at each level.
/// </summary>
public sealed record Creature
{
    public required Ref Character { get; init; }
    public required int Level { get; init; }
    public required double Health { get; init; }

    /// <summary>The armour rating of the creature itself, besides what it wears.</summary>
    public required double Armor { get; init; }

    /// <summary>The attacks of `CharacterFacts.Attacks` that do damage of their own, in their order.</summary>
    public required IReadOnlyList<CreatureAttack> Attacks { get; init; }

    /// <summary>What `CharacterFacts.WakingBlow` does before armour. Null when the creature has none.</summary>
    public required double? WakingDamage { get; init; }
}

public sealed record CreatureAttack
{
    /// <summary>As in `Attack.AssetName`.</summary>
    public required string AssetName { get; init; }

    /// <summary>What one hit does before armour.</summary>
    public required double Damage { get; init; }
}

/// <summary>
/// What a definition carries from a level on, until its next row. It has rows only when something changes with
/// the level, and then one for level 1 too.
/// </summary>
public sealed record Loadout
{
    public required Ref Character { get; init; }
    public required int FromLevel { get; init; }
    public required IReadOnlyList<CarriedItem> Carries { get; init; }
}

public sealed record Brew
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required string? Name { get; init; }
    public required bool KnownAtStart { get; init; }

    /// <summary>The items that teach the recipe when read.</summary>
    public required IReadOnlyList<Ref> TaughtBy { get; init; }

    /// <summary>The alchemy skill needed to brew it at all, or null when it needs none.</summary>
    public required int? MinimumSkill { get; init; }

    public required IReadOnlyList<BrewIngredient> Ingredients { get; init; }

    /// <summary>What comes out as a potion to drink. Empty when the recipe makes none.</summary>
    public required IReadOnlyList<BrewResult> Drinkable { get; init; }

    /// <summary>What comes out as a potion to throw. Empty when the recipe makes none.</summary>
    public required IReadOnlyList<BrewResult> Throwable { get; init; }
}

/// <summary>One item with the tag. Different items do not add up.</summary>
public sealed record BrewIngredient
{
    public required Ref Tag { get; init; }
    public required int Count { get; init; }
}

public sealed record BrewResult
{
    public required Ref Item { get; init; }

    /// <summary>The alchemy skill, both ends included.</summary>
    public required int FromSkill { get; init; }

    public required int ToSkill { get; init; }
}

/// <summary>
/// What happens when the same item works again before its effect has ended. A bleeding weapon counts as an item
/// whose effect it is.
/// </summary>
public sealed record RepeatedUse
{
    public required Ref Item { get; init; }
    public required Ref Effect { get; init; }

    /// <summary>
    /// The level of the effect after the first use, the second and so on. It ends with the use that reaches the
    /// highest level, or with the tenth.
    /// </summary>
    public required IReadOnlyList<double> Levels { get; init; }
}
