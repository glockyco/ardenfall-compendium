using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using Ardenfall.FoliageV2;
using Ardenfall.Sky;
using ArdenfallCompendium.Reading;
using HarmonyLib;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Reads what the build keeps only in the scene that the game plays in, such as the recipes that a new
/// character knows. No save is read and no game starts.
/// </summary>
/// <remarks>
/// The scene's managers start the game in `Awake`: they reset the records, build the interface, spawn the
/// player and stream the world. Unity runs `Awake` before anything can read the scene, so theirs is
/// switched off while the scene is loaded. Their `OnDestroy` would undo what then never happened. The scene of a
/// map holds others of that kind.
/// </remarks>
public static class WorldScene
{
    private const string SceneName = "world_Ardenfall";

    private static readonly string[] Messages = { "Awake", "OnEnable", "OnDisable", "OnDestroy" };

    /// <summary>All rows of the readers, read while the scene is loaded.</summary>
    public static IEnumerable<object?> Read(ReadingRun run, IEnumerable<Func<ReadingRun, IEnumerable<object?>>> readers)
    {
        var rows = new List<object?>();
        foreach (var pause in VisitWorld(_ =>
                 {
                     foreach (var read in readers) rows.AddRange(read(run));
                 })) yield return pause;
        foreach (var row in rows) yield return row;
    }

    /// <summary>
    /// Searches the ground for the spots at which the player might get over, after a look at the player and the
    /// trees. The world scene names the player, and the scene of each map holds its trees.
    /// </summary>
    public static IEnumerable<object?> PlanCrossings(CellScenePlan scenes, Action<CrossingPlan> made)
    {
        PlayerBody? player = null;
        foreach (var pause in VisitWorld(scene => player = PlayerBody.Of(All<ArdenfallGame>(scene).Single().playerPrefab)))
            yield return pause;

        var trees = new Dictionary<string, IReadOnlyList<TreeAsset?>>();
        // These set up the search for ways, the sky, the drawing of the trees and the saving of the scene.
        var starters = new[]
        {
            typeof(AStarPathManager), typeof(ArdenfallSkybox), typeof(FoliageTreeRenderer), typeof(StaticSaveComponent),
        };
        // `LoadMapTask` loads the scene `map_` + `MapData.id`.
        var table = new UnitySceneTable();
        var maps = GameWorld.Data.maps.Where(map => IndexOf(table, "map_" + map.id) >= 0 && AssetIdentity.Of(map) != null).ToList();
        foreach (var map in maps)
        {
            foreach (var pause in Visit("map_" + map.id, starters, Messages, scene =>
                     {
                         // Today no map scene has any. One that has would stop the player, and the test would not know.
                         if (All<Collider>(scene).FirstOrDefault(collider => !collider.isTrigger) is { } solid)
                             throw new ExportRefusal("solidMapScene", $"The scene of the map '{map.id}' holds the solid thing '{solid.name}'.");
                         // `TreeCollision` asks the renderer on its own object.
                         if (All<TreeCollision>(scene).SingleOrDefault() is { } collision)
                             trees.Add(AssetIdentity.Of(map)!.Id, collision.GetComponent<FoliageTreeRenderer>().treeAssets.ToList());
                     })) yield return pause;
        }

        if (trees.Count == 0) throw new ExportRefusal("noTrees", "No map scene holds the trees that the test needs.");
        var built = scenes.Cells.Select(cell => cell.CellId).ToHashSet();
        var world = new SolidWorld(player!, trees);
        foreach (var pause in CrossingPlan.Make(world, built, FrameSlices.NextFrame, made)) yield return pause;
    }

    private static IEnumerable<object?> VisitWorld(Action<Scene> read) => Visit(
        SceneName,
        new[] { typeof(ArdenfallGame), typeof(WorldManager), typeof(WorldStreamer) },
        new[] { "Awake", "OnDestroy" },
        scene =>
        {
            if (!ReferenceEquals(ArdenfallGame.instance, null))
                throw new ExportRefusal("worldStarted", "The world started instead of only being read. Restart the game.");
            read(scene);
        });

    /// <param name="starters">The components that act as soon as the scene is loaded.</param>
    /// <param name="messages">What of theirs stays switched off.</param>
    private static IEnumerable<object?> Visit(
        string name, IReadOnlyList<Type> starters, IReadOnlyList<string> messages, Action<Scene> read)
    {
        var index = IndexOf(new UnitySceneTable(), name);
        if (index < 0) throw new ExportRefusal("noWorldScene", $"This build has no scene '{name}'.");
        var harmony = new Harmony("ardenfall-compendium.world-scene");
        try
        {
            foreach (var type in starters) KeepAsleep(harmony, type, messages);
            foreach (var pause in SceneVisit.Open(new PlannedScene(index, name), read)) yield return pause;
        }
        finally
        {
            harmony.UnpatchSelf();
        }
    }

    private static int IndexOf(ISceneTable table, string name) => Enumerable.Range(0, table.Count)
        .Where(candidate => table.PathOf(candidate).EndsWith($"/{name}.unity", StringComparison.Ordinal))
        .DefaultIfEmpty(-1)
        .First();

    private static IEnumerable<T> All<T>(Scene scene)
        where T : Component =>
        scene.GetRootGameObjects().SelectMany(root => root.GetComponentsInChildren<T>(includeInactive: true));

    private static void KeepAsleep(Harmony harmony, Type type, IReadOnlyList<string> messages)
    {
        var methods = messages.Select(message => AccessTools.DeclaredMethod(type, message)).Where(method => method != null).ToList();
        if (methods.All(method => method.Name is not ("Awake" or "OnEnable"))) throw new MissingMethodException(type.Name, "Awake");
        foreach (var method in methods) harmony.Patch(method, prefix: new HarmonyMethod(typeof(WorldScene), nameof(Skip)));
    }

    private static bool Skip() => false;
}
