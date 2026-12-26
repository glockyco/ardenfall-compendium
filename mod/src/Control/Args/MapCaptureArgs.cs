using System;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Args;

/// <summary>One cell of the loaded map to draw from above. The controller fills in every value.</summary>
public sealed class MapCaptureArgs
{
    /// <summary>The id of the map, such as `overworld`.</summary>
    [JsonProperty("mapId", Required = Required.Always)] public string MapId { get; set; } = string.Empty;

    [JsonProperty("cellX", Required = Required.Always)] public int CellX { get; set; }

    [JsonProperty("cellY", Required = Required.Always)] public int CellY { get; set; }

    [JsonProperty("pixelsPerMetre", Required = Required.Always)] public int PixelsPerMetre { get; set; }

    [JsonProperty("hour", Required = Required.Always)] public float Hour { get; set; }

    /// <summary>
    /// The asset name of a weather, or `clear` for the clear one of the region. Each region has its own, so all
    /// cells of a map need the same name.
    /// </summary>
    [JsonProperty("weather", Required = Required.Always)] public string Weather { get; set; } = string.Empty;

    /// <summary>In stops. The game's own exposure would follow the ground of each part.</summary>
    [JsonProperty("exposure", Required = Required.Always)] public float Exposure { get; set; }

    [JsonProperty("hide", Required = Required.Always)] public HiddenObject[] Hide { get; set; } = Array.Empty<HiddenObject>();

    /// <summary>The file for the picture, as the game names it.</summary>
    [JsonProperty("file", Required = Required.Always)] public string File { get; set; } = string.Empty;

    /// <summary>The file for the same picture without water, which says where the water is.</summary>
    [JsonProperty("dryFile", Required = Required.Always)] public string DryFile { get; set; } = string.Empty;

    /// <summary>The file for the picture with the hidden landmarks. Null without any in `hide`.</summary>
    [JsonProperty("landmarkFile", Required = Required.AllowNull)] public string? LandmarkFile { get; set; }

    /// <summary>The file for the picture with the trees, which the others leave out. Null for none.</summary>
    [JsonProperty("treeFile", Required = Required.AllowNull)] public string? TreeFile { get; set; }
}

/// <summary>Something that lies above the ground a map has to show, such as an arch or the roof of a cave.</summary>
public sealed class HiddenObject
{
    /// <summary>A part of its name, or of the name of the object that it belongs to.</summary>
    [JsonProperty("name", Required = Required.Always)] public string Name { get; set; } = string.Empty;

    /// <summary>West, east, south and north of the area that holds the middle of the object. Null for everywhere.</summary>
    [JsonProperty("within", Required = Required.AllowNull)] public float[]? Within { get; set; }

    /// <summary>Something by which a player finds the way, such as a great root. The map still hints at it.</summary>
    [JsonProperty("landmark", Required = Required.Always)] public bool Landmark { get; set; }
}
