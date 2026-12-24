using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export;

/// <summary>Which game runs and which mod runs in it.</summary>
/// <remarks>
/// Create it while the plugin loads. A deploy or a game update replaces files under a running game, and a
/// later read would describe the new files instead of the running code.
/// </remarks>
public sealed class RunningBuild
{
    private const string CompiledAgainstKey = "GameAssemblySha256";

    /// <param name="buildProfile">`BuildSettingsFile.buildProfile`.</param>
    /// <param name="gameAssemblyPath">The Assembly-CSharp.dll that the game loaded.</param>
    /// <param name="mod">The mod's own assembly, which carries the hash of the game it was compiled against.</param>
    public RunningBuild(string productName, string gameVersion, string? buildProfile, string gameAssemblyPath, Assembly mod)
    {
        PluginPath = FileOf(mod);
        PluginModifiedAt = File.GetLastWriteTimeUtc(PluginPath).ToString("O", CultureInfo.InvariantCulture);
        Build = new Build
        {
            ProductName = Known(productName, "product name"),
            GameVersion = Known(gameVersion, "version"),
            BuildProfile = Values.Text(buildProfile),
            GameAssemblySha256 = Sha256(gameAssemblyPath),
            CompiledAgainstSha256 = mod.GetCustomAttributes<AssemblyMetadataAttribute>()
                    .FirstOrDefault(attribute => attribute.Key == CompiledAgainstKey)?.Value
                ?? throw new InvalidOperationException($"The mod was built without its {CompiledAgainstKey}."),
            ModSha256 = Sha256(PluginPath),
            ExportedAt = Now(),
        };
    }

    public string PluginPath { get; }

    public string PluginModifiedAt { get; }

    /// <summary>`ExportedAt` holds the time the plugin loaded.</summary>
    public Build Build { get; }

    public static string Now() => DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture);

    /// <summary>True when both describe the same game and mod, whenever they ran.</summary>
    public static bool Same(Build left, Build right) => left with { ExportedAt = right.ExportedAt } == right;

    /// <summary>Why this mod may not read the build, or null when it may.</summary>
    public static string? Refusal(Build build)
    {
        if (build.ProductName != ThisGame.Product)
            return $"The game is \"{build.ProductName}\", and this mod reads \"{ThisGame.Product}\".";
        if (ThisGame.Version is { } version && build.GameVersion != version)
            return $"The game has the version {build.GameVersion}, and this mod reads {version}.";
        return build.GameAssemblySha256 == build.CompiledAgainstSha256
            ? null
            : $"The mod was compiled against the assembly {build.CompiledAgainstSha256}, and the game runs {build.GameAssemblySha256}.";
    }

    private static string FileOf(Assembly mod) =>
        string.IsNullOrWhiteSpace(mod.Location)
            ? throw new InvalidOperationException(
                "The plugin assembly has no file location, so nothing can prove which build runs.")
            : mod.Location;

    private static string Known(string value, string what) =>
        string.IsNullOrWhiteSpace(value)
            ? throw new InvalidOperationException($"The running game reports no {what}.")
            : value;

    private static string Sha256(string path)
    {
        using var sha = SHA256.Create();
        using var file = File.OpenRead(path);
        return string.Concat(sha.ComputeHash(file).Select(b => b.ToString("x2", CultureInfo.InvariantCulture)));
    }
}
