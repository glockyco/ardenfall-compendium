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
                Width = Shapes.Edge(volume.transform.TransformVector(Vector3.right)),
                Height = Shapes.Edge(volume.transform.TransformVector(Vector3.up)),
                Depth = Shapes.Edge(volume.transform.TransformVector(Vector3.forward)),
                AnyHeight = volume.GetComponent<VolumeVisual>().flatten2D,
            });
}
