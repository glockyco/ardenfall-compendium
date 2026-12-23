using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>`RegionVolume.GetVolume` passes over a volume without a region.</summary>
public sealed class RegionAreaReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.RegionArea,
            rows.RegionAreas,
            cell.All<RegionVolume>().Where(volume => volume.region != null),
            (volume, owner, placed) => new RegionArea
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Region = volume.region.name,
                Importance = volume.importance,
                // `VolumeVisual.PointInOABB` tests against a cube of one metre in the object's own space.
                Width = Edge(volume.transform, Vector3.right),
                Height = Edge(volume.transform, Vector3.up),
                Depth = Edge(volume.transform, Vector3.forward),
                AnyHeight = volume.GetComponent<VolumeVisual>().flatten2D,
            });

    private static Edge3 Edge(Transform box, Vector3 axis)
    {
        var edge = box.TransformVector(axis);
        return new Edge3 { X = edge.x, Y = edge.y, Z = edge.z };
    }
}
