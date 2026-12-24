using System.Collections.Generic;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export.Answers;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export;

public static partial class SnapshotMembers
{
    /// <summary>The members that the released Demo cannot fill.</summary>
    private static IEnumerable<SnapshotMember> Own() => new[]
    {
        SnapshotMember.From(nameof(Snapshot.Shops), new ShopsReader()),
        SnapshotMember.FromScenes<RegionArea>(nameof(Snapshot.RegionAreas)),
        SnapshotMember.From(nameof(Snapshot.CrimeRegions), new CrimeRegionReader()),
        SnapshotMember.FromScenes<Vines>(nameof(Snapshot.Vines)),
        SnapshotMember.FromScenes<Encounter>(nameof(Snapshot.Encounters)),
        SnapshotMember.From(nameof(Snapshot.Knowledge), new KnowledgeReader()),
        SnapshotMember.From(nameof(Snapshot.Rumours), new RumoursReader()),
        // The recipes a player knows at the start lie in the PotionRecipeManager of the world scene and nowhere else.
        SnapshotMember.FromWorldScene(nameof(Snapshot.Recipes), new RecipesReader()),
    };

    private static IEnumerable<IReader<GameAnswer?>> OwnAnswers() => new IReader<GameAnswer?>[]
    {
        new RecipeNameAnswers(),
        new ShopStockAnswers(),
    };
}
