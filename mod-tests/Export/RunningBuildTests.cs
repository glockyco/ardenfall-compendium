using System;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using ArdenfallCompendium.Export;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class RunningBuildTests
{
    private static readonly Assembly Mod = typeof(RunningBuild).Assembly;

    [Fact]
    public void TheModCarriesTheHashOfTheGameItWasCompiledAgainst()
    {
        var build = new RunningBuild("Game", "1.0", GameAssembly(), Mod).Build;

        Assert.Equal(build.GameAssemblySha256, build.CompiledAgainstSha256);
    }

    [Fact]
    public void KeepsWhatItReadWhenAnUpdateReplacesTheFile()
    {
        var path = Path.GetTempFileName();
        try
        {
            File.WriteAllText(path, "loaded game");
            var running = new RunningBuild("Game", "1.0", path, Mod);
            var loaded = running.Build.GameAssemblySha256;
            File.WriteAllText(path, "updated game");

            Assert.Equal(loaded, running.Build.GameAssemblySha256);
            Assert.NotEqual(loaded, new RunningBuild("Game", "1.0", path, Mod).Build.GameAssemblySha256);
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
            () => new RunningBuild("Game", "1.0", GameAssembly(), new LoadedFromBytes()));
        // This test assembly carries no hash of a game.
        Assert.Throws<InvalidOperationException>(
            () => new RunningBuild("Game", "1.0", GameAssembly(), typeof(RunningBuildTests).Assembly));
    }

    private static string GameAssembly([CallerFilePath] string here = "") =>
        Path.Combine(Path.GetDirectoryName(here)!, "../../mod/libs/Assembly-CSharp.dll");

    private sealed class LoadedFromBytes : Assembly
    {
        public override string Location => "";
    }
}
