using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Runtime.InteropServices;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>The navigation mesh that `AStarPathManager` loads with a map. A map without one has no row.</summary>
public sealed class GroundReader : IReader<Ground?>
{
    public IEnumerable<Ground?> Read(ReadingRun run)
    {
        foreach (var map in GameWorld.Data.maps)
        {
            if (AssetIdentity.Of(map) is not { } mapRef) continue;
            var data = map.GeneratedAssetReferences == null ? null : map.GeneratedAssetReferences.navigationData;
            if (data == null) continue;
            var row = run.Row(mapRef, "GeneratedMapReferencesAsset.navigationData", () => NavigationMesh.Read(mapRef, data.bytes));
            // Writing the row takes as long again.
            yield return null;
            if (row != null) yield return row;
        }
    }
}

/// <summary>Reads the file format of the A* Pathfinding Project, as its `AstarSerializer` does.</summary>
public static class NavigationMesh
{
    public static Ground Read(Ref map, byte[] file)
    {
        using var zip = new ZipArchive(new MemoryStream(file, writable: false), ZipArchiveMode.Read);
        if (zip.GetEntry("graph2_extra.binary") != null) throw new InvalidDataException("The map has a third graph.");
        var nodes = new Ints(zip, "graph_references.binary");
        var tiles = new Ints(zip, "graph0_extra.binary");
        var vertices = new List<int>();
        var triangles = new List<int>();
        // For each node of the file, the number of its triangle, or -1 when nobody can walk there.
        var walkable = new List<int>();
        var tilesX = tiles.Next();
        var tilesZ = tiles.Next();
        for (var z = 0; z < tilesZ; z++)
        {
            for (var x = 0; x < tilesX; x++)
            {
                // A tile that covers several places of the grid is written at its first.
                if ((tiles.Next(), tiles.Next()) != (x, z)) continue;
                tiles.Skip(2);
                AddTile(tiles, vertices, triangles, walkable);
            }
        }

        return new Ground { Map = map, Vertices = vertices, Triangles = triangles, Links = Links(zip, nodes, walkable) };
    }

    private static void AddTile(Ints tiles, List<int> vertices, List<int> triangles, List<int> walkable)
    {
        var corners = tiles.Take(tiles.Next());
        var points = tiles.Take(3 * tiles.Next());
        // The same points again in the space of the graph.
        tiles.Skip(3 * tiles.Next());
        var count = tiles.Next();
        if (corners.Length != 3 * count) throw new InvalidDataException("The tile has not one node for each triangle.");
        var numbers = new Dictionary<int, int>();
        for (var node = 0; node < count; node++)
        {
            // Its penalty, its flags and its three corners.
            tiles.Skip(1);
            var canWalk = (tiles.Next() & 1) != 0;
            tiles.Skip(3);
            walkable.Add(canWalk ? triangles.Count / 3 : -1);
            if (!canWalk) continue;
            foreach (var corner in corners.Slice(3 * node, 3))
            {
                if (!numbers.TryGetValue(corner, out var number))
                {
                    numbers.Add(corner, number = vertices.Count / 3);
                    foreach (var part in points.Slice(3 * corner, 3)) vertices.Add(part);
                }

                triangles.Add(number);
            }
        }
    }

    private static List<int> Links(ZipArchive zip, Ints nodes, List<int> walkable)
    {
        // The highest id, then the id of each node.
        var triangleOf = new int[nodes.Next() + 1];
        Array.Fill(triangleOf, -1);
        foreach (var triangle in walkable) triangleOf[nodes.Next()] = triangle;

        var links = new List<int>();
        var known = new HashSet<(int, int)>();
        void Add(int from, int to)
        {
            var link = (Math.Min(from, to), Math.Max(from, to));
            if (from < 0 || to < 0 || from == to || !known.Add(link)) return;
            links.Add(link.Item1);
            links.Add(link.Item2);
        }

        var file = new Entry(zip, "graph0_references.binary");
        foreach (var from in walkable)
        {
            // Each has its cost, and the shared edge as a byte.
            for (var count = file.Next(); count > 0; count--) Add(from, triangleOf[file.Next(skip: sizeof(uint) + sizeof(byte))]);
        }

        // The second graph holds the points that bridge a gap in the mesh.
        if (zip.GetEntry("graph1_extra.binary") == null) return links;
        var points = new int[new Ints(zip, "graph1_extra.binary").Next()];
        for (var point = 0; point < points.Length; point++) points[point] = nodes.Next();
        file = new Entry(zip, "graph1_references.binary");
        var next = new Dictionary<int, List<int>>();
        foreach (var point in points)
        {
            next.Add(point, new List<int>());
            for (var count = file.Next(); count > 0; count--) next[point].Add(file.Next(skip: sizeof(uint)));
        }

        if (!file.AtEnd) throw new InvalidDataException("The second graph does not hold points.");
        foreach (var point in points)
        {
            var bridge = new HashSet<int> { point };
            var pending = new Queue<int>(bridge);
            while (pending.Count > 0)
            {
                foreach (var to in next[pending.Dequeue()])
                {
                    if (bridge.Add(to) && next.ContainsKey(to)) pending.Enqueue(to);
                }
            }

            foreach (var from in bridge)
            {
                foreach (var to in bridge) Add(triangleOf[from], triangleOf[to]);
            }
        }

        return links;
    }

    /// <summary>A file in which numbers of different sizes follow each other.</summary>
    private sealed class Entry
    {
        private readonly byte[] _bytes;
        private int _at;

        public Entry(ZipArchive zip, string name) => _bytes = Bytes(zip, name);

        public bool AtEnd => _at == _bytes.Length;

        /// <summary>The next whole number, and past the bytes after it that nobody needs.</summary>
        public int Next(int skip = 0)
        {
            var value = MemoryMarshal.Read<int>(_bytes.AsSpan(_at));
            _at += sizeof(int) + skip;
            return value;
        }
    }

    private static byte[] Bytes(ZipArchive zip, string name)
    {
        var entry = zip.GetEntry(name) ?? throw new InvalidDataException($"The mesh has no {name}.");
        var bytes = new MemoryStream((int)entry.Length);
        using var stream = entry.Open();
        stream.CopyTo(bytes);
        return bytes.ToArray();
    }

    /// <summary>A file of whole numbers.</summary>
    private sealed class Ints
    {
        private readonly byte[] _bytes;
        private int _at;

        public Ints(ZipArchive zip, string name) => _bytes = Bytes(zip, name);

        private ReadOnlySpan<int> Values => MemoryMarshal.Cast<byte, int>(_bytes);

        public int Next() => Values[_at++];

        public void Skip(int count) => _at += count;

        public ReadOnlySpan<int> Take(int count)
        {
            var taken = Values.Slice(_at, count);
            _at += count;
            return taken;
        }
    }
}
