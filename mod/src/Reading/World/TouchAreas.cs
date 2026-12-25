using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads where a player can touch the things that have a row or that a quest can name.</summary>
/// <remarks>
/// `PlayerLookat.UpdateLookAt` takes the `IInteractable` above the collider that the player looks at. An item that a
/// spawner puts down has no collider before the game starts and stands at its position.
/// </remarks>
public sealed class TouchAreaReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var known = new HashSet<string>(
            rows.Doors.Select(row => row.Id)
                .Concat(rows.Containers.Select(row => row.Id))
                .Concat(rows.Plants.Select(row => row.Id))
                .Concat(rows.CraftingStations.Select(row => row.Id))
                .Concat(rows.Dialogues.SelectMany(row => row.Speakers).Select(speaker => speaker.ObjectId)),
            StringComparer.Ordinal);
        // A copied object keeps the GUID of its original, and `DuplicateCheck` keeps the first one too.
        var read = new HashSet<string>(StringComparer.Ordinal);
        foreach (var thing in cell.Components.Where(component => component is IInteractable))
        {
            var (id, saved) = cell.IdOf(thing);
            if (!(saved || known.Contains(id)) || !read.Add(id)) continue;
            var shapes = thing.GetComponentsInChildren<Collider>(includeInactive: true)
                .Where(collider => CanBeSeen(collider) && CellScene.IsOnBelow(collider, thing) && ReferenceEquals(collider.GetComponentInParent<IInteractable>(true), thing))
                .Select(collider => Shapes.Of(cell, collider)).ToList();
            if (shapes.Count > 0) rows.TouchAreas.Add(new TouchArea { Id = id, Shapes = shapes });
        }
    }

    private static bool CanBeSeen(Collider collider) =>
        collider.enabled
        && (LayerUtility.LookAtLayerMask() & (1 << collider.gameObject.layer)) != 0
        && !(collider is MeshCollider { sharedMesh: var mesh } && mesh == null);
}
