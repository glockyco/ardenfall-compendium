using System;
using System.Collections.Generic;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Demo;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export;

public static partial class SnapshotMembers
{
    private static IEnumerable<SnapshotMember> Own() => new[]
    {
        SnapshotMember.Gap<Shop>(nameof(Snapshot.Shops)),
        SnapshotMember.Gap<Recipe>(nameof(Snapshot.Recipes)),
        SnapshotMember.Gap<RegionArea>(nameof(Snapshot.RegionAreas)),
        SnapshotMember.Gap<CrimeRegion>(nameof(Snapshot.CrimeRegions)),
        SnapshotMember.FromScenes<Vines>(nameof(Snapshot.Vines)),
        SnapshotMember.Gap<Encounter>(nameof(Snapshot.Encounters)),
        SnapshotMember.Gap<KnowledgeEntry>(nameof(Snapshot.Knowledge)),
        SnapshotMember.Gap<Rumour>(nameof(Snapshot.Rumours)),

        Beside(nameof(DemoValues.Merchants), new MerchantsReader()),
        Beside(nameof(DemoValues.Creatures), new CreaturesReader()),
        Beside(nameof(DemoValues.Brews), new BrewsReader()),
        Beside(nameof(DemoValues.Loadouts), new LoadoutsReader()),
        Beside(nameof(DemoValues.RepeatedUses), new RepeatedUsesReader()),
        Beside(nameof(DemoValues.Companions), new CompanionsReader()),
    };

    private static IEnumerable<IReader<GameAnswer?>> OwnAnswers() => Array.Empty<IReader<GameAnswer?>>();

    private static SnapshotMember Beside<TRow>(string name, IReader<TRow?> reader)
        where TRow : class => SnapshotMember.Beside(typeof(DemoValues), "demo/", name, reader);
}
