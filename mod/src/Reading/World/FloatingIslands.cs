using System;
using System.Collections.Generic;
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

    /// <summary>No rock is as long as a cell. In metres.</summary>
    private const float Longest = 150;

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
            if (!IsAt(rock, box))
            {
                run.Report(ProblemKind.UnreadComponent, cell.CellRef, nameof(MeshFilter), $"The rock '{rock.name}' at {rock.position} has a box of {box.size} at {box.center}.");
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
        foreach (var point in rock.GetComponentsInChildren<MeshFilter>().Where(part => part.sharedMesh != null).SelectMany(Corners))
        {
            var box = all ?? new Bounds(point, Vector3.zero);
            box.Encapsulate(point);
            all = box;
        }
        return all;
    }

    /// <summary>
    /// The corners of the boxes around a mesh, in the world. A build can merge the meshes of many objects into
    /// one whose points already lie in the world. Each object then draws only its own parts of it.
    /// </summary>
    private static IEnumerable<Vector3> Corners(MeshFilter part)
    {
        var mesh = part.sharedMesh;
        if (part.GetComponent<MeshRenderer>() is not { isPartOfStaticBatch: true } drawn)
            return Corners(mesh.bounds).Select(part.transform.TransformPoint);
        return Enumerable.Range(drawn.subMeshStartIndex, drawn.sharedMaterials.Length)
            .SelectMany(index => Corners(mesh.GetSubMesh(index).bounds));
    }

    private static IEnumerable<Vector3> Corners(Bounds box) =>
        Enumerable.Range(0, 8).Select(corner => box.center + Vector3.Scale(
            box.extents, new Vector3((corner & 1) * 2 - 1, (corner & 2) - 1, (corner & 4) / 2 - 1)));

    /// <summary>Whether a box can be the one of a rock: it isn't farther from the middle of its object than it is long.</summary>
    private static bool IsAt(Transform rock, Bounds box) =>
        box.size.magnitude < Longest && Vector3.Distance(box.center, rock.position) <= box.size.magnitude;
}
