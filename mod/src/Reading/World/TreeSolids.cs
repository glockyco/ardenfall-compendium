using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.FoliageV2;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Reading;

/// <summary>Puts the solid parts of the trees into a cell scene.</summary>
/// <remarks>
/// The scenes hold no trees. `TreeCollision` and `TreeAttachedPrefabs` create them around the player from the
/// data of the cell. The second one leaves some out by chance, and here all stand.
/// </remarks>
public static class TreeSolids
{
    public static void Add(CellScene cell, SolidWorld world, IReadOnlyCollection<string> built)
    {
        if (!world.Trees.TryGetValue(cell.MapRef.Id, out var trees)) return;
        // Nobody visits a cell that the build lacks, but its trees can reach over the border.
        var cells = new List<CellData> { cell.Cell };
        cells.AddRange(GameWorld.Cells(cell.Map).Where(other =>
            other != cell.Cell && !built.Contains(other.id)
            && Vector2Int.Distance(other.GridPositionInt, cell.Cell.GridPositionInt) < 2));
        cells.RemoveAll(other => other.foliageCellData == null);
        if (cells.Count == 0) return;

        var holder = new GameObject("trees of the crossing test");
        holder.SetActive(false);
        SceneManager.MoveGameObjectToScene(holder, cell.Scene);
        for (var number = 0; number < trees.Count; number++)
        {
            var tree = trees[number];
            if (tree == null) continue;
            var trunk = Solid(tree.collisionPrefabObject != null ? tree.collisionPrefabObject : tree.prefabObject, holder);
            var attached = Solid(tree.spawnWhenNear, holder);
            if (trunk == null && attached == null) continue;
            foreach (var instance in cells.SelectMany(other => other.foliageCellData.GetTreeInstanceList(number)))
            {
                Place(trunk, instance, instance.GetRealScale(tree), cell.Scene);
                Place(attached, instance, Vector3.one, cell.Scene);
            }
        }
    }

    /// <summary>A sleeping copy without scripts, or null when nothing of it is solid.</summary>
    private static GameObject? Solid(GameObject? prefab, GameObject holder)
    {
        if (prefab == null || prefab.GetComponentsInChildren<Collider>().All(collider => collider.isTrigger)) return null;
        var copy = Object.Instantiate(prefab, holder.transform);
        foreach (var script in copy.GetComponentsInChildren<MonoBehaviour>(includeInactive: true).Reverse())
            Object.DestroyImmediate(script);
        copy.name = prefab.name;
        return copy;
    }

    private static void Place(GameObject? solid, FoliageInstance instance, Vector3 scale, Scene scene)
    {
        if (solid == null) return;
        var placed = Object.Instantiate(solid);
        placed.name = solid.name;
        SceneManager.MoveGameObjectToScene(placed, scene);
        placed.transform.SetPositionAndRotation(instance.Position, instance.Rotation);
        placed.transform.localScale = scale;
        placed.SetActive(true);
    }
}
