using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using Ardenfall.RecordSystem;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Export.Answers;
using ArdenfallCompendium.Reading;
using UnityEngine;
using ItemFilter = ArdenfallCompendium.Contract.ItemFilter;

namespace ArdenfallCompendium.Demo;

/// <summary>Rolls the stock of everyone who has one and asks what it costs.</summary>
public sealed class MerchantsReader : IReader<Merchant?>
{
    private const int RollCount = 2000;

    /// <summary>All rolls of one merchant can take longer than a frame may.</summary>
    private const int RollsPerPause = 100;

    /// <summary>`CharacterRelationshipController.GetCharismaModifier` gives nobody a better or worse standing here.</summary>
    private const int NeutralCharisma = 5;

    public IEnumerable<Merchant?> Read(ReadingRun run)
    {
        var buyer = new Buyer { Charisma = NeutralCharisma, Speech = SpeechAt(NeutralCharisma) };
        foreach (var (map, record) in PeopleReader.StoredRecords())
        {
            if (record is not NPCRecord { StoredCharacterData: { } data } npc || !data.IsValid()) continue;
            if (data.merchantItemLists.Get().Count == 0 && data.merchantAdditionalItems.Get().Count == 0) continue;
            var id = new Ref { Kind = Kind.Person, Id = npc.id.id };
            var level = data.startingLevel.Get().GetValue(npc.transform.position, map);
            var wares = new Dictionary<ItemData, Seen>();
            var failed = false;
            for (var done = 0; done < RollCount && !failed; done += RollsPerPause)
            {
                failed = run.Row(id, "MerchantController.FillInventory", () => Asking.Drawing($"{id.Id} {done}", () =>
                {
                    for (var roll = 0; roll < RollsPerPause; roll++) Add(wares, Stock(data, level));
                    return wares;
                })) == null;
                yield return null;
            }

            if (!failed && run.Row(id, "MerchantController", () => Row(run, id, data, level, buyer, wares)) is { } merchant)
                yield return merchant;
        }
    }

    /// <summary>What the Demo gives a character at the start for its Charisma.</summary>
    private static int SpeechAt(int charisma)
    {
        var attributes = new CharAttributes();
        attributes.Init(new CharAttributeDataList { charisma = charisma });
        return RPGCalculations.GenerateIntialSkillsBasedOnAttributes(1, attributes, new List<string>())
            .GetStat(CoreStats.speech).Value;
    }

    /// <summary>`MerchantController.FillInventory` without the inventory.</summary>
    private static IEnumerable<CountedItemData> Stock(CharacterData data, int level) =>
        data.merchantItemLists.Get()
            .SelectMany(item => ItemListAsset.GetItems(item.list, new ItemListRequester(item.level.GetValue(level))).list)
            .Concat(data.merchantAdditionalItems.Get());

    private static void Add(Dictionary<ItemData, Seen> wares, IEnumerable<CountedItemData> stock)
    {
        foreach (var item in stock.Where(item => item?.item != null && item.count > 0).GroupBy(item => item.item))
        {
            if (!wares.TryGetValue(item.Key, out var seen)) wares.Add(item.Key, seen = new Seen());
            seen.Add(item.Sum(counted => counted.count));
        }
    }

    private static Merchant Row(
        ReadingRun run, Ref id, CharacterData data, int level, Buyer buyer, Dictionary<ItemData, Seen> wares)
    {
        var discounts = new List<(Ref Id, float Factor)>();
        foreach (var discount in data.merchantSupportedTradeDiscounts.Get().Where(discount => discount != null))
        {
            // `TradeDiscountManager.CalculateDiscountedPrice` leaves out the ones for what the player sells.
            if (discount.discountType != Ardenfall.TradeDiscount.TradeDiscountType.Sale
                && run.Ref(discount, id, "CharacterData.merchantSupportedTradeDiscounts") is { } reference)
                discounts.Add((reference, discount.valueMultiplier));
        }

        return new Merchant
        {
            Id = id.Id,
            Level = level,
            Gold = (int)(data.merchantGold.Get()?.count.GetFloat(level) ?? 0f),
            StockDays = RPGBalanceLegacy.Instance.merchantItemRefillDays,
            GoldDays = RPGBalanceLegacy.Instance.merchantGoldRefillDays,
            BuysIllegalItems = data.merchantIllegal.Get(),
            Trades = (data.merchantCategories.Get() ?? new List<MerchantCategory>())
                .Select(category =>
                    Values.Filter(run, category.filter, id, "CharacterData.merchantCategories") ?? Everything)
                .ToList(),
            Buyer = buyer,
            Rolls = RollCount,
            Stock = wares
                .Select(ware => (Id: run.Ref(ware.Key, id, "CharacterData.merchantItemLists"), ware.Key, ware.Value))
                .Where(ware => ware.Id != null)
                .OrderBy(ware => ware.Id!.Id, StringComparer.Ordinal)
                .Select(ware => new Ware
                {
                    Item = ware.Id!,
                    Chance = ware.Value.Times == RollCount ? null : (double)ware.Value.Times / RollCount,
                    MinCount = ware.Value.Min,
                    MaxCount = ware.Value.Max,
                    AverageCount = (double)ware.Value.Total / ware.Value.Times,
                    Price = Price(ware.Key, buyer, 1f),
                    DiscountedPrices = discounts.Select(discount => Price(ware.Key, buyer, discount.Factor)).ToList(),
                }).ToList(),
            Discounts = discounts.Select(discount => discount.Id).ToList(),
        };
    }

    private static ItemFilter Everything { get; } = new() { Only = Array.Empty<Ref>() };

    /// <summary>`InventoryTradeUI.CalculateItemValue` for what the player buys. The original needs a player in the world.</summary>
    private static int Price(ItemData item, Buyer buyer, float discount)
    {
        var factor = RPGBalance.Instance.merchantSellValueMult
            / StatCalculations.CalculateBarterMultiplier(buyer.Speech, buyer.Charisma);
        factor /= StatCalculations.CalculateTradeReputationMultiplier(0);
        factor *= discount;
        return Mathf.RoundToInt(ItemData.CreateItemInstance(item).GetFullItemMoneyValue() * factor);
    }

    /// <summary>What the rolls held of one item.</summary>
    private sealed class Seen
    {
        public int Times { get; private set; }
        public int Total { get; private set; }
        public int Min { get; private set; } = int.MaxValue;
        public int Max { get; private set; }

        public void Add(int count)
        {
            Times++;
            Total += count;
            Min = Math.Min(Min, count);
            Max = Math.Max(Max, count);
        }
    }
}
