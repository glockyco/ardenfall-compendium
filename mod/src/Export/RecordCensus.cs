using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.RecordSystem;

namespace ArdenfallCompendium.Export;

/// <summary>Counts the game's records, so that a walk can prove it changed none.</summary>
public interface IRecordCensus
{
    IReadOnlyDictionary<string, int> Count();
}

/// <summary>Counts records by type, and apart from them those the game marks as added or moved.</summary>
public sealed class MasterRecordCensus : IRecordCensus
{
    public IReadOnlyDictionary<string, int> Count()
    {
        var counts = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var record in ArdenfallMasterData.Instance.worldData.masterRecordTable.GetRecords())
        {
            var name = record.GetType().Name;
            Add(name);
            if (record.Label != RecordLabel.None) Add($"{name} marked {record.Label}");
        }

        return counts;

        void Add(string key) => counts[key] = counts.TryGetValue(key, out var count) ? count + 1 : 1;
    }
}

public static class RecordCensusDiff
{
    public static IReadOnlyList<string> Describe(
        IReadOnlyDictionary<string, int> before, IReadOnlyDictionary<string, int> after) =>
        before.Keys.Union(after.Keys)
            .OrderBy(key => key, StringComparer.Ordinal)
            .Select(key => (
                Key: key,
                Before: before.TryGetValue(key, out var b) ? b : 0,
                After: after.TryGetValue(key, out var a) ? a : 0))
            .Where(change => change.Before != change.After)
            .Select(change => $"{change.Key}: {change.Before} to {change.After}")
            .ToList();
}
