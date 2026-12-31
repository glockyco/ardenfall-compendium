using System.Collections.Generic;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Photos;

/// <summary>Where a player stands and looks. The controller fills in every value.</summary>
public sealed class PhotoStand
{
    /// <summary>The file to write, as the game names it.</summary>
    [JsonProperty("file", Required = Required.Always)] public string File { get; set; } = "";

    [JsonProperty("map", Required = Required.Always)] public string Map { get; set; } = "";

    /// <summary>A point above the ground that the player stands on.</summary>
    [JsonProperty("above", Required = Required.Always)] public float[] Above { get; set; } = new float[3];

    /// <summary>In degrees, clockwise from north.</summary>
    [JsonProperty("towards", Required = Required.Always)] public float Towards { get; set; }

    /// <summary>In degrees above the horizon.</summary>
    [JsonProperty("up", Required = Required.Always)] public float Up { get; set; }

    [JsonProperty("hour", Required = Required.Always)] public float Hour { get; set; }

    /// <summary>As in <see cref="PhotoShot.Weather"/>.</summary>
    [JsonProperty("weather", Required = Required.Always)] public string Weather { get; set; } = "";
}

/// <summary>What a player saw, with the camera that a shot needs to show the same.</summary>
public sealed class PhotoSeen
{
    [JsonProperty("camera")] public string Camera { get; set; } = "";

    [JsonProperty("position")] public float[] Position { get; set; } = new float[3];

    /// <summary>A point in the middle of the screen.</summary>
    [JsonProperty("look")] public float[] Look { get; set; } = new float[3];

    [JsonProperty("fov")] public float Fov { get; set; }

    [JsonProperty("width")] public int Width { get; set; }

    [JsonProperty("height")] public int Height { get; set; }

    [JsonProperty("region")] public string? Region { get; set; }

    [JsonProperty("weather")] public string Weather { get; set; } = "";

    /// <summary>The weathers that a player can have there.</summary>
    [JsonProperty("weathers")] public IReadOnlyList<string> Weathers { get; set; } = new List<string>();
}
