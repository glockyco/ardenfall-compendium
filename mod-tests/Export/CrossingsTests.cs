using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.FoliageV2;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using UnityEngine;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class CrossingsTests
{
    private static readonly CrossingGround Solid = new(0, false);

    /// <summary>Two spots of the same way, each with a walk, a jump and a high jump.</summary>
    private static readonly IReadOnlyList<CrossingSpot> Spots = new[] { Spot(0), Spot(4) };

    [Fact]
    public void A_wall_of_one_cell_stops_a_way_that_another_cell_leaves_free()
    {
        var row = Assert.Single(Rows(
            new CrossingFinding(0, "fff", null, Solid, Solid),
            new CrossingFinding(0, "sss", "fence", CrossingGround.None, CrossingGround.None),
            new CrossingFinding(1, "sss", "fence", Solid, Solid)));

        Assert.Equal((CrossingResult.Blocked, "fence"), (row.Result, row.By));
    }

    [Fact]
    public void Each_clear_spot_has_a_row_with_the_easiest_move_that_every_cell_leaves_free()
    {
        var rows = Rows(
            new CrossingFinding(0, "sff", "stone", Solid, CrossingGround.None),
            new CrossingFinding(0, "fff", null, CrossingGround.None, Solid),
            new CrossingFinding(1, "sss", "fence", Solid, Solid));

        var row = Assert.Single(rows);
        Assert.Equal((CrossingResult.Clear, CrossingMove.Jump, null), (row.Result, row.Move, row.By));
    }

    [Fact]
    public void Nothing_unknown_looks_free()
    {
        Assert.Equal(CrossingResult.Untested, Assert.Single(Rows()).Result);
        Assert.Equal(
            CrossingResult.Untested,
            Assert.Single(Rows(new CrossingFinding(0, "fff", null, Solid, CrossingGround.None))).Result);
        Assert.Equal(
            CrossingResult.Untested,
            Assert.Single(Rows(new CrossingFinding(0, "ddd", "water", Solid, Solid))).Result);
        // The first cell stopped looking after enough clear spots.
        Assert.Equal(
            CrossingResult.Untested,
            Assert.Single(Rows(
                new CrossingFinding(0, "", null, CrossingGround.None, CrossingGround.None),
                new CrossingFinding(0, "fff", null, Solid, Solid))).Result);
    }

    [Fact]
    public void The_highest_ground_of_all_cells_decides_whether_someone_can_stand() =>
        Assert.Equal(
            CrossingResult.Blocked,
            Assert.Single(Rows(
                new CrossingFinding(0, "fff", null, Solid, Solid),
                new CrossingFinding(0, "fff", null, CrossingGround.None, new CrossingGround(0.2f, true)),
                new CrossingFinding(1, "sss", "fence", Solid, Solid))).Result);

    [Fact]
    public void Only_tested_spots_count()
    {
        var crossings = Join(
            new CrossingFinding(0, "sff", "stone", Solid, Solid),
            new CrossingFinding(1, "sss", "fence", Solid, Solid));

        Assert.Equal((1, 1), crossings.Count());
        Assert.Equal((0, 0), Join().Count());
    }

    private static List<Crossing> Rows(params CrossingFinding[] findings) => Join(findings).Rows().ToList();

    private static Crossings Join(params CrossingFinding[] findings)
    {
        var crossings = new Crossings(new CrossingPlan(
            new SolidWorld(CrossingFinderTests.Player, new Dictionary<string, IReadOnlyList<TreeAsset?>>()), Array.Empty<string>(), Spots));
        foreach (var finding in findings) crossings.Add(finding);
        return crossings;
    }

    private static CrossingSpot Spot(float z) => new(
        new Ref { Kind = Kind.Map, Id = "map" }, 0, 0, new Vector3(0, 0, z), 1, 1, new Vector3(1, 0, z), 1, Array.Empty<Vector3>());
}
