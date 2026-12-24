using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using ArdenfallCompendium.Reading;

namespace ArdenfallCompendium.Export.Answers;

public sealed partial class ItemAnswers
{
    /// <summary>The tooltip of a recipe comes from the PotionRecipeManager, which the menu does not have.</summary>
    private static bool HasTooltip(ItemData item) => item is not PotionRecipeItemData;
}

public sealed partial class MagicAnswers
{
    private static GameAnswer? Ask(ReadingRun run, Ref id, SpellData spell, float level) => Asking.Ask(
        run, id, GameQuestion.Tooltip, new[] { Asking.Input("level1", level), Asking.Input("level2", level) },
        "SpellData.GetTooltip",
        () => Asking.Lines(spell.GetTooltip(SpellData.SpellInputMode.Primary, level, level)).ToList());

    private static GameAnswer? Ask(ReadingRun run, Ref id, EnchantmentData enchantment, float level) => Asking.Ask(
        run, id, GameQuestion.Tooltip, new[] { Asking.Input("level1", level) }, "EnchantmentData.GetTooltip",
        () => Asking.Lines(enchantment.GetTooltip(level, null)).ToList());
}
