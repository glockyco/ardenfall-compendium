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

    /// <summary>What everyone in this map has of <see cref="Sight.Distance"/>, where 1 is all of it.</summary>
    public required double SightShare { get; init; }

    /// <summary>The same for <see cref="Sight.DistanceOnceAware"/>.</summary>
    public required double SightShareOnceAware { get; init; }

    /// <summary>What reaches the people in this map of the distance at which a sound can be heard, where 1 is all of it.</summary>
    public required double HearingShare { get; init; }

    /// <summary>The factor on top of <see cref="HearingShare"/> for a sound from a spot that the listener can't see.</summary>
    public required double HearingShareUnseen { get; init; }

    /// <summary>
    /// The map that the map screen opens while the player is in this one, or null when it opens this one.
    /// Nobody sees the <see cref="Pictures"/> of a map that has another one here.
    /// </summary>
    public required Ref? OpensInstead { get; init; }

    /// <summary>
    /// The parts that make up the map screen's picture of this map, in the order in which the game draws them.
    /// They touch without overlapping and cover the whole grid. On top the game draws the fog over ground that
    /// the player hasn't seen, then the icons, then the player's own icon. The small map beside the crosshair
    /// draws no fog. Empty when the map has no picture.
    /// </summary>
    public required IReadOnlyList<MapPicture> Pictures { get; init; }

    /// <summary>
    /// The picture that the game lays over the ground far away from the player. No map screen shows it. Null
    /// when the map has none.
    /// </summary>
    public required MapPicture? DistantPicture { get; init; }
}

/// <summary>
/// A picture of the ground from above and the area it covers, on the axes of <see cref="Position"/>. The left
/// edge lies at MinX and the lower edge at MinZ. <see cref="Image"/> gives its size in pixels. A pixel can cover
/// another distance across than up, because the game stores some parts squeezed or stretched. Only the area
/// says where a part belongs.
/// </summary>
public sealed record MapPicture
{
    public required string ImageSha256 { get; init; }
    public required double MinX { get; init; }
    public required double MinZ { get; init; }
    public required double MaxX { get; init; }
    public required double MaxZ { get; init; }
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

/// <summary>
/// The ground of a map that people can walk on, from the navigation mesh the game ships. The mesh knows
/// steps and slopes. It doesn't know swimming, jumping, climbing or lifts, so ground without a link can
/// still be reached.
/// </summary>
public sealed record Ground
{
    public required Ref Map { get; init; }

    /// <summary>X, Y and Z of each corner in turn, in whole millimetres. The axes are those of <see cref="Position"/>.</summary>
    public required IReadOnlyList<int> Vertices { get; init; }

    /// <summary>
    /// The three corners of each triangle in turn, as numbers that count the corners from 0. Triangles next to
    /// each other need not share their corners.
    /// </summary>
    public required IReadOnlyList<int> Triangles { get; init; }

    /// <summary>
    /// Pairs of triangles, counted from 0, between which someone can walk. The first number of a pair is the
    /// smaller one.
    /// </summary>
    public required IReadOnlyList<int> Links { get; init; }
}

/// <summary>
/// A spot at which two parts of the <see cref="Ground"/> that no link joins come so close that a new character
/// might get over, and what a test with the player's body found there. The mesh ends in the same way at a
/// ledge, a fence and a wall, so only <see cref="CrossingResult.Clear"/> shows a way.
/// </summary>
/// <remarks>
/// The test moves the capsule of the player through the solid things of every cell, as the scenes and the trees
/// load. A closed door stops it. Characters and what a quest puts into the world later are not there. Each way
/// has a row for each clear spot, about one for every two metres of an edge, or one row with the best try.
/// A spot whose ground is farther away than a new character jumps has no row.
/// </remarks>
public sealed record Crossing
{
    public required Ref Map { get; init; }

    /// <summary>Where the way starts. The way back is a row of its own.</summary>
    public required GroundPoint From { get; init; }

    public required GroundPoint To { get; init; }

    /// <summary>In metres, how much higher the end lies. A drop has a negative number.</summary>
    public required double Rise { get; init; }

    /// <summary>In metres, seen from above, from the edge of the mesh to the end.</summary>
    public required double Distance { get; init; }

    public required CrossingResult Result { get; init; }

    /// <summary>The easiest move that is clear, or else the one that <see cref="By"/> is about.</summary>
    public required CrossingMove Move { get; init; }

    /// <summary>What is in the way, or why the test proves nothing. Null when the way is clear.</summary>
    public required string? By { get; init; }
}

/// <summary>A point on a triangle of the <see cref="Ground"/>, on the axes of <see cref="Position"/>.</summary>
public sealed record GroundPoint
{
    /// <summary>The number of the triangle, counted from 0.</summary>
    public required int Triangle { get; init; }

