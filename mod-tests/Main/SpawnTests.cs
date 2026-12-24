using System.Collections.Generic;
using Ardenfall;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class SpawnTests
{
    [Theory]
    [InlineData(true, 1)]
    [InlineData(false, 0)]
    public void Stages_come_back_only_when_the_spawner_allows_it(bool repeats, int groups)
    {
        var spawner = GameObjects.Alive<NPCRandomSpawner>();
        spawner.initialSpawningList = new List<WeightedNPCRandomSpawnerGroup> { new() };
        spawner.randomSpawningList = new List<WeightedNPCRandomSpawnerGroup>();
        GameObjects.Set(typeof(NPCRandomSpawner), spawner, "randomizeInitialStageIfNoRandom", repeats);

        Assert.Equal(groups, Spawns.Respawns(spawner).Count);
    }
}
