using System.Collections.Generic;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Args;

public sealed class ExportFolderArgs
{
    /// <summary>The folder that holds the runs and the published snapshots.</summary>
    [JsonProperty("outputBaseDir", Required = Required.Always)]
    public string OutputBaseDir { get; set; } = string.Empty;
}

public sealed class ExportBeginArgs
{
    /// <summary>The folder that holds the runs and the published snapshots.</summary>
    [JsonProperty("outputBaseDir", Required = Required.Always)]
    public string OutputBaseDir { get; set; } = string.Empty;

    /// <summary>Goes on with the unfinished run in the folder instead of starting one.</summary>
    [JsonProperty("resume", Required = Required.Always)]
    public bool Resume { get; set; }
}

public sealed class ExportRunArgs
{
    [JsonProperty("runId", Required = Required.Always)]
    public string RunId { get; set; } = string.Empty;
}

public sealed class ExportCrossingsArgs
{
    [JsonProperty("runId", Required = Required.Always)]
    public string RunId { get; set; } = string.Empty;

    /// <summary>The name of one cell scene to test alone. Without it, the next cells that are not done.</summary>
    [JsonProperty("cell")]
    public string? Cell { get; set; }

    /// <summary>X, Y and Z of a point whose spots the answer lists.</summary>
    [JsonProperty("near")]
    public IReadOnlyList<double>? Near { get; set; }
}

public sealed class ExportFinishArgs
{
    [JsonProperty("runId", Required = Required.Always)]
    public string RunId { get; set; } = string.Empty;

    /// <summary>Why the test of the crossings failed. The snapshot goes out without them, and the run stays open.</summary>
    [JsonProperty("crossingsFailure")]
    public string? CrossingsFailure { get; set; }
}

public sealed class ExportReadArgs
{
    [JsonProperty("runId", Required = Required.Always)]
    public string RunId { get; set; } = string.Empty;

    /// <summary>A step of the plan.</summary>
    [JsonProperty("member", Required = Required.Always)]
    public string Member { get; set; } = string.Empty;
}
