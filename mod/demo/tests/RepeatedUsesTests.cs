using ArdenfallCompendium.Demo;
using Xunit;

namespace ArdenfallCompendium.Tests.Demo;

public sealed class RepeatedUsesTests
{
    [Theory]
    // It ends at the limit, which a use can't pass.
    [InlineData(3f, 1f, 2f, 6f, new[] { 3.0, 5, 6 })]
    // A first use beyond the limit keeps its level, and no other adds to it.
    [InlineData(8f, 1f, 2f, 6f, new[] { 8.0 })]
    // Without a limit it stops after ten uses.
    [InlineData(1f, 1f, 1f, -1f, new[] { 1.0, 2, 3, 4, 5, 6, 7, 8, 9, 10 })]
    // The effect has a lowest level.
    [InlineData(0f, 2f, 1f, 4f, new[] { 2.0, 3, 4 })]
    // Nothing is added.
    [InlineData(3f, 1f, 0f, 6f, new[] { 3.0 })]
    public void AnEffectGrowsWithEachUse(float first, float lowest, float added, float highest, double[] levels) =>
        Assert.Equal(levels, RepeatedUsesReader.Levels(first, lowest, added, highest));
}
