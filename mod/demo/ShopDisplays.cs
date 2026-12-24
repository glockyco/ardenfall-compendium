using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal static class ShopDisplays
{
    /// <summary>In the Demo no container shows a shop's stock.</summary>
    public static ShopDisplay? Of(ReadingRun run, StaticContainer container, Ref owner) => null;
}
