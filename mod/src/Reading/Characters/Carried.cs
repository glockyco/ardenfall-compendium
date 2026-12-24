using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Asks the game what a character has when it appears. `CharacterBase.CreateState` fills the inventory with
/// `CharacterData.GenerateItemList` and hands over the seed of the character's `CharacterInstanceData`, so the
/// roll repeats. The game uses 0 for creatures without a seed of their own, and only -1 stands for no seed.
/// </summary>
public static class Carried
{
    /// <summary>
    /// The items of a character that the game creates without a seed of its own. They are the same at every
    /// level, and a build in which one differs needs a member for the levels.
    /// </summary>
    public static IReadOnlyList<CarriedItem> WithoutSeed(ReadingRun run, CharacterData data, int lastLevel, Ref owner)
    {
        // `NonPlayerCharacter.SpawnCharacter` throws without a race.
        if (!data.IsValid()) return Array.Empty<CarriedItem>();
        var items = At(run, data, new CharacterInstanceData(), 1, owner);
        run.LeftOut(
            Enumerable.Range(2, Math.Max(lastLevel, 1))
                .Any(level => !At(run, data, new CharacterInstanceData(), level, owner).SequenceEqual(items)),
            owner, "CharacterData.GenerateItemList by level");
        return items;
    }

    public static IReadOnlyList<CarriedItem> At(
        ReadingRun run, CharacterData data, CharacterInstanceData instance, int level, Ref owner) =>
        Items(data.GenerateItemList(level, instance).list, item => run.Ref(item, owner, "CharacterData.GenerateItemList"));

    /// <summary>What a spawner that adds items to a character gives it, as the spawner's own `Spawn` does.</summary>
    public static IReadOnlyList<CarriedItem> At(
        ReadingRun run,
        CharacterData data,
        CharacterInstanceData instance,
        IEnumerable<CountedItemListAsset> addedLists,
        IEnumerable<CountedItemData> addedItems,
        int level,
        Ref owner)
    {
        var copy = (CharacterData)ParameterizedObject.CreateChildInstance(data);
        try
        {
            copy.itemLists.Set(copy.itemLists.Get().Concat(addedLists).ToList());
            copy.additionalItems.Set(copy.additionalItems.Get().Concat(addedItems).ToList());
            return At(run, copy, instance, level, owner);
        }
        finally
        {
            Object.Destroy(copy);
        }
    }

    /// <summary>
    /// The highest level at which a weight can change. The level reaches a roll only through the weights, so a
    /// roll gives the same at each level above it.
    /// </summary>
    public static int LastLevelOfWeights() =>
        GameAssets.All<ItemListAsset>()
            .SelectMany(list => LootTree.Entries(list.Asset))
            .SelectMany(entry => LootTree.WeightsByLevel(entry) ?? Array.Empty<WeightRange>())
            .Select(range => range.To)
            .DefaultIfEmpty(1)
            .Max();

    /// <summary>`CharacterOutfit.ApplyOutfit`. Null when the lists and items decide what to wear.</summary>
    public static IReadOnlyList<Ref>? Outfit(ReadingRun run, CharacterInstanceData? instance, Ref owner)
    {
        if (instance?.outfit is not { random: false } outfit) return null;
        run.LeftOut(!outfit.clearOutfitItemsFromInventory, owner, "CharacterOutfit.clearOutfitItemsFromInventory");
        return run.Refs(outfit.clothingItems, owner, "CharacterOutfit.clothingItems");
    }

    /// <summary>One row for the copies of an item that are worn alike, in the order of the roll.</summary>
    public static IReadOnlyList<CarriedItem> Items(IEnumerable<CountedItemData?> rolled, Func<ItemData, Ref?> reference)
    {
        var rows = new List<CarriedItem>();
        foreach (var counted in rolled)
        {
            // `CountedItemData.CreateItemInstances` creates nothing for these.
            if (counted == null || counted.item == null || counted.count <= 0) continue;
            if (reference(counted.item) is not { } item) continue;
            var durability = ItemSpawnerReader.HasDurability(counted.item) && counted.Durability < 1f
                ? Math.Max(counted.Durability, 0f)
                : (double?)null;
            var same = rows.FindIndex(row => row.Item == item && row.Durability == durability);
            if (same < 0) rows.Add(new CarriedItem { Item = item, Count = counted.count, Durability = durability });
            else rows[same] = rows[same] with { Count = rows[same].Count + counted.count };
        }

        return rows;
    }
}
