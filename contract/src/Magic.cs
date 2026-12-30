using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

public sealed record Spell
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required string? Name { get; init; }
    public required Icon? Icon { get; init; }

    /// <summary>The skill that casting it counts as. The game has no schools of magic.</summary>
    public required Ref? Skill { get; init; }

    public required bool Illegal { get; init; }
    public required Tooltip Tooltip { get; init; }
    public required IReadOnlyList<LevelSlot> Slots { get; init; }
    public required IReadOnlyList<SpellCast> Casts { get; init; }
}

/// <summary>One of the up to four levels that an item sets for its spell or enchantment.</summary>
public sealed record LevelSlot
{
    /// <summary>Counts from 0.</summary>
    public required int Slot { get; init; }

    [NullOnlyForGap]
    public required string? Name { get; init; }

    /// <summary>The caster's or wearer's attribute and skill multiply the level.</summary>
    public required bool ScalesWithSkill { get; init; }
}

/// <summary>One action of a spell and the ways of casting that run it.</summary>
public sealed record SpellCast
{
    /// <summary>Runs when a spell is cast from the hand.</summary>
    public required bool WhenEquipped { get; init; }

    /// <summary>Runs when a spell is cast from a quick slot.</summary>
    public required bool WhenQuickCast { get; init; }

    public required SpellAction Action { get; init; }
}

/// <summary>
/// What a spell or enchantment does. A member is null or empty where the game class has no such value. A
/// class that only plays a sound, or whose numbers the tooltip shows, has its name alone.
/// </summary>
public sealed record SpellAction
{
    public required string GameClass { get; init; }

    /// <summary>The game's word for what sets off an enchantment, such as `OnDamage`.</summary>
    public required string? Trigger { get; init; }

    public required ActionTarget? Target { get; init; }

    /// <summary>From 0 to 1.</summary>
    public required LeveledValue? Chance { get; init; }

    /// <summary>The chance on an arrow or thrown weapon, which don't use `Chance`.</summary>
    public required LeveledValue? ProjectileChance { get; init; }

    /// <summary>All projectiles of a cast together, or one of them where <see cref="EachProjectile"/> says so.</summary>
    public required LeveledValue? Damage { get; init; }

    /// <summary>The damage as a factor of the hit that set the action off, in place of `Damage`.</summary>
    public required LeveledValue? DamageShare { get; init; }

    /// <summary>The most damage that `DamageShare` can deal.</summary>
    public required LeveledValue? MaxDamage { get; init; }

    /// <summary>The factor for a heavy attack. Null when it deals the same damage.</summary>
    public required double? HeavyDamageMultiplier { get; init; }

    public required string? DamageType { get; init; }
    public required string? DamageForm { get; init; }

    /// <summary>How many projectiles a cast has.</summary>
    public required LeveledValue? Projectiles { get; init; }

    /// <summary>
    /// False when the projectiles share the damage and the levels of the effects equally, as in the current
    /// game. True when each of them has the whole of both, as in the released Demo. Null without projectiles.
    /// </summary>
    public required bool? EachProjectile { get; init; }

    /// <summary>In metres.</summary>
    public required LeveledValue? Radius { get; init; }

    /// <summary>How far away a target can be, in metres.</summary>
    public required LeveledValue? Range { get; init; }

    /// <summary>The highest level of a target. It reads the level before skill scales it, and 0 or less sets no limit.</summary>
    public required LeveledValue? MaxTargetLevel { get; init; }

    /// <summary>How long what the action creates lasts, in seconds. 0 or less has no end.</summary>
    public required LeveledValue? Lifetime { get; init; }

    /// <summary>Multiplies `Lifetime`.</summary>
    public required LeveledValue? LifetimeMultiplier { get; init; }

    /// <summary>
    /// The seconds that the action adds to the lifetime of the caster's summoned creatures. They share it.
    /// </summary>
    public required LeveledValue? AddedLifetime { get; init; }

    /// <summary>What `AddedLifetime` gains for each level of the dead body that the action uses up.</summary>
    public required LeveledValue? AddedLifetimePerTargetLevel { get; init; }

    /// <summary>What the wearer can make anywhere, as if they stood at a <see cref="CraftingStation"/>.</summary>
    public required IReadOnlyList<Craft> Crafts { get; init; }

    /// <summary>The force that pushes the target away, or the caster forward when that is the target.</summary>
    public required LeveledValue? Knockback { get; init; }

    /// <summary>What the target gets, or the creature when the action creates one.</summary>
    public required IReadOnlyList<LeveledEffect> Effects { get; init; }

    /// <summary>
    /// The creatures that a cast can create, one kind at a time: the one with the highest `FromLevel` that
    /// the spell reaches, or the first when it reaches none. Without `FromLevel` the game draws one.
    /// </summary>
    public required IReadOnlyList<Summon> Summons { get; init; }

    /// <summary>How many creatures one cast creates, and at least 1.</summary>
    public required LeveledValue? SummonCount { get; init; }

    /// <summary>How many casts can have their creatures alive at the same time. Null sets no limit.</summary>
    public required int? CompanionLimit { get; init; }

    /// <summary>A text of its own that the action adds to the tooltip.</summary>
    public required Tooltip? Tooltip { get; init; }
}

