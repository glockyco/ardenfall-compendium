using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Args;

/// <summary>What to capture: a map, a cell range of its declared grid, and a plate resolution.</summary>
public sealed class MapCaptureArgs
{
    /// <summary>The folder that receives a folder for this capture.</summary>
    [JsonProperty("outputBaseDir", Required = Required.Always)]
    public string OutputBaseDir { get; set; } = string.Empty;

    /// <summary>`overworld` or `interior`, which name both the map and its cell scenes.</summary>
    [JsonProperty("mapId", Required = Required.Always)]
    public string MapId { get; set; } = string.Empty;

    [JsonProperty("minCellX", Required = Required.Always)]
    public int MinCellX { get; set; }

    [JsonProperty("minCellY", Required = Required.Always)]
    public int MinCellY { get; set; }

    [JsonProperty("maxCellX", Required = Required.Always)]
    public int MaxCellX { get; set; }

    [JsonProperty("maxCellY", Required = Required.Always)]
    public int MaxCellY { get; set; }

    /// <summary>
    /// Requested plate density. 512 pixels over a 150-unit cell is 3.41 pixels per unit, which the
    /// comparison settled as legible for the basemap.
    /// </summary>
    [JsonProperty("pixelsPerUnit")]
    public float PixelsPerUnit { get; set; } = 512f / 150f;
}
