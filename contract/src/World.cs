using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

/// <summary>
/// A point in the game world, in metres. X grows to the east, Z to the north and Y is the height. A map
/// draws X to the right and Z upwards, without a change of sign, as the game's own map does.
/// </summary>
public sealed record Position
{
    public required Ref Map { get; init; }

    /// <summary>The cell the point lies in, or null outside every cell.</summary>
    public required Ref? Cell { get; init; }

    public required double X { get; init; }
    public required double Y { get; init; }
    public required double Z { get; init; }
}

public sealed record Map
{
    public required string Id { get; init; }

    /// <summary>What the game calls a door into this map when the cell behind it has no name.</summary>
    public required string? DoorName { get; init; }

    public required int CellSize { get; init; }
    public required int GridOffsetX { get; init; }
    public required int GridOffsetY { get; init; }
    public required int GridWidth { get; init; }
    public required int GridHeight { get; init; }
}

public sealed record Cell
{
    public required string Id { get; init; }
    public required Ref Map { get; init; }
    public required int GridX { get; init; }
    public required int GridY { get; init; }

    /// <summary>The name a player reads on doors and saved games, or null when the cell has none.</summary>
    public required string? Name { get; init; }

    public required int Level { get; init; }

    /// <summary>The asset name of the region that sets weather and music. The game shows no name for it.</summary>
    public required string? Region { get; init; }

    public required Ref? CrimeRegion { get; init; }

    /// <summary>False when this build leaves the cell's scene out, so nobody can go there.</summary>
    public required bool InBuild { get; init; }
}

/// <summary>
/// A box in which another region applies than the one of the cell. Where boxes overlap, the one with the
/// highest importance counts. The box can be turned, so it is given by its centre and its three edges.
/// </summary>
public sealed record RegionArea
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    /// <summary>The centre.</summary>
    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>The asset name of the region, as in <see cref="Cell.Region"/>.</summary>
    public required string Region { get; init; }

    public required double Importance { get; init; }
    public required Edge3 Width { get; init; }
    public required Edge3 Height { get; init; }
    public required Edge3 Depth { get; init; }

    /// <summary>The area reaches up and down without an end, along <see cref="Height"/>.</summary>
    public required bool AnyHeight { get; init; }
}

/// <summary>The full length and direction of a box's edge, in metres.</summary>
public sealed record Edge3
{
    public required double X { get; init; }
    public required double Y { get; init; }
    public required double Z { get; init; }
}

/// <summary>A place of the map. The rows leave out those that the game has switched off.</summary>
public sealed record Place
{
    public required string Id { get; init; }
    public required string? Name { get; init; }

    /// <summary>`POI`, `City` or `Region`.</summary>
    public required string PlaceType { get; init; }

    public required bool ShownOnMap { get; init; }
    public required bool AnnouncedOnEntry { get; init; }
    public required Icon? Icon { get; init; }

    /// <summary>Where the map draws the place.</summary>
    public required Position? Position { get; init; }

    /// <summary>Where fast travel puts the player, for a place that allows it.</summary>
    public required Position? TravelPosition { get; init; }

    public required IReadOnlyList<Box> Volumes { get; init; }
}

/// <summary>An upright box, by its centre and full size.</summary>
public sealed record Box
{
    public required double CenterX { get; init; }
    public required double CenterY { get; init; }
    public required double CenterZ { get; init; }
    public required double SizeX { get; init; }
    public required double SizeY { get; init; }
    public required double SizeZ { get; init; }
}

public sealed record CrimeRegion
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string? Subtext { get; init; }

    /// <summary>The game sends the player to the closest one on the same map, or to the first.</summary>
    public required IReadOnlyList<Prison> Prisons { get; init; }
}

public sealed record Prison
{
    public required Position? Position { get; init; }

    /// <summary>
    /// The container that receives the stolen goods taken from the player. Null when the game sends them to
    /// a container that does not exist, where nobody can get them back.
    /// </summary>
    public required Ref? StolenGoods { get; init; }
}

public sealed record Door
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>The name a player reads on the door.</summary>
    public required string? Name { get; init; }

    public required Lock Lock { get; init; }

    /// <summary>When the clock locks the door. At any other time it is unlocked.</summary>
    public required TimeRange? LockedDuring { get; init; }

    /// <summary>The lock does not stop someone who stands on the inner side.</summary>
    public required bool OpensFromInside { get; init; }

    /// <summary>The portal the door uses, for one that changes the area.</summary>
    public required Ref? Portal { get; init; }

    public required IReadOnlyList<Ref> Owners { get; init; }
}

/// <summary>
/// One end of a passage between two areas, from the game's record. Two doors can use one portal, and a
/// portal without a door is only a place to arrive at.
/// </summary>
public sealed record Portal
{
    public required string Id { get; init; }

