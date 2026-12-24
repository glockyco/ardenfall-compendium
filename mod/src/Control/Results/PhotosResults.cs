using System.Collections.Generic;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Results;

/// <summary>The new game that the pictures are taken in.</summary>
public sealed class PhotosEnterResult
{
    [JsonProperty("map", Required = Required.Always)] public string Map { get; set; } = string.Empty;

    /// <summary>The weathers that a shot can ask for.</summary>
    [JsonProperty("weathers", Required = Required.Always)]
    public IReadOnlyList<string> Weathers { get; set; } = new List<string>();
}
