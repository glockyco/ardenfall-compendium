using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

public sealed class LootListsReader : IReader<LootList>
{
    public IEnumerable<LootList> Read(ReadingRun run) =>
        AssetRows.Read<ItemListAsset, LootList>(run, (list, self) => new LootList
        {
            Id = self.Id,
            AssetName = list.name,
            Groups = LootTree.Groups(list, (asset, member) => run.Ref(asset, self, member)),
        });
}

/// <summary>
/// Reads the groups of a list. A nested list stays a reference to its own row, so lists that contain each
/// other end there. A nested group is part of its list, and Unity stores it by value.
/// </summary>
public static class LootTree
{
    public static IReadOnlyList<LootGroup> Groups(ItemListAsset list, Func<Object?, string, Ref?> reference) =>
        list.itemGroups
            .Select(group => Group(
                group.groupType == ItemGroup.GroupType.pickAll,
                group.randomPickCount,
                group.pickCount,
                group.pickCountMax,
                group.items,
                reference))
            .ToList();

    private static LootGroup Group(BaseItemGroup group, Func<Object?, string, Ref?> reference) =>
        Group(
            group.groupType == BaseItemGroup.GroupType.pickAll,
            group.randomPickCount,
            group.pickCount,
            group.pickCountMax,
            group.items,
            reference);

    private static LootGroup Group(
        bool takesAll,
        bool randomPickCount,
        int pickCount,
        int pickCountMax,
        IEnumerable<BaseWeightedItemData> items,
        Func<Object?, string, Ref?> reference) => new()
        {
            TakesAll = takesAll,
            MinDraws = pickCount,
            MaxDraws = randomPickCount ? pickCountMax : pickCount,
            Entries = items.Select(item => Entry(item, reference)).ToList(),
        };

    private static LootEntry Entry(BaseWeightedItemData item, Func<Object?, string, Ref?> reference)
    {
        // The game asks for groups first and ignores the item and the list that such an entry still holds.
        var nested = item is WeightedItemData { isGroup: true } grouped ? grouped : null;
        return new LootEntry
        {
            Item = nested == null && !item.isList
                ? reference(item.singleItem, "BaseWeightedItemData.singleItem")
                : null,
            List = nested == null && item.isList
                ? reference(item.listAsset, "BaseWeightedItemData.listAsset")
                : null,
            Groups = nested == null
                ? Array.Empty<LootGroup>()
                : nested.groups
                    .Append(nested.group)
                    .Where(group => group.items is { Count: > 0 })
                    .Select(group => Group(group, reference))
                    .ToList(),
            MinCount = item.enableRangedCount ? item.minCount : item.count,
            MaxCount = item.enableRangedCount ? item.maxCount : item.count,
            Weight = item.weight,
            WeightsByLevel = WeightsByLevel(item),
        };
    }

    private static IReadOnlyList<WeightRange>? WeightsByLevel(BaseWeightedItemData item)
    {
        if (item.enableLeveledWeight) return LevelWeights.Read(item.leveledWeightLogic);
        return item.enableLeveledWeightAsset && item.leveledWeightAsset != null
            ? LevelWeights.Read(item.leveledWeightAsset.range)
            : null;
    }
}
