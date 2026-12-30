using System;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class ThingTests
{
    [Theory]
    // Something to take, to open, to hit, to use, to walk into and to ride on.
    [InlineData(typeof(ItemSpawner), true)]
    [InlineData(typeof(StaticContainer), true)]
    [InlineData(typeof(AnimateOnDamage), true)]
    [InlineData(typeof(InteractableSign), true)]
    [InlineData(typeof(JumpPad), true)]
    [InlineData(typeof(BubbleElevatorSpawner), true)]
    // A type that nobody has looked at yet belongs in the list most of all.
    [InlineData(typeof(Ladder), true)]
    // The places count the people. A part passes the contact on to the thing that has the entry.
    [InlineData(typeof(LocalNPCSpawner), false)]
    [InlineData(typeof(DamageTriggerChild), false)]
    [InlineData(typeof(FlickeringLight), false)]
    public void The_list_has_what_a_player_can_act_on(Type type, bool isThing) =>
        Assert.Equal(isThing, ThingComponents.IsThing(type));

    [Fact]
    public void A_reason_stands_only_with_a_class_that_no_reader_reads()
    {
        Assert.NotNull(ThingComponents.ReasonFor(typeof(AnimateOnDamage)));
        // The list for areas leaves it out, because it acts on use, but its conversations are read.
        Assert.Null(ThingComponents.ReasonFor(typeof(SimpleDialogInteractable)));
        Assert.Null(ThingComponents.ReasonFor(typeof(Ladder)));
    }

    /// <summary>The publisher drops a second entry with the id of another one.</summary>
    [Fact]
    public void Components_of_one_object_get_ids_of_their_own()
    {
        var ids = new ThingIds();

        Assert.Equal(
            new[] { "guid/Door", "guid/DamageTrigger", "guid/DamageTrigger/2", "cell/Door/1_2_3" },
            new[]
            {
                ids.Of("guid", true, typeof(Door)),
                ids.Of("guid", true, typeof(DamageTrigger)),
                ids.Of("guid", true, typeof(DamageTrigger)),
                ids.Of("cell/Door/1_2_3", false, typeof(Door)),
            });
    }

    [Fact]
    public void Every_field_with_a_name_exists_in_this_build() =>
        Assert.All(ThingComponents.Names.Keys, type =>
        {
            var component = (UnityEngine.MonoBehaviour)typeof(GameObjects).GetMethod(nameof(GameObjects.Alive))!
                .MakeGenericMethod(type).Invoke(null, null)!;
            GameObjects.Set(type, component, ThingComponents.Names[type], "Gong");
            Assert.Equal("Gong", ThingComponents.NameOf(component));
        });
}
