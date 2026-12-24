using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Crime;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

public sealed class MapReader : IReader<Map>
{
    public IEnumerable<Map> Read(ReadingRun run)
    {
        foreach (var map in GameWorld.Data.maps)
        {
            if (run.Ref(map, new Ref { Kind = Kind.Map, Id = map.id }, "WorldData.maps") is not { } owner) continue;
            var row = run.Row(owner, nameof(MapData), () => new Map
            {
                Id = owner.Id,
                DoorName = Values.Text(map.mapSettings.doorLocationName),
                CellSize = map.mapSettings.cellSize,
                GridOffsetX = map.gridOffset.x,
                GridOffsetY = map.gridOffset.y,
                GridWidth = map.gridSize.x,
                GridHeight = map.gridSize.y,
            });
            if (row != null) yield return row;
        }
    }
}

public sealed class CellReader : IReader<Cell>
{
    private readonly ISceneTable _scenes;

    public CellReader(ISceneTable scenes) => _scenes = scenes;

    public IEnumerable<Cell> Read(ReadingRun run)
    {
        var inBuild = new HashSet<string>(CellScenes.Plan(_scenes).Cells.Select(scene => scene.CellId));
        foreach (var map in GameWorld.Data.maps)
        {
            if (AssetIdentity.Of(map) is not { } mapRef) continue;
            if (map.GeneratedAssetReferences == null)
            {
                run.Report(ProblemKind.ReadFailed, mapRef, "MapData.GeneratedAssetReferences", "The map has no list of cells.");
                continue;
            }

            foreach (var cell in GameWorld.Cells(map))
            {
                if (run.Ref(cell, mapRef, "MapData.cells") is not { } owner) continue;
                var row = run.Row(owner, nameof(CellData), () => new Cell
                {
                    Id = owner.Id,
                    Map = mapRef,
                    GridX = cell.GridPositionInt.x,
                    GridY = cell.GridPositionInt.y,
                    Name = PlaceNames.Of(cell),
                    Level = cell.cellSettings.level,
                    Region = cell.GetRegion() is { } region && region != null ? region.name : null,
                    CrimeRegion = run.Ref(cell.cellSettings.crimeRegion, owner, "CellSettings.crimeRegion"),
                    InBuild = inBuild.Contains(cell.id),
                });
                if (row != null) yield return row;
            }
        }
    }
}

/// <summary>The names the game gives a cell and what lies behind a door.</summary>
public static class PlaceNames
{
    /// <summary>The rule of `Door.GetDoorName` and `SaveGameUILayer`.</summary>
    public static string? Of(CellData cell) =>
        Values.Text(cell.cellSettings.cellInGameName) ?? Values.Text(cell.cellSettings.cellname);

    /// <summary>
    /// The rule of `Door.GetDoorName`. The function itself needs a loaded game. The custom name counts only
    /// when the portal leads somewhere.
    /// </summary>
    /// <param name="behind">The portal at the other end, or null when the door leads nowhere.</param>
    public static string? OfDoor(Ardenfall.Door door, (MapData Map, Vector3 Point)? behind)
    {
        if (behind is not { } end) return Values.Text(door.doorName);
        if (Values.Text(door.customPortalName) is { } custom) return custom;
        var cell = end.Map.GetClosestCellByGlobalPosition(end.Point);
        return Of(cell) ?? Values.Text(cell.map.mapSettings.doorLocationName) ?? Values.Text(door.doorName);
    }
}

public sealed class PlaceReader : IReader<Place>
{
    public IEnumerable<Place> Read(ReadingRun run)
    {
        // `MapLocationManager` passes over a place that is switched off.
        foreach (var place in BuiltLookupTable.GetAssetsOfType<LocationAsset>().Where(place => place.enabled))
        {
            if (AssetIdentity.Of(place) is not { } owner) continue;
            var row = run.Row(owner, nameof(LocationAsset), () => new Place
            {
                Id = owner.Id,
                Name = Values.Text(place.locationName),
                PlaceType = place.locationType.ToString(),
                ShownOnMap = place.showOnMap && !place.showOnMapDebugOnly,
                AnnouncedOnEntry = place.displayOnEnterVolume,
                Icon = run.Icon(place.icon, null),
                Position = place.showOnMap ? At(place, place.mapPosition) : null,
                TravelPosition = place.allowFastTravel ? At(place, place.fastTravelPosition) : null,
                Volumes = place.volumes.Select(volume => new Box
                {
                    CenterX = volume.center.x,
                    CenterY = volume.center.y,
                    CenterZ = volume.center.z,
                    SizeX = volume.size.x,
                    SizeY = volume.size.y,
                    SizeZ = volume.size.z,
                }).ToList(),
            });
            if (row != null) yield return row;
        }
    }

    private static Position? At(LocationAsset place, Vector3 point) =>
        GameWorld.Position(new WorldPosition(point, place.map));
}

public sealed class CrimeRegionReader : IReader<CrimeRegion>
{
    public IEnumerable<CrimeRegion> Read(ReadingRun run)
    {
        foreach (var region in BuiltLookupTable.GetAssetsOfType<CrimeRegionAsset>())
        {
            if (AssetIdentity.Of(region) is not { } owner) continue;
            var row = run.Row(owner, nameof(CrimeRegionAsset), () => new CrimeRegion
            {
                Id = owner.Id,
                Name = Values.Text(region.regionName),
                Subtext = Values.Text(region.regionSubtext),
                Prisons = region.crimePrisonLocations.Select(prison => new Prison
                {
                    Position = GameWorld.Position(prison.bountyPrisonPosition),
                    // `SceneLinks` drops the reference when no scene holds the container.
                    StolenGoods = prison.containerReference.IsValid()
                        ? new Ref { Kind = Kind.Container, Id = prison.containerReference.guid }
                        : null,
                }).ToList(),
            });
            if (row != null) yield return row;
        }
    }
}

public sealed class PortalReader : IReader<Portal>
{
    public IEnumerable<Portal> Read(ReadingRun run)
    {
        foreach (var record in GameWorld.Data.masterRecordTable.GetRecords<PortalRecord>())
        {
            var owner = new Ref { Kind = Kind.Portal, Id = record.id.id };
            var row = run.Row(owner, nameof(PortalRecord), () => new Portal
            {
                Id = owner.Id,
                Position = GameWorld.Position(record.transform),
                LeadsTo = Portals.Ref(run, record.connectedPortal, owner, "PortalRecord.connectedPortal"),
            });
            if (row != null) yield return row;
        }
    }
}

public static class Portals
{
    /// <summary>The reference to a portal record. A reference to a missing record is a problem.</summary>
    public static Ref? Ref(ReadingRun run, RecordReference? reference, Ref owner, string member)
    {
        if (reference is null || reference.RecordID.IsNull()) return null;
        if (GameWorld.Record<PortalRecord>(reference) != null)
            return new Ref { Kind = Kind.Portal, Id = reference.RecordID.id };
        run.Report(ProblemKind.UnresolvedReference, owner, member, reference.RecordID.id);
        return null;
    }

    /// <summary>Where the portal of a door comes out, or null when it leads nowhere.</summary>
    public static (MapData Map, Vector3 Point)? Behind(RecordReference? reference)
    {
        var end = GameWorld.Record<PortalRecord>(GameWorld.Record<PortalRecord>(reference)?.connectedPortal);
        return end == null ? null : (GameWorld.Data.GetMapById(end.transform.mapID), end.transform.position);
    }
}
