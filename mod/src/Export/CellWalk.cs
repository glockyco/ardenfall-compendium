using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Reflection;
using System.Threading;
using ArdenfallCompendium.Reading;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Export;

public sealed record WalkedCell(string Cell, int Rows, int Problems);

/// <summary>A cell in which the crossings were tested.</summary>
public sealed record CrossedCell(string Cell, IReadOnlyList<CrossingFinding> Findings, long Milliseconds);

/// <summary>Loads cell scenes one after another, has them read and unloads them.</summary>
/// <remarks>
/// It leaves the game as it found it: the loading priority is restored, each scene is unloaded and a cell
/// is recorded only if the record tables still count the same.
/// </remarks>
public sealed class CellWalk
{
    private readonly IReadOnlyList<ISceneReader> _readers;
    private readonly IRecordCensus _census;

    public CellWalk(IReadOnlyList<ISceneReader> readers, IRecordCensus census)
    {
        _readers = readers;
        _census = census;
    }

    /// <summary>Reads the cells.</summary>
    /// <param name="cleaned">Receives the memory in use after the last of these cells has left it.</param>
    public IEnumerable<object?> Walk(
        ExportRun run,
        IReadOnlyList<PlannedScene> cells,
        IImageFiles images,
        Action<WalkedCell> walked,
        Action<MemoryUse> cleaned,
        CancellationToken cancellation) =>
        Visit(cells, run.CellPath, images, Read, (cell, part) => walked(new WalkedCell(cell.Name, part.Rows, part.Run.Problems.Count)), cleaned, cancellation);

    /// <summary>
    /// Tests the crossings in the cells. It is a walk of its own, so that a failure leaves all that was read
    /// before, and a run can go on with it.
    /// </summary>
    public IEnumerable<object?> Cross(
        ExportRun run,
        IReadOnlyList<PlannedScene> cells,
        IImageFiles images,
        CrossingPlan plan,
        Action<CrossedCell> crossed,
        Action<MemoryUse> cleaned,
        CancellationToken cancellation)
    {
        var test = new CrossingTest(plan);
        CrossedCell? done = null;
        return Visit(cells, run.CrossingPath, images, (cell, scene, part) => done = Cross(cell, scene, part, test), (_, _) => crossed(done!), cleaned, cancellation);
    }

    private IEnumerable<object?> Visit(
        IReadOnlyList<PlannedScene> cells,
        Func<PlannedScene, string> path,
        IImageFiles images,
        Action<PlannedScene, Scene, PartFile> read,
        Action<PlannedScene, PartFile> visited,
        Action<MemoryUse> cleaned,
        CancellationToken cancellation)
    {
        var before = _census.Count();
        var priority = Application.backgroundLoadingPriority;
        // The game sets a low priority for play, at which an additive load crawls.
        Application.backgroundLoadingPriority = UnityEngine.ThreadPriority.High;
        try
        {
            foreach (var cell in cells)
            {
                cancellation.ThrowIfCancellationRequested();
                using var part = new PartFile(path(cell), images);
                foreach (var pause in SceneVisit.Open(cell, scene => read(cell, scene, part))) yield return pause;

                var changes = RecordCensusDiff.Describe(before, _census.Count());
                if (changes.Count > 0)
                    throw new ExportRefusal(
                        "walkChangedRecords", $"Cell '{cell.Name}' changed the records: {string.Join(", ", changes)}.");
                part.Commit();
                visited(cell, part);
                yield return null;
            }

            // A scene leaves its meshes and textures in memory, and each call visits only some of the cells.
            var cleanup = Resources.UnloadUnusedAssets();
            while (!cleanup.isDone) yield return FrameSlices.NextFrame;
            cleaned(MemoryUse.AfterCleaning());
        }
        finally
        {
            Application.backgroundLoadingPriority = priority;
        }
    }

    private void Read(PlannedScene cell, Scene scene, PartFile part)
    {
        var rows = new SceneRows();
        var opened = CellScene.Open(part.Run, cell, scene);
        if (opened != null)
        {
            foreach (var reader in _readers) reader.Read(part.Run, opened, rows);
        }

        SceneMembers.Write(rows, part);
        part.BeginMember(SceneLinks.PartMember);
        foreach (var saved in opened?.SavedObjects() ?? Enumerable.Empty<SceneObject>()) part.Row(saved);
        part.EndMember();
    }

    private static CrossedCell Cross(PlannedScene cell, Scene scene, PartFile part, CrossingTest test)
    {
        var clock = Stopwatch.StartNew();
        var findings = new List<CrossingFinding>();
        // The walk that read the rows has reported these problems.
        var unheard = new ReadingRun(_ => throw new NotSupportedException(), _ => throw new NotSupportedException());
        if (CellScene.Open(unheard, cell, scene) is { } opened)
        {
            // It finds the things that can appear later.
            new SwitchReader().Read(unheard, opened, new SceneRows());
            findings.AddRange(test.Test(opened));
        }

        part.BeginMember(Crossings.PartMember);
        foreach (var finding in findings) part.Row(finding);
        part.EndMember();
        return new CrossedCell(cell.Name, findings, clock.ElapsedMilliseconds);
    }
}

/// <summary>The members of <see cref="SceneRows"/>, which carry the names of the snapshot members they feed.</summary>
public static class SceneMembers
{
    public static readonly IReadOnlyList<PropertyInfo> All =
        typeof(SceneRows).GetProperties(BindingFlags.Public | BindingFlags.Instance);

    public static void Write(SceneRows rows, PartFile part)
    {
        foreach (var member in All)
        {
            part.BeginMember(ExportJson.Name(member.Name));
            foreach (var row in (System.Collections.IEnumerable)member.GetValue(rows)) part.Row(row);
            part.EndMember();
        }
    }
}
