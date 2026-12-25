using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using UnityEngine;

namespace ArdenfallCompendium.Export;

/// <summary>Joins what the cells found at the spots of a plan into the rows of the snapshot.</summary>
public sealed class Crossings
{
    /// <summary>The name of the findings in the part of a cell. The snapshot does not carry them.</summary>
    public const string PartMember = "crossingFindings";

    private readonly CrossingPlan _plan;
    private readonly Found?[] _found;

    public Crossings(CrossingPlan plan)
    {
        _plan = plan;
        _found = new Found?[plan.Spots.Count];
    }

    public void Add(CrossingFinding finding)
    {
        var known = _found[finding.Spot];
        _found[finding.Spot] = known == null
            ? new Found(finding.Paths, finding.By, finding.From, finding.To)
            : new Found(
                Join(known.Paths, finding.Paths),
                known.By ?? finding.By,
                CrossingGround.Highest(known.From, finding.From),
                CrossingGround.Highest(known.To, finding.To));
    }

    /// <summary>Every clear spot. Between two parts without one, the best try.</summary>
    public IEnumerable<Crossing> Rows()
    {
        var best = new Dictionary<(string Map, int From, int To), Crossing?>();
        for (var number = 0; number < _found.Length; number++)
        {
            var spot = _plan.Spots[number];
            var pair = (spot.Map.Id, spot.FromPart, spot.ToPart);
            var row = Row(spot, _found[number]);
            if (row?.Result == CrossingResult.Clear)
            {
                best[pair] = null;
                yield return row;
            }
            else if (!best.TryGetValue(pair, out var known)) best.Add(pair, row ?? Untried(spot));
            else if (known is { Result: CrossingResult.Blocked } && row?.Result == CrossingResult.Untested) best[pair] = row;
        }

        foreach (var row in best.Values.OfType<Crossing>()) yield return row;
    }

    /// <summary>How many of the tested spots came out clear and how many blocked. The snapshot has fewer rows, see `Rows`.</summary>
    public (int Clear, int Blocked) Count()
    {
        var (clear, blocked) = (0, 0);
        for (var number = 0; number < _found.Length; number++)
        {
            if (_found[number] is not { } found) continue;
            var result = Row(_plan.Spots[number], found)?.Result;
            if (result == CrossingResult.Clear) clear++;
            else if (result == CrossingResult.Blocked) blocked++;
        }

        return (clear, blocked);
    }

    /// <summary>What is known about each tested spot close to a point, the closest first.</summary>
    public IEnumerable<Crossing> Near(Vector3 point, float distance) => Enumerable.Range(0, _found.Length)
        .Where(number => _found[number] != null && Vector3.Distance(_plan.Spots[number].From, point) <= distance)
        .OrderBy(number => Vector3.Distance(_plan.Spots[number].From, point))
        .Select(number => Row(_plan.Spots[number], _found[number])).OfType<Crossing>();

    /// <summary>Null when an easier spot of the group was clear in a cell, so nobody looked at this one.</summary>
    private Crossing? Row(CrossingSpot spot, Found? found)
    {
        if (found == null) return Of(spot, MoveOf(spot, 0), CrossingResult.Untested, "no cell has anything solid here");
        if (found.Paths.Length == 0) return null;
        foreach (var (ground, end) in new[] { (found.From, "start"), (found.To, "end") })
        {
            if (ground.Height == null) return Of(spot, MoveOf(spot, 0), CrossingResult.Untested, $"no solid ground at the {end}");
            if (ground.TooSteep) return Of(spot, MoveOf(spot, 0), CrossingResult.Blocked, $"too steep to stand at the {end}");
        }

        var free = found.Paths.IndexOf(CrossingState.Free);
        if (free >= 0) return Of(spot, MoveOf(spot, free), CrossingResult.Clear, null);
        var isOpen = found.Paths.Any(state => state != CrossingState.Stopped);
        return Of(spot, MoveOf(spot, 0), isOpen ? CrossingResult.Untested : CrossingResult.Blocked, found.By);
    }

    private CrossingMove MoveOf(CrossingSpot spot, int path) => CrossingPaths.MoveOf(spot, _plan.World.Player, path);

    private static Crossing Untried(CrossingSpot spot) =>
        Of(spot, CrossingMove.Walk, CrossingResult.Untested, "easier spots are clear in one cell and not in another");

    /// <summary>A path is free only when it is free in every cell that has something there.</summary>
    private static string Join(string one, string other)
    {
        if (one.Length == 0 || other.Length == 0) return "";
        return new string(one.Zip(other, (a, b) => "sdf".First(state => a == state || b == state)).ToArray());
    }

    private static Crossing Of(CrossingSpot spot, CrossingMove move, CrossingResult result, string? by) => new()
    {
        Map = spot.Map,
        From = Point(spot.FromTriangle, spot.From),
        To = Point(spot.ToTriangle, spot.To),
        Rise = Round(spot.Rise),
        Distance = Round(spot.Distance),
        Result = result,
        Move = move,
        By = by,
    };

    private static GroundPoint Point(int triangle, Vector3 at) =>
        new() { Triangle = triangle, X = Round(at.x), Y = Round(at.y), Z = Round(at.z) };

    /// <summary>To a millimetre, like the mesh.</summary>
    private static double Round(float metres) => Math.Round(metres, 3);

    private sealed record Found(string Paths, string? By, CrossingGround From, CrossingGround To);
}
