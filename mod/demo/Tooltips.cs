using System.Collections.Generic;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>
/// Reads the texts alone. The Demo works out its numbers by rules that `TooltipValue` cannot hold, and the
/// finished texts are answers of the game.
/// </summary>
internal static class Tooltips
{
    public static Tooltip Read(SpellTooltip tooltip, IReadOnlyList<SpellEffect> effects) => Create(tooltip);

    public static Tooltip Read(StatusEffectTooltip tooltip, IReadOnlyList<global::Ardenfall.Effect> effects) => Create(tooltip);

    public static Tooltip Read(
        ReadingRun run, EnchantmentTooltip tooltip, IReadOnlyList<EnchantmentEffect> effects, Ref owner) => Create(tooltip);

    private static Tooltip Create(object tooltip) => new()
    {
        Text = Reading.Values.Text(Members.Field<string?>(tooltip, "tooltip")),
        Values = null,
    };
}
