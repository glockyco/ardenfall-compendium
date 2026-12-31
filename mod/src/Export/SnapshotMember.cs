using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export;

/// <summary>One member of <see cref="Snapshot"/> and where its rows come from.</summary>
public sealed class SnapshotMember
{
    private SnapshotMember(
        string name,
        Type rowType,
        MemberSource source,
        Func<ReadingRun, IEnumerable<object?>>? read = null)
    {
        Name = ExportJson.Name(name);
        RowType = rowType;
        Source = source;
        Read = read;
        var type = typeof(Snapshot).GetProperty(name)?.PropertyType
            ?? throw new ArgumentException($"{nameof(Snapshot)} has no member '{name}'.", nameof(name));
        IsList = type != rowType;
    }

    /// <summary>The name in the schema.</summary>
    public string Name { get; }

    public Type RowType { get; }

    public MemberSource Source { get; }

    /// <summary>True for a member that a step of its own reads.</summary>
    public bool HasReader => Read != null;

    /// <summary>False for a member that holds one object.</summary>
    public bool IsList { get; }

    /// <summary>Null unless a reader feeds the member.</summary>
    public Func<ReadingRun, IEnumerable<object?>>? Read { get; }

    /// <summary>Rows from readers. Rows that the walk finds for the same member follow them.</summary>
    public static SnapshotMember From<TRow>(string name, params IReader<TRow?>[] readers)
        where TRow : class =>
        new(name, typeof(TRow), MemberSource.Readers, run => readers.SelectMany(reader => reader.Read(run)));

    /// <summary>
    /// Rows from readers of things that lie only in the scene the game plays in. That scene leaves a few of
    /// its managers behind, so these come last.
    /// </summary>
    public static SnapshotMember FromWorldScene<TRow>(string name, params IReader<TRow?>[] readers)
        where TRow : class =>
        new(name, typeof(TRow), MemberSource.WorldScene, run => WorldScene.Read(
            run, readers.Select(reader => new Func<ReadingRun, IEnumerable<object?>>(reader.Read))));

    /// <summary>Rows that only the walk over the cell scenes finds.</summary>
    public static SnapshotMember FromScenes<TRow>(string name)
        where TRow : class => new(name, typeof(TRow), MemberSource.Scenes);

    /// <summary>What the export records about itself.</summary>
    public static SnapshotMember FromRun<TRow>(string name)
        where TRow : class => new(name, typeof(TRow), MemberSource.Run);
}

public enum MemberSource
{
    Readers,
    Scenes,
    WorldScene,
    Run,
}
