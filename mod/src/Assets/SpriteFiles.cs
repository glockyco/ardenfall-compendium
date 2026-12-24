using System.Collections.Generic;
using System.IO;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export;
using UnityEngine;

namespace ArdenfallCompendium.Assets;

/// <summary>Writes each sprite once and any other picture as it comes, under the hash of its file.</summary>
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
        var image = Save(SpriteAssetExporter.EncodeRgbaPng(pixels, width, height), width, height);
        _written.Add(sprite, image);
        return image;
    }

    /// <remarks>
    /// Unity's own encoder compresses, and a map picture needs that. The game's graphics settings can shrink
    /// what the graphics card holds of a texture with smaller versions, so a copy in memory comes first.
    /// </remarks>
    public Image Write(Texture2D texture)
    {
        Texture2D? readable = null;
        try
        {
            if (texture.isReadable)
            {
                readable = new Texture2D(texture.width, texture.height, TextureFormat.RGBA32, false);
                readable.SetPixels32(texture.GetPixels32());
            }
            else
            {
                readable = ReadBack(texture);
            }

            return Save(ImageConversion.EncodeToPNG(readable), texture.width, texture.height);
        }
        finally
        {
            if (readable != null) Object.Destroy(readable);
        }
    }

    private Image Save(byte[] png, int width, int height)
    {
        var hash = SpriteAssetExporter.Sha256Hex(png);
        var image = new Image { Sha256 = hash, Path = $"images/{hash}.png", Width = width, Height = height };

        var file = Path.Combine(_snapshotDir, "images", hash + ".png");
        if (!File.Exists(file)) AtomicFile.WriteAllBytes(file, png);
        return image;
    }

    private byte[] Pixels(Texture2D texture)
    {
        if (_textures.TryGetValue(texture, out var known)) return known;

        var readable = ReadBack(texture);
        var pixels = readable.GetRawTextureData();
        Object.Destroy(readable);

        if (_textureBytes + pixels.Length > MaxTextureBytes)
        {
            _textures.Clear();
            _textureBytes = 0;
        }

        _textures.Add(texture, pixels);
        _textureBytes += pixels.Length;
        return pixels;
    }

    /// <summary>A copy in memory of a texture the game keeps on the graphics card only.</summary>
    private static Texture2D ReadBack(Texture2D texture)
    {
        var previous = RenderTexture.active;
        var target = RenderTexture.GetTemporary(texture.width, texture.height, 0, RenderTextureFormat.ARGB32);
        var readable = new Texture2D(texture.width, texture.height, TextureFormat.RGBA32, false);
        try
        {
            Graphics.Blit(texture, target);
            RenderTexture.active = target;
            readable.ReadPixels(new Rect(0, 0, texture.width, texture.height), 0, 0);
            readable.Apply();
            return readable;
        }
        catch
        {
            Object.Destroy(readable);
            throw;
        }
        finally
        {
            RenderTexture.active = previous;
            RenderTexture.ReleaseTemporary(target);
        }
    }
}
