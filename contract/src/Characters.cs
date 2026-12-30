using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

/// <summary>A definition that people, creatures and spawners share. Inherited values are resolved.</summary>
public sealed record Character
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }
    public required Ref? Parent { get; init; }
    public required CharacterFacts Facts { get; init; }

    /// <summary>
    /// What the character carries when the game creates it without a seed of its own. In the current game it is
    /// the same at every level. In the released Demo this is level 1, and `DemoValues.Loadouts` holds what
    /// changes at higher levels. This holds for random spawners, eggs, summons, creatures that quests or other
    /// creatures create, and encounters without `EncounterCharacter.DrawsItems`. People and spawners with
    /// `Carries` have their own. Empty for a definition without a race, which the game cannot create.
    /// </summary>
    /// <remarks>
    /// `CharacterData.GenerateItemList` rolls the lists of the character with the seed 0 there, so each roll
    /// gives the same at one level. The level can change the weights.
    /// </remarks>
    public required IReadOnlyList<CarriedItem> Carries { get; init; }

    /// <summary>
    /// What the character does between fights, wherever the game creates it. People, spawners and encounters
    /// with `Routines` have their own.
    /// </summary>
    public required IReadOnlyList<Routine> Routines { get; init; }
}

/// <summary>
/// An item that someone has when the game creates it, worn, wielded or in the bag. Its fists and its gold are
/// left out, because nobody can take them. Quests and dialogues can give or take items later, and the owner
/// can use up potions and arrows and wear its equipment down in a fight.
/// </summary>
public sealed record CarriedItem
{
    public required Ref Item { get; init; }
    public required int Count { get; init; }

    /// <summary>The share of full durability, from 0 to 1. Null for an item that is as new or cannot wear.</summary>
    public required double? Durability { get; init; }
}

/// <summary>
/// One individual that the world holds a record for. The rows leave out a record whose character has no
/// race, because the game cannot create it.
/// </summary>
public sealed record Person
{
    public required string Id { get; init; }

    /// <summary>The definition the individual starts from.</summary>
    public required Ref Character { get; init; }

    public required CharacterFacts Facts { get; init; }

    public required Position Position { get; init; }

    /// <summary>
    /// The clothes and armour the individual wears. They replace every piece of armour from its lists
    /// and items. Null when nothing is set, so the lists and items decide.
    /// </summary>
    public required IReadOnlyList<Ref>? Outfit { get; init; }

    /// <summary>
    /// What the individual carries. It is the same in every game, because the record holds the seed with which
    /// `CharacterData.GenerateItemList` rolls the lists. The outfit is already applied.
    /// </summary>
    public required IReadOnlyList<CarriedItem> Carries { get; init; }

    /// <summary>What the individual does through the day, as long as no quest changes it.</summary>
    public required IReadOnlyList<Routine> Routines { get; init; }
}

/// <summary>
/// Something a character does between fights. The game follows the first routine of the list that is on, whose
/// hours cover the time and which finds what it needs. A character without one stands where it is.
/// </summary>
public sealed record Routine
{
    public required string AssetName { get; init; }

    /// <summary>
    /// `ObjectInteractionPackage` uses objects such as beds and benches, `WanderPackage` walks about,
    /// `WaypointPackage` walks from point to point, `MonsterSleepPackage` sleeps until an enemy wakes it and
    /// `HoldPositionPackage` stays where the character is.
    /// </summary>
    public required string GameClass { get; init; }

    /// <summary>The name by which the quest action `ChangeRoutine` switches it on or off. Null when nothing can.</summary>
    public required string? Name { get; init; }

    /// <summary>False when it does nothing until something switches it on by its `Name`.</summary>
    public required bool OnAtStart { get; init; }

    /// <summary>Null for every hour.</summary>
    public required TimeRange? During { get; init; }