    /// <summary>Where someone who comes through the other end arrives.</summary>
    public required Position Position { get; init; }

    /// <summary>Some lead one way only, so the other end can lead elsewhere or nowhere.</summary>
    public required Ref? LeadsTo { get; init; }
}

/// <summary>A daily time span that can pass midnight. It never applies when both ends are equal.</summary>
public sealed record TimeRange
{
    /// <summary>In hours, from 0 to 24.</summary>
    public required double From { get; init; }

    /// <summary>The first moment after the span, in hours.</summary>
    public required double To { get; init; }
}

public sealed record Lock
{
    /// <summary>
    /// `Unlocked`, `PlayerLocked`, which people of the world can still open, or `FullyLocked`. Null when
    /// the clock decides, see <see cref="Door.LockedDuring"/>.
    /// </summary>
    public required string? State { get; init; }

    /// <summary>The game's own name of the difficulty, such as `VeryHard`.</summary>
    public required string Level { get; init; }

    /// <summary>The word for the difficulty that a player reads.</summary>
    public required string? LevelName { get; init; }

    public required bool CanBePicked { get; init; }

    /// <summary>What the game writes behind the name while it is locked.</summary>
    public required string? Label { get; init; }

    public required IReadOnlyList<Ref> Keys { get; init; }

    /// <summary>The conversation that can open the lock.</summary>
    public required Ref? Dialogue { get; init; }
}

/// <summary>A chest, an armour stand, a buried cache or a body that lies in the world from the start.</summary>
public sealed record Container
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    /// <summary>The game class, such as `StaticContainer`.</summary>
    public required string GameClass { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>
    /// The name a player reads, which is `Container` where no designer chose one. Null for a body that has
    /// the name of its character.
    /// </summary>
    public required string? Name { get; init; }

    /// <summary>What a player reads for opening it, such as `Dig Up`.</summary>
    public required string? OpenText { get; init; }

    public required LevelRule Level { get; init; }

    /// <summary>Null for a kind of container that has no lock.</summary>
    public required Lock? Lock { get; init; }

    public required IReadOnlyList<CountedRef> LootLists { get; init; }
    public required IReadOnlyList<CountedRef> Items { get; init; }

    /// <summary>Whose body it is.</summary>
    public required Body? Body { get; init; }

    /// <summary>The shop that puts some of its stock on display here.</summary>
    public required ShopDisplay? Shop { get; init; }

    public required IReadOnlyList<Ref> Owners { get; init; }
}

/// <summary>What a body holds besides the container's own lists.</summary>
public sealed record Body
{
    public required Ref Character { get; init; }

    /// <summary>The armour from the character's own lists and items is on the body.</summary>
    public required bool KeepsArmor { get; init; }

    /// <summary>Everything else from the character's own lists and items is on the body.</summary>
    public required bool KeepsOtherItems { get; init; }
}

public sealed record ShopDisplay
{
    public required Ref Shop { get; init; }

    /// <summary>How many different stacks of the stock the game draws. It puts out one item of each.</summary>
    public required int ItemCount { get; init; }

    /// <summary>The highest value of an item that is put out.</summary>
    public required int MaxValue { get; init; }
}

/// <summary>
/// Vines that block a way until they are destroyed, by their weak element at once or by damage.
/// </summary>
public sealed record Vines
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>
    /// The asset name of the element that destroys them at once, as in `Potion.Element`. The game has no
    /// display name for an element.
    /// </summary>
    public required string? WeakTo { get; init; }

    /// <summary>The only type of damage that harms them, or null when every type does.</summary>
    public required string? HarmedBy { get; init; }

    public required double Health { get; init; }
    public required int Experience { get; init; }
}

/// <summary>An item that lies in the world, or one that a small animal holds.</summary>
public sealed record PlacedItem
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    public required Ref Item { get; init; }

    /// <summary>
    /// The game class of what holds the item and drops it when it flees from the player or is hit, such as
    /// `Minko`. Null for an item that lies there.
    /// </summary>
    public required string? DroppedBy { get; init; }

    public required int Count { get; init; }

    /// <summary>The share of full durability from 0 to 1, or -1 for a ruined item. Null without durability.</summary>
    public required double? Durability { get; init; }

    public required IReadOnlyList<Ref> Owners { get; init; }
}

public sealed record Plant
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    public required Ref? Item { get; init; }
    public required int Count { get; init; }

    /// <summary>In game days. Null when the plant does not grow back.</summary>
    public required int? RegrowDays { get; init; }

    public required int Experience { get; init; }
}

