using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class RandomSpawnerReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Spawner,
            rows.Spawners,
            cell.All<NPCRandomSpawner>(),
            (spawner, owner, placed) =>
            {
                var respawns = Spawns.Respawns(spawner);
                return new Contract.Spawner
                {
                    Id = owner.Id,
                    GameClass = spawner.GetType().Name,
                    HasSavedId = placed.HasSavedId,
                    Position = placed.Position,
                    PresentAtStart = placed.PresentAtStart,
                    Level = Values.Level(spawner.level),
                    Stages = Groups(run, spawner.initialSpawningList, owner, "NPCRandomSpawner.initialSpawningList"),
                    Respawns = Groups(run, respawns, owner, "NPCRandomSpawner.randomSpawningList"),
                    RespawnTime = respawns.Count > 0 || spawner.initialSpawningList.Count > 1
                        ? Spawns.Seconds(spawner.respawnTimer)
                        : null,
                    Additions = null,
                    Carries = null,
                    DrawsItems = GameCode.DrawsSeed(typeof(NPCRandomSpawner)),
                    Routines = null,
                };
            });

    private static IReadOnlyList<SpawnGroup> Groups(
        ReadingRun run, IEnumerable<WeightedNPCRandomSpawnerGroup> groups, Ref owner, string member) =>
        groups.Select(group => Spawns.Group(run, group, owner, member)).ToList();
}

/// <summary>Reads spawners that create one character once in a game.</summary>
public sealed class LocalSpawnerReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Spawner,
            rows.Spawners,
            // `LocalNPCSpawner.Update` spawns nothing without a character.
            cell.All<LocalNPCSpawner>().Where(spawner => spawner.characterDataAsset != null),
            (spawner, owner, placed) =>
            {
                var changes = spawner.npcSpawnerOverride;
                run.LeftOut(changes.removingFactions.Count > 0, owner, "LocalNPCSpawnerOverride.removingFactions");
                return new Contract.Spawner
                {
                    Id = owner.Id,
                    GameClass = spawner.GetType().Name,
                    HasSavedId = placed.HasSavedId,
                    Position = placed.Position,
                    PresentAtStart = placed.PresentAtStart,
                    Level = Values.Level(changes.level),
                    Stages = Single.Group(run, spawner.characterDataAsset, owner, "LocalNPCSpawner.characterDataAsset"),
                    Respawns = Array.Empty<SpawnGroup>(),
                    RespawnTime = null,
                    Additions = new SpawnAdditions
                    {
                        Outfit = Carried.Outfit(run, spawner.instanceData, owner),
                        LootLists = run.Refs(changes.itemLists, owner, "LocalNPCSpawnerOverride.itemLists")
                            .Select(list => new CountedRef { Ref = list, Count = 1 }).ToList(),
                        Items = Values.Counted(run, changes.additionalItems, owner, "LocalNPCSpawnerOverride.additionalItems"),
                        Effects = Values.Applied(run, changes.statusEffects, owner, "LocalNPCSpawnerOverride.statusEffects"),
                        JoinsFactions = run.Refs(changes.factions, owner, "LocalNPCSpawnerOverride.factions"),
                        Dialogues = Spawns.Dialogues(run, changes, owner),
                    },
                    Carries = Carried.At(
                        run, spawner.characterDataAsset, spawner.instanceData,
                        changes.itemLists.Select(list => new CountedItemListAsset { list = list, count = 1 }),
                        changes.additionalItems, changes.level.GetValue(spawner.transform.position, cell.Map), owner),
                    // `LocalNPCSpawner.instanceData` holds the seed that its author saved.
                    DrawsItems = false,
                    Routines = RoutineReader.Read(
                        run, spawner.characterDataAsset, Packages(changes),
                        new Whereabouts(cell.Map, spawner.transform.position, Home: null), changes.idleRadius, owner),
                };
            });

    /// <summary>The packages that `LocalNPCSpawner.Spawn` adds, where the first of the interactions comes last.</summary>
    private static IEnumerable<ListedPackage?> Packages(LocalNPCSpawnerOverride changes)
    {
        if (changes.enableInteractions)
        {
            foreach (var added in changes.interactionPackages.AsEnumerable().Reverse())
            {
                if (added.interactionPackage != null)
                    yield return new ListedPackage(added.interactionPackage, added.interactionPackageData, Enabled: true, Name: null);
            }
        }

        if (changes.enableWaypoint && changes.waypointPackage != null)
            yield return new ListedPackage(changes.waypointPackage, changes.waypointData, Enabled: true, Name: null);
    }
}

/// <summary>Reads spawners that create their character in `Start`, so each time the area loads.</summary>
public sealed class RuntimeSpawnerReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Spawner,
            rows.Spawners,
            cell.All<RuntimeNPCSpawner>(),
            (spawner, owner, placed) => new Contract.Spawner
            {
                Id = owner.Id,
                GameClass = spawner.GetType().Name,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Level = Values.Level(spawner.level),
                Stages = Array.Empty<SpawnGroup>(),
                Respawns = Single.Group(run, spawner.characterData, owner, "RuntimeNPCSpawner.characterData"),
                RespawnTime = null,
                Additions = new SpawnAdditions
                {
                    Outfit = null,
                    LootLists = Values.Counted(run, spawner.itemLists, owner, "RuntimeNPCSpawner.itemLists"),
                    Items = Values.Counted(run, spawner.additionalItems, owner, "RuntimeNPCSpawner.additionalItems"),
                    Effects = Array.Empty<AppliedEffect>(),
                    JoinsFactions = Array.Empty<Ref>(),
                    Dialogues = Array.Empty<Ref>(),
                },
                Carries = GameCode.DrawsSeed(typeof(RuntimeNPCSpawner))
                    ? null
                    : Carried.At(
                        run, spawner.characterData, new CharacterInstanceData(), spawner.itemLists,
                        spawner.additionalItems, spawner.level.GetValue(spawner.transform.position, cell.Map), owner),
                DrawsItems = GameCode.DrawsSeed(typeof(RuntimeNPCSpawner)),
                Routines = null,
            });
}

/// <summary>Reads eggs that hatch when the player comes near. The game does not save that one hatched.</summary>
public sealed class EggReader : ISceneReader
{
    private static readonly HiddenField<WazumoEgg, CharacterData> Character = new("spawnCharacter");
    private static readonly HiddenField<WazumoEgg, LevelValue> Level = new("spawnLevel");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(run, Kind.Spawner, rows.Spawners, cell.All<WazumoEgg>(), (egg, owner, placed) => new Contract.Spawner
        {
            Id = owner.Id,
            GameClass = egg.GetType().Name,
            HasSavedId = placed.HasSavedId,
            Position = placed.Position,
            PresentAtStart = placed.PresentAtStart,
            Level = Values.Level(Level.Of(egg)),
            Stages = Array.Empty<SpawnGroup>(),
            Respawns = Single.Group(run, Character.Of(egg), owner, "WazumoEgg.spawnCharacter"),
            RespawnTime = null,
            Additions = null,
            Carries = null,
            DrawsItems = GameCode.DrawsSeed(typeof(WazumoEgg)),
            Routines = null,
        });
}

internal static class Single
{
    /// <summary>The group of a spawner that always creates the same character.</summary>
    public static IReadOnlyList<SpawnGroup> Group(ReadingRun run, CharacterData character, Ref owner, string member) =>
        new[]
        {
            new SpawnGroup
            {
                Weight = null,
                During = null,
                Size = null,
                Spawns = new[] { Spawns.Always(run.Ref(character, owner, member)) },
            },
        };
}
