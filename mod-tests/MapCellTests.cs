using System;
using System.Linq;
using ArdenfallCompendium.Export;
using ArdenfallCompendium.Photos;
using Xunit;

namespace ArdenfallCompendium.Tests;

public class MapCellTests
{
    [Theory]
    [InlineData(-2, -8, 150, 12)]
    [InlineData(0, 3, 150, 8)]
    [InlineData(1, 1, 64, 3)]
    public void ThePartsCoverTheCellOnceAndNothingElse(int x, int y, int size, int perMetre)
    {
        var cell = new MapCell(x, y, size, perMetre);
        var covered = new int[size * perMetre, size * perMetre];
        foreach (var part in cell.Parts())
        {
            // The place in the picture and the place in the world say the same.
            Assert.Equal((x * size) + ((part.Left + (cell.PartPixels / 2f)) / perMetre), part.X, 3);
            Assert.Equal((y * size) + ((part.Bottom + (cell.PartPixels / 2f)) / perMetre), part.Z, 3);
            for (var row = 0; row < cell.PartPixels; row++)
                for (var column = 0; column < cell.PartPixels; column++)
                    covered[part.Left + column, part.Bottom + row]++;
        }

        Assert.All(covered.Cast<int>(), times => Assert.Equal(1, times));
    }

    [Fact]
    public void TheCameraSeesThePartAndItsMarginAtTheHeightItLooksAt()
    {
        var cell = new MapCell(0, 0, 150, 12);
        var seen = 2 * MapCell.Distance * Math.Tan(cell.FieldOfView * Math.PI / 360);
        Assert.Equal((double)cell.ViewPixels / 12, seen, 2);
        Assert.Equal(cell.PartPixels + (2 * cell.MarginPixels), cell.ViewPixels);
    }

    [Fact]
    public void SomethingFiftyMetresUpMovesByLessThanHalfAMetre()
    {
        var cell = new MapCell(0, 0, 150, 12);
        var edge = cell.PartSide / 2f;
        Assert.True((edge * MapCell.Distance / (MapCell.Distance - 50)) - edge < 0.5);
    }

    [Theory]
    [InlineData(150, 0)]
    [InlineData(150, 28)]
    [InlineData(0, 12)]
    public void RefusesAPictureThatTheCardCannotHold(int size, int perMetre) =>
        Assert.Throws<ExportRefusal>(() => new MapCell(0, 0, size, perMetre));
}