/// <summary>A place where the game creates characters that have no record of their own.</summary>
public sealed record Spawner
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    /// <summary>The game class, such as `NPCRandomSpawner`.</summary>
    public required string GameClass { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    public required LevelRule Level { get; init; }

    /// <summary>
    /// The groups that come first, in this order and without a draw. The next one comes when the one
    /// before is dead and <see cref="RespawnTime"/> has passed.
    /// </summary>
    public required IReadOnlyList<SpawnGroup> Stages { get; init; }

    /// <summary>The groups drawn by weight after the last stage. Empty when nothing comes back.</summary>
    public required IReadOnlyList<SpawnGroup> Respawns { get; init; }

    /// <summary>
    /// In game seconds, from when the game finds the whole group dead. Null when nothing comes back, or when
    /// the group comes back each time the area loads.
    /// </summary>
    public required double? RespawnTime { get; init; }

    /// <summary>What the spawner adds to the character's own definition.</summary>
    public required SpawnAdditions? Additions { get; init; }

    /// <summary>
    /// What the character of this spawner carries, `Additions` included. It is the same in every game, because
    /// the spawner holds the seed of the roll. Null for a spawner without a seed, whose characters carry
    /// `Character.Carries`.
    /// </summary>
    public required IReadOnlyList<CarriedItem>? Carries { get; init; }
}

public sealed record SpawnAdditions
{
    /// <summary>As `Person.Outfit`. These replace every piece of armour from the lists and items.</summary>
    public required IReadOnlyList<Ref>? Outfit { get; init; }

    public required IReadOnlyList<CountedRef> LootLists { get; init; }
    public required IReadOnlyList<CountedRef> Items { get; init; }
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }
    public required IReadOnlyList<Ref> JoinsFactions { get; init; }
    public required IReadOnlyList<Ref> Dialogues { get; init; }
}

/// <summary>
/// Characters that appear together. When the game draws a respawn, it leaves out the groups whose
/// <see cref="During"/> does not cover the hour, draws a number among the rest, and then takes the group
/// with that number from the full list. With a group left out, the one that appears can be an earlier one
/// than was drawn, even one whose hours do not apply. So near such a group, neither the hours nor the
/// weights say what comes.
/// </summary>
public sealed record SpawnGroup
{
    /// <summary>
    /// Null for a group that no draw selects. When all weights of a draw are 0, the game always takes the
    /// first group.
    /// </summary>
    public required int? Weight { get; init; }

    /// <summary>The hours in which the draw counts the group. Null for every hour. Stages ignore it.</summary>
    public required TimeRange? During { get; init; }

    /// <summary>The number of characters. Null when every entry appears once.</summary>
    public required GroupSize? Size { get; init; }

    public required IReadOnlyList<Spawn> Spawns { get; init; }
}

public sealed record GroupSize
{
    public required int Min { get; init; }
    public required int Max { get; init; }
}

/// <summary>
/// A character of a group. The game fills the places one by one. It takes the first entry that has a
/// weight and is below its minimum. After that it rolls a number from 0 to one less than a sum, and takes
/// the first available entry at which the running total of the weights reaches the number. The sum counts
/// only entries without a maximum and entries that have reached theirs. While it is 0, the first available
/// entry with a weight always wins, so a weight is not a chance.
/// </summary>
public sealed record Spawn
{
    public required Ref? Character { get; init; }

    /// <summary>Null when every entry of the group appears once.</summary>
    public required SpawnRule? Rule { get; init; }
}

public sealed record SpawnRule
{
    public required int Weight { get; init; }

    public required int MinCount { get; init; }

    /// <summary>Null when the entry can appear any number of times.</summary>
    public required int? MaxCount { get; init; }
}

/// <summary>A point where one of several scenes may play out.</summary>
public sealed record Encounter
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    public required LevelRule Level { get; init; }

    /// <summary>The weight of the draw in which nothing happens.</summary>
    public required int NothingWeight { get; init; }

    /// <summary>In game seconds, until the next draw.</summary>
    public required double NothingDuration { get; init; }

    public required IReadOnlyList<EncounterScene> Scenes { get; init; }
}

public sealed record EncounterScene
{
    public required string? Name { get; init; }

    /// <summary>The weight in the draw while every condition holds. Otherwise it is 0.</summary>
    public required int Weight { get; init; }

    /// <summary>In game seconds, until the next draw.</summary>
    public required double Duration { get; init; }

    public required IReadOnlyList<Check> Conditions { get; init; }
    public required IReadOnlyList<EncounterCharacter> Characters { get; init; }
}

public sealed record EncounterCharacter
{
    public required Ref Character { get; init; }

    /// <summary>
    /// True when the game draws a new seed for its items each time, which it does for a character with a point
    /// of its own to stand on. False for one that always carries `Character.Carries`.
    /// </summary>
    public required bool DrawsItems { get; init; }

    /// <summary>The shop it runs during the encounter. The game restocks it each time.</summary>
    public required Ref? Shop { get; init; }

    public required IReadOnlyList<Ref> Dialogues { get; init; }
}
