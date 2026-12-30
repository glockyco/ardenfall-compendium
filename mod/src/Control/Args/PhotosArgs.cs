using ArdenfallCompendium.Photos;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Args;

public sealed class PhotosRenderArgs
{
    [JsonProperty("model", Required = Required.Always)] public ModelRequest Model { get; set; } = new();
}

public sealed class PhotosSeeArgs
{
    [JsonProperty("stand", Required = Required.Always)] public PhotoStand Stand { get; set; } = new();
}

public sealed class PhotosTakeArgs
{
    [JsonProperty("shot", Required = Required.Always)] public PhotoShot Shot { get; set; } = new();
}
