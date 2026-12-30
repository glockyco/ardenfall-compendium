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
    // A bed for the player and a ladder would give their scene something to use that no reader knows yet.
    [InlineData(typeof(PlayerSleepBed), true)]
    [InlineData(typeof(Ladder), true)]
    [InlineData(typeof(InteractableSign), false)]
    [InlineData(typeof(PickablePlant), false)]
    [InlineData(typeof(AnimatedOpen), false)]
    [InlineData(typeof(SavePoint), false)]
    public void The_check_finds_a_usable_type_that_no_list_names(Type type, bool isUnread) =>
        Assert.Equal(isUnread, UsableComponents.IsUnread(type));

    /// <summary>What a switch reports when it changes no row, although a chest that it brings has none.</summary>
    [Fact]
    public void A_switch_holds_something_usable_only_with_a_type_that_no_reason_leaves_out()
    {
        Assert.Equal(
            new[] { nameof(StaticContainer) },
            UsableComponents.WithoutReason(new[] { typeof(FlickeringLight), typeof(StaticContainer), typeof(StaticContainer) }));
        // A light and the door of a stove.
        Assert.Empty(UsableComponents.WithoutReason(new[] { typeof(FlickeringLight), typeof(AnimatedOpen) }));
    }
}
