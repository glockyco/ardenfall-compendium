using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads the tooltip texts together with the numbers that the game puts into them.</summary>
internal static class Tooltips
{
    public static Tooltip Read(SpellTooltip tooltip, IReadOnlyList<SpellEffect> effects) =>
        Create(tooltip, tooltip.variables, effects, new List<ItemTooltip>());

    public static Tooltip Read(StatusEffectTooltip tooltip, IReadOnlyList<global::Ardenfall.Effect> effects) =>
        Create(tooltip, tooltip.variables, effects, new List<ItemTooltip>());

    public static Tooltip Read(
        ReadingRun run, EnchantmentTooltip tooltip, IReadOnlyList<EnchantmentEffect> effects, Ref owner)
    {
        var texts =
            from variable in tooltip.variables
            from target in variable.targetVars
            select new ItemTooltip
            {
                Items = run.Refs(target.items, owner, "EnchantmentTooltip.targetVars"),
                Text = Values.Text(target.text),
            };
        return Create(tooltip, tooltip.variables, effects, texts.ToList());
    }

    private static Tooltip Create(
        object tooltip,
        IEnumerable<StringTooltip.TooltipVar>? variables,
        IReadOnlyList<object> effects,
        IReadOnlyList<ItemTooltip> itemTexts) => new()
        {
            Text = Values.Text(Members.Field<string?>(tooltip, "tooltip")),
            Values = variables == null
            ? new List<TooltipValue>()
            : variables
                .Select((variable, index) => (variable, index))
                // The game leaves the placeholder as it is when the variable points past the last effect.
                .Where(entry => entry.variable.componentIndex < effects.Count)
                .Select(entry => Value(entry.index, entry.variable, effects[entry.variable.componentIndex]))
                .ToList(),
            ItemTexts = itemTexts,
        };

    private static TooltipValue Value(int index, StringTooltip.TooltipVar variable, object effect) => new()
    {
        Index = index,
        Member = $"{effect.GetType().Name}.{variable.variableName}",
        Value = Number(Members.Value(effect, variable.variableName)),
        Conversion = variable.type.ToString(),
        Rounding = variable.rounding.ToString(),
    };

    /// <summary>The types that `StringTooltip.GetValueFromField` turns into text.</summary>
    private static LeveledValue? Number(object? value) => value switch
    {
        GeneralCharacterModEffect.CharacterModFloat modifier => Levels.Of(modifier.value),
        GeneralCharacterModEffect.CharacterModInt modifier => Levels.Of(modifier.value),
        LeveledFloat leveled => Levels.Of(leveled),
        LeveledInt leveled => Levels.Of(leveled),
        float number => Levels.Constant(number),
        int number => Levels.Constant(number),
        _ => null,
    };
}
