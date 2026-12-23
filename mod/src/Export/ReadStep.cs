using System;
using System.Collections.Generic;
using System.Threading;

namespace ArdenfallCompendium.Export;

/// <summary>Reads one member of the snapshot into its part file.</summary>
public static class ReadStep
{
    public static IEnumerable<object?> Read(
        SnapshotMember member, string path, IImageFiles images, Action<PartFile> progress, CancellationToken cancellation)
    {
        using var part = new PartFile(path, images);
        part.BeginMember(member.Name);
        foreach (var row in member.Read!(part.Run))
        {
            cancellation.ThrowIfCancellationRequested();
            var waiting = ReferenceEquals(row, FrameSlices.NextFrame);
            if (row != null && !waiting) part.Row(row);
            progress(part);
            yield return waiting ? row : null;
        }

        part.EndMember();
        part.Commit();
        progress(part);
    }
}
