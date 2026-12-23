using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class ItemSpawnerReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var areas = new OwnedAreas(cell);
        cell.Each(
            run,
            Kind.PlacedItem,
            rows.PlacedItems,
            // `ItemSpawner.Spawn` puts out nothing without an item.
            cell.All<ItemSpawner>().Where(spawner => spawner.itemData != null),
            (spawner, owner, placed) => new PlacedItem
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Item = run.Ref(spawner.itemData, owner, "ItemSpawner.itemData"),
                LootList = null,
                Level = null,
                Count = spawner.stackCount,
                Durability = Durability(spawner),
                Enchantments = Enchantments(run, spawner, owner),
                Owners = areas.Owners(run, spawner, spawner.owner, owner, "ItemSpawner.owner"),
            });
    }

    /// <summary>`ItemSpawner.Spawn` sets the durability only on an item that has one.</summary>
    private static double? Durability(ItemSpawner spawner)
    {
        if (!typeof(IItemDurability).IsAssignableFrom(spawner.itemData.GetItemType())) return null;
        return spawner.durabilityRuined ? -1 : spawner.durability;
    }

    /// <summary>`ItemSpawner.Spawn` enchants only equipment.</summary>
    private static IReadOnlyList<LeveledRef> Enchantments(ReadingRun run, ItemSpawner spawner, Ref owner)
    {
        var enchantments = new List<LeveledRef>();
        if (!typeof(EquipItem).IsAssignableFrom(spawner.itemData.GetItemType())) return enchantments;
        foreach (var leveled in spawner.enchantments)
        {
            if (run.Ref(leveled.enchantment, owner, "ItemSpawner.enchantments") is not { } enchantment) continue;
            enchantments.Add(new LeveledRef
            {
                Ref = enchantment,
                Levels = new double[] { leveled.level, leveled.level2, leveled.level3, leveled.level4 },
            });
        }

        return enchantments;
    }
}

public sealed class LeveledItemSpawnerReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var areas = new OwnedAreas(cell);
        cell.Each(
            run,
            Kind.PlacedItem,
            rows.PlacedItems,
            cell.All<LeveledItemSpawner>().Where(spawner => spawner.itemList != null),
            (spawner, owner, placed) => new PlacedItem
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Item = run.Ref(SameForEveryone(spawner, cell.Map), owner, "LeveledItemSpawner.itemList"),
                LootList = run.Ref(spawner.itemList, owner, "LeveledItemSpawner.itemList"),
                Level = Values.Level(spawner.level),
                // `LeveledItemSpawner.Spawn` ignores the count and durability that the list rolls.
                Count = 1,
                Durability = null,
                Enchantments = Array.Empty<LeveledRef>(),
                Owners = areas.Owners(run, spawner, spawner.owner, owner, "LeveledItemSpawner.owner"),
            });
    }

    /// <summary>
    /// The item that a fixed seed yields, by the rule of the private `LeveledItemSpawner.GetItemData`. Null
    /// when the seed depends on the saved game or is -1, which rolls anew.
    /// </summary>
    private static ItemData? SameForEveryone(LeveledItemSpawner spawner, MapData map)
    {
        if (spawner.randomizePerSavefile || spawner.seed == -1) return null;
        var level = spawner.level.GetValue(map.GetCellByGlobalPosition(spawner.transform.position));
        var rolled = spawner.itemList.GetCountedItems(new ItemListRequester(level, spawner.seed)).list;
        return rolled.Count == 0 ? null : rolled[0].item;
    }
}

public sealed class PlantReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(run, Kind.Plant, rows.Plants, cell.All<PickablePlant>(), (plant, owner, placed) => new Plant
        {
            Id = owner.Id,
            HasSavedId = placed.HasSavedId,
            Position = placed.Position,
            PresentAtStart = placed.PresentAtStart,
            Item = run.Ref(plant.item, owner, "PickablePlant.item"),
            Count = plant.itemCount,
            RegrowDays = plant.regrowDays > 0 ? plant.regrowDays : null,
            Experience = plant.giveXP,
        });
}
