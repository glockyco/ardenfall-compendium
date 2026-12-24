using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading;
using ArdenfallCompendium.Reading;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace ArdenfallCompendium.Export;

public sealed record WalkedCell(string Cell, int Rows, int Problems);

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

    public IEnumerable<object?> Walk(
        ExportRun run,
        IReadOnlyList<PlannedScene> cells,
        IImageFiles images,
        ICollection<WalkedCell> walked,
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
                using var part = new PartFile(run.CellPath(cell), images);
                foreach (var pause in SceneVisit.Open(cell, scene => Read(cell, scene, part))) yield return pause;

                var changes = RecordCensusDiff.Describe(before, _census.Count());
                if (changes.Count > 0)
                    throw new ExportRefusal(
                        "walkChangedRecords", $"Cell '{cell.Name}' changed the records: {string.Join(", ", changes)}.");
                part.Commit();
                walked.Add(new WalkedCell(cell.Name, part.Rows, part.Run.Problems.Count));
                yield return null;
            }

            // A scene leaves its meshes and textures in memory, and the walk visits the whole world.
            var cleanup = Resources.UnloadUnusedAssets();
            while (!cleanup.isDone) yield return FrameSlices.NextFrame;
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
