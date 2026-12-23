using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Reading;
using HarmonyLib;

namespace ArdenfallCompendium.Export;

/// <summary>
/// Reads what the build keeps only in the scene that the game plays in, such as the recipes that a new
/// character knows. No save is read and no game starts.
/// </summary>
/// <remarks>
/// The scene's managers start the game in `Awake`: they reset the records, build the interface, spawn the
/// player and stream the world. Unity runs `Awake` before anything can read the scene, so theirs is
/// switched off while the scene is loaded. Their `OnDestroy` would undo what then never happened.
/// </remarks>
public static class WorldScene
{
    private const string SceneName = "world_Ardenfall";

    private static readonly Type[] Starters = { typeof(ArdenfallGame), typeof(WorldManager), typeof(WorldStreamer) };
    private static readonly string[] Messages = { "Awake", "OnDestroy" };

    /// <summary>All rows of the readers, read while the scene is loaded.</summary>
    public static IEnumerable<object?> Read(ReadingRun run, IEnumerable<Func<ReadingRun, IEnumerable<object?>>> readers)
    {
        var table = new UnitySceneTable();
        var index = Enumerable.Range(0, table.Count)
            .Where(candidate => table.PathOf(candidate).EndsWith($"/{SceneName}.unity", StringComparison.Ordinal))
            .DefaultIfEmpty(-1)
            .First();
        if (index < 0) throw new ExportRefusal("noWorldScene", $"This build has no scene '{SceneName}'.");

        var rows = new List<object?>();
        var harmony = new Harmony("ardenfall-compendium.world-scene");
        try
        {
            foreach (var type in Starters) KeepAsleep(harmony, type);
            var visit = SceneVisit.Open(new PlannedScene(index, SceneName), _ =>
            {
                if (!ReferenceEquals(ArdenfallGame.instance, null))
                    throw new ExportRefusal("worldStarted", "The world started instead of only being read. Restart the game.");
                foreach (var read in readers) rows.AddRange(read(run));
            });
            foreach (var pause in visit) yield return pause;
        }
        finally
        {
            harmony.UnpatchSelf();
        }

        foreach (var row in rows) yield return row;
    }

    private static void KeepAsleep(Harmony harmony, Type type)
    {
        foreach (var message in Messages)
        {
            var method = AccessTools.DeclaredMethod(type, message);
            if (method != null) harmony.Patch(method, prefix: new HarmonyMethod(typeof(WorldScene), nameof(Skip)));
            else if (message == "Awake") throw new MissingMethodException(type.Name, message);
        }
    }

    private static bool Skip() => false;
}
