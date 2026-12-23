using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

/// <summary>A point in the game world. X and Z lie on the ground, Y is the height, in metres.</summary>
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

    /// <summary>What the game calls a door into this map when the cell has no name.</summary>
    public required string? DoorName { get; init; }

    public required int CellSize { get; init; }
    public required int GridOffsetX { get; init; }
    public required int GridOffsetY { get; init; }
    public required int GridWidth { get; init; }
    public required int GridHeight { get; init; }
    public required IReadOnlyList<MapLabel> Labels { get; init; }
}

public sealed record MapLabel
{
    public required string Text { get; init; }
    public required double X { get; init; }
    public required double Z { get; init; }
}

public sealed record Cell
{
    public required string Id { get; init; }
    public required Ref Map { get; init; }
    public required int GridX { get; init; }
    public required int GridY { get; init; }

    /// <summary>The name a player reads, or null when the cell has none.</summary>
    public required string? Name { get; init; }

    public required int Level { get; init; }
    public required string? Region { get; init; }
    public required Ref? CrimeRegion { get; init; }
}

public sealed record Place
{
    public required string Id { get; init; }
    public required string? Name { get; init; }
    public required string PlaceType { get; init; }
    public required bool Enabled { get; init; }
    public required bool ShownOnMap { get; init; }
    public required bool DebugOnly { get; init; }
    public required bool AnnouncedOnEntry { get; init; }
    public required Icon? Icon { get; init; }
    public required Position? Position { get; init; }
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
    public required int Prisons { get; init; }
}

public sealed record Door
{
    public required string Id { get; init; }
    public required Position Position { get; init; }

    /// <summary>The name a player reads on the door.</summary>
    public required string? Name { get; init; }

    public required Lock Lock { get; init; }
    public required LevelRule Level { get; init; }

    /// <summary>When the door is locked by the clock.</summary>
    public required TimeRange? LockedDuring { get; init; }

    /// <summary>Where the door leads, for one that changes the area.</summary>
    public required Position? LeadsTo { get; init; }

    /// <summary>The door on the other side.</summary>
    public required Ref? OtherSide { get; init; }

    public required IReadOnlyList<Ref> Owners { get; init; }
}

public sealed record TimeRange
{
    /// <summary>In hours, from 0 to 24.</summary>
    public required double From { get; init; }

    public required double To { get; init; }
}

public sealed record Lock
{
    public required string State { get; init; }
    public required string Level { get; init; }
    public required bool CanBePicked { get; init; }
    public required string? Label { get; init; }
    public required IReadOnlyList<Ref> Keys { get; init; }
}

public sealed record Container
{
    public required string Id { get; init; }
    public required Position Position { get; init; }
    public required string? Name { get; init; }
    public required LevelRule Level { get; init; }
    public required Lock Lock { get; init; }
    public required IReadOnlyList<CountedRef> LootLists { get; init; }
    public required IReadOnlyList<CountedRef> Items { get; init; }
    public required IReadOnlyList<Ref> Owners { get; init; }
}

/// <summary>An item that lies in the world, or a list that is rolled to lie there.</summary>
public sealed record PlacedItem
{
    public required string Id { get; init; }
    public required Position Position { get; init; }
    public required Ref? Item { get; init; }
    public required Ref? LootList { get; init; }
    public required LevelRule? Level { get; init; }
    public required int Count { get; init; }
    public required IReadOnlyList<LeveledRef> Enchantments { get; init; }
    public required IReadOnlyList<Ref> Owners { get; init; }
}

public sealed record Plant
{
    public required string Id { get; init; }
    public required Position Position { get; init; }
    public required Ref? Item { get; init; }
    public required int Count { get; init; }

    /// <summary>In game days. Null when the plant does not grow back.</summary>
    public required int? RegrowDays { get; init; }

    public required int Experience { get; init; }
}

public sealed record Spawner
{
    public required string Id { get; init; }
    public required Position Position { get; init; }
    public required LevelRule? Level { get; init; }

    /// <summary>The choices made once, when a new game starts. One is drawn by weight.</summary>
    public required IReadOnlyList<SpawnGroup> Initial { get; init; }

    /// <summary>The choices made at each respawn. Empty when nothing comes back.</summary>
    public required IReadOnlyList<SpawnGroup> Respawns { get; init; }

    /// <summary>In game seconds.</summary>
    public required double? RespawnTime { get; init; }
}

public sealed record SpawnGroup
{
    public required int Weight { get; init; }
    public required IReadOnlyList<Spawn> Spawns { get; init; }
}

public sealed record Spawn
{
    public required Ref? Character { get; init; }
    public required Ref? Person { get; init; }
    public required int MinCount { get; init; }
    public required int MaxCount { get; init; }
}

/// <summary>A point where one of several scenes may play out.</summary>
public sealed record Encounter
{
    public required string Id { get; init; }
    public required Position Position { get; init; }
    public required LevelRule Level { get; init; }
    public required int NothingWeight { get; init; }
    public required double NothingDuration { get; init; }
    public required IReadOnlyList<EncounterScene> Scenes { get; init; }
}

public sealed record EncounterScene
{
    public required string Name { get; init; }
    public required int Weight { get; init; }
    public required double Duration { get; init; }
    public required IReadOnlyList<Check> Conditions { get; init; }
    public required IReadOnlyList<EncounterCharacter> Characters { get; init; }
}

public sealed record EncounterCharacter
{
    public required IReadOnlyList<SpawnGroup> Groups { get; init; }
    public required Ref? Character { get; init; }
    public required Ref? Shop { get; init; }
    public required IReadOnlyList<Ref> Dialogues { get; init; }
}
