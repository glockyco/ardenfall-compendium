using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using Ardenfall.Shop;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads chests, armour stands and other `StaticContainer`s.</summary>
/// <remarks>`Container.GetName` rolls the content and asks the player, so the name comes from its field.</remarks>
public sealed class StaticContainerReader : ISceneReader
{
    private static readonly HiddenField<ShopContainer, ShopDataAsset> Shop = new("shop");
    private static readonly HiddenField<ShopContainer, ShopContainer.ShopContainerValue> ShopValue = new("shopValue");
    private static readonly HiddenField<ShopContainer, int> ShopItemCount = new("itemCount");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows)
    {
        var areas = new OwnedAreas(cell);
        cell.Each(
            run,
            Kind.Container,
            rows.Containers,
            cell.All<StaticContainer>(),
            (container, owner, placed) => new Contract.Container
            {
                Id = owner.Id,
                GameClass = container.GetType().Name,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Name = Values.Text(container.containerName),
                OpenText = Values.Text(container.openName),
                Level = Values.Level(container.level),
                Lock = Locks.Of(run, container.containerLock, container.GetComponent<DialogLock>(), areas.Keys(container), owner),
                LootLists = Values.Counted(run, container.itemLists, owner, "Container.itemLists"),
                Items = Values.Counted(run, container.additionalItems, owner, "Container.additionalItems"),
                Body = null,
                Shop = Display(run, container.GetComponent<ShopContainer>(), owner),
                Owners = areas.Owners(run, container, container.owner, owner, "Container.owner"),
            });
    }

    private static ShopDisplay? Display(ReadingRun run, ShopContainer? display, Ref owner)
    {
        if (display == null || run.Ref(Shop.Of(display), owner, "ShopContainer.shop") is not { } shop) return null;
        return new ShopDisplay
        {
            Shop = shop,
            ItemCount = ShopItemCount.Of(display),
            // The rule of the private `ShopContainer.GetMaxValue`.
            MaxValue = ShopValue.Of(display) switch
            {
                ShopContainer.ShopContainerValue.Low => RPGBalance.Instance.shopContainerLowValue,
                ShopContainer.ShopContainerValue.Medium => RPGBalance.Instance.shopContainerMediumValue,
                ShopContainer.ShopContainerValue.High => RPGBalance.Instance.shopContainerHighValue,
                var other => throw new InvalidOperationException($"Unknown shop container value {other}."),
            },
        };
    }
}

/// <summary>Reads caches that a player digs up. They work once and drop their content on the ground.</summary>
public sealed class CacheReader : ISceneReader
{
    private static readonly HiddenField<InteractableItemSpawner, List<CountedItemListAsset>> Lists = new("itemLists");
    private static readonly HiddenField<InteractableItemSpawner, List<CountedItemData>> Items = new("additionalItems");
    private static readonly HiddenField<InteractableItemSpawner, LevelValue> Level = new("level");
    private static readonly HiddenField<InteractableItemSpawner, string> Name = new("objectName");
    private static readonly HiddenField<InteractableItemSpawner, string> Action = new("openAction");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Container,
            rows.Containers,
            cell.All<InteractableItemSpawner>(),
            (cache, owner, placed) => new Contract.Container
            {
                Id = owner.Id,
                GameClass = cache.GetType().Name,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Name = Values.Text(Name.Of(cache)),
                OpenText = Values.Text(Action.Of(cache)),
                Level = Values.Level(Level.Of(cache)),
                Lock = null,
                LootLists = Values.Counted(run, Lists.Of(cache), owner, "InteractableItemSpawner.itemLists"),
                Items = Values.Counted(run, Items.Of(cache), owner, "InteractableItemSpawner.additionalItems"),
                Body = null,
                Shop = null,
                Owners = Array.Empty<Ref>(),
            });
}

/// <summary>Reads bodies that lie in the world from the start.</summary>
public sealed class BodyReader : ISceneReader
{
    private static readonly HiddenField<DeadBodyPoser, string> Name = new("customName");
    private static readonly HiddenField<DeadBodyPoser, CharacterData> Character = new("characterData");
    private static readonly HiddenField<DeadBodyPoser, LevelValue> Level = new("level");
    private static readonly HiddenField<DeadBodyPoser, bool> ClearOutfit = new("clearDefaultOutfit");
    private static readonly HiddenField<DeadBodyPoser, bool> ClearLoot = new("clearLoot");
    private static readonly HiddenField<DeadBodyPoser, DeadBodyPoser.DurabilityLevel> Wear = new("applyDurability");
    private static readonly HiddenField<DeadBodyPoser, List<ItemListAsset>> Lists = new("itemLists");
    private static readonly HiddenField<DeadBodyPoser, List<CountedItemData>> Items = new("additionalItems");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Container,
            rows.Containers,
            cell.All<DeadBodyPoser>(),
            (body, owner, placed) => new Contract.Container
            {
                Id = owner.Id,
                GameClass = body.GetType().Name,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Name = Values.Text(Name.Of(body)),
                // `DeadBodyContainer.CreateBodyFromData` sets this text for a body that nobody killed.
                OpenText = "Open",
                Level = Values.Level(Level.Of(body)),
                Lock = null,
                LootLists = run.Refs(Lists.Of(body), owner, "DeadBodyPoser.itemLists")
                    .Select(list => new CountedRef { Ref = list, Count = 1 }).ToList(),
                Items = Values.Counted(run, Items.Of(body), owner, "DeadBodyPoser.additionalItems"),
                Body = new Body
                {
                    Character = run.Ref(Character.Of(body), owner, "DeadBodyPoser.characterData")
                        ?? throw new InvalidOperationException("The body has no character."),
                    // `DeadBodyPoser.Spawn` tests for armour the wrong way round. Clearing the outfit
                    // removes everything but armour, and clearing the loot removes the armour.
                    KeepsArmor = !ClearLoot.Of(body),
                    KeepsOtherItems = !ClearOutfit.Of(body),
                    Wear = Wear.Of(body) == DeadBodyPoser.DurabilityLevel.None ? null : Wear.Of(body).ToString(),
                },
                Shop = null,
                Owners = Array.Empty<Ref>(),
            });
}

/// <summary>Reads destructible objects that drop something. The rest is scenery.</summary>
public sealed class BreakableReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.Breakable,
            rows.Breakables,
            cell.All<SimpleDestructable>().Where(Drops),
            (breakable, owner, placed) => new Breakable
            {
                Id = owner.Id,
                ObjectName = breakable.gameObject.name,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                Level = Values.Level(breakable.dropItemsLevel),
                LootLists = run.Refs(breakable.dropItemLists, owner, "SimpleDestructable.dropItemLists"),
                Items = Values.Counted(run, breakable.dropAdditionalItems, owner, "SimpleDestructable.dropAdditionalItems"),
                Experience = breakable.giveXPOnDestroy,
            });

    private static bool Drops(SimpleDestructable breakable) =>
        breakable.dropItems
        && (breakable.dropItemLists.Any(list => list != null)
            || breakable.dropAdditionalItems.Any(counted => counted.item != null));
}
