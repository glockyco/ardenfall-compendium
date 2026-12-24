using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;
using Xunit;

namespace ArdenfallCompendium.Tests.Reading.Items;

public sealed class LootTests
{
    [Theory]
    [InlineData("1-10=1, 10-20=2, 20-30=3")]
    [InlineData("1-10=0, 10-20=5")]
    [InlineData("1-10=1, 11-20=2, 21-30=0, 31-40=4")]
    [InlineData("5-30=1, 10-20=2, 15-25=3")]
    [InlineData("3-8=7")]
    public void WeightsMatchTheGameAtEveryLevel(string text)
    {
        var ranges = LevelWeights.Read(text);

        for (var level = -1; level <= 45; level++)
        {
            // A new entry each time, because the game asks the engine before it uses its cached ranges.
            var entry = new BaseWeightedItemData { enableLeveledWeight = true, leveledWeightLogic = text };
            var matches = ranges.Where(range => range.From <= level && level <= range.To).ToList();
            Assert.True(matches.Count <= 1);
            Assert.Equal(entry.GetWeight(level), matches.SingleOrDefault()?.Weight ?? 0);
        }
    }

    [Fact]
    public void AnUnreadableRangeDropsItselfAndTheOnesBeforeIt()
    {
        var ranges = LevelWeights.Read("1-10=1, 10-20, 20-30=3");

        Assert.Equal(new[] { new WeightRange { From = 20, To = 30, Weight = 3 } }, ranges);
        Assert.Empty(LevelWeights.Read("1-10=1,"));
    }

    [Fact]
    public void WeightsDoNotDependOnTheCultureOfTheComputer()
    {
        var before = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("de-AT");
            Assert.Equal(0.5, Assert.Single(LevelWeights.Read("1-10=0.5")).Weight);
        }
        finally
        {
            CultureInfo.CurrentCulture = before;
        }
    }

    [Fact]
    public void NestedGroupsKeepTheOrderDrawsAndCountsOfTheGame()
    {
        var item = Asset<ItemData>("coin");
        var inner = new BaseItemGroup
        {
            groupType = BaseItemGroup.GroupType.pickX,
            randomPickCount = true,
            pickCount = 1,
            pickCountMax = 3,
            items = new List<BaseWeightedItemData>
            {
                new() { singleItem = item, enableRangedCount = true, minCount = 2, maxCount = 5, count = 9 },
                new(),
            },
        };
        var single = new BaseItemGroup
        {
            groupType = BaseItemGroup.GroupType.pickAll,
            items = new List<BaseWeightedItemData> { new() { singleItem = item } },
        };
        // The item is what the editor left behind before the entry became a group.
        var entry = new WeightedItemData
        {
            isGroup = true,
            singleItem = item,
            count = 4,
            group = single,
            groups = { inner, new BaseItemGroup() },
        };

        var read = Assert.Single(Assert.Single(LootTree.Groups(List("chest", entry), Reference)).Entries);

        Assert.Null(read.Item);
        Assert.Equal(4, read.MinCount);
        Assert.Equal(4, read.MaxCount);
        Assert.Equal(new[] { false, true }, read.Groups.Select(group => group.TakesAll));
        Assert.Equal((1, 3), (read.Groups[0].MinDraws, read.Groups[0].MaxDraws));
        Assert.Equal((2, 5), (read.Groups[0].Entries[0].MinCount, read.Groups[0].Entries[0].MaxCount));
        Assert.Equal("coin", read.Groups[0].Entries[0].Item!.Id);
        // An entry without an item stays, because its weight lowers the chance of the others.
        Assert.Null(read.Groups[0].Entries[1].Item);
    }

    [Theory]
    [InlineData(1f, 1f, false)]
    [InlineData(0.2f, 1f, true)]
    public void AListWearsItsItemsOnlyWithAShareBelowOne(float min, float max, bool wears)
    {
        var list = List("chest");
        (list.durabilityMin, list.durabilityMax) = (min, max);

        Assert.Equal(wears ? new DurabilityRange { Min = min, Max = max } : null, LootTree.Durability(list));
    }

    [Fact]
    public void CopiesOfAnItemAreCountedTogether()
    {
        var coin = Stories.GameGraphs.Alive<ItemData>();

        var items = Carried.Items(
            new CountedItemData?[] { new(coin, 2), null, new(null!, 1), new(coin, 0), new(coin, 3) },
            _ => new Ref { Kind = Kind.Item, Id = "coin" });

        Assert.Equal(5, Assert.Single(items).Count);
    }

    [Fact]
    public void ListsThatContainEachOtherKeepAllTheirEntries()
    {
        var coin = Asset<ItemData>("coin");
        var second = new WeightedItemData { isList = true };
        var chest = List("chest", second, new WeightedItemData { singleItem = coin });
        var barrel = List("barrel", new WeightedItemData { isList = true, listAsset = chest });
        second.listAsset = barrel;

        var chestEntries = Assert.Single(LootTree.Groups(chest, Reference)).Entries;
        var barrelEntries = Assert.Single(LootTree.Groups(barrel, Reference)).Entries;

        Assert.Equal("barrel", chestEntries[0].List!.Id);
        Assert.Equal("coin", chestEntries[1].Item!.Id);
        Assert.Equal("chest", Assert.Single(barrelEntries).List!.Id);
    }

    private static readonly Dictionary<UnityEngine.Object, string> Names =
        new(ReferenceEqualityComparer.Instance);

    private static Ref? Reference(UnityEngine.Object? asset, string member) =>
        asset is null
            ? null
            : new Ref { Kind = asset is ItemListAsset ? Kind.LootList : Kind.Item, Id = Names[asset] };

    private static ItemListAsset List(string name, params WeightedItemData[] entries)
    {
        var list = Asset<ItemListAsset>(name);
        list.itemGroups = new List<ItemGroup> { new() { items = entries.ToList() } };
        return list;
    }

    /// <summary>A game asset without the engine that normally creates it.</summary>
    private static T Asset<T>(string name)
        where T : UnityEngine.Object
    {
        var asset = (T)RuntimeHelpers.GetUninitializedObject(typeof(T));
        Names[asset] = name;
        return asset;
    }

    [Fact]
    public void The_key_of_an_area_adds_to_what_its_owner_carries()
    {
        var key = new Ref { Kind = Kind.Item, Id = "key" };
        var other = new Ref { Kind = Kind.Item, Id = "other" };
        var carried = new[] { new CarriedItem { Item = key, Count = 1, Durability = null } };

        Assert.Equal(
            new[]
            {
                new CarriedItem { Item = key, Count = 2, Durability = null },
                new CarriedItem { Item = other, Count = 1, Durability = null },
            },
            Carried.WithKeys(carried, new[] { key, other }));
    }
}
