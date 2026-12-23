using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Preflight;

/// <summary>Whether the game is in the state a command needs, check by check.</summary>
public sealed class Readiness
{
    [JsonProperty("ready", Required = Required.Always)] public bool Ready => Checks.All(check => check.Ok);

    [JsonProperty("checks", Required = Required.Always)] public List<ReadinessCheck> Checks { get; init; } = new();
}

public sealed class ReadinessCheck
{
    [JsonProperty("name")] public string Name { get; init; } = "";

    [JsonProperty("ok")] public bool Ok { get; init; }

    /// <summary>Why the check failed.</summary>
    [JsonProperty("reason")] public string? Reason { get; init; }
}
