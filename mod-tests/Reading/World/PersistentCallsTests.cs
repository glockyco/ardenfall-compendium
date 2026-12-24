using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using UnityEngine;
using UnityEngine.Events;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class PersistentCallsTests
{
    [Fact]
    public void An_event_that_nobody_filled_has_no_calls() => Assert.Empty(PersistentCalls.Of(new UnityEvent()));

    [Fact]
    public void The_events_of_a_type_are_found_in_its_private_lists_and_nowhere_else()
    {
        var events = new[] { typeof(UnityEventBase) };

        Assert.True(SavedFields.CanHold(typeof(DelayTrigger), events));
        Assert.False(SavedFields.CanHold(typeof(JumpPad), events));
    }

    [Fact]
    public void The_saved_values_of_a_component_leave_out_what_it_made_up_while_it_ran()
    {
        var swapper = GameObjects.Alive<SavedSceneObjectSwapper>();
        var (on, off) = (GameObjects.Alive<Transform>(), GameObjects.Alive<Transform>());
        GameObjects.Set(typeof(SavedSceneObjectSwapper), swapper, "enabledTransforms", new List<Transform> { on, null! });
        GameObjects.Set(typeof(SavedSceneObjectSwapper), swapper, "disabledTransforms", new List<Transform> { off });
        var trigger = GameObjects.Alive<DistanceTrigger>();
        GameObjects.Set(typeof(DistanceTrigger), trigger, "waitForSeconds", new WaitForSeconds(1));

        Assert.Collection(
            SavedFields.In(swapper).OfType<Transform>(), found => Assert.Same(on, found), found => Assert.Same(off, found));
        Assert.DoesNotContain(SavedFields.In(trigger), value => value is WaitForSeconds);
    }
}
