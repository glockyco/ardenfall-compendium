using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using ArdenfallCompendium.Export;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed partial class RunningBuildTests
{
    private static readonly Assembly Mod = typeof(RunningBuild).Assembly;

    [Fact]
    public void TheModCarriesTheHashOfTheGameItWasCompiledAgainst()
    {
        var build = new RunningBuild("Game", "1.0", "Full", Game, Mod).Build;

        Assert.Equal(build.GameAssemblySha256, build.CompiledAgainstSha256);
    }

    [Fact]
    public void KeepsWhatItReadWhenAnUpdateReplacesTheFile()
    {
        var path = Path.GetTempFileName();
        try
        {
            File.WriteAllText(path, "loaded game");
            var running = new RunningBuild("Game", "1.0", "Full", path, Mod);
            var loaded = running.Build.GameAssemblySha256;
            File.WriteAllText(path, "updated game");

            Assert.Equal(loaded, running.Build.GameAssemblySha256);
            Assert.NotEqual(loaded, new RunningBuild("Game", "1.0", "Full", path, Mod).Build.GameAssemblySha256);
        }
        finally
        {
            File.Delete(path);
        }
    }

    [Fact]
    public void RefusesAModThatCannotBeIdentified()
    {
        Assert.Throws<InvalidOperationException>(
            () => new RunningBuild("Game", "1.0", "Full", Game, new LoadedFromBytes()));
        // This test assembly carries no hash of a game.
        Assert.Throws<InvalidOperationException>(
            () => new RunningBuild("Game", "1.0", "Full", Game, typeof(RunningBuildTests).Assembly));
    }

    [Fact]
    public void RefusesAnyOtherGame()
    {
        var build = new RunningBuild(Product, Version, null, Game, Mod).Build;

        Assert.Null(RunningBuild.Refusal(build));
        Assert.Contains("Another Game", RunningBuild.Refusal(build with { ProductName = "Another Game" }));
        Assert.Contains("other", RunningBuild.Refusal(build with { GameAssemblySha256 = "other" }));
        Assert.NotNull(RunningBuild.Refusal(build with { ProductName = OtherProduct }));
    }

    /// <summary>The assembly that the mod was compiled against.</summary>
    private static readonly string Game = GameAssembly();

    private static string GameAssembly([CallerFilePath] string here = "") =>
        Path.Combine(Path.GetDirectoryName(here)!, Libs, "Assembly-CSharp.dll");

    private sealed class LoadedFromBytes : Assembly
    {
        public override string Location => "";
    }
}
