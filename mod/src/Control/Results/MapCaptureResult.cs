using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Results;

public sealed class MapCaptureResult
{
    [JsonProperty("mapId")] public string MapId { get; set; } = string.Empty;

    [JsonProperty("tiles")] public int Tiles { get; set; }

    /// <summary>Tiles whose cell ships an authored scene, as against a distant prefab.</summary>
    [JsonProperty("authoredTiles")] public int AuthoredTiles { get; set; }

    /// <summary>Tiles on which nothing was drawn.</summary>
    [JsonProperty("emptyTiles")] public int EmptyTiles { get; set; }

    [JsonProperty("bytes")] public long Bytes { get; set; }

    [JsonProperty("pixelsPerUnit")] public float PixelsPerUnit { get; set; }

    /// <summary>False when the capture could not undo a change it made, which fails the phase.</summary>
    [JsonProperty("restored")] public bool Restored { get; set; }

    /// <summary>The folder with the plates and the record of the capture.</summary>
    [JsonProperty("publishedDir")] public string PublishedDir { get; set; } = string.Empty;
}
