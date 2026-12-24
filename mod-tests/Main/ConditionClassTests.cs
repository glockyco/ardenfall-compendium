using System;
using System.Linq;
using Ardenfall.Conditions;
using Ardenfall.Events;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Stories;

/// <summary>The roots that the released Demo does not have.</summary>
public sealed partial class ClassTableTests
{
    private static Type[] OwnRoots => new[] { typeof(CharacterCondition), typeof(GlobalCondition), typeof(GlobalEvent) };

    [Fact]
    public void EveryConditionAndEventClassOfTheGameHasAPlace()
    {
        var types = Game.Where(type => typeof(CharacterCondition).IsAssignableFrom(type)
            || typeof(GlobalCondition).IsAssignableFrom(type) || typeof(GlobalEvent).IsAssignableFrom(type)).ToList();

        Assert.NotEmpty(types);
        Assert.Empty(types.Except(Checks.Known));
    }
}
