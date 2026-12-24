using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using UnityEngine;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.World;

public sealed class MapPicturesTests
{
    // Three cells of 100 across and two up, rendered with 50 pixels per cell and cut into parts of 128.
    private static readonly Rect Grid = new(-200, 100, 300, 200);
    private static readonly Vector2Int Whole = new(150, 100);

    [Fact]
    public void A_part_at_the_edge_ends_where_the_grid_ends()
    {
        var first = MapPictures.PartOver(Grid, Whole, new Vector2Int(0, 0), new Vector2Int(128, 100), "first");
        var last = MapPictures.PartOver(Grid, Whole, new Vector2Int(128, 0), new Vector2Int(22, 100), "last");

        Assert.Equal((-200, 100, 56, 300), (first.MinX, first.MinZ, first.MaxX, first.MaxZ));
        Assert.Equal((56, 100, 100, 300), (last.MinX, last.MinZ, last.MaxX, last.MaxZ));
    }

    [Fact]
    public void A_distant_picture_counts_only_when_every_point_lies_over_its_ground()
    {
        var picture = new[] { new Vector2(0, 0), new Vector2(0.5f, 0.5f), new Vector2(1, 1) };
        var ground = new[] { new Vector3(-200, 7, 100), new Vector3(-50, 0, 200), new Vector3(100, 3, 300) };
        Assert.True(MapPictures.CoversGrid(Grid, picture, ground));

        ground[1] = new Vector3(-50, 0, 201);
        Assert.False(MapPictures.CoversGrid(Grid, picture, ground));
        Assert.False(MapPictures.CoversGrid(Grid, picture, ground[..2]));
    }
}
