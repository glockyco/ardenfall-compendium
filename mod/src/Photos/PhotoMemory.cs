using System.Linq;
using ArdenfallCompendium.Export;
using Newtonsoft.Json;
using UnityEngine;

namespace ArdenfallCompendium.Photos;

/// <summary>The game's own books after a picture. They tell the world from the pictures, which the system can't.</summary>
/// <param name="Game">What the engine and the code use.</param>
/// <param name="Textures">Megabytes of the world's textures.</param>
/// <param name="Targets">How many textures there are that the game draws into.</param>
/// <param name="TargetMegabytes">What these need at least. A driver can keep more.</param>
public sealed record PhotoMemory(
    [property: JsonProperty("game")] MemoryUse Game,
    [property: JsonProperty("textures")] long Textures,
    [property: JsonProperty("targets")] int Targets,
    [property: JsonProperty("targetMegabytes")] long TargetMegabytes)
{
    private const int Megabyte = 1024 * 1024;

    public static PhotoMemory Now()
    {
        var targets = Resources.FindObjectsOfTypeAll<RenderTexture>().Where(target => target.IsCreated()).ToList();
        return new PhotoMemory(
            MemoryUse.Now(),
            (long)(Texture.currentTextureMemory / Megabyte),
            targets.Count,
            targets.Sum(target => (long)target.width * target.height * target.volumeDepth * (4 + (target.depth / 8))) / Megabyte);
    }
}