    /// <summary>
    /// False when the character starts and ends a little after the hours. The game draws the delay for each
    /// person from `AIBalance.scheduleFuzzyRange` of the balance, in seconds of play.
    /// </summary>
    public required bool ExactHours { get; init; }

    /// <summary>`Working` or `Resting`, which conversations ask for. Null for neither.</summary>
    public required string? Activity { get; init; }

    /// <summary>
    /// The asset names of the tags of the objects that the character uses, any of them. Empty for a routine
    /// without objects.
    /// </summary>
    public required IReadOnlyList<string> Uses { get; init; }

    /// <summary>
    /// The game skips the routine when no free object is in the place. Without this, the character walks about
    /// there until one is free.
    /// </summary>
    public required bool NeedsObject { get; init; }

    /// <summary>Null when the routine leads to no area. See `Waypoints` for one that leads to points.</summary>
    public required RoutinePlace? Place { get; init; }

    public required RoutineWaypoints? Waypoints { get; init; }
}

public enum RoutineAnchor
{
    /// <summary>The same place for everyone.</summary>
    Fixed,

    /// <summary>Around the spot where the character first stands.</summary>
    Start,

    /// <summary>The area that the character owns as its home.</summary>
    Home,
}

public sealed record RoutinePlace
{
    public required RoutineAnchor Anchor { get; init; }

    /// <summary>
    /// Null for a definition, which has no start and no home, and for a person without the area. The game skips
    /// `ObjectInteractionPackage` without an area.
    /// </summary>
    public required AreaShape? Shape { get; init; }

    /// <summary>In metres around the start, for a definition. Null when `Shape` tells it.</summary>
    public required double? Radius { get; init; }
}

public sealed record RoutineWaypoints
{
    /// <summary>The scene object that holds the points.</summary>
    public required string ObjectId { get; init; }

    /// <summary>`Loop`, `PingPong` for there and back, `Random` or `OnePass` for once.</summary>
    public required string Order { get; init; }

    public required IReadOnlyList<Position> Points { get; init; }

    /// <summary>In metres. The character goes to a random spot this close to the point. Null for the point itself.</summary>
    public required double? Spread { get; init; }
}

public sealed record CharacterFacts
{
    public required string? Name { get; init; }

    /// <summary>True when the game draws the name from the race's name sets for each new game.</summary>
    public required bool RandomName { get; init; }

    public required Ref? Race { get; init; }

    /// <summary>Null when the race alone decides how the character looks.</summary>
    public required string? Gender { get; init; }

    /// <summary>Null when the race alone decides how the character looks.</summary>
    public required string? Age { get; init; }

    /// <summary>Equips weapons and armour.</summary>
    public required bool Humanoid { get; init; }
    public required bool Boss { get; init; }
    public required LevelRule Level { get; init; }

    /// <summary>The same at every level.</summary>
    [NullOnlyForGap]
    public required double? MaxHealth { get; init; }

    /// <summary>At level 1. The two highest attributes take turns to gain a point every second level.</summary>
    public required IReadOnlyList<StatValue> Attributes { get; init; }

    public required int ExperienceOnKill { get; init; }

    /// <summary>The damage that the attacks multiply.</summary>
    [NullOnlyForGap]
    public required double? SimpleDamage { get; init; }

    /// <summary>Applies to all damage the character deals, with weapons and spells too.</summary>
    public required double DamageMultiplier { get; init; }

    /// <summary>Applies on top of `DamageMultiplier` to a target that is not the player.</summary>
    [NullOnlyForGap]
    public required double? DamageMultiplierAgainstOthers { get; init; }

    /// <summary>Replaces an armour rating while the character wears no armour.</summary>
    [NullOnlyForGap]
    public required double? PhysicalThreshold { get; init; }

    /// <summary>Replaces an armour rating while the character wears no armour.</summary>
    [NullOnlyForGap]
    public required double? MagicThreshold { get; init; }
    public required IReadOnlyList<Resistance> Resistances { get; init; }
    public required IReadOnlyList<Attack> Attacks { get; init; }

