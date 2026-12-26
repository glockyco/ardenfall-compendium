using System;
using System.Collections.Generic;
using ArdenfallCompendium.Export;

namespace ArdenfallCompendium.Photos;

/// <summary>One cell of a map's grid as a square picture from above, which is drawn in small parts.</summary>
/// <remarks>
/// The game's water doesn't draw for a camera without perspective. So the camera stands far above and sees a
/// narrow part, and what is higher or lower than its middle moves by a fraction of a metre at most. The rectangle
/// comes from the grid, because a cell's scene also holds distant objects from far outside it.
/// </remarks>
public sealed class MapCell
{
    /// <summary>In metres above the ground that the camera looks at.</summary>
    public const float Distance = 3000;

    /// <summary>In metres above and below that ground. No mountain or valley goes further.</summary>
    public const float Reach = 900;

    /// <summary>In metres. A part of a smaller side needs more pictures, a larger one shows more of the perspective.</summary>
    private const int MostSide = 30;

    /// <summary>In metres around each part. Effects such as the smoothing of edges look at the pixels beside them.</summary>
    private const int Margin = 2;

    private const int MostPixels = 4096;

    private readonly int _west;
    private readonly int _south;
    private readonly int _cellSize;
    private readonly int _perMetre;

    public MapCell(int cellX, int cellY, int cellSize, int pixelsPerMetre)
    {
        if (cellSize <= 0) throw new ExportRefusal("badCell", $"A cell can't have a side of {cellSize} metres.");
        if (pixelsPerMetre <= 0 || cellSize * pixelsPerMetre > MostPixels)
            throw new ExportRefusal(
                "badPixels", $"{pixelsPerMetre} pixels for each metre of {cellSize} is not between 1 and {MostPixels} pixels in all.");
        _west = cellX * cellSize;
        _south = cellY * cellSize;
        _cellSize = cellSize;
        _perMetre = pixelsPerMetre;
        var count = (cellSize + MostSide - 1) / MostSide;
        while (cellSize % count != 0) count++;
        PartSide = cellSize / count;
    }

    public (float X, float Z) Middle => (_west + (_cellSize / 2f), _south + (_cellSize / 2f));

    /// <summary>The side of the whole picture.</summary>
    public int Pixels => _cellSize * _perMetre;

    /// <summary>In metres, without the margin.</summary>
    public int PartSide { get; }

    /// <summary>In metres, what the camera sees at the height it looks at.</summary>
    public int ViewSide => PartSide + (2 * Margin);

    /// <summary>In pixels, what the camera sees.</summary>
    public int ViewPixels => ViewSide * _perMetre;

    public int MarginPixels => Margin * _perMetre;

    public int PartPixels => PartSide * _perMetre;

    /// <summary>The vertical angle of view in degrees.</summary>
    public float FieldOfView => (float)(2 * Math.Atan(ViewSide / 2.0 / Distance) * 180 / Math.PI);

    /// <summary>The parts from the south-west, row by row.</summary>
    public IEnumerable<Part> Parts()
    {
        for (var south = 0; south < _cellSize; south += PartSide)
            for (var west = 0; west < _cellSize; west += PartSide)
                yield return new Part(
                    _west + west + (PartSide / 2f), _south + south + (PartSide / 2f), west * _perMetre, south * _perMetre);
    }

    /// <param name="X">The middle in the world.</param>
    /// <param name="Z">The middle in the world.</param>
    /// <param name="Left">In pixels of the whole picture.</param>
    /// <param name="Bottom">In pixels from the southern edge of the whole picture.</param>
    public readonly record struct Part(float X, float Z, int Left, int Bottom);
}
