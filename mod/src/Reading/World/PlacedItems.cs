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
            (spawner, owner, placed) =>
            {
                run.LeftOut(spawner.enchantments.Count > 0, owner, "ItemSpawner.enchantments");
                return new PlacedItem
                {
                    Id = owner.Id,
                    HasSavedId = placed.HasSavedId,
                    Position = placed.Position,
                    PresentAtStart = placed.PresentAtStart,
                    Item = run.Ref(spawner.itemData, owner, "ItemSpawner.itemData")
                        ?? throw new UnresolvedException("The item has no identity."),
                    DroppedBy = null,
                    Count = spawner.stackCount,
                    Durability = Durability(spawner),
                    Owners = areas.Owners(run, spawner, spawner.owner, owner, "ItemSpawner.owner"),
                    IsOwned = areas.IsOwned(spawner, spawner.owner),
                };
            });
    }

    /// <summary>`ItemSpawner.Spawn` sets the durability only on an item that has one.</summary>
    private static double? Durability(ItemSpawner spawner)
    {
        if (!HasDurability(spawner.itemData)) return null;
        return spawner.durabilityRuined ? -1 : spawner.durability;
    }

    internal static bool HasDurability(ItemData item) => typeof(IItemDurability).IsAssignableFrom(item.GetItemType());
}

/// <summary>
/// Reads what the small animals called minko carry. One flees from a player who comes near, and events of
/// its component then let `ItemRewardPreview.SpawnItem` drop the item.
/// </summary>
public sealed class CarriedItemReader : ISceneReader
{
    private static readonly HiddenField<ItemRewardPreview, CountedItemData> Item = new("item");
    private static readonly HiddenField<ItemRewardPreview, ItemListAsset> List = new("list");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(run, Kind.PlacedItem, rows.PlacedItems, cell.All<ItemRewardPreview>(), (reward, owner, placed) =>
        {
            run.LeftOut(List.Of(reward) != null, owner, "ItemRewardPreview.list");
            run.LeftOut(reward.GetComponent<Minko>() == null, owner, "ItemRewardPreview without a Minko");
            var item = Item.Of(reward);
            return new PlacedItem
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Item = run.Ref(item.item, owner, "ItemRewardPreview.item")
                    ?? throw new UnresolvedException("The reward has no item."),
                DroppedBy = nameof(Minko),
                // `SpawnItem` creates one, whatever the count says.
                Count = 1,
                Durability = ItemSpawnerReader.HasDurability(item.item) ? item.Durability : null,
                Owners = Array.Empty<Ref>(),
                IsOwned = false,
            };
        });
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
