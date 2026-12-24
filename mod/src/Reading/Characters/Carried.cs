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
    /// The items of a character that the game creates without a seed of its own, at level 1. A higher level can
    /// change them only in the Demo, which exports that beside.
    /// </summary>
    public static IReadOnlyList<CarriedItem> WithoutSeed(ReadingRun run, CharacterData data, int lastLevel, Ref owner)
    {
        if (!ThisGame.ItemsChangeWithLevel)
            run.LeftOut(ByLevel(run, data, lastLevel, owner).Count > 1, owner, "CharacterData.GenerateItemList by level");
        return data.IsValid() ? At(run, data, new CharacterInstanceData(), 1, owner) : Array.Empty<CarriedItem>();
    }

    /// <summary>The same with each level at which something changes, up to the last.</summary>
    public static IReadOnlyList<(int FromLevel, IReadOnlyList<CarriedItem> Items)> ByLevel(
        ReadingRun run, CharacterData data, int lastLevel, Ref owner)
    {
        var steps = new List<(int FromLevel, IReadOnlyList<CarriedItem> Items)>();
        // `NonPlayerCharacter.SpawnCharacter` throws without a race.
        if (!data.IsValid()) return steps;
        for (var level = 1; level <= Math.Max(lastLevel, 1) + 1; level++)
        {
            var items = At(run, data, new CharacterInstanceData(), level, owner);
            if (steps.Count == 0 || !items.SequenceEqual(steps[^1].Items)) steps.Add((level, items));
        }

        return steps;
    }

    /// <summary>
    /// What a person carries besides its own items: one of each key of the areas that it owns, which
    /// `NPCRecord.Spawn` adds.
    /// </summary>
    public static IReadOnlyList<CarriedItem> WithKeys(IReadOnlyList<CarriedItem> items, IEnumerable<Ref> keys)
    {
        var rows = items.ToList();
        foreach (var key in keys)
        {
            var same = rows.FindIndex(row => row.Item == key && row.Durability == null);
            if (same < 0) rows.Add(new CarriedItem { Item = key, Count = 1, Durability = null });
            else rows[same] = rows[same] with { Count = rows[same].Count + 1 };
        }

        return rows;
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
