using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export.Answers;

/// <summary>
/// The name and tooltip of each item that has a name, as `ItemInfoListUI.SetBasicStuff` and
/// `UpdateStatValues` fill them for an item in no inventory.
/// </summary>
public sealed class ItemAnswers : IReader<GameAnswer>
{
    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, item) in GameAssets.All<ItemData>())
        {
            // Without a name it is a template that other items inherit from.
            if (Values.Text(item.GetItemName()) == null) continue;

            var instance = run.Row(id, "ItemData.CreateItemInstance", () => ItemData.CreateItemInstance(item));
            if (instance == null) continue;

            // `PotionRecipeItem.GetFullItemName` asks the PotionRecipeManager what the player knows, and in
            // the menu that would create an empty manager. An unknown recipe shows this name.
            if (Asking.Ask(
                    run, id, GameQuestion.Name, Array.Empty<string>(), "BaseItem.GetFullItemName",
                    () => new[] { item is PotionRecipeItemData ? item.GetItemName() : instance.GetFullItemName() })
                is { } name) yield return name;

            // A template can have a name but no spell or recipe, and then the game cannot describe it.
            if (item is SlateSpellItemData { spellData: var slate } && slate.Get()?.spellData == null
                || item is PotionRecipeItemData { recipe: var taught } && taught.Get() == null
                || !HasTooltip(item)) continue;

            if (Asking.Ask(
                    run, id, GameQuestion.Tooltip, Array.Empty<string>(), "BaseItem.GetEffectsTooltip",
                    () => Tooltip(instance)) is { } tooltip) yield return tooltip;
        }
    }

    private static IReadOnlyList<string> Tooltip(BaseItem item) =>
        Asking.Lines(item.GetTooltipItemType())
            .Concat(Asking.Lines(item.GetTooltipDescription()))
            .Concat(Asking.Lines(item.GetEffectsTooltip()))
            .Concat(item.GetItemStatInfos().Select(info =>
                $"{info.statName}: {info.simpleValueString ?? info.value.ToString(CultureInfo.InvariantCulture)}"))
            .Append("Weight: " + item.GetFullItemWeight().ToString(CultureInfo.InvariantCulture))
            .Append("Value: " + item.GetFullItemMoneyValue().ToString(CultureInfo.InvariantCulture))
            .ToList();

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

/// <summary>The tooltips of spells, enchantments and effects at a low and a high level.</summary>
public sealed class MagicAnswers : IReader<GameAnswer>
{
    private static readonly float[] LevelsAsked = { 1f, 10f };

    // Any lifetime will do. The game prints it as it is.
    private const float Lifetime = 30f;

    public IEnumerable<GameAnswer> Read(ReadingRun run)
    {
        foreach (var (id, spell) in GameAssets.All<SpellData>())
        {
            foreach (var level in LevelsAsked)
            {
                if (Ask(run, id, spell, level) is { } answer) yield return answer;
            }
        }

        foreach (var (id, enchantment) in GameAssets.All<EnchantmentData>())
        {
            foreach (var level in LevelsAsked)
            {
                if (Ask(run, id, enchantment, level) is { } answer) yield return answer;
            }
        }

        foreach (var (id, effect) in GameAssets.All<StatusEffectData>())
        {
            foreach (var level in LevelsAsked)
            {
                var inputs = new[] { Asking.Input("level", level), Asking.Input("lifetime", Lifetime) };
                if (Asking.Ask(
                        run, id, GameQuestion.Tooltip, inputs, "StatusEffectData.GetTooltip",
                        () => Asking.Lines(effect.GetTooltip(level, Lifetime, targetSelf: true)).ToList())
                    is { } answer) yield return answer;
            }
        }
    }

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
