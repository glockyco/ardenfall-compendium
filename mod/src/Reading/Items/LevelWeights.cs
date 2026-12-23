using System.Collections.Generic;
using System.Globalization;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// The weights that `BaseWeightedItemData.GetWeight` returns for a text such as `1-10=5, 10-20=0`.
/// </summary>
/// <remarks>
/// The rules are copied from `BuildLeveledWeightCache` and `GetWeight` instead of calling them, because the
/// game parses the weights in the culture of the computer, and a German one reads 0.5 as 5.
/// </remarks>
public static class LevelWeights
{
    public static IReadOnlyList<WeightRange> Read(string text)
    {
        var authored = Parse(text);
        var weights = new List<WeightRange>();
        if (authored.Count == 0) return weights;

        for (var level = authored[0].From; level <= authored[^1].To; level++)
        {
            var weight = At(authored, level);
            if (weights.Count > 0 && weights[^1].Weight == weight)
                weights[^1] = weights[^1] with { To = level };
            else
                weights.Add(new WeightRange { From = level, To = level, Weight = weight });
        }

        return weights;
    }

    /// <summary>Reads from the end and stops at the first range it cannot read, so only later ones count.</summary>
    private static List<WeightRange> Parse(string text)
    {
        var ranges = new List<WeightRange>();
        var parts = text.Split(',');
        for (var i = parts.Length - 1; i >= 0; i--)
        {
            var sides = parts[i].Split('=');
            if (sides.Length != 2) break;
            var ends = sides[0].Split('-');
            if (ends.Length != 2
                || !int.TryParse(ends[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out var from)
                || !int.TryParse(ends[1], NumberStyles.Integer, CultureInfo.InvariantCulture, out var to)
                || !float.TryParse(
                    sides[1],
                    NumberStyles.Float | NumberStyles.AllowThousands,
                    CultureInfo.InvariantCulture,
                    out var weight))
                break;
            ranges.Insert(0, new WeightRange { From = from, To = to, Weight = weight });
        }

        return ranges;
    }

    // The game compares with the end of one range and the start of the range before it, and returns the
    // weight of the one before. The last range's weight is therefore never used unless it is the only one.
    private static double At(List<WeightRange> ranges, int level)
    {
        for (var i = ranges.Count - 1; i >= 1; i--)
        {
            if (level < ranges[i].To && level > ranges[i - 1].From) return ranges[i - 1].Weight;
        }

        return ranges[0].Weight;
    }
}
