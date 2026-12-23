using System;
using System.Collections.Generic;
using System.Runtime.ExceptionServices;
using ArdenfallCompendium.Reading;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Export;

/// <summary>Loads a scene, has it read before it comes to life and unloads it.</summary>
public static class SceneVisit
{
    /// <summary>
    /// Reads a scene inside `sceneLoaded`, which Unity raises after `OnEnable` and before the first
    /// `Start`. Some components move or spawn objects in `Start`, so the scene is switched off before it
    /// gets there. Waiting for the load to finish would be one step too late.
    /// </summary>
    public static IEnumerable<object?> Open(PlannedScene planned, Action<Scene> read)
    {
        if (SceneManager.GetSceneByBuildIndex(planned.BuildIndex).isLoaded)
            throw new ExportRefusal("sceneAlreadyLoaded", $"Scene '{planned.Name}' is loaded before its turn.");

        var done = false;
        ExceptionDispatchInfo? failure = null;
        SceneManager.sceneLoaded += OnLoaded;
        try
        {
            var load = SceneManager.LoadSceneAsync(planned.BuildIndex, LoadSceneMode.Additive)
                ?? throw new ExportRefusal("sceneRefused", $"The engine refused to load scene '{planned.Name}'.");
            while (!load.isDone) yield return FrameSlices.NextFrame;
        }
        finally
        {
            SceneManager.sceneLoaded -= OnLoaded;
        }

        var unload = SceneManager.UnloadSceneAsync(planned.BuildIndex);
        while (unload is { isDone: false }) yield return FrameSlices.NextFrame;
        failure?.Throw();
        if (!done) throw new ExportRefusal("sceneNotRead", $"Scene '{planned.Name}' finished loading without being read.");

        void OnLoaded(Scene scene, LoadSceneMode mode)
        {
            if (scene.buildIndex != planned.BuildIndex) return;
            try
            {
                read(scene);
                done = true;
            }
            catch (Exception exception)
            {
                failure = ExceptionDispatchInfo.Capture(exception);
            }
            finally
            {
                foreach (var root in scene.GetRootGameObjects()) root.SetActive(false);
            }
        }
    }
}
