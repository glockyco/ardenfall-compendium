using System.Collections.Generic;
using System.IO;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using UnityEngine;

namespace ArdenfallCompendium.Assets;

/// <summary>Writes each sprite once, under the hash of its file.</summary>
/// <remarks>
/// Reading a texture back from the graphics card costs far more than cutting a sprite out of it, and
/// hundreds of icons share an atlas. The last textures therefore stay in memory.
/// </remarks>
public sealed class SpriteFiles : IImageFiles
{
    private const long MaxTextureBytes = 128L * 1024 * 1024;

    private readonly string _snapshotDir;
    private readonly Dictionary<Sprite, Image> _written = new();
    private readonly Dictionary<Texture, byte[]> _textures = new();
    private long _textureBytes;

    public SpriteFiles(string snapshotDir) => _snapshotDir = snapshotDir;

    public Image Write(Sprite sprite)
    {
        if (_written.TryGetValue(sprite, out var known)) return known;

        var texture = sprite.texture;
        var rect = sprite.textureRect;
        var width = Mathf.RoundToInt(rect.width);
        var height = Mathf.RoundToInt(rect.height);
        var pixels = SpriteAssetExporter.CropRgba(
            Pixels(texture), texture.width, texture.height,
            Mathf.RoundToInt(rect.x), Mathf.RoundToInt(rect.y), width, height);
        var png = SpriteAssetExporter.EncodeRgbaPng(pixels, width, height);
        var hash = SpriteAssetExporter.Sha256Hex(png);
        var image = new Image { Sha256 = hash, Path = $"images/{hash}.png", Width = width, Height = height };

        var file = Path.Combine(_snapshotDir, "images", hash + ".png");
        if (!File.Exists(file)) AtomicFile.WriteAllBytes(file, png);
        _written.Add(sprite, image);
        return image;
    }

    /// <summary>The pixels of a texture the game keeps on the graphics card only.</summary>
    private byte[] Pixels(Texture2D texture)
    {
        if (_textures.TryGetValue(texture, out var known)) return known;

        var previous = RenderTexture.active;
        var target = RenderTexture.GetTemporary(texture.width, texture.height, 0, RenderTextureFormat.ARGB32);
        Texture2D? readable = null;
        byte[] pixels;
        try
        {
            Graphics.Blit(texture, target);
            RenderTexture.active = target;
            readable = new Texture2D(texture.width, texture.height, TextureFormat.RGBA32, false);
            readable.ReadPixels(new Rect(0, 0, texture.width, texture.height), 0, 0);
            readable.Apply();
            pixels = readable.GetRawTextureData();
        }
        finally
        {
            if (readable != null) Object.Destroy(readable);
            RenderTexture.active = previous;
            RenderTexture.ReleaseTemporary(target);
        }

        if (_textureBytes + pixels.Length > MaxTextureBytes)
        {
            _textures.Clear();
            _textureBytes = 0;
        }

        _textures.Add(texture, pixels);
        _textureBytes += pixels.Length;
        return pixels;
    }
}
