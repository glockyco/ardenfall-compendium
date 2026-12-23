using ArdenfallCompendium.Preflight;
using Newtonsoft.Json;

namespace ArdenfallCompendium.Control.Results;

public sealed class CompendiumPreflightResult
{
    [JsonProperty("productName", Required = Required.Always)]
    public string ProductName { get; set; } = string.Empty;

    [JsonProperty("gameVersion", Required = Required.Always)]
    public string GameVersion { get; set; } = string.Empty;

    [JsonProperty("gameAssemblySha256", Required = Required.Always)]
    public string GameAssemblySha256 { get; set; } = string.Empty;

    [JsonProperty("compiledAgainstSha256", Required = Required.Always)]
    public string CompiledAgainstSha256 { get; set; } = string.Empty;

    [JsonProperty("pluginPath", Required = Required.Always)]
    public string PluginPath { get; set; } = string.Empty;

    [JsonProperty("pluginSha256", Required = Required.Always)]
    public string PluginSha256 { get; set; } = string.Empty;

    [JsonProperty("pluginModifiedAt", Required = Required.Always)]
    public string PluginModifiedAt { get; set; } = string.Empty;

    /// <summary>What an export needs.</summary>
    [JsonProperty("menu", Required = Required.Always)]
    public Readiness Menu { get; set; } = new();

    /// <summary>What the map capture and the operator commands need.</summary>
    [JsonProperty("world", Required = Required.Always)]
    public Readiness World { get; set; } = new();
}
