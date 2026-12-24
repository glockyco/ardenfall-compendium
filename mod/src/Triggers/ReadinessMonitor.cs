using System;
using ArdenfallCompendium.Contract;
using BepInEx.Logging;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Triggers;

/// <summary>Logs once that the export can start.</summary>
public sealed class ReadinessMonitor : IDisposable
{
    private readonly ManualLogSource _log;
    private readonly Build _build;

    public ReadinessMonitor(ManualLogSource log, Build build)
    {
        _log = log;
        _build = build;
        SceneManager.sceneLoaded += OnSceneLoaded;
    }

    public void Dispose() => SceneManager.sceneLoaded -= OnSceneLoaded;

    private void OnSceneLoaded(Scene scene, LoadSceneMode mode)
    {
        // Asking earlier would load the lookup table in the middle of the game's own loading screen.
        if (scene.name != Preflight.Preflight.MenuScene || !Preflight.Preflight.Menu(_build).Ready) return;
        _log.LogInfo("[readiness] the main menu is ready for an export");
        Dispose();
    }
}