    public required double X { get; init; }
    public required double Y { get; init; }
    public required double Z { get; init; }
}

public enum CrossingResult
{
    /// <summary>The body fits at both ends and all along one move, and both ends are solid.</summary>
    Clear,

    /// <summary>Something stops every move.</summary>
    Blocked,

    /// <summary>
    /// Nobody knows. The way passes water that is deep enough to swim, a component can put something solid there,
    /// or the mesh has no solid ground under it.
    /// </summary>
    Untested,
}

public enum CrossingMove
{
    /// <summary>Over the gap or over the edge without a jump.</summary>
    Walk,

    /// <summary>A jump from a stand.</summary>
    Jump,

    /// <summary>A jump out of a sprint, with free ground for a straight run-up.</summary>
    SprintJump,
}

/// <summary>
/// Where a player can touch a thing to use it. The game asks which collider the player looks at, and the
/// `Position` of a thing can lie metres away from that, as with a long beam that stands at its upper end.
/// </summary>
public sealed record TouchArea
{
    /// <summary>The id of the row of the thing, or its `ObjectId` for a speaker and a place of a quest.</summary>
    public required string Id { get; init; }

    /// <summary>The colliders. A mesh is given by the box around it.</summary>
    public required IReadOnlyList<AreaShape> Shapes { get; init; }
}

/// <summary>
/// A solid box that nothing draws, which stops the player. The box can be turned, so it is given by its
/// centre and its three edges.
/// </summary>
public sealed record Barrier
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

    public required Edge3 Width { get; init; }
    public required Edge3 Height { get; init; }
    public required Edge3 Depth { get; init; }
}

/// <summary>
/// One of the rocks that make up an island in the sky, as the box around it with the sides along the axes.
/// Several stand close together for one island. Interiors use the same rocks for their walls.
/// </summary>
public sealed record FloatingIsland
{
    /// <summary>The centre of the box.</summary>
    public required Position Position { get; init; }

    /// <summary>The whole length along each axis, in metres.</summary>
    public required Edge3 Size { get; init; }
}

/// <summary>A spot from which bubbles rise that carry the player up.</summary>
public sealed record BubbleLift
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    /// <summary>Where a bubble starts.</summary>
    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>Where a bubble ends and lets go of the player.</summary>
    public required Position Top { get; init; }
}

/// <summary>
/// An object of a scene that turns other objects on and off. While it is present itself, it decides about
/// the rows it names, in place of their `PresentAtStart`. Several switches can name one row, which is then
/// there only when each of them leaves it on.
/// </summary>
public sealed record Switch
{
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    /// <summary>The game class, such as `QuestSceneObjectSwapper`.</summary>
    public required string GameClass { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>
    /// What has to hold for the switch to be on. Null for a `RandomEncounterPoint`, which is off until the
    /// <see cref="Encounter"/> of the same id draws a scene.
    /// </summary>
    public required Check? When { get; init; }

    /// <summary>
    /// The rows that are there, or that a player can use, while the switch is on. It names the rows of every
    /// object below the ones it turns on.
    /// </summary>
    public required IReadOnlyList<Ref> TurnsOn { get; init; }

    /// <summary>The rows that are there while the switch is off.</summary>
    public required IReadOnlyList<Ref> TurnsOff { get; init; }

    /// <summary>The <see cref="Speaker.ObjectId"/> of each talking object that is there while the switch is on.</summary>
    public required IReadOnlyList<string> SpeakersOn { get; init; }

    /// <summary>The same for the switch being off.</summary>
    public required IReadOnlyList<string> SpeakersOff { get; init; }
}

/// <summary>
/// An area that does something to a player who walks into it. It is a component of a scene or a step of a
/// graph that watches where the player is. Weather, music, map names and the regions of
/// <see cref="RegionArea"/> have no row here.
/// </summary>
public sealed record EntryArea
{
    /// <summary>The id of the object, or `graph id/node` for a step of a graph.</summary>
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    /// <summary>The game class, such as `TeleportPit` or `OnEnterQuestLocation`.</summary>
    public required string GameClass { get; init; }

    /// <summary>Where the object stands. The shapes have centres of their own.</summary>
    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>The player is in the area while inside any of them.</summary>
    public required IReadOnlyList<AreaShape> Shapes { get; init; }

    /// <summary>
    /// The quest or dialogue whose graph watches the area. A quest's graph runs in every game from the start,
    /// also before the quest starts, unless the quest is disabled. A dialogue's graph runs during the
    /// conversation. Null for a component of a scene.
    /// </summary>
    public required Ref? Graph { get; init; }

    /// <summary>The node of the graph that watches the area.</summary>
    public required int? Node { get; init; }

    public required IReadOnlyList<EntryEffect> Effects { get; init; }
}

public enum AreaShapeKind
{
    /// <summary>A box, which can be turned, by its three edges.</summary>
    Box,

