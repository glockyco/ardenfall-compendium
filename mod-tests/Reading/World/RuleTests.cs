using System.Collections.Generic;
using Ardenfall;
using ArdenfallCompendium.Reading;
using UnityEngine;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class RuleTests
{
    [Fact]
    public void A_custom_name_counts_only_when_the_portal_leads_somewhere()
    {
        var door = NamedDoor(custom: "Secret Way");
        var map = GameObjects.Map(null, "Cellar");

        Assert.Equal("Door", PlaceNames.OfDoor(door, null));
        Assert.Equal("Secret Way", PlaceNames.OfDoor(door, (map, new Vector3(5, 0, 5))));
    }

    [Fact]
    public void A_portal_door_has_the_name_of_the_cell_behind_it_or_of_the_nearest_one()
    {
        var map = GameObjects.Map("The Old Mine", "Cellar", null);

        Assert.Equal("Cellar", PlaceNames.OfDoor(NamedDoor(""), (map, new Vector3(5, 0, 5))));
        Assert.Equal("Cellar", PlaceNames.OfDoor(NamedDoor(""), (map, new Vector3(5, 0, 15))));
    }

    [Fact]
    public void A_portal_door_falls_back_to_the_map_and_then_to_its_own_name()
    {
        var behind = new Vector3(5, 0, 5);

        Assert.Equal("The Old Mine", PlaceNames.OfDoor(NamedDoor(""), (GameObjects.Map("The Old Mine", ""), behind)));
        Assert.Equal("Door", PlaceNames.OfDoor(NamedDoor(""), (GameObjects.Map(null, ""), behind)));
    }

    [Theory]
    [InlineData(true, 6)]
    [InlineData(false, 2)]
    public void A_time_range_ends_at_its_length_field_or_that_long_after_its_start(bool lengthIsEnd, double end)
    {
        var range = Hours.Of(new TimeRange
        {
            timeEndMode = lengthIsEnd,
            timeStart = new WorldTime(20, 0, 0),
            timeLength = new WorldTime(6, 0, 0),
        });

        Assert.Equal(20, range.From);
        Assert.Equal(end, range.To);
    }

    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public void An_exception_in_an_owned_area_gets_the_keys_unless_it_is_marked(bool noKey, bool givesKeys) =>
        Assert.Equal(givesKeys, OwnedAreas.GivesKeys(new OwnedStaticsVolume.IgnoredStaticObject { doNotApplyKey = noKey }));

    private static Door NamedDoor(string custom)
    {
        var door = GameObjects.Alive<Door>();
        door.doorName = "Door";
        door.customPortalName = custom;
        return door;
    }
}
