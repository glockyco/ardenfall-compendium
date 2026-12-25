using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed partial class CraftingStationReader
{
    /// <summary>The released Demo knows no cooking.</summary>
    private static Craft CraftOf(AlchemyInteractive _) => Craft.Alchemy;
}
