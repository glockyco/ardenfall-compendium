using Ardenfall;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using Xunit;

namespace ArdenfallCompendium.Tests.Main;

/// <summary>The Demo has breakable things that give something, and a reader for them.</summary>
public sealed class IdleComponentTests
{
    [Fact]
    public void A_component_that_places_nothing_yet_is_reported_once_it_does()
    {
        var pot = GameObjects.Alive<SimpleDestructable>();
        pot.dropItems = true;
        pot.dropItemLists = new() { null };
        pot.dropAdditionalItems = new();

        Assert.False(PlacingComponents.Idle[typeof(SimpleDestructable)](pot));
        pot.giveXPOnDestroy = 5;
        Assert.True(PlacingComponents.Idle[typeof(SimpleDestructable)](pot));
    }
}
