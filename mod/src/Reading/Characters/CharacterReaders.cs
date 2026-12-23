using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class CharactersReader : IReader<Character>
{
    public IEnumerable<Character> Read(ReadingRun run) =>
        CharacterRows.Of(run, BuiltLookupTable.GetAssetsOfType<CharacterData>(), (data, id) => new Character
        {
            Id = id.Id,
            AssetName = data.name,
            Parent = run.Ref(data.parent, id, "CharacterData.parent"),
            Facts = CharacterFactsReader.Read(run, data, id),
        });
}

/// <summary>
/// Reads the authored records of every cell. `CellRecordTableAsset.RecordTable` is a copy that the game
/// moves, adds to and removes from while it runs, and the stored table stays as it was built.
/// </summary>
public sealed class PeopleReader : IReader<Person>
{
    public IEnumerable<Person> Read(ReadingRun run)
    {
        var records = StoredRecords().ToList();
        var volumes = records.Select(entry => entry.Record).OfType<VolumeRecord>()
            .ToDictionary(volume => volume.id.id);
        foreach (var (map, record) in records)
        {
            if (record is not NPCRecord npc) continue;
            var id = new Ref { Kind = Kind.Person, Id = npc.id.id };
            if (run.Row(id, "NPCRecord", () => Read(run, map, npc, volumes, id)) is { } person) yield return person;
        }
    }

    private static IEnumerable<(MapData Map, Record Record)> StoredRecords()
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

    private static Person Read(
        ReadingRun run, MapData map, NPCRecord npc, IReadOnlyDictionary<string, VolumeRecord> volumes, Ref id)
    {
        // `InstancedCharacterData` would create the copy that the game plays with.
        var data = npc.StoredCharacterData;
        if (data == null) throw new InvalidOperationException("The record holds no character.");
        return new Person
        {
            Id = id.Id,
            Character = run.Ref(data.parent, id, "CharacterData.parent"),
            Facts = CharacterFactsReader.Read(run, data, id),
            // The getter `SpawnPoint` stores a value in the record and needs a loaded world.
            Position = GameWorld.Position(map, npc.transform.position),
            Outfit = npc.CharacterInstanceData?.outfit is { random: false } outfit
                ? run.Refs(outfit.clothingItems, id, "CharacterOutfit.clothingItems")
                : null,
            Keys = run.Refs(Keys(run, npc, volumes, id), id, "VolumeRecord.Keys"),
        };
    }

    /// <summary>`NPCRecord.Spawn` adds the keys of every place the person owns.</summary>
    private static IEnumerable<Ardenfall.Item.ItemData> Keys(
        ReadingRun run, NPCRecord npc, IReadOnlyDictionary<string, VolumeRecord> volumes, Ref id)
    {
        foreach (var owned in npc.GetOwnedVolumes())
        {
            if (owned.IsNull()) continue;
            if (!volumes.TryGetValue(owned.id, out var volume))
            {
                run.Report(ProblemKind.UnresolvedReference, id, "CharacterRecord.ownedVolumes", owned.id);
                continue;
            }

            foreach (var key in volume.Keys ?? Enumerable.Empty<Ardenfall.Item.ItemData>()) yield return key;
        }
    }
}
