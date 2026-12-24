using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Export;

/// <summary>What a run is about, written once when it begins.</summary>
/// <param name="Build">The build that answers. `ExportedAt` holds the time the run began.</param>
/// <param name="Scenes">The cell scenes to walk, in build order, and those the build cannot load.</param>
public sealed record RunRecord(string RunId, Build Build, CellScenePlan Scenes);

/// <summary>
/// One export on its way, as a folder. What is done is what lies there, so a run goes on after the
/// controller or the game went away.
/// </summary>
public sealed class ExportRun
{
    private const string RecordFile = "run.json";

    private ExportRun(string outputBaseDir, RunRecord record)
    {
        OutputBaseDir = outputBaseDir;
        Record = record;
        Folder = Path.Combine(outputBaseDir, "runs", record.RunId);
        StagingDir = Path.Combine(Folder, "snapshot");
    }

    public string OutputBaseDir { get; }

    public RunRecord Record { get; }

    public string Folder { get; }

    /// <summary>What becomes the snapshot folder. Until then it holds only images.</summary>
    public string StagingDir { get; }

    public string PublishedDir =>
        Path.Combine(OutputBaseDir, "snapshots", $"{SafeName(Record.Build.GameVersion)}-{Record.RunId}");

    public static ExportRun Begin(string outputBaseDir, Build build, CellScenePlan scenes)
    {
        var run = new ExportRun(
            outputBaseDir,
            new RunRecord(DateTime.UtcNow.ToString("yyyyMMdd-HHmmssfff"), build, scenes));
        AtomicFile.WriteAllText(
            Path.Combine(run.Folder, RecordFile),
            JsonConvert.SerializeObject(run.Record, ExportJson.Settings));
        return run;
    }

    /// <summary>The run that was begun in a folder and neither published nor discarded, if there is one.</summary>
    public static ExportRun? Unfinished(string outputBaseDir)
    {
        var runs = Path.Combine(outputBaseDir, "runs");
        if (!Directory.Exists(runs)) return null;
        foreach (var folder in Directory.GetDirectories(runs))
        {
            var path = Path.Combine(folder, RecordFile);
            if (!File.Exists(path)) continue;
            var record = JsonConvert.DeserializeObject<RunRecord>(File.ReadAllText(path), ExportJson.Settings)
                ?? throw new InvalidDataException($"{path} is empty.");
            return new ExportRun(outputBaseDir, record);
        }

        return null;
    }

    public string PartPath(SnapshotMember member) => Path.Combine(Folder, "parts", member.Name + ".json");

    public string CellPath(PlannedScene cell) => Path.Combine(Folder, "cells", SafeName(cell.Name) + ".json");

    /// <summary>What the test of the crossings found in a cell.</summary>
    public string CrossingPath(PlannedScene cell) => Path.Combine(Folder, "crossings", SafeName(cell.Name) + ".json");

    /// <summary>The cells in which nobody has tested the crossings yet.</summary>
    public IReadOnlyList<PlannedScene> PendingCrossings() =>
        Record.Scenes.Cells.Where(cell => !File.Exists(CrossingPath(cell))).ToList();

    /// <summary>Where a snapshot goes whose crossings failed. The run stays open and can still publish the whole one.</summary>
    public string PublishedWithoutCrossingsDir => PublishedDir + "-without-crossings";

    public IReadOnlyList<PlannedScene> PendingCells() =>
        Record.Scenes.Cells.Where(cell => !File.Exists(CellPath(cell))).ToList();

    /// <summary>
    /// Ends the run and deletes what is left of its folder.
    /// </summary>
    /// <remarks>
    /// The record goes first, because the run counts as open while it exists. Under CrossOver, Mono's
    /// recursive `Directory.Delete` fails with an unknown I/O error on the C: drive, so the files are
    /// deleted one by one and an empty folder may stay behind.
    /// </remarks>
    public void Close()
    {
        File.Delete(Path.Combine(Folder, RecordFile));
        foreach (var file in Directory.GetFiles(Folder, "*", SearchOption.AllDirectories)) File.Delete(file);
        var folders = Directory.GetDirectories(Folder, "*", SearchOption.AllDirectories)
            .OrderByDescending(folder => folder.Length)
            .Append(Folder);
        foreach (var folder in folders)
        {
            try
            {
                Directory.Delete(folder);
            }
            catch (IOException)
            {
                return;
            }
        }
    }

    private static string SafeName(string name) =>
        string.Concat(name.Select(character => Path.GetInvalidFileNameChars().Contains(character) ? '_' : character));
}
