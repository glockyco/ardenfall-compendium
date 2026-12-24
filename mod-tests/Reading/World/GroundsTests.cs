using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class GroundsTests
{
    private static readonly Ref Map = new() { Kind = Kind.Map, Id = "map" };

    // A corner in millimetres.
    private static readonly int[] A = { 0, 0, 0 }, B = { 1000, 0, 0 }, C = { 0, 0, 1000 }, D = { 1000, 500, 1000 };

    /// <summary>
    /// Two tiles: the first with a triangle that people walk on and one that they don't, the second with one
    /// that touches the first tile. The nodes have the ids 1 to 3.
    /// </summary>
    private static Dictionary<string, byte[]> Mesh(params (int From, int To)[] connections) => new()
    {
        ["graph0_extra.binary"] = Bytes(
            new[] { 2, 1 }
                .Concat(Tile(0, new[] { A, B, C, D }, (new[] { 0, 1, 2 }, true), (new[] { 1, 2, 3 }, false)))
                .Concat(Tile(1, new[] { B, C, D }, (new[] { 0, 1, 2 }, true)))),
        ["graph_references.binary"] = Bytes(new[] { 3, 1, 2, 3 }),
        ["graph0_references.binary"] = Enumerable.Range(1, 3).SelectMany(id =>
        {
            var to = connections.Where(connection => connection.From == id).ToList();
            return Bytes(new[] { to.Count })
                .Concat(to.SelectMany(connection => Bytes(new[] { connection.To, 7 }).Append((byte)0xFF)));
        }).ToArray(),
    };

    [Fact]
    public void Only_walkable_triangles_and_their_corners_stay()
    {
        var ground = Read(Mesh((1, 2), (2, 1), (2, 3)));

        Assert.Equal(new[] { 0, 1, 2, 3, 4, 5 }, ground.Triangles);
        Assert.Equal(new[] { A, B, C, B, C, D }.SelectMany(corner => corner), ground.Vertices);
        // The way over the triangle in the middle is no link.
        Assert.Empty(ground.Links);
    }

    [Fact]
    public void Triangles_of_two_tiles_are_linked_once_although_they_share_no_corner() =>
        Assert.Equal(new[] { 0, 1 }, Read(Mesh((1, 3), (3, 1))).Links);

    [Fact]
    public void Points_that_bridge_a_gap_link_the_ground_on_both_sides()
    {
        var mesh = Mesh((1, 4));
        mesh["graph_references.binary"] = Bytes(new[] { 5, 1, 2, 3, 4, 5 });
        mesh["graph1_extra.binary"] = Bytes(new[] { 2 });
        mesh["graph1_references.binary"] = Bytes(new[] { 2, 1, 0, 5, 0, 2, 4, 0, 3, 0 });

        Assert.Equal(new[] { 0, 1 }, Read(mesh).Links);
    }

    private static IEnumerable<int> Tile(int x, int[][] corners, params (int[] Corners, bool Walkable)[] triangles) =>
        new[] { x, 0, 1, 1, 3 * triangles.Length }
            .Concat(triangles.SelectMany(triangle => triangle.Corners))
            .Append(corners.Length).Concat(corners.SelectMany(corner => corner))
            .Append(corners.Length).Concat(corners.SelectMany(corner => corner))
            .Append(triangles.Length)
            .Concat(triangles.SelectMany(triangle => new[] { 0, triangle.Walkable ? 1 : 0 }.Concat(triangle.Corners)));

    private static byte[] Bytes(IEnumerable<int> numbers) => numbers.SelectMany(BitConverter.GetBytes).ToArray();

    private static Ground Read(Dictionary<string, byte[]> files)
    {
        var stream = new MemoryStream();
        using (var zip = new ZipArchive(stream, ZipArchiveMode.Create))
        {
            foreach (var (name, bytes) in files)
            {
                using var entry = zip.CreateEntry(name).Open();
                entry.Write(bytes);
            }
        }

        return NavigationMesh.Read(Map, stream.ToArray());
    }
}
