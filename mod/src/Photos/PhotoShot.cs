using System.Collections.Generic;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Photos;

/// <summary>One picture as the list of shots describes it. The controller fills in every value.</summary>
public sealed class PhotoShot
{
    /// <summary>The file to write, as the game names it.</summary>
    [JsonProperty("file", Required = Required.Always)] public string File { get; set; } = "";

    /// <summary>The id of the map, such as `overworld`.</summary>
    [JsonProperty("map", Required = Required.Always)] public string Map { get; set; } = "";

    /// <summary>Where the camera is. Null when it stands `around` the subject.</summary>
    [JsonProperty("position", Required = Required.AllowNull)] public float[]? Position { get; set; }

    /// <summary>The point it looks at. Null for the subject.</summary>
    [JsonProperty("look", Required = Required.AllowNull)] public float[]? Look { get; set; }

    [JsonProperty("around", Required = Required.AllowNull)] public PhotoAngle? Around { get; set; }

    /// <summary>The vertical angle of view in degrees.</summary>
    [JsonProperty("fov", Required = Required.Always)] public float Fov { get; set; }

    [JsonProperty("hour", Required = Required.Always)] public float Hour { get; set; }

    /// <summary>The asset name, such as `weather_coast_clear`, or `clear` for the clear weather of the region.</summary>
    /// <remarks>Only one that a player can have at the place. Others are refused.</remarks>
    [JsonProperty("weather", Required = Required.Always)] public string Weather { get; set; } = "";

    [JsonProperty("width", Required = Required.Always)] public int Width { get; set; }

    [JsonProperty("height", Required = Required.Always)] public int Height { get; set; }

    /// <summary>
    /// The mean of this many pictures, each moved by a part of a pixel, which smooths leaves and grass. It needs
    /// no more memory than one picture, while drawing at twice the size needs four times as much.
    /// </summary>
    [JsonProperty("samples", Required = Required.Always)] public int Samples { get; set; }

    /// <summary>The share of the game's own haze that stays, from 0 to 1.</summary>
    [JsonProperty("haze", Required = Required.Always)] public float Haze { get; set; }

    /// <summary>In stops, on top of the game's own exposure.</summary>
    [JsonProperty("exposure", Required = Required.Always)] public float Exposure { get; set; }

    /// <summary>
    /// The most stops by which the picture gets brighter when the character in it is hard to see, or the whole
    /// place without one. Zero keeps the light as it is.
    /// </summary>
    [JsonProperty("brighten", Required = Required.Always)] public float Brighten { get; set; }

    /// <summary>Seconds of game time before the picture, for people to get to their place.</summary>
    [JsonProperty("settle", Required = Required.Always)] public float Settle { get; set; }

    [JsonProperty("hidePeople", Required = Required.Always)] public bool HidePeople { get; set; }

    /// <summary>Parts of the names of objects to leave out, such as a bank of coloured mist.</summary>
    [JsonProperty("hide", Required = Required.Always)] public string[] Hide { get; set; } = System.Array.Empty<string>();

    /// <summary>
    /// Plants, shadows and details as far away as the game can draw them. Otherwise the settings of someone who has never
    /// changed any.
    /// </summary>
    [JsonProperty("bestQuality", Required = Required.Always)] public bool BestQuality { get; set; }

    [JsonProperty("subject", Required = Required.Always)] public PhotoSubject Subject { get; set; } = new();
}

/// <summary>What the picture has to show: someone by the name a player reads, or a place in the world.</summary>
public sealed class PhotoSubject
{
    [JsonProperty("character", Required = Required.AllowNull)] public string? Character { get; set; }

    /// <summary>
    /// The id of someone placed in the world, as in the snapshot. The mod then follows this very person to where the
    /// game has put them. Null takes the nearest one of the name.
    /// </summary>
    [JsonProperty("id", Required = Required.AllowNull)] public string? Id { get; set; }

    /// <summary>The middle of a place, or where a character spends the hour of the picture.</summary>
    [JsonProperty("point", Required = Required.Always)] public float[] Point { get; set; } = new float[3];

    /// <summary>The size of a place in metres, from its middle. For a character, how far it may have gone.</summary>
    [JsonProperty("radius", Required = Required.Always)] public float Radius { get; set; }

    /// <summary>Only the head and the chest of a character, wherever its pose has put them.</summary>
    [JsonProperty("head", Required = Required.Always)] public bool Head { get; set; }
}

