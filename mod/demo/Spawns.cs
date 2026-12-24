using System.Collections.Generic;
using Ardenfall;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public static partial class Spawns
{
    /// <summary>`NPCRandomSpawner.LoadState` adds the time to the last draw as it is.</summary>
    public static double Seconds(WorldTimeSpan time) => time.Seconds;

    /// <summary>After the stages, `NPCRandomSpawner.Spawn` draws only from the random list.</summary>
    public static IReadOnlyList<WeightedNPCRandomSpawnerGroup> Respawns(NPCRandomSpawner spawner) =>
        spawner.randomSpawningList;

    /// <summary>The spawners of the Demo attach no conversations.</summary>
    public static IReadOnlyList<Ref>? Dialogues(ReadingRun run, LocalNPCSpawnerOverride changes, Ref owner) => null;
}
