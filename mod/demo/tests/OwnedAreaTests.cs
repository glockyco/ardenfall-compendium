using Ardenfall;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Demo;

public sealed class OwnedAreaTests
{
    [Theory]
    [InlineData(true, true)]
    [InlineData(false, false)]
    public void An_exception_gets_the_owners_only_when_it_is_marked(bool noOwnership, bool givesOwners) =>
        Assert.Equal(
            givesOwners,
            OwnedAreas.GivesOwners(new OwnedStaticsVolume.IgnoredStaticObject { doNotApplyOwnership = noOwnership }));
}
