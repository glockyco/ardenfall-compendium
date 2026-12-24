using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class CharactersReader : IReader<Character>
{
    public IEnumerable<Character> Read(ReadingRun run)
    {
        var lastLevel = Carried.LastLevelOfWeights();
        return CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<CharacterData>(), (data, id) => new Character
        {
            Id = id.Id,
            AssetName = data.name,
            Parent = run.Ref(data.parent, id, "CharacterData.parent"),
            Facts = CharacterFactsReader.Read(run, data, id),
            Carries = Carried.WithoutSeed(run, data, lastLevel, id),
            Routines = RoutineReader.Read(run, data, Array.Empty<ListedPackage?>(), at: null, idleRadius: null, id),
        });
    }
}

/// <summary>
/// Reads the authored records of every cell. `CellRecordTableAsset.RecordTable` is a copy that the game
/// moves, adds to and removes from while it runs, and the stored table stays as it was built.
/// </summary>
public sealed class PeopleReader : IReader<Person>
{
    // `GetOwnedVolumes` stores an empty list where the record has none.
    private static readonly HiddenField<CharacterRecord, List<RecordID>?> OwnedAreas = new("ownedVolumes");

    public IEnumerable<Person> Read(ReadingRun run)
    {
        foreach (var (map, record) in StoredRecords())
        {
            if (record is not NPCRecord npc) continue;
            var id = new Ref { Kind = Kind.Person, Id = npc.id.id };
            if (run.Row(id, "NPCRecord", () => Read(run, map, npc, id)) is { } person) yield return person;
        }
    }

    internal static IEnumerable<(MapData Map, Record Record)> StoredRecords()
    {
        foreach (var map in GameWorld.Data.maps)
        {
            foreach (var cell in GameWorld.Cells(map))
            {
                if (cell.recordTable == null) continue;
                var table = cell.recordTable.GetStoredRecordTable();
                if (table == null) continue;
                foreach (var record in table.GetRecords()) yield return (map, record);
            }
        }
    }

    private static Person Read(ReadingRun run, MapData map, NPCRecord npc, Ref id)
    {
        if (!run.IsPerson(id.Id))
            throw new UnresolvedException("The definition of the character is gone, so the game cannot create the person.");
        // `InstancedCharacterData` would create the copy that the game plays with.
        var data = npc.StoredCharacterData;
        return new Person
        {
            Id = id.Id,
            Character = run.Ref(data.parent, id, "CharacterData.parent")
                ?? throw new UnresolvedException("The person has no definition."),
            Facts = CharacterFactsReader.Read(run, data, id),
            // The getter `SpawnPoint` stores a value in the record and needs a loaded world.
            Position = GameWorld.Position(map, npc.transform.position),
            Outfit = Carried.Outfit(run, npc.CharacterInstanceData, id),
            Carries = Carried.WithKeys(
                Carried.At(
                    run, data, npc.CharacterInstanceData ?? new CharacterInstanceData(),
                    data.startingLevel.Get().GetValue(npc.transform.position, map), id),
                run.Refs(Keys(npc), id, "VolumeRecord.Keys")),
            Routines = RoutineReader.Read(
                run, data, Array.Empty<ListedPackage?>(), new Whereabouts(map, npc.transform.position, Home(npc)), idleRadius: null, id),
        };
    }

    /// <summary>`CharacterRecord.GetHomeRecordRuntime` without a loaded world.</summary>
    private static VolumeRecord? Home(NPCRecord npc) => GameWorld.Record<VolumeRecord>(new RecordReference(npc.GetHome()));

    private static IEnumerable<ItemData> Keys(NPCRecord npc) =>
        from area in OwnedAreas.Of(npc) ?? new List<RecordID>()
        from key in GameWorld.Record<VolumeRecord>(new RecordReference(area))?.Keys ?? new List<ItemData>()
        select key;
}
