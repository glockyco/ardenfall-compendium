using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using ArdenfallCompendium.Tests.Reading.World;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Items;

public sealed class TradeTests
{
    private static readonly Ref Merchant = new() { Kind = Kind.Person, Id = "merchant" };

    private static (IReadOnlyList<Ref>? Only, int Problems) Trade(params ItemData?[] whitelist)
    {
        var run = new ReadingRun(_ => "", _ => "") { Identify = _ => new Ref { Kind = Kind.Item, Id = "cup" } };
        var filter = new Ardenfall.ItemFilter
        {
            whitelistItemData = whitelist.ToList()!,
            blacklistItemDatas = new List<ItemData>(),
        };
        return (Values.Trade(run, filter, Merchant, "categories").Only, run.Problems.Count);
    }

    [Fact]
    public void ACategoryWithoutItemsCoversEverything() => Assert.Equal((null, 0), Trade());

    [Fact]
    public void ACategoryCoversTheItemsThatItNames()
    {
        var (only, problems) = Trade(GameObjects.Alive<ItemData>());
        Assert.Equal(new[] { "cup" }, only!.Select(item => item.Id));
        Assert.Equal(0, problems);
    }

    [Fact]
    public void AnItemThatIsGoneIsAProblemAndTheOthersStay()
    {
        var (only, problems) = Trade(GameObjects.Alive<ItemData>(), null);
        Assert.Single(only!);
        Assert.Equal(1, problems);
    }

    [Fact]
    public void ACategoryWhoseItemsAreGoneCoversNothingAndIsAProblem()
    {
        var (only, problems) = Trade(null, null);
        Assert.Empty(only!);
        Assert.Equal(1, problems);
    }
}
