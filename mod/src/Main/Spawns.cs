using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Nodes;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public static partial class Spawns
{
    /// <summary>The time until the next draw. The game replaces 0 with its default.</summary>
    public static double Seconds(WorldTimeSpan time) =>
        (time.Seconds > 0 ? time : ArdenfallMasterData.Instance.defaultRandomRespawnTimer).Seconds;

    private static readonly HiddenField<NPCRandomSpawner, bool> RepeatsStages = new("randomizeInitialStageIfNoRandom");

    /// <summary>
    /// `NPCRandomSpawner.Spawn` draws from the stages again when there is no random list, unless the spawner
    /// forbids it.
    /// </summary>
    public static IReadOnlyList<WeightedNPCRandomSpawnerGroup> Respawns(NPCRandomSpawner spawner) =>
        spawner.randomSpawningList.Count == 0 && RepeatsStages.Of(spawner)
            ? spawner.initialSpawningList
            : spawner.randomSpawningList;

    /// <summary>The conversations that `LocalNPCSpawnerOverride` attaches to its character.</summary>
    public static IReadOnlyList<Ref>? Dialogues(ReadingRun run, LocalNPCSpawnerOverride changes, Ref owner) =>
        Dialogues(run, changes.characterGraphs, owner, "LocalNPCSpawnerOverride.characterGraphs");

    /// <summary>The conversations that a spawner attaches to a character.</summary>
    public static IReadOnlyList<Ref> Dialogues(
        ReadingRun run, IEnumerable<CharacterGraphContainer?>? graphs, Ref owner, string member) =>
        run.Refs(
            graphs?.Select(container => container?.graph).Where(graph => graph is Ardenfall.Dialog.DialogFlowGraph),
            owner,
            member);
}