    /// <summary>What happens around the character when it wakes. Null for one that does not sleep or wakes quietly.</summary>
    public required WakingBlow? WakingBlow { get; init; }

    /// <summary>The weapon the character fights with while it holds no other.</summary>
    public required Ref? Fists { get; init; }

    public required IReadOnlyList<AppliedEffect> Effects { get; init; }
    public required IReadOnlyList<Ref> Traits { get; init; }

    /// <summary>With the factions that its modules and its other factions add.</summary>
    public required IReadOnlyList<Ref> Factions { get; init; }

    /// <summary>The names of the game's tags, which conditions ask for.</summary>
    [NullOnlyForGap]
    public required IReadOnlyList<string>? Tags { get; init; }

    [NullOnlyForGap]
    public required string? CrimeRole { get; init; }
    public required bool CanBePickpocketed { get; init; }

    /// <summary>What the character carries, with what its modules add. An entry is rolled `Count` times.</summary>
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
    /// <summary>Null when it covers every type.</summary>
    public required string? DamageType { get; init; }

    /// <summary>Null when it covers every form.</summary>
    public required string? DamageForm { get; init; }

    /// <summary>`Magic` or `Physical` when it covers only that origin.</summary>
    public required string? Origin { get; init; }

    public required ItemFilter? OnlyAgainst { get; init; }

    /// <summary>From -1, which doubles the damage, to 1, which makes immune.</summary>
    public required double Amount { get; init; }
}

/// <summary>Who can take damage off a hit by blocking it with a melee weapon.</summary>
public enum Blocking
{
    Nobody,

    /// <summary>Someone with a perk that lets melee weapons block projectiles.</summary>
    WithPerk,
    Everybody,
}

/// <summary>Something a creature does in a fight. A member is null where the game class has no such value.</summary>
public sealed record Attack
{
    public required string AssetName { get; init; }

    /// <summary>`MeleeAttack` and `RangedWeaponAttack` use the weapon in hand, with its damage.</summary>
    public required string GameClass { get; init; }

    /// <summary>The chance that the game considers the attack each time it chooses one.</summary>
    public required double? Chance { get; init; }

    /// <summary>Times the character's `SimpleDamage`.</summary>
    public required double? DamageMultiplier { get; init; }

    /// <summary>Null for normal damage.</summary>
    public required string? DamageType { get; init; }

    public required string? DamageForm { get; init; }
    public required double? PierceChance { get; init; }
    public required double? PiercePercent { get; init; }
    public required double? StunChance { get; init; }

    /// <summary>In metres, the distance from which the character attacks or the radius it hits.</summary>
    public required double? Range { get; init; }

    public required Blocking? Block { get; init; }
    public required bool? CanParry { get; init; }

    /// <summary>How often one attack strikes. Null for one that shoots.</summary>
    public required int? Hits { get; init; }

    /// <summary>Null for an attack that doesn't shoot, and for one with the weapon in hand.</summary>
    public required Shots? Shots { get; init; }

    /// <summary>What a hit applies to its target.</summary>
    public required IReadOnlyList<AttackEffect> Effects { get; init; }
}

/// <summary>What one attack shoots. The shots of a volley leave at once, side by side.</summary>
public sealed record Shots
{
    public required int Volley { get; init; }

    /// <summary>In degrees, between two neighbours of a volley. The middle of the volley goes to the target.</summary>
    public required double Apart { get; init; }

    public required int Volleys { get; init; }

    /// <summary>In seconds, from one volley to the next.</summary>
    public required double Delay { get; init; }

    /// <summary>Whether every shot hurts. Otherwise the first one that hits a target is the only one that does.</summary>
    public required bool EachHurts { get; init; }
}

