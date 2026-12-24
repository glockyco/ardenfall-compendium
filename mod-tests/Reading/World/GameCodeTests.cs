using System;
using System.Linq;
using Ardenfall;
using Ardenfall.Questing;
using Ardenfall.UI;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class GameCodeTests
{
    [Fact]
    public void Every_type_that_an_area_is_read_from_or_left_out_for_is_one_that_the_check_would_find() =>
        Assert.All(
            EntryComponents.Read.Concat(EntryComponents.LeftOut.Keys),
            type => Assert.True(GameCode.WatchesPlayer(type), type.Name));

    [Theory]
    // By its trigger, by its volume, by the player in `Update` and by the camera in a coroutine.
    [InlineData(typeof(SavePoint), true)]
    [InlineData(typeof(AmbienceVolume), true)]
    [InlineData(typeof(SpawningWhirlpool), true)]
    [InlineData(typeof(DistanceTrigger), true)]
    [InlineData(typeof(Ladder), false)]
    [InlineData(typeof(QuestSceneObjectSwapper), false)]
    public void The_check_tells_types_that_watch_the_player_from_the_rest(Type type, bool watches) =>
        Assert.Equal(watches, GameCode.WatchesPlayer(type));

    [Theory]
    [InlineData(typeof(QuestSceneObjectSwapper), true)]
    [InlineData(typeof(PuzzleVisibility), true)]
    [InlineData(typeof(PuzzleVolumeTrigger), false)]
    public void The_check_tells_types_that_switch_objects_from_the_rest(Type type, bool switches) =>
        Assert.Equal(switches, GameCode.SwitchesObjects(type));
}
