using System;
using System.Linq;
using ArdenfallCompendium.Contract;
using BepInEx.Logging;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Triggers;

/// <summary>Logs whether the export can start when the main menu loads, and why not.</summary>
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
        if (scene.name != Preflight.Preflight.MenuScene) return;
        var readiness = Preflight.Preflight.Menu(_build);
        if (!readiness.Ready)
        {
            // `scripts/launch-game.sh` shows these lines and stops waiting.
            foreach (var check in readiness.Checks.Where(check => !check.Ok))
                _log.LogError($"[readiness] not ready for an export, {check.Name}: {check.Reason}");
            return;
        }

        _log.LogInfo("[readiness] the main menu is ready for an export");
        Dispose();
    }
}
