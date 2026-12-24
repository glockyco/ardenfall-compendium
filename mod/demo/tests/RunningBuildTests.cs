using ArdenfallCompendium.Export;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed partial class RunningBuildTests
{
    private const string Product = "Ardenfall Demo 2025";
    private const string OtherProduct = "Ardenfall Alpha";
    private const string Version = "0.0.10.91";
    private const string Libs = "../../mod/libs-demo";

    [Fact]
    public void RefusesAnotherVersionOfTheDemo()
    {
        var build = new RunningBuild(Product, "0.0.10.92", null, Game, Mod).Build;

        Assert.Contains("0.0.10.92", RunningBuild.Refusal(build));
    }
}
