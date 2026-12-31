using System.Collections.Generic;
using Ardenfall;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class OwnedAreaTests
{
    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public void An_exception_gets_the_owners_unless_it_is_marked(bool noOwnership, bool givesOwners) =>
        Assert.Equal(
            givesOwners,
            OwnedAreas.GivesOwners(new OwnedStaticsVolume.IgnoredStaticObject { doNotApplyOwnership = noOwnership }));

    [Fact]
    public void An_area_that_names_its_owners_itself_gives_them_without_a_record()
    {
        var owners = new OwnedObject { factionOwners = new List<Faction> { GameObjects.Alive<Faction>() } };
        var area = GameObjects.Alive<OwnedStaticsVolume>();
        GameObjects.Set(typeof(OwnedStaticsVolume), area, "selfOwner", true);
        GameObjects.Set(typeof(OwnedStaticsVolume), area, "owner", owners);

        var gift = OwnedAreas.Gift(area);

        Assert.Same(owners, gift?.Owners);
        Assert.Empty(gift!.Keys);
    }

    [Fact]
    public void A_thing_is_owned_with_a_named_owner_or_with_the_mark_alone()
    {
        Assert.False(OwnedAreas.HasOwner(new OwnedObject()));
        Assert.True(OwnedAreas.HasOwner(new OwnedObject { isOwnedGeneric = true }));
        Assert.True(OwnedAreas.HasOwner(
            new OwnedObject { factionOwners = new List<Faction> { GameObjects.Alive<Faction>() } }));
    }
}
