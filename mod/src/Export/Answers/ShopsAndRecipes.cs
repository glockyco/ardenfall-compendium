using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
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

/// <summary>The name each recipe has in the crafting window.</summary>
public sealed class RecipeNameAnswers : IReader<GameAnswer>
{
    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, recipe) in GameAssets.All<PotionRecipe>())
        {
            if (Asking.Ask(
                    run, id, GameQuestion.Name, Array.Empty<string>(), "PotionRecipe.RecipeName",
                    () => Asking.Lines(recipe.RecipeName).ToList()) is { } answer) yield return answer;
        }
    }
}