/// <summary>
/// What a sleeping creature does to every enemy near it, whatever wakes it. It is no attack, so nobody can
/// block it.
/// </summary>
public sealed record WakingBlow
{
    /// <summary>In metres.</summary>
    public required double Radius { get; init; }

    /// <summary>In metres. An enemy this close wakes it, seen or not. Null when only its senses or a hit do.</summary>
    public required double? WakesWithin { get; init; }

    /// <summary>Times the character's `SimpleDamage`.</summary>
    public required double DamageMultiplier { get; init; }

    public required string DamageForm { get; init; }
    public required IReadOnlyList<AttackEffect> Effects { get; init; }
}

public sealed record AttackEffect
{
    public required Ref Effect { get; init; }
    public required ByLevel Level { get; init; }

    /// <summary>In seconds.</summary>
    public required ByLevel Lifetime { get; init; }

    public required Stacking Stacking { get; init; }
}

/// <summary>`Base + PerLevel * level`, with the level of the attacker.</summary>
public sealed record ByLevel
{
    public required double Base { get; init; }
    public required double PerLevel { get; init; }
}

public sealed record TravelRoute
{
    public required Ref Place { get; init; }
    public required int Cost { get; init; }
}

public sealed record Race
{
    public required string Id { get; init; }
    public required string AssetName { get; init; }

    /// <summary>The race this one varies. Both often have the same name, so group by this, not by name.</summary>
    public required Ref? Parent { get; init; }

    public required string? Name { get; init; }
    public required string? ShortName { get; init; }
    public required IReadOnlyList<string> Groups { get; init; }
    public required string LifeMode { get; init; }

    public required Sight Sight { get; init; }

    /// <summary>For how long a hit that staggers someone of the race stops them.</summary>
    [NullOnlyForGap]
    public required double? StaggerSeconds { get; init; }
}

/// <summary>
/// How a race sees. A map takes its share of the distances, see <see cref="Map.SightShare"/>. The angles are in
/// degrees from the direction of the eyes to one side, so nobody sees what is behind them.
/// </summary>
public sealed record Sight
{
    /// <summary>In metres. Someone who fights gives up on a target that is farther away than that.</summary>
    public required double Distance { get; init; }

    /// <summary>The same for a target that they have noticed already.</summary>
    public required double DistanceOnceAware { get; init; }

    public required double Angle { get; init; }

    /// <summary>The angle for what is nearer than <see cref="NearDistance"/>.</summary>
    public required double NearAngle { get; init; }

    public required double NearDistance { get; init; }
}

/// <summary>A race the player can choose, as the character creation offers it.</summary>
public sealed record PlayableRace
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Description { get; init; }

    /// <summary>A new character is a copy of this one, so it starts with its <see cref="Character.Carries"/>.</summary>
    public required Ref? Character { get; init; }

    /// <summary>The race of the character by gender and age, which dialogue checks ask for.</summary>
    public required IReadOnlyList<Ref> Races { get; init; }

    public required IReadOnlyList<StatValue> SkillModifiers { get; init; }
}

public sealed record Stat
{
    public required string Id { get; init; }

    /// <summary>The id that the game's code compares with.</summary>
    public required string GameId { get; init; }

    /// <summary>
    /// False for a stat that the game keeps out of its lists. No character has a value in it, and no screen
    /// shows it, although an item can still name it.
    /// </summary>
    public required bool Used { get; init; }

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
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }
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

/// <summary>The least value of a stat, or of the player's level when there is no stat.</summary>
public sealed record Requirement
{
    public required Ref? Stat { get; init; }
    public required int Minimum { get; init; }
}

public sealed record Faction
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Description { get; init; }
    public required Icon? Icon { get; init; }

    /// <summary>Two members of the faction are allies.</summary>
    public required bool MembersAreAllies { get; init; }

    public required bool HasReputation { get; init; }

    /// <summary>The character screen lists the faction.</summary>
    public required bool ShownToPlayer { get; init; }

    public required IReadOnlyList<FactionStance> Stances { get; init; }
}

