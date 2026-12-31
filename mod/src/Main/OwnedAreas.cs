using System;
using Ardenfall;
using Ardenfall.Item;

namespace ArdenfallCompendium.Reading;

public sealed partial class OwnedAreas
{
    private static readonly HiddenField<OwnedStaticsVolume, bool> HasOwnersItself = new("selfOwner");
    private static readonly HiddenField<OwnedStaticsVolume, OwnedObject> OwnersOf = new("owner");

    /// <summary>An area can name its owners itself. Then the game ignores its record and gives no keys.</summary>
    internal static AreaGift? Gift(OwnedStaticsVolume area) =>
        HasOwnersItself.Of(area) ? new AreaGift(OwnersOf.Of(area), Array.Empty<ItemData>()) : RecordGift(area);

    public static bool GivesOwners(OwnedStaticsVolume.IgnoredStaticObject? exception) =>
        exception == null || !exception.doNotApplyOwnership;
}
