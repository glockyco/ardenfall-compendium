using System.Collections.Generic;
using System.Linq;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed class EnchantmentsReader : IReader<Enchantment>
{
    public IEnumerable<Enchantment> Read(ReadingRun run)
    {
        foreach (var row in Rows(run)) yield return row;
        SpellActions.RequireKnown(run);
    }

    private static IEnumerable<Enchantment> Rows(ReadingRun run) =>
        AssetRows.Read<EnchantmentData, Enchantment>(run, (enchantment, self) => new Enchantment
        {
            Id = self.Id,
            Name = Values.Text(enchantment.enchantmentName),
            ItemNamePattern = Values.Text(enchantment.customItemName),
            Icon = run.Icon(enchantment.enchantmentIcon, enchantment.enchantmentIconColor),
            Tooltip = Tooltips.Read(run, enchantment.tooltip, enchantment.effects, self),
            Slots = Levels.Slots(enchantment),
            Actions = enchantment.effects
                .Select(effect => new SpellActions(run, self).Read(effect, enchantment))
                .ToList(),
        });
}
