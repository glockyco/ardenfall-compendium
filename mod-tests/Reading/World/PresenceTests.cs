using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class PresenceTests
{
    private sealed class Thing
    {
        public Thing(bool isOn, Thing? above) => (IsOn, Above) = (isOn, above);

        public bool IsOn { get; }
        public Thing? Above { get; }
    }

    /// <param name="objects">From the top down: `1` is on, `0` is off and `s` is off until a switch turns it on.</param>
    [Theory]
    [InlineData("1", true)]
    [InlineData("11", true)]
    [InlineData("1s", true)]
    [InlineData("s1", true)]
    [InlineData("ss", true)]
    [InlineData("0", false)]
    [InlineData("10", false)]
    [InlineData("01", false)]
    [InlineData("s0", false)]
    [InlineData("0s", false)]
    [InlineData("s01", false)]
    public void A_thing_is_there_only_when_nothing_above_it_stays_off(string objects, bool isThere)
    {
        var switched = new List<Thing>();
        Thing? lowest = null;
        foreach (var letter in objects)
        {
            lowest = new Thing(letter == '1', lowest);
            if (letter == 's') switched.Add(lowest);
        }

        Assert.Equal(isThere, Presence.CanBeThere(lowest!, thing => thing.Above, thing => thing.IsOn, switched));
    }

    [Fact]
    public void A_part_takes_a_thing_away_only_when_it_holds_all_that_a_player_can_touch()
    {
        var door = new Thing(true, null);
        var part = new Thing(true, new Thing(true, door));
        var leaf = new Thing(true, part);
        var frame = new Thing(true, door);
        bool Takes(params Thing[] bodies) => Presence.HoldsAll(part, bodies, thing => thing.Above);

        Assert.True(Takes(part));
        Assert.True(Takes(part, leaf));
        Assert.False(Takes(leaf, frame));
        Assert.False(Takes(door));
        // Without a body, nothing tells how a player uses it.
        Assert.False(Takes());
    }
}
