using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using GameDiscount = Ardenfall.TradeDiscount;
using TradeDiscount = ArdenfallCompendium.Contract.TradeDiscount;

namespace ArdenfallCompendium.Reading;

public sealed class TradeDiscountsReader : IReader<TradeDiscount>
{
    public IEnumerable<TradeDiscount> Read(ReadingRun run)
    {
        foreach (var (self, discount) in GameAssets.All<GameDiscount>())
        {
            if (run.Row(self, nameof(TradeDiscount), () => Read(run, discount, self)) is { } row) yield return row;
        }
    }

    private static TradeDiscount Read(ReadingRun run, GameDiscount discount, Ref self)
    {
        run.LeftOut(discount.isGlobal, self, "TradeDiscount.isGlobal");
        run.LeftOut(discount.enableItemFilter || discount.enableCategoryFilter, self, "TradeDiscount.itemFilter");
        ThisGame.WatchDiscount(run, discount, self);
        return new TradeDiscount
        {
            Id = self.Id,
            Name = Values.Text(discount.discountName),
            TradeMenuName = Values.Text(discount.discountNameTradeMenu),
            ValueMultiplier = discount.valueMultiplier,
            // `InventoryTradeUI.CalculateItemValue` applies `Buy` to the merchant's items and `Sale` to the
            // player's. The trade window labels them the other way round, as "Trade-ins Only" and "Sales Only".
            AppliesToBuying = discount.discountType != GameDiscount.TradeDiscountType.Sale,
            AppliesToSelling = discount.discountType != GameDiscount.TradeDiscountType.Buy,
        };
    }
}
