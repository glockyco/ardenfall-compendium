using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall.Item;
using Ardenfall.Shop;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export.Answers;

/// <summary>One stock for each list of each shop, rolled at the level of the shop.</summary>
public sealed class ShopStockAnswers : IReader<GameAnswer>
{
    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, shop) in GameAssets.All<ShopDataAsset>())
        {
            for (var index = 0; index < shop.shopLists.Count; index++)
            {
                var stock = shop.shopLists[index];
                var inputs = new[] { Asking.Input("level", shop.level), Asking.Input("stock", index) };
                if (Asking.Ask(
                        run, id, GameQuestion.ShopStock, inputs, "ShopItemList.GenerateItems",
                        () => new Rolls(run, id)
                            .Add(Asking.Drawing($"{id.Id} {index}", () => stock.GenerateItems(shop.level))).Counts()) is { } answer)
                    yield return answer;
            }
        }
    }
}

/// <summary>Many independent rolls of each loot list at several levels.</summary>
public sealed class LootRollAnswers : IReader<GameAnswer?>
{
    private const int RollCount = 2000;

    /// <summary>All rolls of one list can take longer than a frame may.</summary>
    private const int RollsPerPause = 100;

    public IEnumerable<GameAnswer?> Read(ReadingRun run)
    {
        foreach (var (id, list) in GameAssets.All<ItemListAsset>())
        {
            foreach (var level in Asking.Levels())
            {
                var rolls = new Rolls(run, id);
                var failed = false;
                for (var done = 0; done < RollCount && !failed; done += RollsPerPause)
                {
                    failed = run.Row(id, "ItemListAsset.GetCountedItems", () => Asking.Drawing($"{id.Id} {level} {done}", () =>
                    {
                        for (var roll = 0; roll < RollsPerPause; roll++) rolls.Add(list.GetCountedItems(level).list);
                        return rolls;
                    })) == null;
                    yield return null;
                }

                if (failed) continue;
                yield return new GameAnswer
                {
                    About = id,
                    Question = GameQuestion.LootRolls,
                    Inputs = new[] { Asking.Input("level", level), Asking.Input("rolls", RollCount) },
                    Answer = rolls.Appearances(),
                };
            }
        }
    }
}

/// <summary>Adds up what rolls yielded, by item.</summary>
internal sealed class Rolls
{
    private readonly ReadingRun _run;
    private readonly Ref _owner;
    private readonly Dictionary<ItemData, int> _total = new();
    private readonly Dictionary<ItemData, int> _appearances = new();

    public Rolls(ReadingRun run, Ref owner)
    {
        _run = run;
        _owner = owner;
    }

    /// <summary>One roll. An item can come up in several entries of it.</summary>
    public Rolls Add(IEnumerable<CountedItemData> items)
    {
        var seen = new HashSet<ItemData>();
        foreach (var counted in items)
        {
            if (counted.item == null || counted.count <= 0) continue;
            _total[counted.item] = (_total.TryGetValue(counted.item, out var total) ? total : 0) + counted.count;
            if (seen.Add(counted.item))
                _appearances[counted.item] = (_appearances.TryGetValue(counted.item, out var times) ? times : 0) + 1;
        }

        return this;
    }

    /// <summary>One `count item-id` for each item.</summary>
    public IReadOnlyList<string> Counts() => Lines((id, item) => $"{_total[item]} {id}");

    /// <summary>One `item-id appearances total` for each item.</summary>
    public IReadOnlyList<string> Appearances() => Lines((id, item) => $"{id} {_appearances[item]} {_total[item]}");

    private IReadOnlyList<string> Lines(Func<string, ItemData, string> line) =>
        _total.Keys
            .Select(item => (Id: _run.Ref(item, _owner, "CountedItemData.item")?.Id, Item: item))
            .Where(entry => entry.Id != null)
            .OrderBy(entry => entry.Id, StringComparer.Ordinal)
            .Select(entry => line(entry.Id!, entry.Item))
            .ToList();
}