/// <summary>A camera that stands around the subject, wherever that is.</summary>
public sealed class PhotoAngle
{
    /// <summary>
    /// In degrees, clockwise. 0 looks a character in the face, and a place from the north. Of several, the one
    /// with the freest view and the emptiest background counts.
    /// </summary>
    [JsonProperty("angles", Required = Required.Always)] public float[] Angles { get; set; } = System.Array.Empty<float>();

    /// <summary>Null for the distance from which the subject fills the picture.</summary>
    [JsonProperty("distance", Required = Required.AllowNull)] public float? Distance { get; set; }

    /// <summary>The share of the picture that the subject takes without a distance.</summary>
    [JsonProperty("fills", Required = Required.Always)] public float Fills { get; set; }

    /// <summary>Above the middle of the subject. Of several, the best view counts, as with the angles.</summary>
    [JsonProperty("heights", Required = Required.Always)] public float[] Heights { get; set; } = System.Array.Empty<float>();

    /// <summary>The camera keeps at least this far above the ground. Null when it may go anywhere.</summary>
    [JsonProperty("aboveGround", Required = Required.AllowNull)] public float? AboveGround { get; set; }

    /// <summary>Degrees that the camera turns to the right, which puts the subject to the left.</summary>
    [JsonProperty("turn", Required = Required.Always)] public float Turn { get; set; }

    /// <summary>Degrees that the camera tilts up, which gives more sky.</summary>
    [JsonProperty("tilt", Required = Required.Always)] public float Tilt { get; set; }
}

/// <summary>What the game says about a picture it has taken. The controller judges it.</summary>
public sealed class PhotoTaken
{
    /// <summary>The stops that `brighten` added.</summary>
    [JsonProperty("brightened")] public float Brightened { get; set; }

    [JsonProperty("position")] public float[] Position { get; set; } = new float[3];

    [JsonProperty("look")] public float[] Look { get; set; } = new float[3];

    /// <summary>The share of the subject's points that lie inside the picture.</summary>
    [JsonProperty("inFrame")] public float InFrame { get; set; }

    /// <summary>The share of these points that nothing solid hides.</summary>
    [JsonProperty("visible")] public float Visible { get; set; }

    /// <summary>
    /// The share of a character that the picture really shows. It counts pixels, so it knows of grass and leaves,
    /// which have no collider. Null for a place.
    /// </summary>
    [JsonProperty("shown")] public float? Shown { get; set; }

    /// <summary>What hides the subject first.</summary>
    [JsonProperty("hiddenBy")] public string? HiddenBy { get; set; }

    /// <summary>The whole head is in the picture and free. Null unless the shot asks for the head.</summary>
    [JsonProperty("headShown")] public bool? HeadShown { get; set; }

    /// <summary>The share of the picture that other people take.</summary>
    [JsonProperty("others")] public float Others { get; set; }

    /// <summary>In metres, to the first solid thing in the middle of the picture. Null for none.</summary>
    [JsonProperty("clearance")] public float? Clearance { get; set; }

    /// <summary>The camera stands inside something solid.</summary>
    [JsonProperty("insideSomething")] public bool InsideSomething { get; set; }

    /// <summary>The angle that was taken of those to choose from.</summary>
    [JsonProperty("angle")] public float? Angle { get; set; }

    [JsonProperty("height")] public float? Height { get; set; }

    /// <summary>How empty the background is, from 0 to 1. Only for a camera around the subject.</summary>
    [JsonProperty("open")] public float? Open { get; set; }

    /// <summary>No part of the frozen game's picture changed any more, so nothing was loading.</summary>
    [JsonProperty("steady")] public bool Steady { get; set; }

    /// <summary>The parts of the picture that still changed, and their middle. Null when none did.</summary>
    [JsonProperty("moving")] public Moving? Moving { get; set; }

    [JsonProperty("memory")] public PhotoMemory? Memory { get; set; }

    [JsonProperty("cellsLoaded")] public bool CellsLoaded { get; set; }

    /// <summary>The characters in the picture, by name.</summary>
    [JsonProperty("people")] public IReadOnlyList<string> People { get; set; } = new List<string>();

    [JsonProperty("region")] public string? Region { get; set; }

    [JsonProperty("weather")] public string? Weather { get; set; }

    /// <summary>The weathers that a player can have there.</summary>
    [JsonProperty("weathers")] public IReadOnlyList<string> Weathers { get; set; } = new List<string>();

    [JsonProperty("milliseconds")] public long Milliseconds { get; set; }
}
