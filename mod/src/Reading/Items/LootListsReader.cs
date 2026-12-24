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
        AssetRows.Read<ItemListAsset, LootList>(run, (list, self) =>
        {
            run.LeftOut(
                LootTree.Entries(list).Any(entry => entry.enableDurability && (entry.durabilityMin < 1f || entry.durabilityMax < 1f)),
                self, "BaseWeightedItemData.enableDurability");
            return new LootList
            {
                Id = self.Id,
                AssetName = list.name,
                Durability = LootTree.Durability(list),
                Groups = LootTree.Groups(list, (asset, member) => run.Ref(asset, self, member)),
            };
        });
}

/// <summary>
/// Reads the groups of a list. A nested list stays a reference to its own row, so lists that contain each
/// other end there. A nested group is part of its list, and Unity stores it by value.
/// </summary>
public static class LootTree
{
    /// <summary>`ItemListAsset.GetCountedItems` draws a share only when one of the ends is below 1.</summary>
    public static DurabilityRange? Durability(ItemListAsset list) =>
        list.durabilityMin < 1f || list.durabilityMax < 1f
            ? new DurabilityRange { Min = list.durabilityMin, Max = list.durabilityMax }
            : null;

    /// <summary>Every entry that the asset itself holds, in groups within groups too.</summary>
    public static IEnumerable<BaseWeightedItemData> Entries(ItemListAsset list) =>
        list.itemGroups.SelectMany(group => group.items).SelectMany(entry =>
            entry is WeightedItemData { isGroup: true } nested
                ? nested.groups.Append(nested.group).SelectMany(group => group.items ?? new List<BaseWeightedItemData>()).Prepend(entry)
                : new[] { entry });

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

    public static IReadOnlyList<WeightRange>? WeightsByLevel(BaseWeightedItemData item)
    {
        if (item.enableLeveledWeight) return LevelWeights.Read(item.leveledWeightLogic);
        return item.enableLeveledWeightAsset && item.leveledWeightAsset != null
            ? LevelWeights.Read(item.leveledWeightAsset.range)
            : null;
    }
}
