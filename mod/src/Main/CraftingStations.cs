using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed partial class CraftingStationReader
{
    private static Craft CraftOf(AlchemyInteractive station) => station.isCooking ? Craft.Cooking : Craft.Alchemy;
}
