using Newtonsoft.Json;

namespace ArdenfallCompendium.Photos;

/// <summary>One picture of a model alone. The controller fills in every value.</summary>
public sealed class ModelRequest
{
    /// <summary>The files to write as the game names them, without `-black.png` and `-white.png`.</summary>
    [JsonProperty("file", Required = Required.Always)] public string File { get; set; } = "";

    /// <summary>
    /// `character` for a kind of character, `person` for someone placed in the world and `item`, as in the snapshot.
    /// `race` is someone from the character creation.
    /// </summary>
    [JsonProperty("kind", Required = Required.Always)] public string Kind { get; set; } = "";

    /// <summary>The id in the snapshot. For a `race`, see <see cref="CreatedLook"/>.</summary>
    [JsonProperty("id", Required = Required.Always)] public string Id { get; set; } = "";

    /// <summary>What someone wears can depend on it.</summary>
    [JsonProperty("level", Required = Required.Always)] public int Level { get; set; }

    /// <summary>Only the head and the chest.</summary>
    [JsonProperty("bust", Required = Required.Always)] public bool Bust { get; set; }

    /// <summary>Of the square picture.</summary>
    [JsonProperty("size", Required = Required.Always)] public int Size { get; set; }

    [JsonProperty("views", Required = Required.Always)] public ModelViews Views { get; set; } = new();

    [JsonProperty("light", Required = Required.Always)] public ModelLight Light { get; set; } = new();

    [JsonProperty("gaze", Required = Required.Always)] public ModelGaze Gaze { get; set; } = new();
}

/// <summary>Where people look, in degrees beside the camera as the picture shows it. Zero looks at the reader.</summary>
public sealed class ModelGaze
{
    [JsonProperty("right", Required = Required.Always)] public float Right { get; set; }

    [JsonProperty("up", Required = Required.Always)] public float Up { get; set; }
}

/// <summary>Where the camera stands for each kind of model. All of one kind are seen from the same side.</summary>
public sealed class ModelViews
{
    [JsonProperty("whole", Required = Required.Always)] public ModelView Whole { get; set; } = new();

    /// <summary>A creature that is long and flat, which shows little from the side.</summary>
    [JsonProperty("low", Required = Required.Always)] public ModelView Low { get; set; } = new();

    [JsonProperty("bust", Required = Required.Always)] public ModelView Bust { get; set; } = new();

    /// <summary>Armor and clothes, as someone wears them.</summary>
    [JsonProperty("worn", Required = Required.Always)] public ModelView Worn { get; set; } = new();

    /// <summary>Weapons and staves, upright and with their flat side to the camera.</summary>
    [JsonProperty("hand", Required = Required.Always)] public ModelView Hand { get; set; } = new();

    /// <summary>What stands and is thin, such as a book.</summary>
    [JsonProperty("upright", Required = Required.Always)] public ModelView Upright { get; set; } = new();

    [JsonProperty("lying", Required = Required.Always)] public ModelView Lying { get; set; } = new();

    /// <summary>What lies and is flat, such as a plate.</summary>
    [JsonProperty("flat", Required = Required.Always)] public ModelView Flat { get; set; } = new();

    public ModelView Named(string name) => name switch
    {
        "whole" => Whole,
        "low" => Low,
        "bust" => Bust,
        "worn" => Worn,
        "hand" => Hand,
        "upright" => Upright,
        "lying" => Lying,
        "flat" => Flat,
        _ => throw new System.ArgumentOutOfRangeException(nameof(name), name, null),
    };
}

public sealed class ModelView
{
    /// <summary>In degrees clockwise from the front.</summary>
    [JsonProperty("angle", Required = Required.Always)] public float Angle { get; set; }

    /// <summary>How far the camera looks down, in degrees.</summary>
    [JsonProperty("above", Required = Required.Always)] public float Above { get; set; }
}

/// <summary>The same for each picture, so that they fit together on a page.</summary>
public sealed class ModelLight
{
    /// <summary>From above the camera's left.</summary>
    [JsonProperty("key", Required = Required.Always)] public float Key { get; set; }

    /// <summary>From its right.</summary>
    [JsonProperty("fill", Required = Required.Always)] public float Fill { get; set; }

    /// <summary>From behind on both sides, so that the outline stands out from a dark page.</summary>
    [JsonProperty("rim", Required = Required.Always)] public float Rim { get; set; }

    /// <summary>From everywhere.</summary>
    [JsonProperty("ambient", Required = Required.Always)] public float Ambient { get; set; }
}

public sealed class ModelRendered
{
    /// <summary>The meshes and materials it consists of. Two subjects with the same ones look the same.</summary>
    [JsonProperty("model", Required = Required.Always)] public string Model { get; set; } = "";

    /// <summary>The name of the asset.</summary>
    [JsonProperty("asset", Required = Required.Always)] public string Asset { get; set; } = "";

    /// <summary>Which of the views it is seen from.</summary>
    [JsonProperty("view", Required = Required.Always)] public string View { get; set; } = "";

    /// <summary>The movement whose moment it shows. Null leaves it in the pose it was modelled in.</summary>
    [JsonProperty("clip")] public string? Clip { get; set; }

    /// <summary>The assets it wears.</summary>
    [JsonProperty("worn", Required = Required.Always)] public string[] Worn { get; set; } = System.Array.Empty<string>();

    /// <summary>Null for an item and for a body whose eyes don't move.</summary>
    [JsonProperty("eyes")] public ModelEyes? Eyes { get; set; }

    [JsonProperty("milliseconds")] public long Milliseconds { get; set; }
}

/// <summary>Where the eyes look, in degrees.</summary>
public sealed class ModelEyes
{
    /// <summary>Between the focus and the eye that misses it more. Someone whose head is turned away can't reach it.</summary>
    [JsonProperty("off", Required = Required.Always)] public float Off { get; set; }

    /// <summary>Between the two eyes.</summary>
    [JsonProperty("apart", Required = Required.Always)] public float Apart { get; set; }
}
