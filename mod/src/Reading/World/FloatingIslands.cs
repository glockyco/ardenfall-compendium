using System;
using System.Linq;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the rocks of the islands in the sky.</summary>
/// <remarks>
/// No component tells such a rock from any other, only the name of its object. Several of them can lie below
/// one object of that name, which then counts as a whole. Nothing in the game turns one on or off, so one
/// that is off is a rock that the author put aside.
/// </remarks>
public sealed class FloatingIslandReader : ISceneReader
{
    private const string Name = "pre_env_floating-island_";

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var rocks = cell.Engine<Transform>().Where(at => IsRock(at) && at.gameObject.activeInHierarchy).ToList();
        foreach (var rock in rocks)
        {
            if (rocks.Any(other => other != rock && rock.IsChildOf(other))) continue;
            if (Around(rock) is not { } box)
            {
                run.Report(ProblemKind.UnreadComponent, cell.CellRef, nameof(MeshFilter), $"The rock '{rock.name}' has no mesh.");
                continue;
            }
            rows.FloatingIslands.Add(new FloatingIsland
            {
                Position = GameWorld.Position(cell.Map, box.center),
                Size = Shapes.Edge(box.size),
            });
        }
    }

    private static bool IsRock(Transform at) => at.name.StartsWith(Name, StringComparison.Ordinal);

    /// <summary>The box around all meshes of a rock. `Renderer.bounds` follows an object only once it is drawn.</summary>
    private static Bounds? Around(Transform rock)
    {
        Bounds? all = null;
        foreach (var part in rock.GetComponentsInChildren<MeshFilter>().Where(part => part.sharedMesh != null))
        {
            var mesh = part.sharedMesh.bounds;
            for (var corner = 0; corner < 8; corner++)
            {
                var side = new Vector3((corner & 1) * 2 - 1, (corner & 2) - 1, (corner & 4) / 2 - 1);
                var point = part.transform.TransformPoint(mesh.center + Vector3.Scale(mesh.extents, side));
                var box = all ?? new Bounds(point, Vector3.zero);
                box.Encapsulate(point);
                all = box;
            }
        }
        return all;
    }
}
