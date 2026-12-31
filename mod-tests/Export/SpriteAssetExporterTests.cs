using ArdenfallCompendium.Assets;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class SpriteAssetExporterTests
{
    // A 2x2 texture in Unity's layout. Row 0 is the bottom of the picture, so the first two
    // pixels here are the bottom row and the last two are the top row.
    private static readonly byte[] Texture =
    [
        255, 0, 0, 255,     0, 255, 0, 255,
        0, 0, 255, 255,     255, 255, 0, 255,
    ];

    [Fact]
    public void ASpriteIsItsPartOfTheTextureTheRightWayUp()
    {
        var crop = SpriteAssetExporter.CropRgba(Texture, textureWidth: 2, textureHeight: 2, x: 1, y: 0, width: 1, height: 2);

        // The right-hand column, top row first. In the order of the source, every picture would stand upside down.
        Assert.Equal(new byte[] { 255, 255, 0, 255, 0, 255, 0, 255 }, crop);
    }
}
