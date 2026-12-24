using System.Collections.Generic;
using ArdenfallCompendium.Export;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Results;

public sealed class ExportBeginResult
{
    [JsonProperty("runId", Required = Required.Always)] public string RunId { get; set; } = string.Empty;
}

/// <summary>What is left to do, in the order in which it has to be done.</summary>
public sealed class ExportPlanResult
{
    [JsonProperty("runId", Required = Required.Always)] public string RunId { get; set; } = string.Empty;

    /// <summary>The members to ask `export.read` for before the walk.</summary>
    [JsonProperty("pendingMembers", Required = Required.Always)]
    public IReadOnlyList<string> PendingMembers { get; set; } = new List<string>();

    [JsonProperty("cells", Required = Required.Always)] public int Cells { get; set; }

    /// <summary>`export.walk` is called until none is left.</summary>
    [JsonProperty("pendingCells", Required = Required.Always)] public int PendingCells { get; set; }

    /// <summary>`export.crossings` is called until none is left.</summary>
    [JsonProperty("pendingCrossings", Required = Required.Always)] public int PendingCrossings { get; set; }

    /// <summary>The members to ask `export.read` for after the walk.</summary>
    [JsonProperty("pendingMembersAfterWalk", Required = Required.Always)]
    public IReadOnlyList<string> PendingMembersAfterWalk { get; set; } = new List<string>();

    /// <summary>Cell scenes that this build lists but cannot load. The walk leaves them out.</summary>
    [JsonProperty("unloadableCells", Required = Required.Always)]
    public IReadOnlyList<string> UnloadableCells { get; set; } = new List<string>();
}

public sealed class ExportReadResult
{
    [JsonProperty("member", Required = Required.Always)] public string Member { get; set; } = string.Empty;

    [JsonProperty("rows", Required = Required.Always)] public int Rows { get; set; }

    [JsonProperty("problems", Required = Required.Always)] public int Problems { get; set; }

    /// <summary>The longest time that the step kept the game from drawing.</summary>
    [JsonProperty("longestHoldMs", Required = Required.Always)] public long LongestHoldMs { get; set; }
}

public sealed class ExportWalkResult
{
    [JsonProperty("walked", Required = Required.Always)]
    public IReadOnlyList<ExportWalkedCell> Walked { get; set; } = new List<ExportWalkedCell>();

    [JsonProperty("pendingCells", Required = Required.Always)] public int PendingCells { get; set; }

    [JsonProperty("longestHoldMs", Required = Required.Always)] public long LongestHoldMs { get; set; }

    /// <summary>After the last of these cells has left it.</summary>
    [JsonProperty("memory", Required = Required.Always)] public MemoryUse Memory { get; set; } = null!;
}

public sealed class ExportWalkedCell
{
    [JsonProperty("cell", Required = Required.Always)] public string Cell { get; set; } = string.Empty;

    [JsonProperty("rows", Required = Required.Always)] public int Rows { get; set; }

    [JsonProperty("problems", Required = Required.Always)] public int Problems { get; set; }
}

public sealed class ExportCrossingsResult
{
    [JsonProperty("cells", Required = Required.Always)]
    public IReadOnlyList<ExportCrossedCell> Cells { get; set; } = new List<ExportCrossedCell>();

    [JsonProperty("pendingCells", Required = Required.Always)] public int PendingCells { get; set; }

    /// <summary>The spots of all cells.</summary>
    [JsonProperty("spots", Required = Required.Always)] public int Spots { get; set; }

    /// <summary>The time for the search of the spots, which only the first call of a session needs.</summary>
    [JsonProperty("plannedMs", Required = Required.Always)] public long PlannedMs { get; set; }

    /// <summary>After the last of these cells has left it.</summary>
    [JsonProperty("memory", Required = Required.Always)] public MemoryUse Memory { get; set; } = null!;

    /// <summary>The spots that these cells alone leave clear. Another cell can still block one.</summary>
    [JsonProperty("clear", Required = Required.Always)] public int Clear { get; set; }

    /// <summary>The ways between two parts of the ground that these cells block at every spot.</summary>
    [JsonProperty("blocked", Required = Required.Always)] public int Blocked { get; set; }

    /// <summary>One line for each tested spot close to the point that was asked for.</summary>
    [JsonProperty("near", Required = Required.Always)]
    public IReadOnlyList<string> Near { get; set; } = new List<string>();
}

public sealed class ExportCrossedCell
{
    [JsonProperty("cell", Required = Required.Always)] public string Cell { get; set; } = string.Empty;

    /// <summary>The spots at which the cell has something.</summary>
    [JsonProperty("spots", Required = Required.Always)] public int Spots { get; set; }

    [JsonProperty("ms", Required = Required.Always)] public long Ms { get; set; }
}

public sealed class ExportFinishResult
{
    [JsonProperty("publishedDir", Required = Required.Always)] public string PublishedDir { get; set; } = string.Empty;

    [JsonProperty("rows", Required = Required.Always)]
    public IReadOnlyDictionary<string, int> Rows { get; set; } = new Dictionary<string, int>();
}

public sealed class ExportDiscardResult
{
    /// <summary>Null when the folder held no unfinished run.</summary>
    [JsonProperty("discardedRunId", Required = Required.AllowNull)] public string? DiscardedRunId { get; set; }
}
