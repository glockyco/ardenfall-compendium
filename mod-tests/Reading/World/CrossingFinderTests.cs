using System;
using System.Collections.Generic;
using System.Linq;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class CrossingFinderTests
{
    /// <summary>A new character, with the numbers of 0.0.10.91.</summary>
    internal static readonly PlayerBody Player = new(0.3f, 1.85f, 0.3f, 45, -1, 2.754f, 5.508f, 7.218f, 16.66f, new[] { 1.156f });

    /// <summary>The mesh ends 0.23 metres before a solid edge.</summary>
    private const float Margins = 0.46f;

    [Theory]
    [InlineData(2.75f, true)]
    [InlineData(2.9f, false)]
    public void A_jump_from_a_stand_ends_before_2_9_as_measured(float gap, bool reaches) =>
        Assert.Equal(reaches, CrossingPaths.Moves(gap + Margins, 0, Player).HasFlag(CrossingMoves.Jump));

    [Theory]
    [InlineData(1.8f, true)]
    [InlineData(2.0f, false)]
    public void A_jump_gets_onto_no_ledge_of_2_as_measured(float rise, bool reaches) =>
        Assert.Equal(reaches, CrossingPaths.Moves(Margins, rise, Player) != CrossingMoves.None);

    [Theory]
    [InlineData(4.9f, true)]
    [InlineData(5.3f, false)]
    public void A_sprint_ends_before_5_3_as_measured(float gap, bool reaches) =>
        Assert.Equal(reaches, CrossingPaths.Moves(gap + Margins, 0, Player).HasFlag(CrossingMoves.Sprint));

    [Fact]
    public void Two_floors_with_a_gap_are_a_way_in_each_direction()
    {
        var spots = Find(Floor(0, 0, 4), Floor(5, 0, 4));

        Assert.Contains(spots, spot => spot.FromTriangle < 2 && spot.ToTriangle >= 2 && spot.To.x >= 5);
        Assert.Contains(spots, spot => spot.FromTriangle >= 2 && spot.ToTriangle < 2 && spot.To.x <= 4);
        Assert.All(spots, spot => Assert.NotEqual(spot.FromPart, spot.ToPart));
    }

    [Fact]
    public void A_gap_that_nobody_jumps_is_no_way() => Assert.Empty(Find(Floor(0, 0, 4), Floor(11, 0, 4)));

    [Fact]
    public void A_fall_ends_on_the_first_floor_below()
    {
        var spots = Find(Floor(0, 10, 2), Floor(-4, 6, 12), Floor(-4, 0, 12));

        Assert.Contains(spots, spot => spot.From.y == 10 && spot.To.y == 6);
        Assert.DoesNotContain(spots, spot => spot.From.y == 10 && spot.To.y == 0);
    }

    [Fact]
    public void Ground_outside_of_the_build_is_left_out() =>
        Assert.Empty(new CrossingFinder(Ground(Floor(0, 0, 4), Floor(5, 0, 4)), Player, _ => false).Find());

    private static IReadOnlyList<CrossingSpot> Find(params int[][] floors) =>
        new CrossingFinder(Ground(floors), Player, _ => true).Find();

    /// <summary>The corners of a square floor in millimetres.</summary>
    private static int[] Floor(int x, int y, int size) => new[]
    {
        x, y, 0, x + size, y, 0, x + size, y, size, x, y, size,
    }.Select(metres => metres * 1000).ToArray();

    private static Ground Ground(params int[][] floors) => new()
    {
        Map = new Ref { Kind = Kind.Map, Id = "map" },
        Vertices = floors.SelectMany(floor => floor).ToList(),
        Triangles = floors.SelectMany((_, floor) => new[] { 0, 1, 2, 0, 2, 3 }.Select(corner => 4 * floor + corner)).ToList(),
        Links = floors.SelectMany((_, floor) => new[] { 2 * floor, 2 * floor + 1 }).ToList(),
    };
}
