using System.Collections.Generic;
using Ardenfall;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>The maps, cells and records, reachable without a loaded game.</summary>
/// <remarks>
/// `RecordReference.GetRecord`, `RecordTransform.GetMapData` and `PortalRecord.GetConnectedLocation` go
/// through `ArdenfallGame.instance` or `WorldManager.instance`, which are null in the main menu.
/// </remarks>
public static class GameWorld
{
    public static WorldData Data => ArdenfallMasterData.Instance.worldData;

    /// <summary>The record, or null when the reference is empty or no table holds it.</summary>
    public static T? Record<T>(RecordReference? reference)
        where T : Record =>
        reference is null || reference.RecordID.IsNull()
            ? null
            : ThisGame.Record(reference.RecordID) as T;

    /// <summary>
    /// Whether a stored record holds a person that the game can create. Without a race,
    /// `NonPlayerCharacter.SpawnCharacterAsync` throws and the person never appears.
    /// </summary>
    public static bool IsPerson(string recordId) =>
        ThisGame.StoredRecord(recordId) is NPCRecord { StoredCharacterData: { } data } && data.IsValid();

    /// <summary>The cells of a map. The grid leaves a gap where a map has none.</summary>
    public static IEnumerable<CellData> Cells(MapData map)
    {
        foreach (var cell in map.cells)
        {
            if (cell != null) yield return cell;
        }
    }

    public static Position Position(MapData map, Vector3 point)
    {
        var cell = map.GetCellByGlobalPosition(point);
        return new Position
        {
            Map = AssetIdentity.Of(map) ?? throw new System.InvalidOperationException($"Map '{map.id}' has no identity."),
            Cell = cell == null ? null : AssetIdentity.Of(cell),
            X = point.x,
            Y = point.y,
            Z = point.z,
        };
    }

    /// <summary>The position in a record or an asset. Null when it names no map.</summary>
    public static Position? Position(WorldPosition position) =>
        position.IsNull ? null : Position(position.map, position.position);

    public static Position Position(RecordTransform transform)
    {
        var map = Data.GetMapById(transform.mapID);
        return map == null
            ? throw new System.InvalidOperationException($"No map has the id '{transform.mapID}'.")
            : Position(map, transform.position);
    }

    /// <summary>The factions and individuals who own something.</summary>
    public static IReadOnlyList<Ref> Owners(ReadingRun run, OwnedObject? owned, Ref owner, string member)
    {
        var owners = new List<Ref>();
        if (owned == null) return owners;
        run.LeftOut(ThisGame.HasNamelessOwner(owned), owner, member + ".isOwnedGeneric");
        owners.AddRange(run.Refs(owned.factionOwners, owner, member + ".factionOwners"));
        if (owned.characterOwners == null) return owners;
        foreach (var reference in owned.characterOwners)
        {
            if (reference is null || reference.RecordID.IsNull()) continue;
            if (run.Person(reference.RecordID.id, owner, member + ".characterOwners") is { } person) owners.Add(person);
        }

        return owners;
    }
}
