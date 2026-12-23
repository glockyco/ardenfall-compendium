using System;
using System.Collections.Generic;
using ArdenfallCompendium.Contract;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

internal static class AssetRows
{
    /// <summary>One row for each asset of a type.</summary>
    public static IEnumerable<TRow> Read<TAsset, TRow>(ReadingRun run, Func<TAsset, Ref, TRow> read)
        where TAsset : Object
        where TRow : class
    {
        foreach (var (self, asset) in GameAssets.All<TAsset>())
        {
            if (run.Row(self, typeof(TAsset).Name, () => read(asset, self)) is { } row) yield return row;
        }
    }
}
