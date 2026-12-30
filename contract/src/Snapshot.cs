using System.Collections.Generic;

namespace ArdenfallCompendium.Contract;

// The contract between the mod and everything that reads its export. `contract/generate` writes the
// JSON Schema and the TypeScript types from these records.
//
// Every member is `required`, so the mod does not compile until it reads the value. A value the game
// can leave out is nullable. Null means that the game sets nothing, never that the mod failed to read
// it: a failed read is a Problem. A member marked `NullOnlyForGap` has a value in every row, unless `Gaps`
// says that this game has no such member.

/// <summary>Everything one export reads. Each member becomes one file.</summary>
public sealed record Snapshot
{
    public required Build Build { get; init; }
    public required IReadOnlyList<Problem> Problems { get; init; }

    /// <summary>What this game does not have. Empty for a game that fills every member.</summary>
    public required IReadOnlyList<Gap> Gaps { get; init; }

    public required IReadOnlyList<Item> Items { get; init; }
    public required IReadOnlyList<ItemCategory> ItemCategories { get; init; }
    public required IReadOnlyList<ItemTag> ItemTags { get; init; }
    public required IReadOnlyList<LootList> LootLists { get; init; }
    public required IReadOnlyList<Shop> Shops { get; init; }
    public required IReadOnlyList<TradeDiscount> TradeDiscounts { get; init; }
    public required IReadOnlyList<Recipe> Recipes { get; init; }

    public required IReadOnlyList<Spell> Spells { get; init; }
    public required IReadOnlyList<Effect> Effects { get; init; }
    public required IReadOnlyList<Enchantment> Enchantments { get; init; }

    public required IReadOnlyList<Character> Characters { get; init; }
    public required IReadOnlyList<Person> People { get; init; }
    public required IReadOnlyList<Race> Races { get; init; }
    public required IReadOnlyList<PlayableRace> PlayableRaces { get; init; }
    public required IReadOnlyList<Stat> Stats { get; init; }
    public required IReadOnlyList<Perk> Perks { get; init; }
    public required IReadOnlyList<Trait> Traits { get; init; }
    public required IReadOnlyList<Faction> Factions { get; init; }
    public required Balance Balance { get; init; }
    public required IReadOnlyList<LevelPoints> LevelPoints { get; init; }

    /// <summary>The numbers that only the scene holds in which the game plays, such as the length of a day.</summary>
    public required IReadOnlyList<BalanceValue> WorldNumbers { get; init; }

    public required IReadOnlyList<Map> Maps { get; init; }
    public required IReadOnlyList<Cell> Cells { get; init; }
    public required IReadOnlyList<RegionArea> RegionAreas { get; init; }
    public required IReadOnlyList<Ground> Grounds { get; init; }
    public required IReadOnlyList<Crossing> Crossings { get; init; }
    public required IReadOnlyList<Barrier> Barriers { get; init; }
    public required IReadOnlyList<FloatingIsland> FloatingIslands { get; init; }
    public required IReadOnlyList<BubbleLift> BubbleLifts { get; init; }
    public required IReadOnlyList<TouchArea> TouchAreas { get; init; }
    public required IReadOnlyList<EntryArea> EntryAreas { get; init; }
    public required IReadOnlyList<Switch> Switches { get; init; }
    public required IReadOnlyList<Place> Places { get; init; }
    public required IReadOnlyList<CrimeRegion> CrimeRegions { get; init; }
    public required IReadOnlyList<Door> Doors { get; init; }
    public required IReadOnlyList<Portal> Portals { get; init; }
    public required IReadOnlyList<Container> Containers { get; init; }
    public required IReadOnlyList<Vines> Vines { get; init; }
    public required IReadOnlyList<PlacedItem> PlacedItems { get; init; }
    public required IReadOnlyList<Plant> Plants { get; init; }
    public required IReadOnlyList<CraftingStation> CraftingStations { get; init; }
    public required IReadOnlyList<UsableObject> UsableObjects { get; init; }
    public required IReadOnlyList<Thing> Things { get; init; }
    public required IReadOnlyList<Spawner> Spawners { get; init; }
    public required IReadOnlyList<Encounter> Encounters { get; init; }

    public required IReadOnlyList<Quest> Quests { get; init; }
    public required IReadOnlyList<Dialogue> Dialogues { get; init; }

    public required IReadOnlyList<KnowledgeEntry> Knowledge { get; init; }
    public required IReadOnlyList<Rumour> Rumours { get; init; }
    public required IReadOnlyList<Tutorial> Tutorials { get; init; }
    public required IReadOnlyList<LoreTerm> LoreTerms { get; init; }
    public required IReadOnlyList<TextMark> TextMarks { get; init; }

