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

public sealed partial class ItemAnswers
{
    /// <summary>
    /// False for a stave that is only a template, and for a recipe with several products, whose tooltip depends
    /// on the Alchemy of the player.
    /// </summary>
    private static bool HasTooltip(ItemData item) => item switch
    {
        StaveSpellItemData stave => stave.spellData.Get()?.spellData != null,
        PotionRecipeItemData recipe => recipe.recipe.Get() is { Mode: PotionRecipeMode.SingleItem },
        _ => true,
    };
}

public sealed partial class MagicAnswers
{
    private static GameAnswer? Ask(ReadingRun run, Ref id, SpellData spell, float level) => Ask(
        run, id, level, "SpellData.GetTooltip", levels => spell.GetTooltip(SpellData.SpellInputMode.Primary, levels));

    private static GameAnswer? Ask(ReadingRun run, Ref id, EnchantmentData enchantment, float level) => Ask(
        run, id, level, "EnchantmentData.GetTooltip", levels => enchantment.GetTooltip(levels, null));

    /// <summary>The same level in all four slots, handed over as already scaled.</summary>
    private static GameAnswer? Ask(
        ReadingRun run, Ref about, float level, string member, Func<SpellLevelSet, string> tooltip)
    {
        var levels = new SpellLevels(level, level, level, level);
        var inputs = Enumerable.Range(1, 4).Select(slot => Asking.Input("level" + slot, level)).ToList();
        return Asking.Ask(
            run, about, GameQuestion.Tooltip, inputs, member,
            () => Asking.Lines(tooltip(new SpellLevelSet(levels, levels))).ToList());
    }
}
