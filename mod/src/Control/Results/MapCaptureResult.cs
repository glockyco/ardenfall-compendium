using System;
using ArdenfallCompendium.Photos;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Results;

/// <summary>What the game says about one cell of a map.</summary>
public sealed class MapCaptureResult
{
    [JsonProperty("cellSize", Required = Required.Always)] public int CellSize { get; set; }

    /// <summary>What the cell is made of: `authored`, `distant` or `empty`.</summary>
    /// <remarks>
    /// A cell without a scene of its own shows the distant terrain, which can be a single flat colour. An empty
    /// one has not even that, so it gets no picture.
    /// </remarks>
    [JsonProperty("ground", Required = Required.Always)] public string Ground { get; set; } = string.Empty;

    /// <summary>The asset name of the weather.</summary>
    [JsonProperty("weather", Required = Required.Always)] public string Weather { get; set; } = string.Empty;

    /// <summary>The materials of the water that the second picture leaves out.</summary>
    [JsonProperty("water", Required = Required.Always)] public string[] Water { get; set; } = Array.Empty<string>();

    /// <summary>How many objects were left out by name.</summary>
    [JsonProperty("hidden", Required = Required.Always)] public int Hidden { get; set; }

    [JsonProperty("memory", Required = Required.Always)] public PhotoMemory? Memory { get; set; }

    [JsonProperty("milliseconds", Required = Required.Always)] public long Milliseconds { get; set; }
}
