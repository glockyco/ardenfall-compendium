using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Shop;
using ArdenfallCompendium.Contract;
using ItemFilter = ArdenfallCompendium.Contract.ItemFilter;

namespace ArdenfallCompendium.Reading;

public sealed class ShopsReader : IReader<Contract.Shop>
{
    public IEnumerable<Contract.Shop> Read(ReadingRun run) =>
        AssetRows.Read<ShopDataAsset, Contract.Shop>(run, (shop, self) =>
        {
            run.LeftOut(shop.goldRefreshTime > 0L, self, "ShopDataAsset.goldRefreshTime");
            run.LeftOut(shop.playerItemsRefreshTime > 0L, self, "ShopDataAsset.playerItemsRefreshTime");
            run.LeftOut(shop.shopLists.Any(stock => stock.refreshTime > 0L), self, "ShopItemList.refreshTime");
            return new Contract.Shop
            {
                Id = self.Id,
                AssetName = shop.name,
                Level = shop.level,
                Gold = shop.merchantGold,
                BuysIllegalItems = shop.illegalItemsSupported,
                Trades = shop.itemCategories
                    .Select(category =>
                        Values.Filter(run, category.filter, self, "ShopDataAsset.itemCategories") ?? Everything)
                    .ToList(),
                Stock = shop.shopLists.Select(stock => Stock(run, stock, self)).ToList(),
                Discounts = run.Refs(shop.supportedTradeDiscounts, self, "ShopDataAsset.supportedTradeDiscounts"),
            };
        });

    private static ItemFilter Everything { get; } = new() { Only = Array.Empty<Ref>() };

    // Each list holds a level of its own. `ShopItemList.GenerateItems` ignores it and rolls at the shop's.
    private static ShopStock Stock(ReadingRun run, ShopItemList stock, Ref owner) => new()
    {
        SwitchId = Values.Text(stock.customId),
        EnabledAtStart = stock.enabledByDefault,
        Lists = Values.Counted(run, stock.itemLists.Select(list => list.list), owner, "ShopItemList.itemLists"),
        Items = Values.Counted(run, stock.additionalItems, owner, "ShopItemList.additionalItems"),
    };
}
