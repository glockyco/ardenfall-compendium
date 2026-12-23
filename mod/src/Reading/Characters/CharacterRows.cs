using System;
using System.Collections.Generic;
using System.Reflection;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>What the readers of this folder share.</summary>
public static class CharacterRows
{
    /// <summary>One row for each asset. An asset without an identity is a problem, not a row.</summary>
    public static IEnumerable<TRow> Of<TAsset, TRow>(
        ReadingRun run, IEnumerable<TAsset?> assets, Func<TAsset, Ref, TRow> build)
        where TAsset : Object
        where TRow : class
    {
        foreach (var asset in assets)
        {
            if (asset == null) continue;
            var type = asset.GetType().Name;
            if (AssetIdentity.Of(asset) is not { } id)
                run.Report(ProblemKind.UnresolvedReference, null, type, $"'{asset.name}' has no identity");
            else if (run.Row(id, type, () => build(asset, id)) is { } row)
                yield return row;
        }
    }

    /// <summary>
    /// The value of a field that the game keeps private. Use it where the public getter changes the
    /// object or where there is none.
    /// </summary>
    public static T Private<T>(object owner, string field)
    {
        for (var type = owner.GetType(); type != null; type = type.BaseType)
        {
            const BindingFlags declared =
                BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly;
            if (type.GetField(field, declared) is { } found) return (T)found.GetValue(owner);
        }

        throw new MissingFieldException(owner.GetType().FullName, field);
    }

    /// <summary>The stat that the game's code means by an id.</summary>
    public static Ref Stat(string gameId)
    {
        var stat = ArdenfallMasterData.Instance.GetStatTypeById(gameId);
        if (stat == null) throw new InvalidOperationException($"The game has no stat '{gameId}'.");
        return AssetIdentity.Of(stat) ?? throw new InvalidOperationException($"'{stat.name}' has no identity.");
    }
}
