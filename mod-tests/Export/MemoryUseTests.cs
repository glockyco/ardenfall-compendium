using ArdenfallCompendium.Export;
using Newtonsoft.Json;
using Xunit;

namespace ArdenfallCompendium.Tests.Export;

public sealed class MemoryUseTests
{
    [Fact]
    public void GoesOnAfterACleaningThatFreedTheGarbage()
    {
        var use = MemoryUse.Checked(null, With(7536, 308), With(MemoryUse.MostKept, 309));

        Assert.Equal(7536, use.ManagedBefore);
        Assert.False(use.CollectorStopped);
    }

    [Fact]
    public void RefusesToGoOnWhenTooMuchStaysInUse()
    {
        var refusal = Assert.Throws<ExportRefusal>(
            () => MemoryUse.Checked(null, With(7536, 308), With(MemoryUse.MostKept + 1, 309)));

        Assert.Equal("memoryStaysInUse", refusal.Code);
        Assert.Contains("7536", refusal.Message);
    }

    [Fact]
    public void RefusesToGoOnWhenTheCleaningDidNothing()
    {
        var refusal = Assert.Throws<ExportRefusal>(() => MemoryUse.Checked(null, With(900, 308), With(900, 308)));

        Assert.Equal("memoryNotCleaned", refusal.Code);
    }

    [Fact]
    public void CleansInTheMiddleOfAStepOnceMuchGarbageHasPiledUp()
    {
        Assert.False(MemoryUse.HasGrown(With(900, 309), 900 + MemoryUse.MuchGarbage));
        Assert.True(MemoryUse.HasGrown(With(900, 309), 901 + MemoryUse.MuchGarbage));
        Assert.True(MemoryUse.HasGrown(null, 1 + MemoryUse.MuchGarbage));
    }

    [Theory]
    // The game cleaned up in between.
    [InlineData(4000, 310, false)]
    // It had no reason to.
    [InlineData(1500, 309, false)]
    [InlineData(4000, 309, true)]
    public void TellsWhenTheGameNoLongerCleansUp(long managed, int collections, bool stopped)
    {
        var use = MemoryUse.Checked(With(900, 309), With(managed, collections), With(900, collections + 1));

        Assert.Equal(stopped, use.CollectorStopped);
        Assert.Equal(stopped, JsonConvert.SerializeObject(use).Contains("collectorStopped"));
    }

    private static MemoryUse With(long managed, int collections) => new(1300, 1500, managed, managed, collections, 70000);
}