    /// <summary>Everything within the radius. With `AnyHeight` it is a circle on the map.</summary>
    Sphere,

    /// <summary>Everything within the radius of a line, which runs along `Height` through the centre.</summary>
    Capsule,

    /// <summary>A shape of triangles. The three edges give the box around it, which is larger than the shape.</summary>
    Mesh,
}

public sealed record AreaShape
{
    public required AreaShapeKind Kind { get; init; }

    /// <summary>The centre.</summary>
    public required Position Position { get; init; }

    /// <summary>In metres, for a sphere or a capsule.</summary>
    public required double? Radius { get; init; }

    /// <summary>For a box or a mesh.</summary>
    public required Edge3? Width { get; init; }

    /// <summary>For a box, a mesh or a capsule.</summary>
    public required Edge3? Height { get; init; }

    /// <summary>For a box or a mesh.</summary>
    public required Edge3? Depth { get; init; }

    /// <summary>The height does not count, so the shape reaches up and down without an end.</summary>
    public required bool AnyHeight { get; init; }
}

public enum EntryMoment
{
    /// <summary>Each time the player walks in.</summary>
    Enter,

    /// <summary>Only the first time.</summary>
    FirstEnter,

    /// <summary>Each time the player walks out.</summary>
    Leave,

    /// <summary>Again and again while the player is inside.</summary>
    Stay,
}

public enum EntryEffectKind
{
    /// <summary>Opens the screen that ends the game. `Continue` can lead on to a <see cref="MovesPlayer"/>.</summary>
    EndsGame,

    /// <summary>Puts the player somewhere else, at one of `Targets`.</summary>
    MovesPlayer,

    ShowsMessage,

    /// <summary>Pushes the player away, as a jump pad does.</summary>
    Launches,

    /// <summary>Does damage or knocks the player back. `Subjects` holds the effects it adds.</summary>
    Harms,

    /// <summary>Adds the effects in `Subjects`.</summary>
    AppliesEffect,

    /// <summary>The area is water, in which the player swims.</summary>
    Swims,

    SavesGame,

    /// <summary>Starts the rumour in `Subjects`.</summary>
    StartsRumour,

    /// <summary>A step of the graph that does none of the above. `Node` finds it in the graph.</summary>
    RunsStep,

    /// <summary>A class the mod does not read. Each one is also a Problem.</summary>
    Unread,
}

public sealed record EntryEffect
{
    public required EntryEffectKind Kind { get; init; }
    public required EntryMoment On { get; init; }

    /// <summary>What has to hold as well. Null when nothing does.</summary>
    public required Check? When { get; init; }

    /// <summary>
    /// What the player does before it happens: an answer to the message, such as `OnCancel`, or `Continue` on
    /// the screen that ends the game. Null when it happens at once.
    /// </summary>
    public required string? After { get; init; }

    /// <summary>
    /// Where the player is put. With several, it is the one the player came by last, or else the first. Empty
    /// when the game works out the place while it runs, and for an effect that moves nobody.
    /// </summary>
    public required IReadOnlyList<Position> Targets { get; init; }

    public required IReadOnlyList<Ref> Subjects { get; init; }

    /// <summary>The message.</summary>
    public required string? Text { get; init; }

    /// <summary>The step in the graph that does it.</summary>
    public required int? Node { get; init; }

    /// <summary>The game class that does it.</summary>
    public required string GameClass { get; init; }
}

/// <summary>A place of the map. The rows leave out those that the game has switched off.</summary>
public sealed record Place
{
    public required string Id { get; init; }
    public required string? Name { get; init; }

    /// <summary>`POI`, `City` or `Region`.</summary>
    [NullOnlyForGap]
    public required string? PlaceType { get; init; }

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

    /// <summary>The people and factions that the game names as owners.</summary>
    public required IReadOnlyList<Ref> Owners { get; init; }

    /// <summary>
    /// Whether the game counts it as somebody's, so that taking or opening it is a crime. This is also true of a
    /// thing that belongs to nobody in particular, and then <see cref="Owners"/> is empty.
    /// </summary>
    public required bool IsOwned { get; init; }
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

    /// <summary>The people and factions that the game names as owners.</summary>
    public required IReadOnlyList<Ref> Owners { get; init; }

    /// <summary>
    /// Whether the game counts it as somebody's, so that taking or opening it is a crime. This is also true of a
    /// thing that belongs to nobody in particular, and then <see cref="Owners"/> is empty.
    /// </summary>
    public required bool IsOwned { get; init; }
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

public enum Craft
{
    Alchemy,
    Cooking,
}

/// <summary>
/// A place where a player brews or cooks. Without one, or an enchantment that stands for one, the game only lists
/// the recipes.
/// </summary>
public sealed record CraftingStation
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