public sealed record FactionStance
{
    public required Ref Faction { get; init; }
    public required int Standing { get; init; }
    public required bool Enemy { get; init; }
}

/// <summary>The numbers the game's formulas use, and what a new character starts with.</summary>
public sealed record Balance
{
    public required IReadOnlyList<BalanceValue> Values { get; init; }

    /// <summary>
    /// The price of a trainer's lesson by the level it leads to. A trainer teaches a stat up to their own level.
    /// </summary>
    public required IReadOnlyList<TrainingCost> TrainingCosts { get; init; }

    public required CharacterCreation CharacterCreation { get; init; }
}

/// <summary>One number, or both ends of a range that a stat interpolates.</summary>
public sealed record BalanceValue
{
    /// <summary>The class and field in the game, such as `RPGBalance.levelCap`.</summary>
    public required string Name { get; init; }

    /// <summary>Times are in game seconds, except where the member that names the value says otherwise.</summary>
    public required IReadOnlyList<double> Values { get; init; }
}

public sealed record TrainingCost
{
    public required bool IsAttribute { get; init; }
    public required int Level { get; init; }
    public required int Cost { get; init; }
}

/// <summary>The points that the player spends in the window for a new level.</summary>
public sealed record LevelPoints
{
    /// <summary>For attributes, which the current game offers only with every second level. Otherwise for skills.</summary>
    public required bool IsAttribute { get; init; }

    public required int Points { get; init; }
}

/// <summary>What the character creation gives and asks for. The player has to spend every point.</summary>
public sealed record CharacterCreation
{
    /// <summary>Where a new character stands.</summary>
    public required Position StartPosition { get; init; }

    /// <summary>The value each attribute starts from.</summary>
    public required int AttributeBase { get; init; }

    public required int AttributePoints { get; init; }
    public required int MajorSkills { get; init; }
    public required int Traits { get; init; }
    public required IReadOnlyList<Ref> TraitChoices { get; init; }

    /// <summary>
    /// What character creation gives every new character. It comes on top of what the race's own
    /// <see cref="PlayableRace.Character"/> carries.
    /// </summary>
    [NullOnlyForGap]
    public required IReadOnlyList<CountedRef>? StartingItems { get; init; }

    /// <summary>This build of the game hands out the rewards for the Demo.</summary>
    [NullOnlyForGap]
    public required bool? DemoRewardsEnabled { get; init; }

    [NullOnlyForGap]
    public required IReadOnlyList<DemoReward>? DemoRewards { get; init; }
}

/// <summary>What a new character receives for a mark that the Demo left in the Steam cloud.</summary>
public sealed record DemoReward
{
    public required string Mark { get; init; }
    public required CountedRef Item { get; init; }
}

/// <summary>
/// A pair of marks that the game's texts put around words, such as `{` and `}`, and removes when it
/// shows them. A mark only colours. The game links a name by its <see cref="LoreTerm"/>, marked or not.
/// The game applies the marks in the order of this list.
/// </summary>
public sealed record TextMark
{
    /// <summary>Any one of these characters opens the mark.</summary>
    public required string Opening { get; init; }

    /// <summary>Any one of these characters closes it.</summary>
    public required string Closing { get; init; }

    /// <summary>The asset name of the category. Lore terms of the same category get the same style.</summary>
    public required string Category { get; init; }

    public required TextStyle Style { get; init; }

    /// <summary>In the journal, or null when it looks the same there.</summary>
    public required TextStyle? JournalStyle { get; init; }
}

public sealed record TextStyle
{
    /// <summary>`#rrggbb` as the game writes it, or null when the text keeps its colour.</summary>
    public required string? Color { get; init; }

    /// <summary>What the game prints before the words, such as an asterisk. Empty for nothing.</summary>
    public required string Before { get; init; }

    public required string After { get; init; }
}