public enum ActionTarget
{
    Self,
    Target,
}

public sealed record Summon
{
    /// <summary>The scaled level in slot 0 from which the game picks this creature.</summary>
    public required int? FromLevel { get; init; }

    /// <summary>Null for a copy of the caster.</summary>
    public required Ref? Character { get; init; }

    /// <summary>The level of the creature.</summary>
    public required LeveledValue Level { get; init; }

    /// <summary>The health of the creature, or null when its own definition sets it.</summary>
    public required LeveledValue? Health { get; init; }
}

public sealed record LeveledEffect
{
    public required Ref Effect { get; init; }
    public required LeveledValue Level { get; init; }

    /// <summary>In seconds. -1 has no end.</summary>
    public required LeveledValue Lifetime { get; init; }

    public required Stacking Stacking { get; init; }
}

/// <summary>`Base + PerLevel * level`.</summary>
public sealed record LeveledValue
{
    /// <summary>
    /// The level slot that the value reads, or null for a constant. The only level of a status effect is
    /// slot 0.
    /// </summary>
    public required int? Slot { get; init; }

    public required double Base { get; init; }
    public required double PerLevel { get; init; }

    /// <summary>The game rounds the result to a whole number, and a half to the even one.</summary>
    public required bool Rounded { get; init; }
}

/// <summary>
/// The text a player reads, before the game fills it in. `{0}` stands for the value with that index,
/// `{level}` for the level in slot 0, `{lifetime}` for the seconds an effect lasts and `{target}` for who it
/// affects. `[lif text]` appears only for an effect that ends. Other brackets set a colour.
/// </summary>
public sealed record Tooltip
{
    public required string? Text { get; init; }
    [NullOnlyForGap]
    public required IReadOnlyList<TooltipValue>? Values { get; init; }
}

public sealed record TooltipValue
{
    /// <summary>The number in the placeholder.</summary>
    public required int Index { get; init; }

    /// <summary>The game member that holds the value, as `class.member`.</summary>
    public required string Member { get; init; }

    /// <summary>Null when the member holds no number. The game then shows nothing in its place.</summary>
    public required LeveledValue? Value { get; init; }

    /// <summary>How the game converts the number, such as `Percentage`, which multiplies it by 100.</summary>
    public required string Conversion { get; init; }

    public required string Rounding { get; init; }
}

public sealed record Effect
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required Icon? Icon { get; init; }
    public required bool Hostile { get; init; }
    public required bool Negative { get; init; }

    /// <summary>The tooltip shows at least this level.</summary>
    public required int MinLevel { get; init; }

    public required Tooltip Tooltip { get; init; }

    /// <summary>`alive`, `undead` or `nonlife`.</summary>
    public required IReadOnlyList<string> AppliesTo { get; init; }

    public required IReadOnlyList<string> ActionClasses { get; init; }

    /// <summary>Effects that this one strengthens, weakens or ends.</summary>
    public required IReadOnlyList<EffectChange> Changes { get; init; }

    /// <summary>The attributes and skills that it raises or lowers.</summary>
    public required IReadOnlyList<StatChange> StatChanges { get; init; }

    /// <summary>What hurts whoever touches the things that it puts around its bearer, such as circling orbs.</summary>
    public required IReadOnlyList<Touch> Touches { get; init; }
}

public sealed record StatChange
{
    public required Ref Stat { get; init; }

    /// <summary>The amount is a factor for the stat. Otherwise it is points, which the game rounds up.</summary>
    public required bool IsFactor { get; init; }

    public required LeveledValue Amount { get; init; }
}

/// <summary>One thing in the world that does something to whoever comes into contact with it.</summary>
public sealed record Touch
{
    public required LeveledValue Damage { get; init; }
    public required string DamageForm { get; init; }
    public required string? DamageType { get; init; }

    /// <summary>For how many seconds the same victim is then safe from it. Null when every contact counts.</summary>
    public required double? Pause { get; init; }

    /// <summary>The chance of `Effects`, from 0 to 1.</summary>
    public required LeveledValue Chance { get; init; }

    public required IReadOnlyList<LeveledEffect> Effects { get; init; }
}

/// <summary>
/// The new level of the other effect is `(level + Added) * Multiplier`, and both read the level of the
/// effect that makes the change. A result of 0 or less ends the other effect. It also changes an effect that
/// starts later.
/// </summary>
public sealed record EffectChange
{
    public required Ref Effect { get; init; }
    public required LeveledValue Added { get; init; }
    public required LeveledValue Multiplier { get; init; }

    /// <summary>The lowest level the change leaves, unless it ends the effect.</summary>
    public required double MinLevel { get; init; }
}

public sealed record Enchantment
{
    public required string Id { get; init; }
    public required string? Name { get; init; }

    /// <summary>The name of an enchanted item, with `{0}` for the item's own name.</summary>
    public required string? ItemNamePattern { get; init; }

    public required Icon? Icon { get; init; }
    public required Tooltip Tooltip { get; init; }
    public required IReadOnlyList<LevelSlot> Slots { get; init; }
    public required IReadOnlyList<SpellAction> Actions { get; init; }
}
