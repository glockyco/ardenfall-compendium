using Ardenfall;

namespace ArdenfallCompendium.Reading;

public sealed partial class OwnedAreas
{
    internal static AreaGift? Gift(OwnedStaticsVolume area) => RecordGift(area);

    /// <summary>
    /// The Demo reads this flag the wrong way round. An object marked `doNotApplyOwnership` still gets the
    /// owners, and one listed without the mark does not.
    /// </summary>
    public static bool GivesOwners(OwnedStaticsVolume.IgnoredStaticObject? exception) =>
        exception == null || exception.doNotApplyOwnership;
}
