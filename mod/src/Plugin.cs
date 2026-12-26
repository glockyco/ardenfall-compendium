using System;
using System.Collections;
using System.IO;
using ArdenfallCompendium.Assets;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Launch;
using ArdenfallCompendium.Reading;
using BepInEx;
using UnityEngine;

namespace ArdenfallCompendium;

[BepInPlugin(Guid, Name, Version)]
public sealed class Plugin : BaseUnityPlugin
{
    public const string Guid = "ardenfall-compendium.extractor";
    public const string Name = "Ardenfall Compendium Extractor";
    public const string Version = "0.1.0";

    private Triggers.ReadinessMonitor? _readiness;
    private Control.CompendiumCommandRegistry? _commands;

    private void Awake()
    {
        try
        {
            Photos.PhotoGuard.Raise();
            LaunchWindow.Keep();
            var running = new RunningBuild(
                Application.productName,
                Application.version,
                Ardenfall.BuildSettingsFile.Instance.buildProfile,
                Path.Combine(Paths.ManagedPath, "Assembly-CSharp.dll"),
                typeof(Plugin).Assembly);
            var export = new ExportSession(
                running.Build,
                new ExportHost(
                    routine => StartCoroutine(FrameRate.Held(routine)),
                    () => Preflight.Preflight.Menu(running.Build),
                    MenuWorld.Load,
                    () => CellScenes.Plan(new UnitySceneTable()),
                    WorldScene.PlanCrossings,
                    snapshotDir => new SpriteFiles(snapshotDir)),
                SnapshotMembers.All,
                new CellWalk(SnapshotMembers.SceneReaders, new MasterRecordCensus()));
            _commands = new Control.CompendiumCommandRegistry(running, export, routine => StartCoroutine(routine));
            _readiness = new Triggers.ReadinessMonitor(Logger, running.Build);
            // Without a screen, only the log tells how a run went that the watch over the process ended.
            if (Application.isBatchMode) StartCoroutine(LogMemory());
            Logger.LogInfo($"{Name} {Version} loaded from {running.PluginPath} (sha256 {running.Build.ModSha256})");
        }
        catch (Exception exception)
        {
            Logger.LogError($"start failed: {exception}");
            throw;
        }
    }

    private IEnumerator LogMemory()
    {
        while (true)
        {
            Logger.LogInfo($"[memory] {DateTime.Now:HH:mm:ss} {Newtonsoft.Json.JsonConvert.SerializeObject(MemoryUse.Now())}");
            yield return new WaitForSecondsRealtime(5);
        }
    }

    private void OnDestroy()
    {
        _commands?.Dispose();
        _readiness?.Dispose();
    }
}