    public required IReadOnlyList<GameAnswer> GameAnswers { get; init; }
    public required IReadOnlyList<Image> Images { get; init; }
}

/// <summary>Which game answered and which mod asked.</summary>
public sealed record Build
{
    public required string ProductName { get; init; }
    public required string GameVersion { get; init; }

    /// <summary>The name of the build that graphs compare with, in a check of the kind `Program` named `buildProfile`.</summary>
    public required string? BuildProfile { get; init; }

    /// <summary>SHA-256 of the running game's Assembly-CSharp.dll.</summary>
    public required string GameAssemblySha256 { get; init; }

    /// <summary>SHA-256 of the Assembly-CSharp.dll the mod was compiled against.</summary>
    public required string CompiledAgainstSha256 { get; init; }

    public required string ModSha256 { get; init; }
    public required string ExportedAt { get; init; }
}

public enum ProblemKind
{
    /// <summary>
    /// The game points at an object that does not exist. The row holds null in its place or leaves it out.
    /// </summary>
    UnresolvedReference,

    /// <summary>The game's graph holds a node type the mod does not read.</summary>
    UnreadNode,

    /// <summary>A scene holds a component that places something and that no reader reads.</summary>
    UnreadComponent,

    /// <summary>The game sets a value that no build before it has set, so the contract has no member for it.</summary>
    UnreadMember,

    /// <summary>Two rows of one kind have the same id.</summary>
    DuplicateIdentity,

    /// <summary>Reading a value threw.</summary>
    ReadFailed,
}

/// <summary>Something the mod could not read. Each one needs a fix or a recorded reason before a release.</summary>
public sealed record Problem
{
    public required ProblemKind Kind { get; init; }

    /// <summary>The row the problem belongs to.</summary>
    public required Ref? Owner { get; init; }

    /// <summary>The game member that was read, such as `ItemData.icon`.</summary>
    public required string Member { get; init; }

    public required string Detail { get; init; }
}

public enum Kind
{
    Item,
    ItemCategory,
    ItemTag,
    LootList,
    Shop,
    TradeDiscount,
    Recipe,
    Spell,
    Effect,
    Enchantment,
    Character,
    Person,
    Race,
    PlayableRace,
    Stat,
    Perk,
    Trait,
    Faction,
    Map,
    Cell,
    RegionArea,
    Barrier,
    BubbleLift,
    EntryArea,
    Switch,
    Place,
    CrimeRegion,
    Door,
    Portal,
    Container,
    Vines,
    PlacedItem,
    Plant,
    CraftingStation,
    UsableObject,
    Spawner,
    Encounter,
    Quest,
    Dialogue,
    Knowledge,
    Rumour,
    Tutorial,
}

/// <summary>
/// Points at a row of another file. The id is the game's own identity for the object: the GUID in its
/// lookup table, the id of its record, or the asset name for a type the lookup table leaves out.
/// </summary>
public sealed record Ref
{
    public required Kind Kind { get; init; }
    public required string Id { get; init; }
}

/// <summary>A sprite that the export wrote as a file.</summary>
public sealed record Image
{
    public required string Sha256 { get; init; }
    public required string Path { get; init; }
    public required int Width { get; init; }
    public required int Height { get; init; }
}

/// <summary>An icon and the colour the game tints it with.</summary>
public sealed record Icon
{
    public required string Sha256 { get; init; }

    /// <summary>`#rrggbbaa`, or null when the game draws the sprite as it is.</summary>
    public required string? Tint { get; init; }
}

/// <summary>What the running game answers for a row, read apart from the fields and compared with them.</summary>
public sealed record GameAnswer
{
    public required Ref About { get; init; }
    public required GameQuestion Question { get; init; }

    /// <summary>The inputs of the call, such as the level, as `name=value`. Empty when it has none.</summary>
    public required IReadOnlyList<string> Inputs { get; init; }

    public required IReadOnlyList<string> Answer { get; init; }
}

public enum GameQuestion
{
    /// <summary>The tooltip a player reads.</summary>
    Tooltip,

    /// <summary>The name a player reads.</summary>
    Name,

    /// <summary>The stock a shop generates, one `count item-id` a line.</summary>
    ShopStock,

    /// <summary>What a loot list yields over many rolls, one `item-id appearances total` a line.</summary>
    LootRolls,

    /// <summary>The value that a dialogue check compares with.</summary>
    CheckThreshold,

    /// <summary>The text of a book, split at the page breaks its author set.</summary>
    BookPages,
}
