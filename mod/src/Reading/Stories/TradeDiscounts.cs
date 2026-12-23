using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using GameDiscount = Ardenfall.TradeDiscount;
using ItemFilter = ArdenfallCompendium.Contract.ItemFilter;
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

    private static TradeDiscount Read(ReadingRun run, GameDiscount discount, Ref self) => new()
    {
        Id = self.Id,
        Name = Values.Text(discount.discountName),
        TradeMenuName = Values.Text(discount.discountNameTradeMenu),
        ValueMultiplier = discount.valueMultiplier,
        // `InventoryTradeUI.CalculateItemValue` applies `Buy` to the merchant's items and `Sale` to the
        // player's. The trade window labels them the other way round, as "Trade-ins Only" and "Sales Only".
        AppliesToBuying = discount.discountType != GameDiscount.TradeDiscountType.Sale,
        AppliesToSelling = discount.discountType != GameDiscount.TradeDiscountType.Buy,
        Everywhere = discount.isGlobal,
        AlwaysActive = discount.alwaysActive,
        Duration = discount.expires ? discount.duration.Seconds : null,
        Items = Items(run, discount, self),
        Conditions = Checks.Read(run, discount.npcConditions, ParticipantRole.Speaker, self)
            .Concat(Checks.Read(run, discount.playerConditions, ParticipantRole.Player, self))
            .Concat(Checks.Read(run, discount.globalConditions, self))
            .ToList(),
        StartedBy = Checks.Read(run, discount.selfTriggerEvents, self),
    };

    /// <summary>`TradeDiscount.PassesFilter` looks at the categories only without a filter of its own.</summary>
    private static IReadOnlyList<ItemFilter>? Items(ReadingRun run, GameDiscount discount, Ref self)
    {
        if (discount.enableItemFilter) return new[] { Filter(run, discount.itemFilter, self) };
        return discount.enableCategoryFilter
            ? discount.categoryFilter.Select(category => Filter(run, category.filter, self)).ToList()
            : null;
    }

    private static ItemFilter Filter(ReadingRun run, global::Ardenfall.ItemFilter filter, Ref self) =>
        Values.Filter(run, filter, self, "TradeDiscount.itemFilter")
        ?? new ItemFilter { Only = Array.Empty<Ref>(), Except = Array.Empty<Ref>() };
}
