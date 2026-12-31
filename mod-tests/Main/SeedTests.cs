using System;
using Ardenfall;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class SeedTests
{
    [Theory]
    [InlineData(typeof(NPCRandomSpawner), true)]
    [InlineData(typeof(RandomEncounterPoint), true)]
    [InlineData(typeof(NPCSpawningUtility), true)]
    [InlineData(typeof(RuntimeNPCSpawner), false)]
    [InlineData(typeof(WazumoEgg), false)]
    [InlineData(typeof(LocalNPCSpawner), false)]
    public void The_code_of_a_spawner_tells_whether_its_characters_get_new_items(Type creator, bool draws) =>
        Assert.Equal(draws, GameCode.DrawsSeed(creator));
}
