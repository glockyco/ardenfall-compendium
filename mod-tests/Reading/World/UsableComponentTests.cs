using System;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class UsableComponentTests
{
    [Fact]
    public void Every_listed_type_is_one_that_a_player_can_use_or_hit() =>
        Assert.All(
            UsableComponents.Read.Concat(UsableComponents.LeftOut.Keys),
            type => Assert.True(UsableComponents.IsUsable(type), type.Name));

    [Theory]
    // A bed for the player and a sign give their scene something to use that no reader knows yet.
    [InlineData(typeof(PlayerSleepBed), true)]
    [InlineData(typeof(InteractableSign), true)]
    [InlineData(typeof(PickablePlant), false)]
    [InlineData(typeof(AnimatedOpen), false)]
    [InlineData(typeof(SavePoint), false)]
    public void The_check_finds_a_usable_type_that_no_list_names(Type type, bool isUnread) =>
        Assert.Equal(isUnread, UsableComponents.IsUnread(type));
}