    public required string? Name { get; init; }
    public required Craft Craft { get; init; }
}

/// <summary>
/// One component of a scene that a player can use, hit, pick up or walk into, whether or not a reader knows what it
/// does. The other files hold what the mod understands. This list shows what is missing there. People, creatures and
/// the points at which they appear are not in it.
/// </summary>
public sealed record Thing
{
    /// <summary>
    /// The id of the object and the class. An object can hold several components, and each has its own entry, so this is
    /// not the id of a row.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>
    /// False when the game saves no id for the object. Its id then comes from its cell, component and
    /// position. It is the same in every export of one build, but another build can change it.
    /// </summary>
    public required bool HasSavedId { get; init; }

    public required string GameClass { get; init; }

    /// <summary>The author's name of the object, which the game never shows.</summary>
    public required string ObjectName { get; init; }

    /// <summary>
    /// What a player reads when they look at it, such as the place on a signpost. Null when the class shows no name, or
    /// when a row holds it.
    /// </summary>
    public required string? Name { get; init; }

    public required Position Position { get; init; }

    /// <summary>False when the object is switched off until something in the game brings it in.</summary>
    public required bool PresentAtStart { get; init; }

    /// <summary>The rows that the readers made of it. A talking object names its conversations.</summary>
    public required IReadOnlyList<Ref> Rows { get; init; }

    /// <summary>What a player gets for using it, when no row says so.</summary>
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }

    /// <summary>
    /// Why no reader reads this class. Null for a class that one reads, for one whose objects have to be judged one by
    /// one, and for one that nobody has looked at yet, which is also a Problem.
    /// </summary>
    public required string? LeftOut { get; init; }
}

/// <summary>
/// Something that people use in their routines, such as a bed, a seat, a stall or a drum. A routine names the tags
/// that it looks for, and a person takes one of the free objects with such a tag in the area of the routine.
/// </summary>
public sealed record UsableObject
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
    /// The author's name of the object, such as `pre_aiobject_utility_play-drum`. Nothing else tells what someone
    /// does with it, and the game never shows it.
    /// </summary>
    public required string ObjectName { get; init; }

    /// <summary>The asset names of its tags, as in <see cref="Routine.Uses"/>. An object without any fits every routine.</summary>
    public required IReadOnlyList<string> Uses { get; init; }

    /// <summary>What the game offers a player at the object, such as `Sit in`. Null when it offers no such text.</summary>
    public required string? Prompt { get; init; }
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

    /// <summary>The people and factions that the game names as owners.</summary>
    public required IReadOnlyList<Ref> Owners { get; init; }

    /// <summary>
    /// Whether the game counts it as somebody's, so that taking or opening it is a crime. This is also true of a
    /// thing that belongs to nobody in particular, and then <see cref="Owners"/> is empty.
    /// </summary>
    public required bool IsOwned { get; init; }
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
    /// the seed of the roll is the same. Null for a spawner with <see cref="DrawsItems"/>. Null also for one that
    /// adds nothing, whose characters carry `Character.Carries`.
    /// </summary>
    public required IReadOnlyList<CarriedItem>? Carries { get; init; }

    /// <summary>
    /// True when the game draws a new seed for the items of each character that comes. They then roll the lists of
    /// the character and of `Additions` anew. False when the items are the same each time.
    /// </summary>
    public required bool DrawsItems { get; init; }

    /// <summary>
    /// What the character of this spawner does. Null for a spawner whose characters follow
    /// `Character.Routines`.
    /// </summary>
    public required IReadOnlyList<Routine>? Routines { get; init; }
}

public sealed record SpawnAdditions
{
    /// <summary>As `Person.Outfit`. These replace every piece of armour from the lists and items.</summary>
    public required IReadOnlyList<Ref>? Outfit { get; init; }

    public required IReadOnlyList<CountedRef> LootLists { get; init; }
    public required IReadOnlyList<CountedRef> Items { get; init; }
    public required IReadOnlyList<AppliedEffect> Effects { get; init; }
    public required IReadOnlyList<Ref> JoinsFactions { get; init; }
    [NullOnlyForGap]
    public required IReadOnlyList<Ref>? Dialogues { get; init; }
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
    /// True when the game draws a new seed for its items each time. False for one that always carries
    /// `Character.Carries`.
    /// </summary>
    public required bool DrawsItems { get; init; }

    /// <summary>The shop it runs during the encounter. The game restocks it each time.</summary>
    public required Ref? Shop { get; init; }

    public required IReadOnlyList<Ref> Dialogues { get; init; }

    /// <summary>True for one that walks after the leader of its scene, whatever its own routines say.</summary>
    public required bool FollowsLeader { get; init; }

    /// <summary>What it does during the encounter. Null for one that follows `Character.Routines`.</summary>
    public required IReadOnlyList<Routine>? Routines { get; init; }
}
