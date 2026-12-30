using System.Collections.Generic;
using Ardenfall;
using Ardenfall.Shop;

namespace ArdenfallCompendium.Reading;

public static partial class SceneReaders
{
    private static IEnumerable<ISceneReader> Own() => new ISceneReader[]
    {
        new RegionAreaReader(),
        new VinesReader(),
        new EncounterReader(),
    };
}

public static partial class PlacingComponents
{
    static partial void AddOwn()
    {
        Read.Add(typeof(ShopContainer));
        Read.Add(typeof(RandomEncounterPoint));
        LeftOut.Add(typeof(BalanceTestVolumeV2), "Asks a developer which enemies to create in a test area.");
        Content.Add(typeof(ShopDataAsset));
    }
}

public static partial class UsableComponents
{
    static partial void AddOwn()
    {
        Read.Add(typeof(DestructableVines));
        LeftOut.Add(typeof(AlarmBell), "A gong that calls the people near it against their enemies. A player gets nothing from it.");
    }
}

public static partial class ThingComponents
{
    static partial void AddOwn()
    {
        Names.Add(typeof(AlarmBell), "objectName");
        Characters.Add(typeof(NPCRandomSpawner));
        Characters.Add(typeof(RandomEncounterPoint));
        Parts.Add(typeof(WaterVolumeChild));
    }
}
