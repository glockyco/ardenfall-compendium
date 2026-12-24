using ArdenfallCompendium.Photos;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Args;

public sealed class PhotosTakeArgs
{
    [JsonProperty("shot", Required = Required.Always)] public PhotoShot Shot { get; set; } = new();
}
