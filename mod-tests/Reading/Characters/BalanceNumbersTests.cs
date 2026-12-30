using System;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Characters;

public sealed class BalanceNumbersTests
{
    [Fact]
    public void The_clock_and_the_saving_give_their_numbers_in_seconds_by_class_and_field()
    {
        var clock = GameObjects.Alive<TimeManager>();
        GameObjects.Set(typeof(TimeManager), clock, "minutesToOneWorldDay", 36);
        clock.nightTimeStart = new WorldTime(22, 0, 0);
        var saver = GameObjects.Alive<AutoSaver>();
        GameObjects.Set(typeof(AutoSaver), saver, "autoSaveTime", 300f);

        var numbers = WorldNumbersReader.ClockOf(clock).Concat(WorldNumbersReader.SavingOf(saver))
            .ToDictionary(number => number.Name, number => Assert.Single(number.Values));

        Assert.Equal(36, numbers["TimeManager.minutesToOneWorldDay"]);
        Assert.Equal(22 * 3600, numbers["TimeManager.nightTimeStart"]);
        Assert.Equal(300, numbers["AutoSaver.autoSaveTime"]);
    }

    [Fact]
    public void A_number_that_the_game_no_longer_has_stops_the_reader() =>
        Assert.Throws<MissingFieldException>(() => BalanceNumbers.Of(GameObjects.Alive<AutoSaver>(), new[] { "gone" }));
}
