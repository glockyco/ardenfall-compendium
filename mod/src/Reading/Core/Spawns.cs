using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Nodes;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the groups of characters that spawners and encounters draw from.</summary>
public static class Spawns
{
    public static SpawnGroup Group(ReadingRun run, WeightedNPCRandomSpawnerGroup weighted, Ref owner, string member)
    {
        var group = weighted.Group;
        var listed = weighted.mode == WeightedNPCRandomSpawnerGroup.SpawnGroupMode.ManualList;
        return new SpawnGroup
        {
            Weight = weighted.weight,
            During = During(group),
            Size = listed
                ? null
                : new GroupSize { Min = group.npcsPerGroup.RangeStart, Max = group.npcsPerGroup.RangeEnd },
            Spawns = listed
                ? run.Refs(weighted.manualCharacterList, owner, member).Select(Always).ToList()
                : Choices(run, group, owner, member),
        };
    }

    /// <summary>A character that always appears, once.</summary>
    public static Spawn Always(Ref? character) => new() { Character = character, Rule = null };

    /// <summary>The entries of a group, for `NPCRandomSpawnerGroup.SelectRandomCharacter`.</summary>
    public static IReadOnlyList<Spawn> Choices(
        ReadingRun run, NPCRandomSpawnerGroup group, Ref owner, string member) =>
        group.npcs.Select(npc =>
        {
            run.LeftOut(npc.leveledWeights.Count > 0, owner, member + ".leveledWeights");
            return new Spawn
            {
                Character = run.Ref(npc.characterData, owner, member),
                Rule = new SpawnRule
                {
                    Weight = npc.weight,
                    MinCount = npc.minCount,
                    MaxCount = npc.maxCount > 0 ? npc.maxCount : null,
                },
            };
        }).ToList();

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

    private static Contract.TimeRange? During(NPCRandomSpawnerGroup group)
    {
        if (!group.enableTimeFilter) return null;
        var range = Hours.Of(group.timeRangeAsset != null ? group.timeRangeAsset.timeRange : group.timeRange);
        // `WorldTime.Between` takes the start and leaves out the end, so the rest of the day is the same
        // range with its ends swapped.
        return group.invertTimeFilter ? new Contract.TimeRange { From = range.To, To = range.From } : range;
    }
}

public static class Hours
{
    public static Contract.TimeRange Of(Ardenfall.TimeRange range) => new()
    {
        From = range.timeStart.Seconds / 3600.0,
        To = range.TimeEnd.Seconds / 3600.0,
    };
}
