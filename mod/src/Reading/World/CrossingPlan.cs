using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>What the walk tests in each cell to find the crossings between parts of the ground.</summary>
public sealed class CrossingPlan
{
    /// <summary>The size of the squares by which a cell finds its spots.</summary>
    public const float Square = 8;

    private static readonly List<int> None = new();

    private readonly Dictionary<(string Map, int X, int Z), List<int>> _squares = new();

    public CrossingPlan(SolidWorld world, IReadOnlyCollection<string> built, IReadOnlyList<CrossingSpot> spots)
    {
        World = world;
        Built = built;
        Spots = spots;
        for (var number = 0; number < spots.Count; number++)
        {
            var spot = spots[number];
            var middle = (spot.From + spot.To) / 2;
            var key = (spot.Map.Id, Whole(middle.x), Whole(middle.z));
            if (!_squares.TryGetValue(key, out var numbers)) _squares.Add(key, numbers = new List<int>());
            numbers.Add(number);
        }
    }

    public SolidWorld World { get; }

    /// <summary>The ids of the cells whose scenes the build has.</summary>
    public IReadOnlyCollection<string> Built { get; }

    /// <summary>In an order that is the same for each export of a build, because the findings name their number.</summary>
    public IReadOnlyList<CrossingSpot> Spots { get; }

    /// <summary>The numbers of the spots whose middle lies in a square.</summary>
    public IReadOnlyList<int> In(string map, int x, int z) => _squares.TryGetValue((map, x, z), out var numbers) ? numbers : None;

    public static int Whole(float value) => (int)Math.Floor(value / Square);

    /// <summary>Searches the ground of every map. Null hands the frame back while other threads work.</summary>
    /// <param name="built">The ids of the cells whose scenes the build has.</param>
    public static IEnumerable<object?> Make(
        SolidWorld world, IReadOnlyCollection<string> built, object nextFrame, Action<CrossingPlan> made)
    {
        var searches = new List<Task<IReadOnlyList<CrossingSpot>>>();
        foreach (var map in GameWorld.Data.maps)
        {
            if (AssetIdentity.Of(map) is not { } mapRef) continue;
            var data = map.GeneratedAssetReferences == null ? null : map.GeneratedAssetReferences.navigationData;
            if (data == null) continue;
            var bytes = data.bytes;
            var size = map.mapSettings.cellSize;
            var cells = GameWorld.Cells(map).Where(cell => built.Contains(cell.id))
                .Select(cell => cell.GridPositionInt + map.gridOffset).ToHashSet();
            searches.Add(Task.Run(() => new CrossingFinder(
                NavigationMesh.Read(mapRef, bytes),
                world.Player,
                point => cells.Contains(new Vector2Int((int)Math.Floor(point.x / size), (int)Math.Floor(point.z / size)))).Find()));
            yield return null;
        }

        var all = Task.WhenAll(searches);
        while (!all.IsCompleted) yield return nextFrame;
        made(new CrossingPlan(world, built, all.GetAwaiter().GetResult().SelectMany(spots => spots).ToList()));
    }
}
